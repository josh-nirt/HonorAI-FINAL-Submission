import { NextResponse } from "next/server";
import { buildTutorReply, buildTutorSystemPrompt } from "../../../lib/tutorEngine";
import { StudentSession } from "../../../lib/storage";

type TutorRequest = {
  session: StudentSession;
  message: string;
};

function getFallbackReply(session: StudentSession, message: string) {
  return buildTutorReply(session, message);
}

export async function POST(request: Request) {
  let payload: TutorRequest;

  try {
    payload = (await request.json()) as TutorRequest;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const trimmedMessage = payload.message?.trim();

  if (!payload.session || !trimmedMessage) {
    return NextResponse.json(
      { error: "A session and message are required." },
      { status: 400 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json({
      reply: getFallbackReply(payload.session, trimmedMessage),
      source: "fallback",
    });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: [
          {
            role: "system",
            content: [
              {
                type: "input_text",
                text: buildTutorSystemPrompt(payload.session),
              },
            ],
          },
          ...payload.session.messages.slice(-6).map((message) => ({
            role: message.role === "student" ? "user" : "assistant",
            content: [
              {
                type: "input_text",
                text: message.content,
              },
            ],
          })),
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: trimmedMessage,
              },
            ],
          },
        ],
        max_output_tokens: 220,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();

      return NextResponse.json(
        {
          reply: getFallbackReply(payload.session, trimmedMessage),
          source: "fallback",
          error: errorText,
        },
        { status: 200 },
      );
    }

    const data = (await response.json()) as {
      output_text?: string;
    };

    return NextResponse.json({
      reply: data.output_text || getFallbackReply(payload.session, trimmedMessage),
      source: "openai",
    });
  } catch {
    return NextResponse.json(
      {
        reply: getFallbackReply(payload.session, trimmedMessage),
        source: "fallback",
        error: "The tutor service is temporarily unavailable.",
      },
      { status: 200 },
    );
  }
}
