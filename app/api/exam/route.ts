import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { startExam } from "@/lib/exam";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { category = "B" } = await req.json().catch(() => ({}));

  // Abandon any dangling attempt instead of letting two run at once.
  await prisma.examAttempt.updateMany({
    where: { userId: user.id, status: "in_progress" },
    data: { status: "abandoned", finishedAt: new Date() },
  });

  try {
    const attempt = await startExam(user.id, category);
    return NextResponse.json({ id: attempt.id });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "start failed" },
      { status: 400 }
    );
  }
}
