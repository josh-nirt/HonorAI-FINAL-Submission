import { MessageSignals } from "./scoreEngine";
import { ChatMessage, SessionAction, SessionInsight, StudentSession } from "./storage";

function cleanPhrase(value: string) {
  return value
    .replace(/^["'.\s]+|["'.\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueStrings(items: string[]) {
  return Array.from(new Set(items.filter(Boolean)));
}

function uniqueActions(items: SessionAction[]) {
  return Array.from(new Set(items));
}

export function extractStrugglePoints(
  topic: string,
  messages: ChatMessage[],
  baselineConfusion?: string,
) {
  const candidates = new Set<string>();

  if (baselineConfusion) {
    candidates.add(cleanPhrase(baselineConfusion));
  }

  messages.forEach((message) => {
    if (message.role !== "student") {
      return;
    }

    const lower = message.content.toLowerCase();
    const match =
      lower.match(/part about ([^.?!,\n]+)/i) ||
      lower.match(/confus(?:ed|ing) about ([^.?!,\n]+)/i) ||
      lower.match(/stuck on ([^.?!,\n]+)/i) ||
      lower.match(/don'?t get ([^.?!,\n]+)/i);

    if (match?.[1]) {
      candidates.add(cleanPhrase(match[1]));
    }
  });

  if (candidates.size === 0 && topic) {
    candidates.add(topic);
  }

  return uniqueStrings(Array.from(candidates)).slice(0, 4);
}

export function buildRecommendedNextAction(session: StudentSession) {
  const struggle = session.insights.identifiedStrugglePoints[0] || session.topic;

  if (session.retentionScore < 45) {
    return `Reach out with one low-pressure question about ${struggle} and suggest office hours or a quick check-in.`;
  }

  if (session.retentionScore < 70) {
    return `Assign a short practice check on ${struggle} and encourage one more reflective response from the student.`;
  }

  return `The student is ready for a brief practice quiz on ${struggle} or a higher-order follow-up question.`;
}

export function buildIntegritySummary(
  directAnswerRequests: number,
  reflectiveResponses: number,
  substantiveResponses: number,
) {
  if (directAnswerRequests >= 3 && reflectiveResponses === 0) {
    return {
      integrityStatus: "watch" as const,
      integritySummary:
        "The student repeatedly pushed for direct answers without showing much reflective engagement yet.",
    };
  }

  if (directAnswerRequests > 0) {
    return {
      integrityStatus: "redirected" as const,
      integritySummary:
        "The student initially asked for a shortcut, then shifted back into guided learning after redirection.",
    };
  }

  if (substantiveResponses > 1 || reflectiveResponses > 1) {
    return {
      integrityStatus: "good-faith" as const,
      integritySummary:
        "The student is using HonorAI in good faith by explaining their thinking and engaging with the coaching prompts.",
    };
  }

  return {
    integrityStatus: "good-faith" as const,
    integritySummary:
      "The session is staying inside the coaching flow, with no signs of answer-seeking behavior.",
  };
}

export function buildDraftQuestionForProfessor(session: StudentSession) {
  const struggle = session.insights.identifiedStrugglePoints[0] || session.topic;
  const baseline = session.baselineCheck?.whatTheyKnow || "the basics";

  return `Hi Professor, I am working through ${session.topic} in ${session.courseName || "class"} and I realized I understand ${baseline}, but I am still stuck on ${struggle}. I tried breaking it into smaller steps in HonorAI, but I would really appreciate a quick explanation of what I should focus on next.`;
}

export function buildPracticeQuiz(session: StudentSession) {
  const strugglePoints =
    session.insights.identifiedStrugglePoints.length > 0
      ? session.insights.identifiedStrugglePoints
      : [session.topic];

  const first = strugglePoints[0] || session.topic;
  const second = strugglePoints[1] || `${session.topic} in a real-world example`;

  return [
    `In your own words, explain the difference between ${first} and the main idea of ${session.topic}.`,
    `Create one real-life example that shows ${second}. What detail in your example matters most?`,
    `What is one mistake a student could make about ${first}, and how would you correct it?`,
  ];
}

export function updateSessionInsights(
  session: StudentSession,
  signals?: MessageSignals,
  action?: SessionAction,
): StudentSession {
  const nextActions = action
    ? uniqueActions([...session.insights.supportActionsUsed, action])
    : session.insights.supportActionsUsed;
  const directAnswerRequests =
    session.insights.directAnswerRequests + (signals?.askedForDirectAnswer ? 1 : 0);
  const substantiveResponses =
    session.insights.substantiveResponses + (signals?.wasSubstantive ? 1 : 0);
  const reflectiveResponses =
    session.insights.reflectiveResponses + (signals?.wasReflective ? 1 : 0);
  const identifiedStrugglePoints = extractStrugglePoints(
    session.topic,
    session.messages,
    session.baselineCheck?.confusionPoint,
  );
  const integrity = buildIntegritySummary(
    directAnswerRequests,
    reflectiveResponses,
    substantiveResponses,
  );

  const nextSession: StudentSession = {
    ...session,
    insights: {
      ...session.insights,
      directAnswerRequests,
      substantiveResponses,
      reflectiveResponses,
      supportActionsUsed: nextActions,
      identifiedStrugglePoints,
      recommendedNextAction: "",
      integrityStatus: integrity.integrityStatus,
      integritySummary: integrity.integritySummary,
      draftQuestionForProfessor: "",
      practiceQuiz: [] as string[],
    },
  };

  nextSession.insights.recommendedNextAction =
    buildRecommendedNextAction(nextSession);
  nextSession.insights.draftQuestionForProfessor =
    buildDraftQuestionForProfessor(nextSession);
  nextSession.insights.practiceQuiz = buildPracticeQuiz(nextSession);

  return nextSession;
}
