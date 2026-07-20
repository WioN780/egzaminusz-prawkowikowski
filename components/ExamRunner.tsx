"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import QuestionMedia from "@/components/QuestionMedia";

type ExamState = {
  status: string;
  currentIndex: number;
  total: number;
  basicCount: number;
  specialistCount: number;
  deadline: string;
  endsAt: string;
  serverNow: string;
  question: {
    scope: "basic" | "specialist";
    points: number;
    text: string;
    answerA: string | null;
    answerB: string | null;
    answerC: string | null;
    mediaUrl: string | null;
    mediaType: string | null;
  };
};

const ANSWER_WINDOW_MS = 15_000; // basic: last 15 s of the 35 s window

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function ExamRunner({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const [state, setState] = useState<ExamState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const deadlineRef = useRef(Infinity);
  const endsRef = useRef(Infinity);
  const startRef = useRef(0);
  const submittingRef = useRef(false);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/exam/${attemptId}`, { cache: "no-store" });
      if (!res.ok) {
        router.refresh();
        return;
      }
      const data = await res.json();
      if (data.status !== "in_progress") {
        router.refresh();
        return;
      }
      const skew = Date.parse(data.serverNow) - Date.now();
      deadlineRef.current = Date.parse(data.deadline) - skew;
      endsRef.current = Date.parse(data.endsAt) - skew;
      startRef.current = Date.now();
      setSelected(null);
      setState(data);
    } catch {
      router.refresh();
    } finally {
      submittingRef.current = false;
    }
  }, [attemptId, router]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  const submit = useCallback(
    async (answer: string | null) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      try {
        await fetch(`/api/exam/${attemptId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ given: answer, timeMs: Date.now() - startRef.current }),
        });
        await load();
      } catch {
        submittingRef.current = false;
        await load();
      }
    },
    [attemptId, load]
  );

  // Server-mirrored timeout: when the per-question or global clock runs out,
  // auto-submit whatever is selected (or nothing) — like the real exam.
  useEffect(() => {
    if (!state || submittingRef.current) return;
    if (now >= deadlineRef.current || now >= endsRef.current) submit(selectedRef.current);
  }, [now, state, submit]);

  if (!state) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-slate-500">
        Przygotowywanie egzaminu…
      </div>
    );
  }

  const q = state.question;
  const isBasic = q.scope === "basic";
  const totalMs = isBasic ? 35_000 : 50_000;
  const remaining = Math.max(0, deadlineRef.current - now);
  const globalRemaining = Math.max(0, endsRef.current - now);
  const readingPhase = isBasic && remaining > ANSWER_WINDOW_MS;
  // During familiarization the bar tracks the 20 s; during answering, the 15 s.
  const phaseTotal = isBasic ? (readingPhase ? totalMs - ANSWER_WINDOW_MS : ANSWER_WINDOW_MS) : totalMs;
  const phaseRemaining = readingPhase ? remaining - ANSWER_WINDOW_MS : remaining;
  const pct = (phaseRemaining / phaseTotal) * 100;
  const urgent = phaseRemaining <= 5_000;
  const basicNo = Math.min(state.currentIndex + 1, state.basicCount);
  const specialistNo = Math.max(0, state.currentIndex + 1 - state.basicCount);

  return (
    <div className="mx-auto max-w-3xl">
      {/* status strip — mirrors the real WORD exam header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border border-slate-200 bg-slate-900 px-4 py-3 text-white">
        <div className="flex gap-4 text-xs sm:text-sm">
          <span className={isBasic ? "font-semibold" : "opacity-60"}>
            Podstawowe: {isBasic ? basicNo : state.basicCount}/{state.basicCount}
          </span>
          <span className={!isBasic ? "font-semibold" : "opacity-60"}>
            Specjalistyczne: {isBasic ? 0 : specialistNo}/{state.specialistCount}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="rounded bg-white/10 px-2 py-0.5 text-xs sm:text-sm">
            {q.points} {q.points === 1 ? "punkt" : "punkty"}
          </span>
          <span className="font-mono text-sm tabular-nums sm:text-base" title="Czas do końca egzaminu">
            ⏱ {fmt(globalRemaining)}
          </span>
        </div>
      </div>

      <div className="rounded-b-2xl border border-t-0 border-slate-200 bg-white shadow-sm">
        {/* per-question timer */}
        <div className="border-b border-slate-100 px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
            <span className={urgent ? "text-red-600" : "text-slate-500"}>
              {isBasic
                ? readingPhase
                  ? "Czas na zapoznanie się z pytaniem"
                  : "Czas na udzielenie odpowiedzi"
                : "Czas na zapoznanie się z pytaniem i odpowiedź"}
            </span>
            <span className={`font-mono tabular-nums ${urgent ? "text-red-600" : "text-slate-600"}`}>
              {Math.ceil(phaseRemaining / 1000)} s
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-[width] duration-200 ${
                urgent ? "bg-red-500" : readingPhase ? "bg-sky-500" : "bg-brand-500"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="p-4 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Pytanie {state.currentIndex + 1} z {state.total} ·{" "}
            {isBasic ? "część podstawowa" : "część specjalistyczna"}
          </p>
          <QuestionMedia mediaUrl={q.mediaUrl} mediaType={q.mediaType} allowReplay={false} />
          <h2 className="mt-3 text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl">
            {q.text}
          </h2>

          <div className={`mt-6 grid gap-3 ${isBasic ? "grid-cols-2" : "grid-cols-1"}`}>
            {isBasic ? (
              (["T", "N"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setSelected(v)}
                  className={`rounded-xl border-2 py-4 text-lg font-bold transition-colors ${
                    selected === v
                      ? "border-brand-600 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {v === "T" ? "TAK" : "NIE"}
                </button>
              ))
            ) : (
              (["A", "B", "C"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setSelected(v)}
                  className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
                    selected === v
                      ? "border-brand-600 bg-brand-50"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                      selected === v ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {v}
                  </span>
                  <span className="text-sm leading-relaxed text-slate-800 sm:text-base">
                    {q[`answer${v}` as const]}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Nie można wracać do poprzednich pytań — jak na prawdziwym egzaminie.
            </p>
            <button
              onClick={() => submit(selected)}
              className={`shrink-0 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
                selected
                  ? "bg-brand-600 text-white hover:bg-brand-700"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
              }`}
            >
              {selected ? "Następne pytanie →" : "Pomiń pytanie →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
