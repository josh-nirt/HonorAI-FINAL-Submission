import { StudentSession } from "./storage";

function createDemoSession(
  name: string,
  topic: string,
  courseName: string,
  retentionScore: number,
  dateOffsetDays: number,
  insights: Partial<StudentSession["insights"]>,
): StudentSession {
  const updatedAt = new Date(
    Date.now() - dateOffsetDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  return {
    name,
    topic,
    courseName,
    assignmentType: "Practice session",
    supportPreference: "real-world",
    personalContext: "",
    retentionScore,
    startedAt: updatedAt,
    updatedAt,
    baselineCheck: {
      whatTheyKnow: "core definitions",
      confusionPoint: topic,
      confidenceLevel: retentionScore > 70 ? "medium" : "low",
      completedAt: updatedAt,
    },
    messages: [],
    retentionHistory: [
      {
        timestamp: updatedAt,
        score: Math.max(retentionScore - 18, 18),
        label: "Started",
      },
      {
        timestamp: updatedAt,
        score: retentionScore,
        label: "Current",
      },
    ],
    insights: {
      directAnswerRequests: 0,
      substantiveResponses: 2,
      reflectiveResponses: 2,
      supportActionsUsed: ["baseline-check", "chat-message"],
      identifiedStrugglePoints: [topic],
      recommendedNextAction: "Assign one short practice check tied to the struggle point.",
      integrityStatus: "good-faith",
      integritySummary:
        "The student is using the coaching flow in good faith and showing reflective engagement.",
      draftQuestionForProfessor: "",
      practiceQuiz: [],
      ...insights,
    },
  };
}

export const DEMO_SESSIONS: StudentSession[] = [
  createDemoSession(
    "Jordan Lee",
    "Price Floors",
    "ECON 2000",
    82,
    0,
    {
      identifiedStrugglePoints: ["price floors", "market equilibrium"],
    },
  ),
  createDemoSession(
    "Marcus T.",
    "Supply & Demand",
    "ECON 2000",
    58,
    0,
    {
      directAnswerRequests: 1,
      integrityStatus: "redirected",
      integritySummary:
        "The student initially asked for a shortcut, then shifted back into guided learning after redirection.",
      identifiedStrugglePoints: ["supply vs. demand shifts", "seller-side effects"],
    },
  ),
  createDemoSession(
    "Aisha R.",
    "Marginal Utility",
    "ECON 2000",
    41,
    1,
    {
      directAnswerRequests: 2,
      integrityStatus: "watch",
      integritySummary:
        "The student is still struggling to stay in the coaching flow and may need direct professor outreach.",
      identifiedStrugglePoints: ["marginal utility", "consumer choice"],
      recommendedNextAction:
        "Message the student and suggest a quick intervention before the next assignment.",
    },
  ),
  createDemoSession(
    "Devon K.",
    "Opportunity Cost",
    "ECON 2000",
    78,
    1,
    {
      identifiedStrugglePoints: ["opportunity cost", "trade-offs"],
    },
  ),
  createDemoSession(
    "Priya S.",
    "Elasticity",
    "ECON 2000",
    73,
    0,
    {
      identifiedStrugglePoints: ["price elasticity", "inelastic demand"],
    },
  ),
  createDemoSession(
    "Mateo C.",
    "Market Equilibrium",
    "ECON 2000",
    67,
    0,
    {
      directAnswerRequests: 1,
      integrityStatus: "redirected",
      integritySummary:
        "The student needed a redirect at first, then returned to guided work with solid follow-through.",
      identifiedStrugglePoints: ["market equilibrium", "surplus vs. shortage"],
    },
  ),
  createDemoSession(
    "Nina P.",
    "Consumer Choice",
    "ECON 2000",
    86,
    0,
    {
      identifiedStrugglePoints: ["budget constraints", "preference shifts"],
    },
  ),
  createDemoSession(
    "Ethan W.",
    "Comparative Advantage",
    "ECON 2000",
    76,
    1,
    {
      identifiedStrugglePoints: ["comparative advantage", "specialization"],
    },
  ),
  createDemoSession(
    "Sofia M.",
    "Demand Curves",
    "ECON 2000",
    62,
    0,
    {
      identifiedStrugglePoints: ["demand curves", "curve movement vs shift"],
    },
  ),
  createDemoSession(
    "Liam B.",
    "Scarcity",
    "ECON 2000",
    47,
    1,
    {
      directAnswerRequests: 1,
      integrityStatus: "watch",
      integritySummary:
        "The student is still struggling to stay in the guided flow and may need instructor follow-up.",
      identifiedStrugglePoints: ["scarcity", "trade-offs"],
      recommendedNextAction:
        "Check in with the student and reinforce the first concept before moving forward.",
    },
  ),
];
