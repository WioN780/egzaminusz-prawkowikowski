import { requireUser } from "@/lib/auth";
import { selectPracticeQuestions } from "@/lib/practice";
import { topicLabel } from "@/lib/topics";
import PracticeSession from "@/components/PracticeSession";

export const metadata = { title: "Sesja nauki" };
export const dynamic = "force-dynamic";

export default async function PracticeSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; scope?: string }>;
}) {
  const user = await requireUser();
  const { topic, scope } = await searchParams;
  const questions = await selectPracticeQuestions(user.id, {
    topic,
    scope: scope === "basic" || scope === "specialist" ? scope : undefined,
  });

  return (
    <div>
      <p className="mb-4 text-center text-sm font-medium text-slate-400">
        {topic ? `Temat: ${topicLabel(topic)}` : scope ? (scope === "basic" ? "Część podstawowa" : "Część specjalistyczna") : "Inteligentny trening"}
      </p>
      <PracticeSession
        questions={questions}
        mode="practice"
        emptyMessage="Brak pytań w tym zakresie — baza jeszcze się ładuje."
      />
    </div>
  );
}
