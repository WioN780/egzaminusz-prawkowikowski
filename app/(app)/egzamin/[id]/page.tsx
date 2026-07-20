import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PASS_SCORE } from "@/lib/exam";
import ExamRunner from "@/components/ExamRunner";
import AiExplain from "@/components/AiExplain";
import QuestionMedia from "@/components/QuestionMedia";
import { topicLabel, answerLabel } from "@/lib/topics";

export const metadata = { title: "Egzamin próbny" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const attempt = await prisma.examAttempt.findUnique({
    where: { id },
    include: {
      answers: { include: { question: true }, orderBy: { position: "asc" } },
    },
  });
  if (!attempt || attempt.userId !== user.id) notFound();

  if (attempt.status === "in_progress") return <ExamRunner attemptId={attempt.id} />;
  if (attempt.status === "abandoned") {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-lg font-semibold">Egzamin przerwany</p>
        <p className="mt-2 text-sm text-slate-500">To podejście zostało porzucone i nie ma wyniku.</p>
        <Link href="/egzamin" className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
          Nowy egzamin
        </Link>
      </div>
    );
  }

  const passed = attempt.status === "passed";
  const basic = attempt.answers.filter((a) => a.question.scope === "basic");
  const specialist = attempt.answers.filter((a) => a.question.scope === "specialist");
  const wrong = attempt.answers.filter((a) => !a.isCorrect);
  const durationMin = attempt.finishedAt
    ? Math.round((attempt.finishedAt.getTime() - attempt.startedAt.getTime()) / 60000)
    : null;

  return (
    <div className="mx-auto max-w-3xl">
      {/* result banner — real WORD wording */}
      <div
        className={`rounded-2xl border p-6 text-center sm:p-8 ${
          passed ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"
        }`}
      >
        <p className={`text-sm font-semibold uppercase tracking-wide ${passed ? "text-emerald-600" : "text-red-600"}`}>
          Egzamin teoretyczny — kategoria {attempt.category}
        </p>
        <h1 className={`mt-2 text-3xl font-black sm:text-4xl ${passed ? "text-emerald-700" : "text-red-700"}`}>
          {passed ? "WYNIK POZYTYWNY" : "WYNIK NEGATYWNY"}
        </h1>
        <p className="mt-3 text-5xl font-black tabular-nums text-slate-900">
          {attempt.score}
          <span className="text-2xl font-bold text-slate-400">/{attempt.maxScore}</span>
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Próg zdawalności: {PASS_SCORE} pkt
          {durationMin !== null && <> · czas: {durationMin} min</>}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-medium">
          <span className="rounded-full bg-white px-3 py-1 text-slate-600 shadow-sm">
            Podstawowe: {basic.reduce((s, a) => s + a.points, 0)}/46 pkt
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-slate-600 shadow-sm">
            Specjalistyczne: {specialist.reduce((s, a) => s + a.points, 0)}/28 pkt
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-slate-600 shadow-sm">
            Błędy: {wrong.length}
          </span>
        </div>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/egzamin" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Jeszcze raz
          </Link>
          <Link href="/panel" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
            Statystyki
          </Link>
        </div>
      </div>

      <h2 className="mt-10 text-lg font-bold">Przegląd odpowiedzi</h2>
      <p className="text-sm text-slate-500">
        Każde pytanie z wyjaśnieniem — to tu dzieje się nauka.
      </p>
      <div className="mt-4 space-y-4">
        {attempt.answers.map((a) => {
          const q = a.question;
          return (
            <div
              key={a.id}
              className={`rounded-xl border bg-white p-4 sm:p-5 ${
                a.isCorrect ? "border-slate-200" : "border-red-200"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${a.isCorrect ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                  {a.isCorrect ? `+${a.points} pkt` : "0 pkt"}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                  {q.scope === "basic" ? "podstawowe" : "specjalistyczne"} · {q.points} pkt
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                  {topicLabel(q.topic)}
                </span>
                <span className="ml-auto text-slate-400">#{a.position + 1}</span>
              </div>
              <QuestionMedia mediaUrl={q.mediaUrl} mediaType={q.mediaType} allowReplay={true} className="mt-3 max-h-[300px] w-full object-contain rounded-xl" />
              <p className="mt-3 font-medium text-slate-900">{q.text}</p>
              {q.scope === "specialist" && (
                <ul className="mt-2 space-y-1 text-sm text-slate-600">
                  {(["A", "B", "C"] as const).map((v) => (
                    <li key={v} className={v === q.correct ? "font-semibold text-emerald-700" : ""}>
                      {v}. {q[`answer${v}`]}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-sm">
                <span className={a.isCorrect ? "text-emerald-700" : "text-red-600"}>
                  Twoja odpowiedź: <strong>{answerLabel(a.given)}</strong>
                </span>
                {!a.isCorrect && (
                  <span className="ml-3 text-emerald-700">
                    Poprawna: <strong>{answerLabel(q.correct)}</strong>
                  </span>
                )}
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">
                {q.explanation}
                {q.legalBasis && <span className="mt-1 block text-xs text-slate-400">{q.legalBasis}</span>}
              </p>
              <AiExplain questionId={q.id} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
