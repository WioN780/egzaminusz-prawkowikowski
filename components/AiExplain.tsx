"use client";

import { useState } from "react";

export default function AiExplain({ questionId }: { questionId: number }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [content, setContent] = useState("");

  async function ask() {
    setState("loading");
    try {
      const res = await fetch("/api/ai-explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setContent(data.content);
      setState("done");
    } catch (e) {
      setContent(e instanceof Error && e.message ? e.message : "Nie udało się uzyskać odpowiedzi AI.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-3">
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-violet-700">
          <Sparkle /> Korepetytor AI
        </p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{content}</p>
      </div>
    );
  }

  return (
    <div className="mt-3">
      <button
        onClick={ask}
        disabled={state === "loading"}
        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-50 disabled:opacity-60"
      >
        <Sparkle />
        {state === "loading" ? "AI analizuje pytanie…" : "Zapytaj AI o wyjaśnienie"}
      </button>
      {state === "error" && <p className="mt-2 text-xs text-red-600">{content}</p>}
    </div>
  );
}

function Sparkle() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor">
      <path d="M12 2l1.8 5.7L19.5 9l-5.7 1.8L12 16.5l-1.8-5.7L4.5 9l5.7-1.3L12 2zM19 15l.9 2.6L22.5 18l-2.6.9L19 21.5l-.9-2.6L15.5 18l2.6-1.4L19 15z" />
    </svg>
  );
}
