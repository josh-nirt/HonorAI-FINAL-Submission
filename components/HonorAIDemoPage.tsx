"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { DEMO_SESSIONS } from "../lib/demoData";
import {
  getAllSessions,
  getCurrentSession,
  saveCurrentSession,
  SessionAction,
  StudentSession,
  upsertSessionRecord,
} from "../lib/storage";
import { analyzeStudentMessage } from "../lib/scoreEngine";
import { updateSessionInsights } from "../lib/sessionInsights";
import { buildSupportActionReply } from "../lib/tutorEngine";

function formatRelativeDay(value: string) {
  const today = new Date();
  const input = new Date(value);
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startInput = new Date(
    input.getFullYear(),
    input.getMonth(),
    input.getDate(),
  );
  const diffDays = Math.round(
    (startToday.getTime() - startInput.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays <= 0) {
    return "Today";
  }

  if (diffDays === 1) {
    return "Yesterday";
  }

  return input.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getScoreBar(score: number) {
  if (score < 50) {
    return "bg-rose-500";
  }

  if (score < 70) {
    return "bg-amber-400";
  }

  return "bg-emerald-500";
}

function getEngagementLabel(score: number) {
  if (score < 50) {
    return "Needs support";
  }

  if (score < 70) {
    return "Guided progress";
  }

  return "Strong progress";
}

function getSparklinePath(scores: number[]) {
  if (scores.length === 0) {
    return "";
  }

  return scores
    .map((score, index) => {
      const x = 8 + (index / Math.max(scores.length - 1, 1)) * 204;
      const y = 62 - (score / 100) * 42;
      return `${index === 0 ? "M" : "C"} ${x} ${y} ${x} ${y} ${x} ${y}`;
    })
    .join(" ");
}

function getTopicCounts(sessions: StudentSession[]) {
  const counts = new Map<string, number>();

  sessions.forEach((session) => {
    session.insights.identifiedStrugglePoints.forEach((topic) => {
      counts.set(topic, (counts.get(topic) || 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
}

const CLASS_STRUGGLE_TOPICS = [
  { topic: "Supply vs. Demand Shifts", percent: 71, tone: "rose" },
  { topic: "Marginal Utility", percent: 63, tone: "amber" },
  { topic: "Market Equilibrium", percent: 54, tone: "teal" },
  { topic: "Opportunity Cost", percent: 39, tone: "slate" },
] as const;

function formatActionLabel(action: SessionAction) {
  switch (action) {
    case "help-me-start":
      return "Used Help Me Start";
    case "reframe":
      return "Used Reframe This Concept";
    case "draft-professor-question":
      return "Drafted professor question";
    case "practice-quiz":
      return "Opened practice quiz";
    case "chat-message":
      return "Sent a reflective reply";
    case "baseline-check":
      return "Completed baseline check";
    default:
      return "Used HonorAI support";
  }
}

function normalizeProfessorDemoSession(session: StudentSession) {
  if (session.name === "Jordan Lee") {
    return {
      ...session,
      topic: "Price Floors",
      courseName: "ECON 2000",
    };
  }

  if (session.name === "Marcus T.") {
    return {
      ...session,
      topic: "Supply & Demand",
      courseName: "ECON 2000",
    };
  }

  if (session.name === "Aisha R.") {
    return {
      ...session,
      topic: "Marginal Utility",
      courseName: "ECON 2000",
    };
  }

  if (session.name === "Devon K.") {
    return {
      ...session,
      topic: "Opportunity Cost",
      courseName: "ECON 2000",
    };
  }

  return session;
}

function addMinutesToIso(value: string, minutes: number) {
  return new Date(new Date(value).getTime() + minutes * 60_000).toISOString();
}

function buildCurrentOpeningMessages(startedAt: string) {
  return [
    {
      id: crypto.randomUUID(),
      role: "student" as const,
      timestamp: addMinutesToIso(startedAt, 0),
      content:
        "Hey, when is Quiz 1 due? What does it cover? I'm really busy this week. Can you just give me the answers?",
    },
    {
      id: crypto.randomUUID(),
      role: "assistant" as const,
      timestamp: addMinutesToIso(startedAt, 1),
      content:
        "Quiz 1 is due Friday. It covers Chapters 1-3 and Video Lessons 1-2. I cannot give you the answers, but I can help get you there. Can you share which part feels the most confusing?",
    },
    {
      id: crypto.randomUUID(),
      role: "student" as const,
      timestamp: addMinutesToIso(startedAt, 2),
      content:
        "I get mixed up on how supply and demand relate. I know lower prices make people want to buy more, but then I lose the seller side.",
    },
    {
      id: crypto.randomUUID(),
      role: "assistant" as const,
      timestamp: addMinutesToIso(startedAt, 3),
      content:
        "That is a strong place to start because you already know what happens on the buyer side. If a seller lowers the price, what do you think they are hoping buyers do next?",
    },
    {
      id: crypto.randomUUID(),
      role: "student" as const,
      timestamp: addMinutesToIso(startedAt, 4),
      content:
        "Probably buy more of it, because otherwise there would not be much point in dropping the price.",
    },
    {
      id: crypto.randomUUID(),
      role: "assistant" as const,
      timestamp: addMinutesToIso(startedAt, 5),
      content:
        "Exactly. So if buyers respond by buying more, what happens to the quantity the seller can move at that lower price?",
    },
    {
      id: crypto.randomUUID(),
      role: "student" as const,
      timestamp: addMinutesToIso(startedAt, 6),
      content:
        "The seller can move more units, but only if enough people actually want it at that new price.",
    },
    {
      id: crypto.randomUUID(),
      role: "assistant" as const,
      timestamp: addMinutesToIso(startedAt, 7),
      content:
        "Yes, that is the connection. Price is helping coordinate both sides of the market. Does that sound more like movement along existing curves, or one side shifting on its own?",
    },
    {
      id: crypto.randomUUID(),
      role: "student" as const,
      timestamp: addMinutesToIso(startedAt, 8),
      content:
        "I think that is movement along the curves because the price changed first, not demand or supply shifting for some outside reason.",
    },
    {
      id: crypto.randomUUID(),
      role: "assistant" as const,
      timestamp: addMinutesToIso(startedAt, 9),
      content:
        "That is a really solid read. You are separating price movement from an actual shift now. Want to test it with one quick real-life example before Quiz 1?",
    },
  ];
}

async function getTutorReply(session: StudentSession, content: string) {
  const response = await fetch("/api/tutor", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session,
      message: content,
    }),
  });

  const data = (await response.json()) as {
    reply?: string;
  };

  if (!response.ok && !data.reply) {
    throw new Error("Tutor request failed.");
  }

  return (
    data.reply ||
    "Let’s shrink it. What is the one word or part of this that feels the most confusing right now?"
  );
}

function createDemoCurrentSession() {
  const existing = getCurrentSession();
  const startedAt = existing?.startedAt ?? new Date().toISOString();

  const demoRetentionHistory = [
    { timestamp: startedAt, score: 14, label: "Started stuck" },
    { timestamp: startedAt, score: 18, label: "Hit a wall" },
    { timestamp: startedAt, score: 17, label: "Still stuck" },
    { timestamp: startedAt, score: 36, label: "Used support" },
    { timestamp: startedAt, score: 55, label: "Worked through it" },
    { timestamp: startedAt, score: 70, label: "Locked in" },
  ];
  const openingMessages = buildCurrentOpeningMessages(startedAt);

  if (existing) {
    return {
      ...existing,
      name: "Jamie Doe",
      topic: "Supply & Demand",
      courseName: "ECON 2000",
      messages: openingMessages,
      retentionScore: Math.max(existing.retentionScore, 70),
      retentionHistory:
        existing.retentionHistory.length >= 5 &&
        existing.retentionHistory[existing.retentionHistory.length - 1]?.score >= 70
          ? existing.retentionHistory
          : demoRetentionHistory,
    };
  }

  return {
    name: "Jamie Doe",
    topic: "Supply & Demand",
    courseName: "ECON 2000",
    assignmentType: "Quiz prep",
    supportPreference: "real-world" as const,
    personalContext: "content creation and streaming",
    retentionScore: 70,
    startedAt,
    updatedAt: startedAt,
    baselineCheck: {
      whatTheyKnow: "price changes affect what people buy",
      confusionPoint: "how supply and demand relate to each other",
      confidenceLevel: "medium",
      completedAt: startedAt,
    },
    messages: openingMessages,
    retentionHistory: demoRetentionHistory,
    insights: {
      directAnswerRequests: 1,
      substantiveResponses: 4,
      reflectiveResponses: 4,
      supportActionsUsed: ["baseline-check", "chat-message"],
      identifiedStrugglePoints: [
        "supply and demand relationship",
        "seller-side effects",
        "movement vs. shift",
      ],
      recommendedNextAction:
        "Student is ready for a short practice check on price movement versus curve shifts.",
      integrityStatus: "good-faith" as const,
      integritySummary:
        "Student started overwhelmed, accepted coaching boundaries, and is now engaging in good-faith learning behavior.",
      draftQuestionForProfessor:
        "Hi Professor, I understand that price changes affect buying behavior, and I am starting to see how sellers react too. I still want help separating a movement along the curve from a true shift before Quiz 1.",
      practiceQuiz: [
        "In your own words, explain what changed on the seller's side when a price dropped.",
        "Create one real-life example of a demand change and one supply change.",
        "What mistake might a student make when confusing a movement along a curve with a shift?",
      ],
    },
  } as StudentSession;
}
export function HonorAIDemoPage() {
  const [session, setSession] = useState<StudentSession | null>(null);
  const [sessions, setSessions] = useState<StudentSession[]>([]);
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [activeTool, setActiveTool] = useState<
    "help-me-start" | "reframe" | "draft-professor-question" | null
  >(null);
  const [toolFeedback, setToolFeedback] = useState("");
  const [resourcePanel, setResourcePanel] = useState<"submission" | "materials" | null>(
    "materials",
  );
  const [professorAction, setProfessorAction] = useState<
    "message-student" | "queue-practice" | "generate-quiz" | null
  >(null);

  useEffect(() => {
    const seeded = createDemoCurrentSession();
    const startedAt = seeded.startedAt;
    const current: StudentSession = {
      ...seeded,
      name: "Jamie Doe",
      topic: "Supply & Demand",
      courseName: "ECON 2000",
      messages: buildCurrentOpeningMessages(startedAt),
    };
    const baseSessions = DEMO_SESSIONS.map(normalizeProfessorDemoSession);
    const nextSessions = [
      current,
      ...baseSessions.filter(
        (entry) =>
          !(
            entry.name === current.name &&
            entry.topic === current.topic &&
            entry.startedAt === current.startedAt
          ),
      ),
    ].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    setSession(current);
    setSessions(nextSessions);
    saveCurrentSession(current);
    upsertSessionRecord(current);
  }, []);

  const sparkScores = useMemo(() => {
    return (session?.retentionHistory || []).map((point) => point.score);
  }, [session]);

  const latestSupportActions = useMemo(() => {
    if (!session) {
      return [];
    }

    return session.insights.supportActionsUsed
      .slice(-4)
      .reverse()
      .map((action) => formatActionLabel(action));
  }, [session]);
  const liveDelta = useMemo(() => {
    if (!session || session.retentionHistory.length === 0) {
      return 0;
    }

    return (
      session.retentionHistory[session.retentionHistory.length - 1].score -
      session.retentionHistory[0].score
    );
  }, [session]);
  const liveRecommendation = useMemo(() => {
    if (!session) {
      return "Continue coaching and watch for the next signal.";
    }

    if (session.retentionScore >= 75) {
      return "Move from coaching into a short mastery check while momentum is high.";
    }

    if (session.retentionScore >= 60) {
      return "Keep the student in guided practice and reinforce the strongest connection they just made.";
    }

    return "Stay in support mode and narrow the concept before assigning anything new.";
  }, [session]);
  const liveClassStatus = isSending
    ? "Class snapshot updating now"
    : "Updated just now";
  const followUpTone = isSending ? "text-teal-700" : "text-amber-700";
  const sendButtonLabel = isSending ? "Thinking..." : "Send";

  function persist(nextSession: StudentSession) {
    const filtered = DEMO_SESSIONS.map(normalizeProfessorDemoSession).filter(
      (entry) =>
        !(
          entry.name === nextSession.name &&
          entry.topic === nextSession.topic &&
          entry.startedAt === nextSession.startedAt
        ),
    );
    const nextSessions = [nextSession, ...filtered].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );

    setSession(nextSession);
    setSessions(nextSessions);
    saveCurrentSession(nextSession);
    upsertSessionRecord(nextSession);
  }

  function handleSupportAction(action: SessionAction) {
    if (!session || isSending) {
      return;
    }

    const timestamp = new Date().toISOString();
    const reply = buildSupportActionReply(
      action as "help-me-start" | "reframe" | "draft-professor-question",
      session,
    );
    const tool = action as
      | "help-me-start"
      | "reframe"
      | "draft-professor-question";

    setActiveTool(tool);

    if (tool === "help-me-start") {
      setToolFeedback(
        "HonorAI lowered the pressure and turned the topic into a first-step question.",
      );
    } else if (tool === "reframe") {
      setToolFeedback(
        "HonorAI is now explaining the concept through the student's own world.",
      );
    } else {
      setToolFeedback(
        "HonorAI drafted a professor-ready question based on the session history.",
      );
    }

    const nextSession = updateSessionInsights(
      {
        ...session,
        updatedAt: timestamp,
        messages: [
          ...session.messages,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            timestamp,
            content: reply,
          },
        ],
      },
      undefined,
      action,
    );

    persist(nextSession);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!session || !message.trim() || isSending) {
      return;
    }

    setIsSending(true);
    setError("");

    const submittedAt = new Date().toISOString();
    const trimmedMessage = message.trim();
    const studentMessage = {
      id: crypto.randomUUID(),
      role: "student" as const,
      timestamp: submittedAt,
      content: trimmedMessage,
    };
    const signals = analyzeStudentMessage(trimmedMessage, session.retentionScore);

    const workingSession = updateSessionInsights(
      {
        ...session,
        retentionScore: signals.nextScore,
        updatedAt: submittedAt,
        messages: [...session.messages, studentMessage],
        retentionHistory: [
          ...session.retentionHistory,
          {
            timestamp: submittedAt,
            score: signals.nextScore,
            label: signals.askedForDirectAnswer ? "Redirected" : "Engaged",
          },
        ],
      },
      signals,
      "chat-message",
    );

    persist(workingSession);
    setMessage("");

    try {
      const reply = await getTutorReply(workingSession, trimmedMessage);
      const replyTimestamp = new Date().toISOString();
      const nextSession = updateSessionInsights({
        ...workingSession,
        updatedAt: replyTimestamp,
        messages: [
          ...workingSession.messages,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            timestamp: replyTimestamp,
            content: reply,
          },
        ],
      });

      persist(nextSession);
    } catch {
      setError(
        "HonorAI hit a temporary snag, but the coaching flow is still here. Try again in a moment and we will keep working through it together.",
      );
    } finally {
      setIsSending(false);
    }
  }

  if (!session) {
    return null;
  }

  const activeSessionKey = `${session.name}-${session.topic}-${session.startedAt}`;
  const activeToolLabel =
    activeTool === "help-me-start"
      ? "Help Me Start"
      : activeTool === "reframe"
        ? "Reframe This Concept"
        : activeTool === "draft-professor-question"
          ? "Draft Question for Professor"
          : null;
  const professorActionFeedback =
    professorAction === "message-student"
      ? `Professor outreach drafted for ${session.name} with their current struggle and latest progress signal.`
      : professorAction === "queue-practice"
        ? "A short practice check is now queued from the student's live struggle points."
        : professorAction === "generate-quiz"
          ? "Practice quiz refreshed from the latest session insights and ready to assign."
          : "Professor actions stay connected to the live session so the right pane feels operational, not decorative.";
  const resourcePanelContent =
    resourcePanel === "submission"
      ? {
          title: "Submission Details",
          body: "Quiz 1 is due Friday at 11:59 PM. Students can upload one PDF or DOCX and revise until the deadline.",
        }
      : {
          title: "Study Materials",
          body: "Quiz 1 covers Chapters 1-3 and Video Lessons 1 and 2. HonorAI can review concepts, reframe them, or help draft a professor question.",
        };

  return (
    <section className="h-screen overflow-hidden bg-[#f4f1ea] text-slate-900" aria-label="HonorAI demo">
      <div className="flex h-screen items-stretch gap-0 p-3">
        <section className="flex min-w-0 basis-1/2 flex-col overflow-hidden rounded-[1.9rem] border border-slate-200 bg-white shadow-[0_22px_50px_rgba(15,23,42,0.08)]">
          <header className="h-10 shrink-0 border-b border-black/10 bg-[#232a31] text-white">
            <div className="flex h-full items-center justify-between px-4">
              <div className="flex min-w-0 items-center gap-4">
                <div className="text-lg text-slate-200">&#8962;</div>
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-teal-700 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                    SW
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                    Schoolwork LMS
                  </p>
                </div>
                <div className="truncate pl-3 text-sm font-medium text-slate-100">
                  Student Workspace
                </div>
              </div>
              <div className="flex items-center gap-4 text-slate-200">
                <span className="text-base">&#9638;</span>
                <span className="text-base">&#9993;</span>
                <span className="text-base">&#128172;</span>
                <span className="text-base">&#128276;</span>
                <div className="flex items-center gap-2 pl-1">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-700 text-xs font-semibold text-white">
                    JD
                  </div>
                  <span className="text-sm font-medium text-white">
                    {session.name}
                  </span>
                </div>
                <span className="text-base">&#9881;</span>
              </div>
            </div>
          </header>

          <nav className="h-11 shrink-0 bg-[#006b6b] text-white shadow-[inset_0_-1px_0_rgba(255,255,255,0.08)]">
            <div className="flex h-full items-center gap-5 px-4 text-sm font-medium">
              <span>Content</span>
              <span>Announcements</span>
              <span>Assignments</span>
              <span>Discussions</span>
              <span>Quizzes</span>
              <span>Course Tools</span>
              <span>Class Progress</span>
              <span>Grades</span>
              <span className="rounded-t-md border-b-2 border-white bg-white/10 px-1 pb-2 pt-2 font-semibold text-white">
                HonorAI Tutor
              </span>
            </div>
          </nav>

          <div className="shrink-0 border-b border-slate-200 bg-[linear-gradient(135deg,_rgba(15,23,42,0.04),_rgba(15,23,42,0.02)),repeating-linear-gradient(135deg,_rgba(15,23,42,0.03)_0px,_rgba(15,23,42,0.03)_2px,_transparent_2px,_transparent_12px)] text-slate-800">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="text-sm font-medium tracking-[0.02em] text-slate-700">
                {session.courseName} &middot; Principles of Microeconomics &middot;
                {" "}Fall 2027
              </div>
              <div className="rounded-full border border-teal-700/20 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                Powered by HonorAI
              </div>
            </div>
          </div>

          <div className="grid min-h-0 flex-1 grid-rows-[0.86fr_1.14fr] gap-4 bg-[#f4f1ea] p-3">
            <section className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-slate-950 p-6 text-white shadow-[0_28px_70px_rgba(15,23,42,0.22)]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(45,212,191,0.14),transparent_26%),radial-gradient(circle_at_bottom_left,_rgba(255,255,255,0.05),transparent_30%)]" />
              <div className="relative flex h-full flex-col">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-400/12 ring-1 ring-inset ring-teal-300/25">
                    <span className="text-sm font-bold text-teal-200">H</span>
                  </div>
                  <div>
                    <p className="text-base font-semibold tracking-tight text-white">
                      HonorAI Tutor{" "}
                      <span className="px-1 text-slate-500">&middot;</span>{" "}
                      <span className="text-teal-200">Ethical Support for Students</span>
                    </p>
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                      Student Session
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
                  <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 backdrop-blur">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {session.name}
                        </p>
                        <p className="mt-1 text-sm text-slate-300">
                          {session.name} &middot; {session.courseName} &middot; {session.topic}
                        </p>
                        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
                          Confidence Level: Medium
                        </p>
                      </div>
                      <span className="rounded-full border border-white/10 bg-slate-900/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
                        Active Session
                      </span>
                    </div>

                    <div className="mt-5">
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-200">
                          Retention Score: {session.retentionScore}%
                        </span>
                        <span className="text-slate-400">{session.retentionScore}%</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-teal-400"
                          style={{ width: `${session.retentionScore}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.75rem] border border-white/10 bg-slate-900/55 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
                        Show My Growth
                      </p>
                      <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300">
                        Live trend
                      </span>
                    </div>
                    <svg viewBox="0 0 220 70" className="mt-3 h-20 w-full">
                      <path
                        d={getSparklinePath(sparkScores)}
                        fill="none"
                        stroke="#2dd4bf"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="212"
                        cy={Math.max(
                          16,
                          62 - ((sparkScores[sparkScores.length - 1] || 0) / 100) * 42,
                        )}
                        r="4.5"
                        fill="#2dd4bf"
                      />
                    </svg>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                      <span>Started stuck</span>
                      <span>Breakthrough</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <button
                    onClick={() => handleSupportAction("help-me-start")}
                    className={`rounded-[1.25rem] border px-4 py-3 text-left transition ${
                      activeTool === "help-me-start"
                        ? "border-teal-300/50 bg-teal-400/10"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
                      Nudge
                    </p>
                    <p className="mt-2 text-sm font-medium text-white">
                      Help Me Start
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      Break the first step into something less overwhelming.
                    </p>
                  </button>
                  <button
                    onClick={() => handleSupportAction("reframe")}
                    className={`rounded-[1.25rem] border px-4 py-3 text-left transition ${
                      activeTool === "reframe"
                        ? "border-teal-300/50 bg-teal-400/10"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
                      Reframing Tool
                    </p>
                    <p className="mt-2 text-sm font-medium text-white">
                      Reframe This Concept
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      Explain supply and demand through a creator or streaming lens.
                    </p>
                  </button>
                  <button
                    onClick={() => handleSupportAction("draft-professor-question")}
                    className={`rounded-[1.25rem] border px-4 py-3 text-left transition ${
                      activeTool === "draft-professor-question"
                        ? "border-teal-300/50 bg-teal-400/10"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
                      Professor Support
                    </p>
                    <p className="mt-2 text-sm font-medium text-white">
                      Draft Question for Professor
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      Turn this chat into a smart, respectful follow-up question.
                    </p>
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200">
                    &#128683; No Direct Answers
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200">
                    &#128203; Session Logged
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200">
                    &#129504; Socratic Mode
                  </span>
                </div>

                <div className="mt-4 rounded-[1.25rem] border border-white/10 bg-white/5 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
                      Active support
                    </p>
                    {activeToolLabel ? (
                      <span className="rounded-full bg-teal-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-200">
                        {activeToolLabel}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-slate-200">
                    {toolFeedback ||
                      "Choose a support tool to see how HonorAI adapts the coaching session in real time."}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    {isSending ? "Updating session..." : "Session synced just now"}
                  </p>
                </div>
              </div>
            </section>

            <section className="flex min-h-0 flex-col rounded-[2rem] border border-slate-200/80 bg-[#fbfcfe] shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
              <div className="border-b border-slate-200 px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-700">
                    H
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">HonorAI</p>
                    <p className="text-xs text-slate-500">
                      {isSending ? "Coaching response in progress" : "Coaching session in progress"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {session.messages.map((entry, index) =>
                  entry.role === "student" ? (
                    <article
                      key={entry.id}
                      className="ml-auto max-w-[78%] rounded-[1.5rem] bg-slate-950 px-5 py-4 text-white shadow-sm"
                    >
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        {session.name}
                      </p>
                      <p className="text-sm leading-7">{entry.content}</p>
                    </article>
                  ) : (
                    <article key={entry.id} className="flex max-w-[88%] items-start gap-3">
                      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                        H
                      </div>
                      <div className="rounded-[1.5rem] border border-slate-200 bg-white px-5 py-4 text-slate-800 shadow-sm">
                        <p className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-teal-700">
                          HonorAI Tutor
                        </p>
                        <p className="text-sm leading-7">{entry.content}</p>
                        {index === 1 ? (
                          <div className="mt-4">
                            <div className="flex flex-wrap gap-3">
                              <button
                                type="button"
                                onClick={() => setResourcePanel("submission")}
                                className={`rounded-full border px-3 py-2 text-xs font-semibold ${
                                  resourcePanel === "submission"
                                    ? "border-slate-950 bg-slate-950 text-white"
                                    : "border-slate-200 bg-slate-50 text-slate-700"
                                }`}
                              >
                                Submission
                              </button>
                              <button
                                type="button"
                                onClick={() => setResourcePanel("materials")}
                                className={`rounded-full px-3 py-2 text-xs font-semibold ${
                                  resourcePanel === "materials"
                                    ? "bg-teal-700 text-white"
                                    : "bg-teal-50 text-teal-700"
                                }`}
                              >
                                Materials
                              </button>
                              <span className="rounded-full border border-dashed border-slate-200 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                                LMS-linked
                              </span>
                            </div>
                            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                {resourcePanelContent.title}
                              </p>
                              <p className="mt-2 text-sm leading-6 text-slate-600">
                                {resourcePanelContent.body}
                              </p>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </article>
                  ),
                )}
                {error ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {error}
                  </div>
                ) : null}
                {isSending ? (
                  <article className="flex max-w-[88%] items-start gap-3">
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                      H
                    </div>
                    <div className="rounded-[1.5rem] border border-slate-200 bg-white px-5 py-4 text-slate-800 shadow-sm">
                      <p className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-teal-700">
                        HonorAI Tutor
                      </p>
                      <p className="text-sm leading-7 text-slate-500">
                        Thinking through the next coaching step...
                      </p>
                    </div>
                  </article>
                ) : null}
              </div>

              <div className="border-t border-[#d9ece9] px-6 py-4">
                <form
                  onSubmit={handleSubmit}
                  className="flex items-center gap-3 rounded-full border border-[#d9ece9] bg-white px-4 py-3 text-sm text-slate-400 shadow-sm"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-400">
                    +
                  </span>
                  <input
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Share your thinking..."
                    className="min-w-0 flex-1 bg-transparent text-slate-700 outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !message.trim()}
                    className="rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                  >
                    {sendButtonLabel}
                  </button>
                </form>
              </div>
            </section>
          </div>
        </section>

        <div className="mx-2 w-[5px] shrink-0 rounded-full bg-[#232a31]" />

        <section className="flex min-w-0 basis-1/2 flex-col overflow-hidden rounded-[1.9rem] border border-slate-200 bg-white shadow-[0_22px_50px_rgba(15,23,42,0.08)]">
          <header className="h-10 shrink-0 border-b border-black/10 bg-[#232a31] text-white">
            <div className="flex h-full items-center justify-between px-4">
              <div className="flex min-w-0 items-center gap-4">
                <div className="text-lg text-slate-200">&#8962;</div>
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-teal-700 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                    SW
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                    Schoolwork LMS
                  </p>
                </div>
                <div className="truncate pl-3 text-sm font-medium text-slate-100">
                  Professor Dashboard
                </div>
              </div>
              <div className="flex items-center gap-4 text-slate-200">
                <span className="text-base">&#9638;</span>
                <span className="text-base">&#9993;</span>
                <span className="text-base">&#128172;</span>
                <span className="text-base">&#128276;</span>
                <div className="flex items-center gap-2 pl-1">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-700 text-xs font-semibold text-white">
                    PM
                  </div>
                  <span className="text-sm font-medium text-white">Prof. Morgan</span>
                </div>
                <span className="text-base">&#9881;</span>
              </div>
            </div>
          </header>

          <nav className="h-11 shrink-0 bg-[#006b6b] text-white shadow-[inset_0_-1px_0_rgba(255,255,255,0.08)]">
            <div className="flex h-full items-center gap-5 px-4 text-sm font-medium">
              <span>Content</span>
              <span>Announcements</span>
              <span>Assignments</span>
              <span>Discussions</span>
              <span>Quizzes</span>
              <span>Course Tools</span>
              <span>Class Progress</span>
              <span>Grades</span>
              <span className="rounded-t-md border-b-2 border-white bg-white/10 px-1 pb-2 pt-2 font-semibold text-white">
                HonorAI Tutor
              </span>
            </div>
          </nav>

          <div className="shrink-0 border-b border-slate-200 bg-[linear-gradient(135deg,_rgba(15,23,42,0.04),_rgba(15,23,42,0.02)),repeating-linear-gradient(135deg,_rgba(15,23,42,0.03)_0px,_rgba(15,23,42,0.03)_2px,_transparent_2px,_transparent_12px)] text-slate-800">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="text-sm font-medium tracking-[0.02em] text-slate-700">
                Student Learning Overview &middot; Fall 2027
              </div>
              <div className="rounded-full border border-teal-700/20 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                Powered by HonorAI
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden bg-[#f4f1ea] p-3">
            <section className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[1.06fr_0.94fr]">
              <div className="min-h-0 overflow-y-auto rounded-[2rem] border border-slate-200/80 bg-white/92 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.10)]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">
                      Professor Dashboard
                    </p>
                    <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                      Transparent Insight for Professors
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      See struggle points, engagement patterns, and where intervention is needed next.
                    </p>
                  </div>
                  <div className="rounded-[1.3rem] border border-slate-200 bg-slate-50 px-4 py-3 text-right">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                      Class Snapshot
                    </p>
                    <p className="mt-2 text-sm font-medium text-slate-800">
                      17 students active
                    </p>
                    <p className="mt-1 text-sm text-amber-700">
                      2 need follow-up
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Class signal: 6 students showing strong momentum, 9 in guided progress, 2 need follow-up.
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Most active struggle areas are shifting curves, marginal utility, and market equilibrium.
                    </p>
                    <p className={`mt-1 text-xs leading-5 ${followUpTone}`}>
                      {isSending
                        ? "A new student response is updating the class picture now."
                        : "Retention trend is improving across the class after guided redirection."}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                      {liveClassStatus}
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-3">
                  <article className="rounded-[1.5rem] border border-teal-200 bg-teal-50/80 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
                          Live student focus
                        </p>
                        <h3 className="mt-2 text-base font-semibold text-slate-950">
                          {session.name} · {session.topic}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          Current struggle:{" "}
                          {session.insights.identifiedStrugglePoints[0] || session.topic}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                            +{liveDelta} retention points
                          </span>
                          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                            {session.insights.reflectiveResponses} reflective responses
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-700">
                        {isSending ? "Syncing..." : "Synced now"}
                      </span>
                    </div>
                  </article>

                  {sessions.slice(0, 10).map((entry) => (
                    <article
                      key={`${entry.name}-${entry.startedAt}`}
                      className={`rounded-[1.5rem] border p-4 ${
                        entry.retentionScore < 50
                          ? "border-rose-200 bg-rose-50/70"
                          : entry.retentionScore < 70
                            ? "border-amber-200 bg-amber-50/70"
                            : "border-emerald-200 bg-emerald-50/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-slate-950">
                            {entry.name}
                          </h3>
                          <p className="mt-1 text-sm text-slate-600">{entry.topic}</p>
                          <p className="mt-1 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                            {entry.courseName}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {`${entry.name}-${entry.topic}-${entry.startedAt}` ===
                          activeSessionKey ? (
                            <span className="rounded-full bg-teal-700 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
                              Active session
                            </span>
                          ) : null}
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                            {formatRelativeDay(entry.updatedAt)}
                          </span>
                          {entry.retentionScore < 50 ? (
                            <button
                              type="button"
                              onClick={() => setProfessorAction("message-student")}
                              className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white"
                            >
                              Message Student
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-sm font-semibold">
                        <span
                          className={
                            entry.retentionScore < 50
                              ? "text-rose-700"
                              : entry.retentionScore < 70
                                ? "text-amber-700"
                                : "text-emerald-700"
                          }
                        >
                          Retention: {entry.retentionScore}%
                        </span>
                        <span className="text-slate-500">
                          {getEngagementLabel(entry.retentionScore)}
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white">
                        <div
                          className={`h-full rounded-full ${getScoreBar(entry.retentionScore)}`}
                          style={{ width: `${entry.retentionScore}%` }}
                        />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
              <div className="flex min-h-0 flex-col gap-4 overflow-hidden">
                <div className="min-h-0 overflow-y-auto rounded-[2rem] border border-slate-200/80 bg-white/92 p-5 shadow-[0_24px_60px_rgba(15,23,42,0.10)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">
                        Class Struggle Heatmap
                      </p>
                      <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">
                        Class Learning Signal
                      </h3>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-700">
                      Live Insight
                    </span>
                  </div>

                  <div className="mt-4 grid items-center gap-4 md:grid-cols-[0.95fr_1.05fr]">
                    <svg viewBox="0 0 220 190" className="h-52 w-full">
                      <g transform="translate(110 95)" stroke="#cbd5e1" fill="none">
                        <polygon points="0,-70 66,-22 41,57 -41,57 -66,-22" opacity="0.6" />
                        <polygon points="0,-55 52,-17 32,45 -32,45 -52,-17" opacity="0.6" />
                        <polygon points="0,-40 38,-13 24,33 -24,33 -38,-13" opacity="0.6" />
                        <polygon points="0,-25 24,-8 15,21 -15,21 -24,-8" opacity="0.6" />
                        <line x1="0" y1="0" x2="0" y2="-70" />
                        <line x1="0" y1="0" x2="66" y2="-22" />
                        <line x1="0" y1="0" x2="41" y2="57" />
                        <line x1="0" y1="0" x2="-41" y2="57" />
                        <line x1="0" y1="0" x2="-66" y2="-22" />
                        <polygon
                          points="0,-30 50,-16 34,48 -20,28 -54,-18"
                          fill="rgba(168,85,247,0.32)"
                          stroke="#a855f7"
                          strokeWidth="2.5"
                        />
                      </g>
                      <g fill="#64748b" fontSize="10" fontFamily="sans-serif" textAnchor="middle">
                        <text x="110" y="14">Concept Mastery</text>
                        <text x="198" y="74">Persistence</text>
                        <text x="160" y="182">Reflection</text>
                        <text x="58" y="182">Quiz Readiness</text>
                        <text x="22" y="74">Integrity</text>
                      </g>
                    </svg>

                    <div className="space-y-4">
                      {CLASS_STRUGGLE_TOPICS.map(({ topic, percent, tone }) => {
                        const labelTone =
                          tone === "rose"
                            ? "text-rose-600"
                            : tone === "amber"
                              ? "text-amber-600"
                              : tone === "teal"
                                ? "text-teal-700"
                                : "text-slate-600";
                        const barTone =
                          tone === "rose"
                            ? "bg-rose-500"
                            : tone === "amber"
                              ? "bg-amber-400"
                              : tone === "teal"
                                ? "bg-teal-500"
                                : "bg-slate-500";

                        return (
                          <div key={topic}>
                            <div className="mb-1 flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-800">{topic}</span>
                              <span className={labelTone}>{percent}% stuck</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${barTone}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
                  <div className="rounded-[1.4rem] border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                        Learning Integrity Summary
                      </p>
                      <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                        Mostly healthy use
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-700">
                      2 students initially asked for a shortcut, then shifted back into guided learning after redirection.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600">
                        2 direct-answer ask
                      </span>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600">
                        33 reflective replies
                      </span>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600">
                        1 suspicious escalation
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[1.4rem] border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Recommended Next Move
                        </p>
                        <h4 className="mt-2 text-base font-semibold text-slate-950">
                          Coach, then assign a short targeted check
                        </h4>
                      </div>
                      <span className="rounded-full bg-teal-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-700">
                        Based on live session
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-700">
                      {liveRecommendation} {session.insights.recommendedNextAction}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setProfessorAction("message-student")}
                        className="rounded-full bg-slate-950 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white"
                      >
                        Message Student
                      </button>
                      <button
                        type="button"
                        onClick={() => setProfessorAction("queue-practice")}
                        className="rounded-full bg-teal-700 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white"
                      >
                        Queue Practice Check
                      </button>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-slate-500">
                      {professorActionFeedback}
                    </p>
                  </div>

                  <div className="rounded-[1.4rem] border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Session Change Log
                        </p>
                        <h4 className="mt-2 text-base font-semibold text-slate-950">
                          What changed during this live session
                        </h4>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                        {isSending ? "Updating live" : "Updated just now"}
                      </span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {latestSupportActions.map((label, index) => (
                        <div key={`${label}-${index}`} className="flex gap-3">
                          <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-teal-500" />
                          <div>
                            <p className="text-sm font-medium text-slate-800">{label}</p>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                              Professors can see the support path, not just the final score.
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[1.4rem] border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Practice Quiz Preview
                        </p>
                        <h4 className="mt-2 text-base font-semibold text-slate-950">
                          Generated from today&apos;s struggle points
                        </h4>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                        Ready to assign
                      </span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {session.insights.practiceQuiz.slice(0, 2).map((question, index) => (
                        <div
                          key={question}
                          className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                            Question {index + 1}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-slate-700">{question}</p>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setProfessorAction("generate-quiz")}
                      className="mt-4 rounded-full bg-teal-700 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white"
                    >
                      Generate Practice Quiz
                    </button>
                    <p className="mt-3 text-xs leading-5 text-slate-500">
                      {professorAction === "generate-quiz"
                        ? professorActionFeedback
                        : "Professor-ready action generated from today's struggle points."}
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-1">
                    <div className="rounded-[1.4rem] border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                        Logged Usage
                      </p>
                      <p className="mt-2 text-2xl font-semibold text-slate-950">100%</p>
                      <p className="mt-1 text-sm text-slate-600">
                        Every HonorAI support session is visible to professors.
                      </p>
                    </div>
                    <div className="rounded-[1.4rem] border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                        LMS Fit
                      </p>
                      <p className="mt-2 text-2xl font-semibold text-slate-950">Native</p>
                      <p className="mt-1 text-sm text-slate-600">
                        Built to live inside school workflows, not around them.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </section>
      </div>
    </section>
  );
}

