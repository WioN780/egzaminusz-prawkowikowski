import { NextResponse } from "next/server";
import { spawn } from "child_process";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { track } from "@/lib/events";

// The tutor runs on a locally installed agent CLI (Claude Code by default) —
// no API keys. Any CLI that reads a prompt on stdin and prints to stdout works.
const CLI = process.env.AI_CLI ?? "claude -p";

function runCli(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(CLI, { shell: true, windowsHide: true });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("AI przekroczyło limit czasu."));
    }, 180_000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && out.trim()) resolve(out.trim());
      else reject(new Error(err.slice(0, 300) || `CLI zakończyło się kodem ${code}`));
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { questionId } = await req.json().catch(() => ({}));
  if (!Number.isInteger(questionId))
    return NextResponse.json({ error: "bad request" }, { status: 400 });

  const cached = await prisma.aiExplanation.findUnique({ where: { questionId } });
  if (cached) return NextResponse.json({ content: cached.content });

  const q = await prisma.question.findUnique({ where: { id: questionId } });
  if (!q) return NextResponse.json({ error: "not found" }, { status: 404 });

  const answers =
    q.scope === "specialist"
      ? `Odpowiedzi:\nA. ${q.answerA}\nB. ${q.answerB}\nC. ${q.answerC}`
      : "Odpowiedzi: TAK / NIE";
  const correctLabel = q.correct === "T" ? "TAK" : q.correct === "N" ? "NIE" : q.correct;
  const prompt = `Jesteś doświadczonym polskim instruktorem nauki jazdy. Kursant przygotowuje się do egzaminu teoretycznego na prawo jazdy i prosi o wyjaśnienie pytania egzaminacyjnego.

Pytanie: ${q.text}
${answers}
Poprawna odpowiedź: ${correctLabel}
Oficjalne wyjaśnienie: ${q.explanation}
${q.legalBasis ? `Podstawa prawna: ${q.legalBasis}` : ""}

Opierając się na oficjalnym wyjaśnieniu i przepisach, wyjaśnij po polsku (maks. 150 słów):
1) dlaczego ta odpowiedź jest poprawna,
2) jak to łatwo zapamiętać (mnemonik lub intuicja),
3) jaki błąd kursanci najczęściej tu popełniają.
Pisz zwykłym tekstem, bez nagłówków markdown, bezpośrednio do kursanta.`;

  try {
    const content = await runCli(prompt);
    await prisma.aiExplanation.upsert({
      where: { questionId },
      create: { questionId, content, model: CLI },
      update: {},
    });
    track("ai.explained", { questionId }, user.id);
    return NextResponse.json({ content });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          "Korepetytor AI jest niedostępny. Upewnij się, że na serwerze zainstalowane jest Claude Code (lub ustaw AI_CLI). " +
          `Szczegóły: ${e instanceof Error ? e.message : "nieznany błąd"}`,
      },
      { status: 503 }
    );
  }
}
