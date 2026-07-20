import { randomInt } from "crypto";
import { prisma } from "./db";
import { track } from "./events";

// Real WORD exam parameters — do not change without changing the law.
export const EXAM_TOTAL_MS = 25 * 60 * 1000;
export const BASIC_MS = 35_000; // 20 s familiarization + 15 s answer
export const SPECIALIST_MS = 50_000;
export const GRACE_MS = 3_000; // network grace on top of server deadlines
export const MAX_SCORE = 74;
export const PASS_SCORE = 68;
export const BASIC_COUNT = 20;
export const SPECIALIST_COUNT = 12;
// points -> how many questions of that weight are drawn
export const BASIC_DIST: Record<number, number> = { 3: 10, 2: 6, 1: 4 };
export const SPECIALIST_DIST: Record<number, number> = { 3: 6, 2: 4, 1: 2 };

function sample<T>(arr: T[], n: number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

async function drawBucket(scope: string, category: string, points: number, count: number) {
  const rows = await prisma.question.findMany({
    where: { scope, points, active: true, categories: { contains: category } },
    select: { id: true, categories: true },
  });
  const catUpper = category.toUpperCase();
  const exact = rows.filter((r) =>
    r.categories.split(",").map((c) => c.trim().toUpperCase()).includes(catUpper)
  );
  if (exact.length < count) {
    throw new Error(
      `Question bank too small: need ${count} ${scope}/${points}pt questions for category ${category}, have ${exact.length}`
    );
  }
  return sample(exact.map((r) => r.id), count);
}

// Draws 32 questions matching the official distribution: basic part first
// (shuffled within part), then specialist part — exactly like the real exam.
export async function drawExam(category: string): Promise<number[]> {
  const basic: number[] = [];
  for (const [pts, count] of Object.entries(BASIC_DIST)) {
    basic.push(...(await drawBucket("basic", category, Number(pts), count)));
  }
  const specialist: number[] = [];
  for (const [pts, count] of Object.entries(SPECIALIST_DIST)) {
    specialist.push(...(await drawBucket("specialist", category, Number(pts), count)));
  }
  return [...sample(basic, basic.length), ...sample(specialist, specialist.length)];
}

export function questionTimeMs(scope: string) {
  return scope === "basic" ? BASIC_MS : SPECIALIST_MS;
}

export async function startExam(userId: string, category: string) {
  const order = await drawExam(category);
  const first = await prisma.question.findUniqueOrThrow({ where: { id: order[0] } });
  const now = Date.now();
  const attempt = await prisma.examAttempt.create({
    data: {
      userId,
      category,
      questionOrder: JSON.stringify(order),
      endsAt: new Date(now + EXAM_TOTAL_MS),
      phaseDeadline: new Date(now + questionTimeMs(first.scope)),
    },
  });
  track("exam.started", { attemptId: attempt.id, category }, userId);
  return attempt;
}

type AttemptWithOrder = NonNullable<Awaited<ReturnType<typeof prisma.examAttempt.findUnique>>>;

export function orderOf(attempt: AttemptWithOrder): number[] {
  return JSON.parse(attempt.questionOrder);
}

async function recordAnswer(
  attempt: AttemptWithOrder,
  questionId: number,
  given: string | null,
  timeMs: number
) {
  const question = await prisma.question.findUniqueOrThrow({ where: { id: questionId } });
  const isCorrect = given !== null && given === question.correct;
  const points = isCorrect ? question.points : 0;
  await prisma.attemptAnswer.create({
    data: {
      attemptId: attempt.id,
      questionId,
      position: attempt.currentIndex,
      given,
      isCorrect,
      points,
      timeMs,
    },
  });
  await bumpQuestionStat(attempt.userId, questionId, isCorrect);
  track(
    "exam.question.answered",
    { attemptId: attempt.id, questionId, given, isCorrect, points, timeMs },
    attempt.userId
  );
  return points;
}

export async function bumpQuestionStat(userId: string, questionId: number, isCorrect: boolean) {
  const now = new Date();
  await prisma.userQuestionStat.upsert({
    where: { userId_questionId: { userId, questionId } },
    create: {
      userId,
      questionId,
      seenCount: 1,
      correctCount: isCorrect ? 1 : 0,
      streak: isCorrect ? 1 : 0,
      lastCorrect: isCorrect,
      lastSeenAt: now,
    },
    update: {
      seenCount: { increment: 1 },
      correctCount: isCorrect ? { increment: 1 } : undefined,
      streak: isCorrect ? { increment: 1 } : 0,
      lastCorrect: isCorrect,
      lastSeenAt: now,
    },
  });
}

async function finishExam(attemptId: string) {
  const answers = await prisma.attemptAnswer.findMany({ where: { attemptId } });
  const score = answers.reduce((s, a) => s + a.points, 0);
  const status = score >= PASS_SCORE ? "passed" : "failed";
  const attempt = await prisma.examAttempt.update({
    where: { id: attemptId },
    data: { status, score, finishedAt: new Date(), phaseDeadline: null },
  });
  track("exam.finished", { attemptId, score, status }, attempt.userId);
  return attempt;
}

// Advance server state: record the given answer for the current question (or
// null on timeout), cascade through any questions whose deadline already
// passed while the client was away, and finish when done or out of time.
export async function submitAnswer(
  attemptId: string,
  userId: string,
  given: string | null,
  timeMs: number
) {
  let attempt = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attemptId } });
  if (attempt.userId !== userId) throw new Error("FORBIDDEN");
  if (attempt.status !== "in_progress") return attempt;

  const order = orderOf(attempt);
  const now = Date.now();
  const deadline = attempt.phaseDeadline!.getTime();
  const globalOver = now > attempt.endsAt.getTime() + GRACE_MS;
  const late = now > deadline + GRACE_MS;
  // A late or post-exam submission counts as no answer — like the real exam.
  const effective = late || globalOver ? null : given;

  await recordAnswer(attempt, order[attempt.currentIndex], effective, timeMs);
  let index = attempt.currentIndex + 1;
  let nextDeadline = late ? deadline : now; // cascade from the missed deadline

  // Cascade: if the client vanished for a while, burn through expired questions.
  while (index < order.length) {
    const q = await prisma.question.findUniqueOrThrow({ where: { id: order[index] } });
    const dl = nextDeadline + questionTimeMs(q.scope);
    const expired = globalOver || (late && dl + GRACE_MS < now);
    if (!expired) {
      attempt = await prisma.examAttempt.update({
        where: { id: attemptId },
        data: { currentIndex: index, phaseDeadline: new Date(Math.max(dl, now + questionTimeMs(q.scope))) },
      });
      return attempt;
    }
    attempt = { ...attempt, currentIndex: index };
    await recordAnswer(attempt, order[index], null, 0);
    index++;
    nextDeadline = dl;
  }
  return finishExam(attemptId);
}
