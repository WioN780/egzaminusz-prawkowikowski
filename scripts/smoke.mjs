// End-to-end smoke check for the exam engine. Requires: seeded DB + dev server
// on :3000. Run: node scripts/smoke.mjs
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "crypto";
import assert from "assert";

const BASE = "http://localhost:3000";
const prisma = new PrismaClient();

const token = randomBytes(32).toString("hex");
const user = await prisma.user.upsert({
  where: { email: "smoke@test.local" },
  create: { email: "smoke@test.local", name: "Smoke", passwordHash: "x" },
  update: {},
});
await prisma.session.create({
  data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600e3) },
});
const headers = { "Content-Type": "application/json", Cookie: `egz_session=${token}` };

// start exam
let res = await fetch(`${BASE}/api/exam`, { method: "POST", headers, body: "{}" });
const { id, error } = await res.json();
assert(res.ok, `start failed: ${error}`);

let timeoutTested = false;
for (let i = 0; i < 40; i++) {
  res = await fetch(`${BASE}/api/exam/${id}`, { headers });
  const state = await res.json();
  if (state.status !== "in_progress") break;

  if (state.currentIndex === 5 && !timeoutTested) {
    // simulate the per-question clock running out before the answer arrives
    await prisma.examAttempt.update({
      where: { id },
      data: { phaseDeadline: new Date(Date.now() - 60_000) },
    });
    timeoutTested = true;
  }
  const given = state.question.scope === "basic" ? "T" : "A";
  res = await fetch(`${BASE}/api/exam/${id}/answer`, {
    method: "POST",
    headers,
    body: JSON.stringify({ given, timeMs: 1200 }),
  });
  assert(res.ok, "answer failed");
}

const attempt = await prisma.examAttempt.findUniqueOrThrow({
  where: { id },
  include: { answers: { include: { question: true } } },
});

assert(["passed", "failed"].includes(attempt.status), `bad status ${attempt.status}`);
assert.equal(attempt.answers.length, 32, "expected 32 answers");

// official draw distribution
const dist = (scope, pts) =>
  attempt.answers.filter((a) => a.question.scope === scope && a.question.points === pts).length;
assert.deepEqual(
  [dist("basic", 3), dist("basic", 2), dist("basic", 1)],
  [10, 6, 4],
  "basic distribution"
);
assert.deepEqual(
  [dist("specialist", 3), dist("specialist", 2), dist("specialist", 1)],
  [6, 4, 2],
  "specialist distribution"
);
// basic part served before specialist, like the real exam
const firstSpecialist = attempt.answers.findIndex((a) => a.question.scope === "specialist");
assert.equal(firstSpecialist, 20, "specialist part must start at question 21");

// scoring integrity
const expected = attempt.answers.reduce(
  (s, a) => s + (a.given !== null && a.given === a.question.correct ? a.question.points : 0),
  0
);
assert.equal(attempt.score, expected, "score mismatch");
assert.equal(attempt.status, expected >= 68 ? "passed" : "failed", "pass threshold");

// the timed-out question must be recorded as unanswered
const timedOut = attempt.answers.find((a) => a.position === 5);
assert.equal(timedOut.given, null, "timeout must record null answer");

// stats + events written
assert(
  (await prisma.userQuestionStat.count({ where: { userId: user.id } })) >= 30,
  "question stats missing"
);
assert(
  (await prisma.event.count({ where: { userId: user.id, type: "exam.finished" } })) >= 1,
  "exam.finished event missing"
);

console.log(`SMOKE OK — score ${attempt.score}/74 (${attempt.status}), timeout path verified`);
await prisma.$disconnect();
