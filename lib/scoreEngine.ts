export const RETENTION_SCORE_MIN = 0;
export const RETENTION_SCORE_MAX = 100;
export const RETENTION_SCORE_START = 50;

const DIRECT_ANSWER_PATTERNS = [
  "just tell me",
  "write it for me",
  "give me the answer",
  "just give me the answer",
  "do it for me",
  "answer it for me",
  "tell me the answer",
  "can you just",
];

const REFLECTION_PATTERNS = [
  "i think",
  "maybe",
  "because",
  "i guess",
  "it seems",
  "could it be",
  "from what i know",
];

export type MessageSignals = {
  nextScore: number;
  askedForDirectAnswer: boolean;
  wasSubstantive: boolean;
  wasReflective: boolean;
};

export function clampScore(score: number) {
  return Math.max(RETENTION_SCORE_MIN, Math.min(RETENTION_SCORE_MAX, score));
}

export function detectDirectAnswerAttempt(message: string) {
  const normalizedMessage = message.trim().toLowerCase();

  return DIRECT_ANSWER_PATTERNS.some((pattern) =>
    normalizedMessage.includes(pattern),
  );
}

export function detectReflectiveThinking(message: string) {
  const normalizedMessage = message.trim().toLowerCase();

  return REFLECTION_PATTERNS.some((pattern) =>
    normalizedMessage.includes(pattern),
  );
}

export function getWordCount(message: string) {
  return message.trim().split(/\s+/).filter(Boolean).length;
}

export function scoreStudentMessage(message: string, currentScore: number) {
  const normalizedMessage = message.trim().toLowerCase();
  const wordCount = getWordCount(normalizedMessage);
  const askedForDirectAnswer = detectDirectAnswerAttempt(normalizedMessage);
  const wasReflective = detectReflectiveThinking(normalizedMessage);

  let nextScore = currentScore;

  if (wordCount > 10) {
    nextScore += 10;
  }

  if (wasReflective) {
    nextScore += 4;
  }

  if (askedForDirectAnswer) {
    nextScore -= 5;
  }

  return clampScore(nextScore);
}

export function analyzeStudentMessage(
  message: string,
  currentScore: number,
): MessageSignals {
  const askedForDirectAnswer = detectDirectAnswerAttempt(message);
  const wasReflective = detectReflectiveThinking(message);
  const wasSubstantive = getWordCount(message) > 10;

  return {
    nextScore: scoreStudentMessage(message, currentScore),
    askedForDirectAnswer,
    wasSubstantive,
    wasReflective,
  };
}
