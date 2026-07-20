"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { PracticeQuestion } from "@/lib/practice";
import { answerLabel, topicLabel } from "@/lib/topics";
import AiExplain from "@/components/AiExplain";
import QuestionMedia from "@/components/QuestionMedia";

type Feedback = {
  correct: boolean;
  correctAnswer: string;
  explanation: string;
  legalBasis: string | null;
};

type AnswerRecord = {
  given: string;
  feedback: Feedback;
};

export default function PracticeSession({
  questions,
  mode,
  emptyMessage,
}: {
  questions: PracticeQuestion[];
  mode: "practice" | "review";
  emptyMessage: string;
}) {
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<Record<number, AnswerRecord>>({});
  const [correctCount, setCorrectCount] = useState(0);
  const [pending, setPending] = useState(false);
  const startRef = useRef(Date.now());

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-lg font-semibold">{emptyMessage}</p>
        <Link href="/nauka" className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
          Przejdź do nauki
        </Link>
      </div>
    );
  }

  if (index >= questions.length) {
    const pct = Math.round((correctCount / questions.length) * 100);
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Koniec sesji</p>
        <p className="mt-3 text-5xl font-black tabular-nums">
          {correctCount}
          <span className="text-2xl text-slate-400">/{questions.length}</span>
        </p>
        <p className={`mt-2 font-semibold ${pct >= 90 ? "text-emerald-600" : pct >= 70 ? "text-amber-600" : "text-red-600"}`}>
          {pct}% poprawnych — {pct >= 90 ? "poziom egzaminacyjny!" : pct >= 70 ? "dobrze, ale ćwicz dalej" : "ten obszar wymaga pracy"}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button onClick={() => location.reload()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Nowa sesja
          </button>
          <Link href="/panel" className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200">
            Statystyki
          </Link>
        </div>
      </div>
    );
  }

  const q = questions[index];
  const isBasic = q.scope === "basic";
  const currentRecord = history[index] || null;
  const feedback = currentRecord?.feedback || null;
  const given = currentRecord?.given || null;

  async function answer(v: string) {
    if (feedback || pending) return;
    setPending(true);
    try {
      const res = await fetch("/api/practice/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id, given: v, timeMs: Date.now() - startRef.current, mode }),
      });
      if (res.ok) {
        const data: Feedback = await res.json();
        setHistory((prev) => ({ ...prev, [index]: { given: v, feedback: data } }));
        if (data.correct) setCorrectCount((c) => c + 1);
      }
    } finally {
      setPending(false);
    }
  }

  function prev() {
    if (index > 0) {
      setIndex((i) => i - 1);
      startRef.current = Date.now();
    }
  }

  function next() {
    setIndex((i) => i + 1);
    startRef.current = Date.now();
  }

  function optionClass(v: string) {
    const base = "rounded-xl border-2 transition-all text-left font-medium";
    if (!feedback) {
      return `${base} border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50 ${given === v ? "border-brand-600 bg-brand-50" : ""}`;
    }
    if (v === feedback.correctAnswer) {
      return `${base} border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold ring-2 ring-emerald-500/20`;
    }
    if (v === given) {
      return `${base} border-red-500 bg-red-50 text-red-950 font-semibold`;
    }
    return `${base} border-slate-200 bg-white opacity-50`;
  }

  function getFullCorrectAnswerText() {
    if (!feedback) return "";
    const ca = feedback.correctAnswer;
    if (isBasic) return ca === "T" ? "TAK" : "NIE";
    const text = q[`answer${ca as "A" | "B" | "C"}`];
    return `${ca}. ${text || ""}`;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-500">
          Pytanie {index + 1} z {questions.length}
        </span>
        <span className="font-mono tabular-nums text-slate-500">
          ✓ {correctCount} · ✗ {Object.keys(history).length - correctCount}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
      </div>

      <div key={q.id} className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{topicLabel(q.topic)}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
              {isBasic ? "podstawowe (TAK/NIE)" : "specjalistyczne (A/B/C)"} · {q.points} pkt
            </span>
          </div>
          <span className="font-mono text-slate-400">ID: {q.id}</span>
        </div>

        <QuestionMedia key={`${q.id}-${q.mediaUrl}`} mediaUrl={q.mediaUrl} mediaType={q.mediaType} allowReplay={true} />
        <h2 className="mt-3 text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl">{q.text}</h2>

        <div className={`mt-5 grid gap-3 ${isBasic ? "grid-cols-2" : "grid-cols-1"}`}>
          {isBasic
            ? (["T", "N"] as const).map((v) => (
                <button key={v} disabled={!!feedback || pending} onClick={() => answer(v)} className={`${optionClass(v)} py-4 text-center text-lg font-bold`}>
                  {v === "T" ? "TAK" : "NIE"}
                </button>
              ))
            : (["A", "B", "C"] as const).map((v) => (
                <button key={v} disabled={!!feedback || pending} onClick={() => answer(v)} className={`${optionClass(v)} flex items-start gap-3 p-4`}>
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                      feedback
                        ? v === feedback.correctAnswer
                          ? "bg-emerald-600 text-white"
                          : v === given
                          ? "bg-red-600 text-white"
                          : "bg-slate-100 text-slate-500"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {v}
                  </span>
                  <span className="text-sm leading-relaxed sm:text-base">{q[`answer${v}` as const]}</span>
                </button>
              ))}
        </div>

        {feedback && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <div className={`rounded-xl p-4 ${feedback.correct ? "bg-emerald-50 text-emerald-900 border border-emerald-200" : "bg-red-50 text-red-900 border border-red-200"}`}>
              <p className="font-bold text-base">
                {feedback.correct ? "✓ Dobra odpowiedź!" : "✗ Niepoprawna odpowiedź"}
              </p>
              <p className="mt-1 text-sm font-medium">
                Poprawna odpowiedź: <span className="font-bold">{getFullCorrectAnswerText()}</span>
              </p>
              {feedback.explanation && (
                <p className="mt-2 text-sm leading-relaxed opacity-90">
                  {feedback.explanation}
                </p>
              )}
              {feedback.legalBasis && (
                <p className="mt-1.5 text-xs opacity-75 font-mono">
                  Podstawa prawna: {feedback.legalBasis}
                </p>
              )}
            </div>

            <AiExplain questionId={q.id} />

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                onClick={prev}
                disabled={index === 0}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                ← Poprzednie
              </button>
              <button onClick={next} className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
                {index + 1 < questions.length ? "Następne pytanie →" : "Zakończ sesję"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
