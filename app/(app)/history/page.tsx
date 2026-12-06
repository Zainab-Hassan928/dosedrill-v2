"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useAttempts } from "@/lib/useAttempts";

type ResultFilter = "all" | "correct" | "incorrect";

function chip(active: boolean) {
  return `rounded-full px-4 py-2 text-sm transition ${
    active
      ? "bg-mint font-semibold text-[#06191c]"
      : "bg-white/10 text-muted hover:bg-white/15 hover:text-ink"
  }`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function HistoryPage() {
  const { attempts, loading, error } = useAttempts();
  const [result, setResult] = useState<ResultFilter>("all");
  const [category, setCategory] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(new Set(attempts.map((a) => a.category).filter(Boolean) as string[])),
    ],
    [attempts]
  );

  const rows = useMemo(() => {
    return attempts
      .filter((a) => (result === "all" ? true : result === "correct" ? a.correct : !a.correct))
      .filter((a) => category === "All" || a.category === category)
      .reverse(); // newest first
  }, [attempts, result, category]);

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">History</h1>
      <p className="mt-1 text-muted">Every scenario you have answered. Tap a row to review it.</p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(["all", "correct", "incorrect"] as ResultFilter[]).map((r) => (
          <button key={r} onClick={() => setResult(r)} className={chip(result === r)}>
            {r === "all" ? "All" : r === "correct" ? "Correct" : "Incorrect"}
          </button>
        ))}
        <span className="mx-2 hidden h-6 w-px bg-white/15 sm:block" />
        {categories.map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={chip(category === c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {loading && <p className="text-muted">Loading your history...</p>}
        {error && <p className="text-gold">Could not load history: {error}</p>}

        {!loading && !error && attempts.length === 0 && (
          <div className="card p-8 text-center">
            <p className="text-lg">No attempts yet.</p>
            <p className="mt-1 text-muted">Answer a question and it will show up here.</p>
            <Link href="/practice" className="btn-primary mt-4 inline-block">
              Start practice
            </Link>
          </div>
        )}

        {!loading && attempts.length > 0 && rows.length === 0 && (
          <p className="text-muted">No attempts match these filters.</p>
        )}

        {rows.map((a) => {
          const open = openId === a.id;
          return (
            <div
              key={a.id}
              className={`card overflow-hidden transition ${open ? "border-mint/30" : "hover:border-white/25"}`}
            >
              <button
                onClick={() => setOpenId(open ? null : a.id)}
                aria-expanded={open}
                className="flex w-full items-center gap-4 p-5 text-left"
              >
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    a.correct ? "bg-accent/30 text-mint" : "bg-gold/25 text-gold"
                  }`}
                >
                  {a.correct ? "Correct" : "Incorrect"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{a.drug || "Untitled drug"}</div>
                  <div className="text-sm text-muted">
                    {a.category} · {a.difficulty}
                    {a.trap_mode ? " · Trap mode" : ""}
                  </div>
                </div>
                <span className="hidden text-sm text-muted sm:block">{formatDate(a.created_at)}</span>
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
                />
              </button>

              {open && (
                <div className="space-y-4 border-t border-white/10 p-5">
                  <div>
                    <div className="text-xs text-muted">Scenario</div>
                    <p className="mt-1">{a.question}</p>
                  </div>
                  <div className="flex flex-wrap gap-10">
                    <div>
                      <div className="text-xs text-muted">Your answer</div>
                      <b className={a.correct ? "text-mint" : "text-gold"}>{a.student_answer}</b>
                    </div>
                    {a.correct_answer && (
                      <div>
                        <div className="text-xs text-muted">Correct answer</div>
                        <b className="text-mint">{a.correct_answer}</b>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-muted">Graded by</div>
                      <b>{a.graded_by === "code" ? "Code" : "AI"}</b>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted">Explanation</div>
                    <p className="mt-1 whitespace-pre-line text-sm">{a.explanation}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}