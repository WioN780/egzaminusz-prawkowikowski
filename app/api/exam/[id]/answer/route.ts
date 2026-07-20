import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { submitAnswer } from "@/lib/exam";

const VALID = new Set(["T", "N", "A", "B", "C"]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const given = VALID.has(body.given) ? (body.given as string) : null;
  const timeMs = Number.isFinite(body.timeMs) ? Math.max(0, Math.round(body.timeMs)) : 0;

  try {
    const attempt = await submitAnswer(id, user.id, given, timeMs);
    return NextResponse.json({ status: attempt.status });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    return NextResponse.json({ error: msg }, { status: msg === "FORBIDDEN" ? 403 : 400 });
  }
}
