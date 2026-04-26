import {
  BaselineCheck,
  ConfidenceLevel,
  StudentSession,
  SupportPreference,
} from "./storage";

type TutorStage = "baseline" | "guided" | "direct-answer-attempt";

const DIRECT_ANSWER_PATTERNS = [
  "just tell me",
  "write it for me",
  "give me the answer",
  "just give me the answer",
  "do it for me",
  "answer it for me",
];

function getConfidenceLabel(level: ConfidenceLevel) {
  switch (level) {
    case "very-low":
      return "very shaky";
    case "low":
      return "a little unsure";
    case "medium":
      return "somewhat steady";
    case "high":
      return "fairly confident";
    default:
      return "still figuring it out";
  }
}

function getSupportPrompt(
  preference: SupportPreference,
  topic: string,
  personalContext: string,
) {
  const contextTail = personalContext
    ? ` Since ${personalContext.toLowerCase()} matters to you, let's connect it there.`
    : "";

  switch (preference) {
    case "step-by-step":
      return `We'll take ${topic} one small step at a time.${contextTail}`;
    case "real-world":
      return `We'll anchor ${topic} in a real-world situation you can picture.${contextTail}`;
    case "example-first":
      return `We'll start with a simple example and pull the concept out of it.${contextTail}`;
    default:
      return `We'll work through ${topic} together in a way that feels manageable.${contextTail}`;
  }
}

function getStage(message: string) {
  const normalized = message.trim().toLowerCase();

  if (DIRECT_ANSWER_PATTERNS.some((pattern) => normalized.includes(pattern))) {
    return "direct-answer-attempt" satisfies TutorStage;
  }

  return "guided" satisfies TutorStage;
}

export function buildWelcomeMessage(session: Pick<
  StudentSession,
  "topic" | "supportPreference" | "personalContext"
>) {
  return `I know ${session.topic} can feel like a lot right now, and you do not have to carry it alone. HonorAI will not do the work for you, but I will help you think it through in a way that protects your academic integrity. ${getSupportPrompt(session.supportPreference, session.topic, session.personalContext)}`;
}

export function buildTutorSystemPrompt(
  session: Pick<
    StudentSession,
    | "name"
    | "topic"
    | "courseName"
    | "assignmentType"
    | "supportPreference"
    | "personalContext"
    | "baselineCheck"
  >,
) {
  return `You are HonorAI, an empathetic peer-like learning coach inside a school's LMS.

Rules you must follow:
- Never give the direct answer, final solution, finished essay, or code.
- Validate the student's stress briefly.
- Explain that you will help them stay inside academic integrity.
- Ask one small guiding question at a time.
- Do not ask multiple questions in one reply.
- Keep responses concise, encouraging, and practical.
- Use real-life analogies when helpful, especially if they match the student's context.
- If the student asks for shortcuts, refuse gently and redirect into one manageable step.
- If the student asks about deadlines, materials, or what something covers, answer that course-context question directly, then return to coaching.
- Sound supportive and human, never robotic or policy-heavy.

Student context:
- Name: ${session.name}
- Topic: ${session.topic}
- Course: ${session.courseName || "Not provided"}
- Assignment: ${session.assignmentType || "Not provided"}
- Support preference: ${session.supportPreference}
- Personal context: ${session.personalContext || "None provided"}
- Baseline check: ${
    session.baselineCheck
      ? `Knows "${session.baselineCheck.whatTheyKnow}", confused by "${session.baselineCheck.confusionPoint}", confidence ${session.baselineCheck.confidenceLevel}.`
      : "Not completed yet."
  }`;
}

export function buildBaselineResponse(
  session: Pick<
    StudentSession,
    "topic" | "supportPreference" | "personalContext"
  >,
  baseline: BaselineCheck,
) {
  const confidenceLabel = getConfidenceLabel(baseline.confidenceLevel);
  const framing = getSupportPrompt(
    session.supportPreference,
    session.topic,
    session.personalContext,
  );

  return `Thanks for being honest. You already recognize "${baseline.whatTheyKnow}" and you feel ${confidenceLabel} about ${session.topic}. The part that feels hardest right now is "${baseline.confusionPoint}." ${framing} To begin, what is one small detail, definition, or example connected to "${baseline.whatTheyKnow}" that you can explain in your own words?`;
}

function buildGuidedQuestion(
  session: Pick<
    StudentSession,
    "topic" | "supportPreference" | "personalContext" | "baselineCheck"
  >,
  message: string,
) {
  const lowerMessage = message.toLowerCase();
  const baselineAnchor = session.baselineCheck?.whatTheyKnow || session.topic;
  const confusionPoint = session.baselineCheck?.confusionPoint || session.topic;

  if (session.topic.toLowerCase().includes("supply")) {
    if (lowerMessage.includes("seller") || lowerMessage.includes("price dropped")) {
      return "That is the right place to look. If the seller lowered the price, what do you think they were hoping buyers would do next?";
    }

    if (lowerMessage.includes("buyers") || lowerMessage.includes("people buy")) {
      return "Nice. Now shift to the other side for a second. What changes on the seller side when buyers respond strongly to a lower price?";
    }

    if (lowerMessage.includes("more") || lowerMessage.includes("less")) {
      return "You are close. Is that change happening because the price moved, or because one side of the market shifted on its own?";
    }
  }

  switch (session.supportPreference) {
    case "real-world":
      return `Nice progress. If ${confusionPoint} showed up in a real-life situation, what would it look like, and where do you think ${baselineAnchor} would fit into that picture?`;
    case "example-first":
      return `You are getting somewhere. Can you invent a tiny example related to ${session.topic} and point to the part of your example that best matches ${baselineAnchor}?`;
    default:
      if (lowerMessage.includes("because") || lowerMessage.split(/\s+/).length > 18) {
        return `That reasoning gives us something solid to build on. What is the very next step after that in the process or idea you are describing?`;
      }

      return `Good start. What is one missing step between "${baselineAnchor}" and the part that feels confusing about ${confusionPoint}?`;
  }
}

export function buildTutorReply(
  session: Pick<
    StudentSession,
    "name" | "topic" | "supportPreference" | "personalContext" | "baselineCheck"
  >,
  message: string,
) {
  const stage = getStage(message);

  if (stage === "direct-answer-attempt") {
    return `I get why you want the answer fast, especially when ${session.topic} feels stressful. I cannot give you the answer, but I can help you get there without crossing the line. Let us shrink it down. What part of ${session.topic} feels most stuck right now?`;
  }

  return buildGuidedQuestion(session, message);
}

export function buildSupportActionReply(
  action: "help-me-start" | "reframe" | "draft-professor-question",
  session: Pick<
    StudentSession,
    | "topic"
    | "courseName"
    | "supportPreference"
    | "personalContext"
    | "baselineCheck"
  >,
) {
  if (action === "help-me-start") {
    return `Totally fair. Let us lower the pressure and start tiny. What is one word, definition, or visual from ${session.topic} that feels at least a little familiar?`;
  }

  if (action === "reframe") {
    const lens = session.personalContext || "something from everyday life";

    return `Let us reframe ${session.topic} through ${lens}. If you had to explain it with that lens instead of textbook language, what part would carry over most clearly?`;
  }

  return `You can absolutely ask for help without sounding lost. What is the most specific part of ${session.topic} that still feels unclear?`;
}
