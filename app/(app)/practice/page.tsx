"use client";

  import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const CATEGORIES = ["Adult", "Pediatric", "Geriatric", "Pregnancy", "Renal impairment"];
const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];
const LENGTHS = [5, 10, 20, 0]; // 0 means unlimited
const TIPS = [
  "Always double-check units before you calculate.",
  "Daily total and dose per administration are not the same thing.",
  "mg and mcg differ by a factor of 1,000. Check which one the order uses.",
  "Estimate first. If your answer looks huge or tiny, recheck the decimal point.",
];

type Question = {
  scenario: string;
  calc_type: string;
  inputs: Record<string, number | string>;
  unit: string;
  hint: string;
  drug: string;
};

type Result = {
  correct: boolean;
  correct_answer: string;
  explanation: string;
  graded_by: string;
  your_answer: string;
};

const field =
  "w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-ink placeholder:text-muted/60 outline-none focus:border-mint";

export default function PracticePage() {
  const supabase = createClient();

  const [drug, setDrug] = useState("");
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [condition, setCondition] = useState("");
  const [category, setCategory] = useState("Adult");
  const [difficulty, setDifficulty] = useState("Beginner");
  const [trap, setTrap] = useState(false);

  const [question, setQuestion] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [answered, setAnswered] = useState(0);
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(10); // 0 means unlimited

  const done = total > 0 && answered >= total;

  // lets the dashboard and quick reference open practice with something preselected
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get("category");
    const d = p.get("drug");
    if (c && CATEGORIES.includes(c)) setCategory(c);
    if (d) setDrug(d);
  }, []);

  async function generate() {
    setError("");
    setResult(null);
    setAnswer("");
    setQuestion(null);
    setLoading(true);
    try {
      const res = await fetch("/api/dosedrill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          drug,
          age,
          weight,
          condition,
          category,
          difficulty,
          trap,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate a question");
      setQuestion(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!question || !answer.trim()) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/dosedrill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "check",
          scenario: question.scenario,
          calc_type: question.calc_type,
          inputs: question.inputs,
          student_answer: answer,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not check your answer");

      setResult({ ...data, your_answer: answer });
      setAnswered((n) => n + 1);
      if (data.correct) setScore((n) => n + 1);

      const { error: dbError } = await supabase.from("attempts").insert({
        drug: drug.trim() || question.drug || "",
        age,
        weight,
        condition,
        category,
        difficulty,
        trap_mode: trap,
        question: question.scenario,
        student_answer: answer,
        correct: data.correct,
        explanation: data.explanation,
        graded_by: data.graded_by,
        correct_answer: data.correct_answer,
      });
      if (dbError) setError("Graded, but the attempt could not be saved: " + dbError.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  function newSession() {
    setAnswered(0);
    setScore(0);
    setQuestion(null);
    setResult(null);
    setAnswer("");
    setError("");
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Practice</h1>
          <p className="mt-1 text-muted">Set up the patient, then solve the scenario.</p>
        </div>
        <div className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-2 text-sm">
          Score{" "}
          <b className="text-mint">
            {score} / {answered}
          </b>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold">
        For exam/study practice only. Not for real clinical dosing decisions.
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="min-w-0 space-y-5">
          {/* Setup form */}
          <div className="card p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-muted">
                Drug name
                <input className={`${field} mt-1`} placeholder="e.g. Paracetamol" value={drug}
                  onChange={(e) => setDrug(e.target.value)} />
              </label>
              <label className="block text-sm text-muted">
                Patient age
                <input className={`${field} mt-1`} placeholder="e.g. 6 years" value={age}
                  onChange={(e) => setAge(e.target.value)} />
              </label>
              <label className="block text-sm text-muted">
                Patient weight
                <input className={`${field} mt-1`} placeholder="e.g. 20 kg" value={weight}
                  onChange={(e) => setWeight(e.target.value)} />
              </label>
              <label className="block text-sm text-muted">
                Patient condition
                <input className={`${field} mt-1`} placeholder="e.g. mild fever, none" value={condition}
                  onChange={(e) => setCondition(e.target.value)} />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted">Leave any field empty and the AI will choose for you.</p>

            <div className="mt-5 text-sm text-muted">Category</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button key={c} type="button" onClick={() => setCategory(c)}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    category === c ? "bg-accent font-semibold text-[#06191c]" : "bg-white/10 text-ink hover:bg-white/15"
                  }`}>
                  {c}
                </button>
              ))}
            </div>

            <div className="mt-5 text-sm text-muted">Difficulty</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((d) => (
                <button key={d} type="button" onClick={() => setDifficulty(d)}
                  className={`rounded-xl px-4 py-2.5 text-sm transition ${
                    difficulty === d ? "bg-accent font-semibold text-[#06191c]" : "bg-white/10 text-ink hover:bg-white/15"
                  }`}>
                  {d}
                </button>
              ))}
            </div>

            <label className="mt-5 flex items-center gap-3 text-sm">
              <input type="checkbox" checked={trap} onChange={(e) => setTrap(e.target.checked)}
                className="h-5 w-5 accent-[#5EEAD4]" />
              Include a common dosing trap (tests a classic real-world error)
            </label>

            <button onClick={generate} disabled={loading || done}
              className="btn-primary mt-5 w-full disabled:opacity-60">
              {loading ? "Generating..." : "Generate question"}
            </button>
          </div>

          {error && <p className="text-sm text-gold">{error}</p>}

          {/* Scenario */}
          {question && (
            <div className="card p-6">
              <div className="text-xs font-semibold uppercase tracking-widest text-mint">Scenario</div>
              <p className="mt-2 text-lg">{question.scenario}</p>

              <form onSubmit={submit} className="mt-5">
                <label className="block text-sm text-muted">
                  Your answer{question.unit ? ` (${question.unit})` : ""}
                  <div className="mt-1 flex gap-3">
                    <input className={field} inputMode="decimal" placeholder="e.g. 320"
                      value={answer} onChange={(e) => setAnswer(e.target.value)}
                      disabled={!!result} />
                    <button type="submit" disabled={!!result || submitting || !answer.trim()}
                      className="btn-primary shrink-0 disabled:opacity-60">
                      {submitting ? "Checking..." : "Submit answer"}
                    </button>
                  </div>
                </label>
              </form>

              {result && (
                <div className={`mt-5 rounded-xl border p-4 ${
                  result.correct ? "border-mint/40 bg-mint/10" : "border-gold/40 bg-gold/10"}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      result.correct ? "bg-accent/30 text-mint" : "bg-gold/30 text-gold"}`}>
                      {result.correct ? "Correct" : "Not quite"}
                    </span>
                    <span className="text-sm text-muted">
                      Your answer: {result.your_answer} · Correct answer:{" "}
                      <b className="text-ink">{result.correct_answer}</b>
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm">{result.explanation}</p>
                  <p className="mt-2 text-xs text-muted">
                    Graded by {result.graded_by === "code" ? "code" : "AI"}
                  </p>

                  {done ? (
                    <div className="mt-4">
                      <p className="font-display text-lg">
                        Session complete: {score} / {answered} correct
                      </p>
                      <button onClick={newSession} className="btn-primary mt-3">Start new session</button>
                    </div>
                  ) : (
                    <button onClick={generate} className="btn-primary mt-4">Next question</button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right column */}
                <aside className="space-y-4">
          <div className="card p-5">
            <div className="text-sm text-muted">Session</div>
            <div className="font-display mt-1 text-xl font-bold">
              {total === 0
                ? `Question ${answered + 1}`
                : `Question ${done ? total : answered + 1} of ${total}`}
            </div>
            {total > 0 && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-mint transition-all"
                  style={{ width: `${(answered / total) * 100}%` }}
                />
              </div>
            )}
            <div className="mt-4 text-xs text-muted">Session length</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {LENGTHS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={answered > 0}
                  onClick={() => setTotal(n)}
                  className={`rounded-full px-3 py-1.5 text-xs transition disabled:opacity-50 ${
                    total === n
                      ? "bg-accent font-semibold text-[#06191c]"
                      : "bg-white/10 text-ink hover:bg-white/15"
                  }`}
                >
                  {n === 0 ? "Unlimited" : n}
                </button>
              ))}
            </div>
            {answered > 0 && (
              <button onClick={newSession} className="mt-4 text-sm text-mint hover:underline">
                End session and start over
              </button>
            )}
          </div>

          <div className="card p-5">
            <div className="font-semibold">Tutor hint</div>
            <p className="mt-2 text-sm text-muted">
              {question?.hint || "Generate a question to see a hint."}
            </p>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-gold to-[#f59e0b] p-5 text-[#06191c]">
            <div className="text-xs font-bold uppercase tracking-widest">Today&apos;s tip</div>
            <p className="mt-2 text-sm font-medium">{TIPS[answered % TIPS.length]}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}