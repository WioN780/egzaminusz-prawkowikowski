import type { ExamAttempt } from "@prisma/client";

// Single-series score-over-attempts line vs the pass threshold. Pure SVG,
// server-rendered; native <title> tooltips on ≥8px hit targets.
export default function ScoreChart({
  attempts,
  passScore,
  maxScore,
}: {
  attempts: ExamAttempt[];
  passScore: number;
  maxScore: number;
}) {
  const W = 640;
  const H = 220;
  const PAD = { top: 16, right: 16, bottom: 28, left: 34 };
  const data = attempts.slice(-12); // last dozen keeps labels readable
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (score: number) => PAD.top + (1 - score / maxScore) * ih;
  const path = data.map((a, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(a.score).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Wyniki egzaminów próbnych w czasie">
      {/* recessive grid */}
      {[0, 25, 50, 68, 74].map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke={v === passScore ? "#94a3b8" : "#e2e8f0"} strokeWidth="1" strokeDasharray={v === passScore ? "5 4" : undefined} />
          <text x={PAD.left - 6} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill={v === passScore ? "#475569" : "#94a3b8"} fontWeight={v === passScore ? 600 : 400}>
            {v}
          </text>
        </g>
      ))}
      <text x={W - PAD.right} y={y(passScore) - 5} textAnchor="end" fontSize="10" fill="#475569" fontWeight="600">
        próg zdawalności ({passScore})
      </text>

      {data.length > 1 && <path d={path} fill="none" stroke="#3563f9" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
      {data.map((a, i) => {
        const passed = a.status === "passed";
        return (
          <g key={a.id}>
            {/* invisible fat hit target for the native tooltip */}
            <circle cx={x(i)} cy={y(a.score)} r="12" fill="transparent">
              <title>
                {`${a.startedAt.toLocaleDateString("pl-PL")} — ${a.score}/${maxScore} (${passed ? "zdany" : "niezdany"})`}
              </title>
            </circle>
            <circle cx={x(i)} cy={y(a.score)} r="4.5" fill={passed ? "#059669" : "#dc2626"} stroke="#ffffff" strokeWidth="2" />
            <text x={x(i)} y={y(a.score) - 9} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#334155">
              {a.score}
            </text>
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#94a3b8">
              {a.startedAt.toLocaleDateString("pl-PL", { day: "numeric", month: "numeric" })}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
