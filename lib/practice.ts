import { randomInt } from "crypto";
import { prisma } from "./db";

export type PracticeQuestion = {
  id: number;
  scope: string;
  points: number;
  topic: string;
  text: string;
  answerA: string | null;
  answerB: string | null;
  answerC: string | null;
  mediaUrl: string | null;
  mediaType: string | null;
  categories: string;
};

const PUBLIC_SELECT = {
  id: true,
  scope: true,
  points: true,
  topic: true,
  text: true,
  answerA: true,
  answerB: true,
  answerC: true,
  mediaUrl: true,
  mediaType: true,
  categories: true,
} as const;

// Smart selection: unseen questions first, then the weakest (broken streaks,
// recent mistakes), then least-recently seen. Random tiebreak keeps sessions fresh.
export async function selectPracticeQuestions(
  userId: string,
  opts: { topic?: string; scope?: string; count?: number } = {}
): Promise<PracticeQuestion[]> {
  const { topic, scope, count = 15 } = opts;
  const stats = await prisma.userQuestionStat.findMany({ where: { userId } });
  const byId = new Map(stats.map((s) => [s.questionId, s]));

  const rawQuestions = await prisma.question.findMany({
    where: { active: true, categories: { contains: "B" }, ...(topic && { topic }), ...(scope && { scope }) },
    select: PUBLIC_SELECT,
  });

  const questions = rawQuestions.filter((q) =>
    q.categories.split(",").map((c) => c.trim().toUpperCase()).includes("B")
  );

  const scored = questions.map((q) => {
    const s = byId.get(q.id);
    let priority: number;
    if (!s) priority = 0; // unseen — highest priority
    else if (s.lastCorrect === false) priority = 1; // recently wrong
    else priority = 2 + Math.min(s.streak, 5); // mastered drifts to the back
    const rnd = randomInt(0, 10000) / 10000;
    return { q, key: priority + rnd * 0.9 };
  });

  scored.sort((a, b) => a.key - b.key);
  return scored.slice(0, count).map((s) => s.q);
}

// Mistakes queue: everything whose latest answer was wrong.
export async function selectMistakes(userId: string, count = 30): Promise<PracticeQuestion[]> {
  const stats = await prisma.userQuestionStat.findMany({
    where: { userId, lastCorrect: false },
    orderBy: { lastSeenAt: "asc" },
    take: count,
  });

  if (stats.length === 0) return [];

  const statIds = stats.map((s) => s.questionId);
  const questions = await prisma.question.findMany({
    where: { id: { in: statIds }, active: true },
    select: PUBLIC_SELECT,
  });

  const questionMap = new Map(questions.map((q) => [q.id, q]));
  const ordered: PracticeQuestion[] = [];
  for (const id of statIds) {
    const q = questionMap.get(id);
    if (q) ordered.push(q);
  }
  return ordered;
}
