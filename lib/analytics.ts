import { prisma } from "./db";
import { PASS_SCORE, MAX_SCORE } from "./exam";

export type TopicAccuracy = { topic: string; seen: number; correct: number; pct: number };

export async function getDashboardData(userId: string) {
  const [attempts, stats, bankSize, practiceCount] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { userId, status: { in: ["passed", "failed"] } },
      orderBy: { startedAt: "asc" },
    }),
    prisma.userQuestionStat.findMany({
      where: { userId },
      include: { question: { select: { topic: true, text: true } } },
    }),
    prisma.question.count({ where: { active: true } }),
    prisma.practiceAnswer.count({ where: { userId } }),
  ]);

  // per-topic accuracy
  const topicMap = new Map<string, { seen: number; correct: number }>();
  for (const s of stats) {
    const t = topicMap.get(s.question.topic) ?? { seen: 0, correct: 0 };
    t.seen += s.seenCount;
    t.correct += s.correctCount;
    topicMap.set(s.question.topic, t);
  }
  const topics: TopicAccuracy[] = [...topicMap.entries()]
    .map(([topic, t]) => ({ topic, ...t, pct: Math.round((t.correct / t.seen) * 100) }))
    .sort((a, b) => a.pct - b.pct);

  // weakest questions: currently-wrong ones the user keeps seeing
  const weakest = stats
    .filter((s) => s.lastCorrect === false)
    .sort((a, b) => b.seenCount - a.seenCount)
    .slice(0, 5)
    .map((s) => ({
      questionId: s.questionId,
      text: s.question.text,
      seen: s.seenCount,
      correct: s.correctCount,
    }));

  // study streak: consecutive calendar days (back from today) with activity
  const recent = await prisma.event.findMany({
    where: { userId, createdAt: { gte: new Date(Date.now() - 90 * 86400e3) } },
    select: { createdAt: true },
  });
  const days = new Set(recent.map((e) => e.createdAt.toISOString().slice(0, 10)));
  let streak = 0;
  for (let d = new Date(); days.has(d.toISOString().slice(0, 10)); d.setDate(d.getDate() - 1)) streak++;

  // Readiness 0–100: recent exam performance (50%) + bank coverage (25%)
  // + weak-topic floor (25%). Heuristic, explained to the user as an estimate.
  const recentAttempts = attempts.slice(-3);
  const examPart =
    recentAttempts.length > 0
      ? recentAttempts.reduce((s, a) => s + a.score / MAX_SCORE, 0) / recentAttempts.length
      : 0;
  const coverage = bankSize > 0 ? Math.min(1, stats.length / bankSize) : 0;
  const topicFloor =
    topics.length > 0 ? topics.reduce((s, t) => s + t.pct, 0) / topics.length / 100 : 0;
  const readiness = Math.round(100 * (0.5 * examPart + 0.25 * coverage + 0.25 * topicFloor));

  const passCount = attempts.filter((a) => a.status === "passed").length;

  return {
    attempts,
    topics,
    weakest,
    streak,
    readiness,
    coverage: Math.round(coverage * 100),
    passRate: attempts.length > 0 ? Math.round((passCount / attempts.length) * 100) : null,
    bestScore: attempts.length > 0 ? Math.max(...attempts.map((a) => a.score)) : null,
    totalAnswered: practiceCount + attempts.length * 32,
    hasActivity: stats.length > 0 || attempts.length > 0,
    passScore: PASS_SCORE,
    maxScore: MAX_SCORE,
  };
}
