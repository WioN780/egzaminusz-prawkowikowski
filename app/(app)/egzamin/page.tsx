import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import StartExamButton from "@/components/StartExamButton";
import { PASS_SCORE, MAX_SCORE } from "@/lib/exam";

export const metadata = { title: "Egzamin" };

const rules = [
  ["32 pytania", "20 z wiedzy podstawowej (TAK/NIE) i 12 specjalistycznych (A/B/C)"],
  ["25 minut", "pytania podstawowe: 20 s na zapoznanie + 15 s na odpowiedź; specjalistyczne: 50 s"],
  ["74 punkty", `pytania warte 1–3 pkt; do zdania potrzebujesz ${PASS_SCORE}/${MAX_SCORE}`],
  ["Bez powrotów", "raz zatwierdzonego pytania nie można zmienić — dokładnie jak w WORD"],
];

export default async function ExamStartPage() {
  const user = await requireUser();
  const recent = await prisma.examAttempt.findMany({
    where: { userId: user.id, status: { in: ["passed", "failed"] } },
    orderBy: { startedAt: "desc" },
    take: 5,
  });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold">Egzamin próbny — kategoria B</h1>
      <p className="mt-1 text-slate-500">
        Wierna symulacja egzaminu teoretycznego z WORD. Te same zasady, ta sama presja czasu.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {rules.map(([title, desc]) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-semibold text-slate-900">{title}</p>
            <p className="mt-1 text-sm text-slate-500">{desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <StartExamButton />
      </div>

      {recent.length > 0 && (
        <div className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            Ostatnie podejścia
          </h2>
          <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {recent.map((a) => (
              <Link
                key={a.id}
                href={`/egzamin/${a.id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-slate-50"
              >
                <div>
                  <span
                    className={`text-sm font-semibold ${
                      a.status === "passed" ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {a.status === "passed" ? "Wynik pozytywny" : "Wynik negatywny"}
                  </span>
                  <span className="ml-3 text-sm text-slate-500">
                    {a.startedAt.toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}
                  </span>
                </div>
                <span className="font-mono text-sm tabular-nums text-slate-700">
                  {a.score}/{a.maxScore}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
