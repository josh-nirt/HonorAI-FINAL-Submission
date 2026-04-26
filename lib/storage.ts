export type ChatRole = "assistant" | "student";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: string;
};

export type SupportPreference =
  | "step-by-step"
  | "real-world"
  | "example-first";

export type ConfidenceLevel = "very-low" | "low" | "medium" | "high";

export type SessionAction =
  | "baseline-check"
  | "chat-message"
  | "help-me-start"
  | "reframe"
  | "draft-professor-question"
  | "practice-quiz";

export type RetentionPoint = {
  timestamp: string;
  score: number;
  label: string;
};

export type SessionInsight = {
  directAnswerRequests: number;
  substantiveResponses: number;
  reflectiveResponses: number;
  supportActionsUsed: SessionAction[];
  identifiedStrugglePoints: string[];
  recommendedNextAction: string;
  integrityStatus: "good-faith" | "redirected" | "watch";
  integritySummary: string;
  draftQuestionForProfessor: string;
  practiceQuiz: string[];
};

export type BaselineCheck = {
  whatTheyKnow: string;
  confusionPoint: string;
  confidenceLevel: ConfidenceLevel;
  completedAt: string;
};

export type StudentSession = {
  name: string;
  topic: string;
  courseName: string;
  assignmentType: string;
  supportPreference: SupportPreference;
  personalContext: string;
  retentionScore: number;
  startedAt: string;
  updatedAt: string;
  baselineCheck: BaselineCheck | null;
  messages: ChatMessage[];
  retentionHistory: RetentionPoint[];
  insights: SessionInsight;
};

const HONOR_AI_CURRENT_SESSION_KEY = "honorai-current-session";
const HONOR_AI_SESSIONS_KEY = "honorai-sessions";

function getDefaultInsights(topic: string): SessionInsight {
  return {
    directAnswerRequests: 0,
    substantiveResponses: 0,
    reflectiveResponses: 0,
    supportActionsUsed: [],
    identifiedStrugglePoints: topic ? [topic] : [],
    recommendedNextAction: "Ask one small question that narrows the confusion.",
    integrityStatus: "good-faith",
    integritySummary:
      "The student is engaging in good faith and has not tried to bypass the coaching flow.",
    draftQuestionForProfessor: "",
    practiceQuiz: [],
  };
}

function normalizeSession(session: StudentSession) {
  return {
    ...session,
    retentionHistory:
      session.retentionHistory && session.retentionHistory.length > 0
        ? session.retentionHistory
        : [
            {
              timestamp: session.startedAt,
              score: session.retentionScore,
              label: "Started",
            },
          ],
    insights: session.insights ?? getDefaultInsights(session.topic),
  } satisfies StudentSession;
}

function canUseStorage() {
  return typeof window !== "undefined";
}

export function getCurrentSession() {
  if (!canUseStorage()) {
    return null;
  }

  const rawSession = window.localStorage.getItem(HONOR_AI_CURRENT_SESSION_KEY);
  return rawSession
    ? normalizeSession(JSON.parse(rawSession) as StudentSession)
    : null;
}

export function saveCurrentSession(session: StudentSession) {
  if (!canUseStorage()) {
    return;
  }

  window.localStorage.setItem(
    HONOR_AI_CURRENT_SESSION_KEY,
    JSON.stringify(normalizeSession(session)),
  );
}

export function getAllSessions() {
  if (!canUseStorage()) {
    return [] as StudentSession[];
  }

  const rawSessions = window.localStorage.getItem(HONOR_AI_SESSIONS_KEY);
  return rawSessions
    ? (JSON.parse(rawSessions) as StudentSession[]).map(normalizeSession)
    : [];
}

export function upsertSessionRecord(session: StudentSession) {
  if (!canUseStorage()) {
    return;
  }

  const sessions = getAllSessions();
  const existingIndex = sessions.findIndex(
    (entry) =>
      entry.name === session.name &&
      entry.topic === session.topic &&
      entry.startedAt === session.startedAt,
  );

  if (existingIndex >= 0) {
    sessions[existingIndex] = normalizeSession(session);
  } else {
    sessions.unshift(normalizeSession(session));
  }

  window.localStorage.setItem(HONOR_AI_SESSIONS_KEY, JSON.stringify(sessions));
}
