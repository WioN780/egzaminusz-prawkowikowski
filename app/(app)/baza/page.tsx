import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { topicLabel, answerLabel, TOPIC_LABELS } from "@/lib/topics";
import QuestionMedia from "@/components/QuestionMedia";

export const metadata = { title: "Baza pytań" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function QuestionBankPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; topic?: string; scope?: string; strona?: string }>;
}) {
  await requireUser();
  const { q = "", topic = "", scope = "", strona = "1" } = await searchParams;
  const page = Math.max(1, parseInt(strona) || 1);

  const where = {
    active: true,
    ...(q && { text: { contains: q } }),
    ...(topic && { topic }),
    ...(scope && { scope }),
  };
  const [total, questions] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      orderBy: { slug: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) =>
    `/baza?${new URLSearchParams({ ...(q && { q }), ...(topic && { topic }), ...(scope && { scope }), strona: String(p) })}`;

  return (
    <div>
      <h1 className="text-2xl font-bold">Baza pytań</h1>
      <p className="mt-1 text-slate-500">
        {total} pytań w bazie. Przeglądaj, filtruj i sprawdzaj wyjaśnienia.
      </p>

      <form className="mt-5 flex flex-wrap gap-2" action="/baza">
        <input
          name="q"
          defaultValue={q}
          placeholder="Szukaj w treści pytania…"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
        />
        <select name="topic" defaultValue={topic} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Wszystkie tematy</option>
          {Object.entries(TOPIC_LABELS).map(([slug, label]) => (
            <option key={slug} value={slug}>{label}</option>
          ))}
        </select>
        <select name="scope" defaultValue={scope} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Obie części</option>
          <option value="basic">Podstawowe</option>
          <option value="specialist">Specjalistyczne</option>
        </select>
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Filtruj
        </button>
      </form>

      <div className="mt-5 space-y-3">
        {questions.map((question) => (
          <details key={question.id} className="group rounded-xl border border-slate-200 bg-white">
            <summary className="cursor-pointer list-none p-4">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{topicLabel(question.topic)}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                  {question.scope === "basic" ? "TAK/NIE" : "A/B/C"} · {question.points} pkt
                </span>
                <span className="ml-auto text-slate-300 transition-transform group-open:rotate-90">›</span>
              </div>
              <p className="mt-2 font-medium text-slate-900">{question.text}</p>
            </summary>
            <div className="border-t border-slate-100 p-4 text-sm">
              <QuestionMedia mediaUrl={question.mediaUrl} mediaType={question.mediaType} allowReplay={true} className="mb-4 max-h-[300px] w-full object-contain rounded-xl" />
              {question.scope === "specialist" && (
                <ul className="mb-3 space-y-1 text-slate-600">
                  {(["A", "B", "C"] as const).map((v) => (
                    <li key={v} className={v === question.correct ? "font-semibold text-emerald-700" : ""}>
                      {v}. {question[`answer${v}`]}
                    </li>
                  ))}
                </ul>
              )}
              <p className="font-semibold text-emerald-700">
                Poprawna odpowiedź: {answerLabel(question.correct)}
              </p>
              <p className="mt-2 rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-600">
                {question.explanation}
                {question.legalBasis && <span className="mt-1 block text-xs text-slate-400">{question.legalBasis}</span>}
              </p>
            </div>
          </details>
        ))}
        {questions.length === 0 && (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
            Brak pytań spełniających kryteria.
          </p>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50">← Poprzednia</Link>}
          <span className="text-slate-500">Strona {page} z {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50">Następna →</Link>}
        </div>
      )}
    </div>
  );
}
