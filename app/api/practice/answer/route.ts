import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { bumpQuestionStat } from "@/lib/exam";
import { track } from "@/lib/events";

const VALID = new Set(["T", "N", "A", "B", "C"]);

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const { questionId, given, timeMs, mode } = body;
  if (!Number.isInteger(questionId) || !VALID.has(given))
    return NextResponse.json({ error: "bad request" }, { status: 400 });

  const q = await prisma.question.findUnique({ where: { id: questionId } });
  if (!q) return NextResponse.json({ error: "not found" }, { status: 404 });

  const isCorrect = given === q.correct;
  await prisma.practiceAnswer.create({
    data: {
      userId: user.id,
      questionId,
      given,
      isCorrect,
      timeMs: Number.isFinite(timeMs) ? Math.round(timeMs) : null,
      mode: mode === "review" ? "review" : "practice",
    },
  });
  await bumpQuestionStat(user.id, questionId, isCorrect);
  track("practice.answered", { questionId, given, isCorrect, mode }, user.id);

  return NextResponse.json({
    correct: isCorrect,
    correctAnswer: q.correct,
    explanation: q.explanation,
    legalBasis: q.legalBasis,
  });
}
