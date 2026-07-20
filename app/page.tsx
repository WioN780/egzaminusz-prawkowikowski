import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

const features = [
  ["Symulacja 1:1", "32 pytania, 25 minut, punktacja 74/68, bez powrotów — identycznie jak w WORD.", "🎯"],
  ["Inteligentny trening", "Algorytm podsuwa najpierw pytania nowe, potem te, w których się mylisz.", "⚡"],
  ["Powtórki błędów", "Każda pomyłka trafia do kolejki i znika dopiero, gdy odpowiesz poprawnie.", "🔁"],
  ["Statystyki i gotowość", "Wyniki w czasie, skuteczność wg tematów i szacunkowa gotowość do egzaminu.", "📈"],
  ["Korepetytor AI", "Nie rozumiesz odpowiedzi? AI wyjaśni ją na bazie oficjalnych materiałów.", "✨"],
  ["Za darmo", "Pełny dostęp bez opłat. Twoje postępy zapisują się na koncie.", "🆓"],
];

const examFacts = [
  ["32", "pytania: 20 podstawowych + 12 specjalistycznych"],
  ["25:00", "minut na cały egzamin"],
  ["68/74", "punktów, żeby zdać (91,9%)"],
  ["0", "możliwości powrotu do pytania"],
];

export default async function LandingPage() {
  if (await getUser()) redirect("/panel");

  return (
    <div>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <span className="flex items-center gap-2 font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-black text-white">eP</span>
          egzaminusz
        </span>
        <div className="flex items-center gap-2">
          <Link href="/logowanie" className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
            Zaloguj się
          </Link>
          <Link href="/rejestracja" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Załóż konto
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 text-center sm:pt-24">
        <p className="mx-auto w-fit rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          Testy na prawo jazdy — kategoria B
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
          Zdaj teorię za pierwszym razem.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-500">
          Darmowa, wiernie odwzorowana symulacja egzaminu teoretycznego — z inteligentnym treningiem,
          powtórkami błędów i statystykami, które mówią Ci dokładnie, nad czym pracować.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/rejestracja" className="rounded-xl bg-brand-600 px-6 py-3 font-semibold text-white shadow-sm hover:bg-brand-700">
            Zacznij za darmo
          </Link>
          <Link href="/logowanie" className="rounded-xl border border-slate-200 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50">
            Mam już konto
          </Link>
        </div>

        <div className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
          {examFacts.map(([big, small]) => (
            <div key={small} className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-2xl font-black tabular-nums text-brand-600">{big}</p>
              <p className="mt-1 text-xs text-slate-500">{small}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-slate-100 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-bold">Wszystko, czego potrzebujesz do teorii</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([title, desc, icon]) => (
              <div key={title} className="rounded-2xl border border-slate-100 p-5">
                <p className="text-2xl">{icon}</p>
                <p className="mt-2 font-bold">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-400">
        egzaminuszPrawkowikowski — darmowe testy na prawo jazdy. Ucz się mądrze, jedź bezpiecznie.
      </footer>
    </div>
  );
}
