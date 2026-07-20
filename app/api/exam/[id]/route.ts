import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { orderOf, BASIC_COUNT, SPECIALIST_COUNT } from "@/lib/exam";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const attempt = await prisma.examAttempt.findUnique({ where: { id } });
  if (!attempt || attempt.userId !== user.id)
    return NextResponse.json({ error: "not found" }, { status: 404 });

  if (attempt.status !== "in_progress")
    return NextResponse.json({ status: attempt.status, score: attempt.score, maxScore: attempt.maxScore });

  const order = orderOf(attempt);
  const q = await prisma.question.findUniqueOrThrow({ where: { id: order[attempt.currentIndex] } });
  return NextResponse.json({
    status: attempt.status,
    currentIndex: attempt.currentIndex,
    total: order.length,
    basicCount: BASIC_COUNT,
    specialistCount: SPECIALIST_COUNT,
    deadline: attempt.phaseDeadline,
    endsAt: attempt.endsAt,
    serverNow: new Date().toISOString(),
    question: {
      scope: q.scope,
      points: q.points,
      text: q.text,
      answerA: q.answerA,
      answerB: q.answerB,
      answerC: q.answerC,
      mediaUrl: q.mediaUrl,
      mediaType: q.mediaType,
    },
  });
}
