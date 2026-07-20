import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { topicLabel } from "@/lib/topics";

export const metadata = { title: "Nauka" };

export default async function PracticeHub() {
  const user = await requireUser();
  const [topics, stats] = await Promise.all([
    prisma.question.groupBy({
      by: ["topic", "scope"],
      where: { active: true, categories: { contains: "B" } },
      _count: true,
    }),
    prisma.userQuestionStat.findMany({
      where: { userId: user.id },
      include: { question: { select: { topic: true } } },
    }),
  ]);

  const acc = new Map<string, { seen: number; correct: number }>();
  for (const s of stats) {
    const t = s.question.topic;
    const a = acc.get(t) ?? { seen: 0, correct: 0 };
    a.seen += s.seenCount;
    a.correct += s.correctCount;
    acc.set(t, a);
  }

  const byTopic = new Map<string, { count: number; scope: string }>();
  for (const t of topics) {
    const cur = byTopic.get(t.topic);
    byTopic.set(t.topic, { count: (cur?.count ?? 0) + t._count, scope: cur ? "mixed" : t.scope });
  }
  const topicList = [...byTopic.entries()].sort((a, b) =>
    topicLabel(a[0]).localeCompare(topicLabel(b[0]), "pl")
  );

  return (
    <div>
      <h1 className="text-2xl font-bold">Nauka</h1>
      <p className="mt-1 text-slate-500">Ćwicz bez presji czasu, z natychmiastowym wyjaśnieniem każdej odpowiedzi.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/nauka/sesja"
          className="group rounded-2xl bg-brand-600 p-5 text-white shadow-sm transition-colors hover:bg-brand-700 sm:col-span-3 lg:col-span-1"
        >
          <p className="text-lg font-bold">⚡ Inteligentny trening</p>
          <p className="mt-1 text-sm text-brand-100">
            Algorytm dobiera pytania: najpierw te, których nie widziałeś, potem te, w których się mylisz.
          </p>
          <p className="mt-3 text-sm font-semibold underline-offset-2 group-hover:underline">Rozpocznij →</p>
        </Link>
        <Link href="/nauka/sesja?scope=basic" className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300">
          <p className="font-bold">Część podstawowa</p>
          <p className="mt-1 text-sm text-slate-500">Pytania TAK/NIE wspólne dla wszystkich kategorii.</p>
        </Link>
        <Link href="/nauka/sesja?scope=specialist" className="rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300">
          <p className="font-bold">Część specjalistyczna</p>
          <p className="mt-1 text-sm text-slate-500">Pytania A/B/C dla kategorii B.</p>
        </Link>
      </div>

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-slate-400">Tematy</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {topicList.map(([topic, info]) => {
          const a = acc.get(topic);
          const pct = a && a.seen > 0 ? Math.round((a.correct / a.seen) * 100) : null;
          return (
            <Link
              key={topic}
              href={`/nauka/sesja?topic=${topic}`}
              className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-brand-300"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-slate-900">{topicLabel(topic)}</p>
                {pct !== null && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                      pct >= 90 ? "bg-emerald-50 text-emerald-700" : pct >= 70 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"
                    }`}
                  >
                    {pct}%
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {info.count} pytań{pct === null && " · jeszcze nie ćwiczone"}
              </p>
              {pct !== null && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${pct >= 90 ? "bg-emerald-500" : pct >= 70 ? "bg-amber-500" : "bg-red-500"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
