import { requireUser } from "@/lib/auth";
import { selectMistakes } from "@/lib/practice";
import PracticeSession from "@/components/PracticeSession";

export const metadata = { title: "Powtórki błędów" };
export const dynamic = "force-dynamic";

export default async function MistakesPage() {
  const user = await requireUser();
  const questions = await selectMistakes(user.id);

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold">Powtórki błędów</h1>
        <p className="mt-1 text-sm text-slate-500">
          {questions.length > 0
            ? `${questions.length} pytań, w których ostatnio się pomyliłeś. Odpowiedz poprawnie, aby zniknęły z kolejki.`
            : "Pytania, w których się mylisz, trafiają tutaj automatycznie."}
        </p>
      </div>
      <PracticeSession
        questions={questions}
        mode="review"
        emptyMessage="Brawo — nie masz żadnych zaległych błędów! 🎉"
      />
    </div>
  );
}
