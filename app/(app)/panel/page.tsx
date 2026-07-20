import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/analytics";
import { topicLabel } from "@/lib/topics";
import ScoreChart from "@/components/ScoreChart";

export const metadata = { title: "Panel" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const d = await getDashboardData(user.id);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Cześć, {user.name}!</h1>
          <p className="mt-1 text-slate-500">Twój postęp w przygotowaniach do egzaminu.</p>
        </div>
        {d.streak > 0 && (
          <span className="rounded-full bg-orange-50 px-3 py-1.5 text-sm font-semibold text-orange-600">
            🔥 {d.streak} {d.streak === 1 ? "dzień" : "dni"} nauki z rzędu
          </span>
        )}
      </div>

      {!d.hasActivity ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8">
          <h2 className="text-lg font-bold">Zacznij tutaj</h2>
          <p className="mt-1 text-sm text-slate-500">
            Trzy kroki do pierwszych statystyk:
          </p>
          <ol className="mt-4 space-y-3">
            {[
              ["Zrób pierwszy egzamin próbny", "Poznasz format i zobaczysz, na czym stoisz.", "/egzamin", "Rozpocznij egzamin"],
              ["Przećwicz słabe tematy", "Inteligentny trening dobierze pytania za Ciebie.", "/nauka", "Przejdź do nauki"],
              ["Wracaj do błędów", "Pytania, w których się pomylisz, trafią do powtórek.", "/powtorki", "Zobacz powtórki"],
            ].map(([title, desc, href, cta], i) => (
              <li key={href} className="flex items-start gap-3 rounded-xl border border-slate-100 p-4">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-600">{i + 1}</span>
                <div className="flex-1">
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-slate-500">{desc}</p>
                </div>
                <Link href={href} className="shrink-0 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700">
                  {cta}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <>
          {/* stat tiles */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="col-span-2 rounded-2xl bg-slate-900 p-5 text-white lg:col-span-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Gotowość do egzaminu</p>
              <p className="mt-1 text-4xl font-black tabular-nums">
                {d.readiness}
                <span className="text-lg font-bold text-slate-400">%</span>
              </p>
              <p className="mt-1 text-xs text-slate-400">szacunek na podstawie wyników, pokrycia bazy i słabych tematów</p>
            </div>
            {[
              ["Zdawalność", d.passRate !== null ? `${d.passRate}%` : "—", "egzaminów próbnych"],
              ["Najlepszy wynik", d.bestScore !== null ? `${d.bestScore}/${d.maxScore}` : "—", `próg: ${d.passScore}`],
              ["Odpowiedzi", String(d.totalAnswered), "udzielonych łącznie"],
              ["Pokrycie bazy", `${d.coverage}%`, "pytań już widzianych"],
            ].map(([label, value, sub]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
                <p className="mt-1 text-3xl font-black tabular-nums text-slate-900">{value}</p>
                <p className="mt-1 text-xs text-slate-400">{sub}</p>
              </div>
            ))}
          </div>

          {/* score history */}
          {d.attempts.length > 0 && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-bold">Wyniki egzaminów próbnych</h2>
                <span className="text-xs text-slate-400">ostatnie {Math.min(12, d.attempts.length)} podejść</span>
              </div>
              <div className="mt-3">
                <ScoreChart attempts={d.attempts} passScore={d.passScore} maxScore={d.maxScore} />
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* topic accuracy */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold">Skuteczność wg tematów</h2>
              <p className="text-xs text-slate-400">od najsłabszych — kliknij, aby ćwiczyć</p>
              <div className="mt-4 space-y-3">
                {d.topics.slice(0, 8).map((t) => (
                  <Link key={t.topic} href={`/nauka/sesja?topic=${t.topic}`} className="group block">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium text-slate-700 group-hover:text-brand-600">{topicLabel(t.topic)}</span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        {t.pct}% <span className="text-slate-300">({t.correct}/{t.seen})</span>
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${t.pct}%` }} />
                    </div>
                  </Link>
                ))}
                {d.topics.length === 0 && <p className="text-sm text-slate-400">Odpowiedz na kilka pytań, aby zobaczyć rozbicie tematyczne.</p>}
              </div>
            </div>

            {/* weakest questions */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold">Twoje najtrudniejsze pytania</h2>
              <p className="text-xs text-slate-400">ostatnio błędne — czekają w powtórkach</p>
              <div className="mt-4 space-y-3">
                {d.weakest.map((w) => (
                  <div key={w.questionId} className="rounded-lg border border-red-100 bg-red-50/50 p-3">
                    <p className="text-sm font-medium text-slate-800">{w.text}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      poprawnie {w.correct} z {w.seen} podejść
                    </p>
                  </div>
                ))}
                {d.weakest.length === 0 ? (
                  <p className="text-sm text-slate-400">Brak zaległych błędów — tak trzymaj! 🎉</p>
                ) : (
                  <Link href="/powtorki" className="inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                    Przećwicz błędy →
                  </Link>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
