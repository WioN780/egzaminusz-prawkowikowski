"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StartExamButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "B" }),
      });
      const data = await res.json();
      if (res.ok && data.id) {
        window.location.href = `/egzamin/${data.id}`;
      } else {
        setError(data.error ?? "Nie udało się rozpocząć egzaminu.");
        setPending(false);
      }
    } catch {
      setError("Wystąpił błąd połączenia. Spróbuj ponownie.");
      setPending(false);
    }
  }

  return (
    <div>
      <button
        onClick={start}
        disabled={pending}
        className="w-full rounded-xl bg-brand-600 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Losowanie pytań…" : "Rozpocznij egzamin"}
      </button>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
