"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAttempts } from "@/lib/useAttempts";
import {
  DIFFICULTIES,
  byCategory,
  computeStreak,
  matrix,
  pct,
  rollingTrend,
  weakestCategory,
  type TrendPoint,
} from "@/lib/stats";

function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - start) / 900, 1);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <>
      {n}
      {suffix}
    </>
  );
}

function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: TrendPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/15 bg-[#0b2428]/95 px-4 py-3 text-sm shadow-xl backdrop-blur">
      <div className="text-muted">Attempt #{p.n}</div>
      <div className="font-display text-2xl font-bold text-mint">{p.rolling}%</div>
      <div className="text-muted">
        {p.drug} ·{" "}
        <span className={p.correct ? "text-mint" : "text-gold"}>
          {p.correct ? "Correct" : "Incorrect"}
        </span>
      </div>
    </div>
  );
}

const statCard = "card p-5 transition hover:-translate-y-1 hover:border-mint/40";

export default function ProgressPage() {
  const { attempts, loading, error } = useAttempts();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 150);
    return () => clearTimeout(t);
  }, []);

  const total = attempts.length;
  const correct = attempts.filter((a) => a.correct).length;
  const accuracy = pct(correct, total);
  const streak = useMemo(() => computeStreak(attempts), [attempts]);
  const cats = useMemo(() => byCategory(attempts), [attempts]);
  const weak = useMemo(() => weakestCategory(cats), [cats]);
  const trend = useMemo(() => rollingTrend(attempts), [attempts]);
  const rows = useMemo(() => matrix(attempts), [attempts]);

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Progress</h1>
      <p className="mt-1 text-muted">How you are doing and where to focus next.</p>

      {loading && <p className="mt-6 text-muted">Loading your progress...</p>}
      {error && <p className="mt-6 text-gold">Could not load progress: {error}</p>}

      {!loading && !error && total === 0 && (
        <div className="card mt-6 p-8 text-center">
          <p className="text-lg">No data yet.</p>
          <p className="mt-1 text-muted">Answer a few questions and your charts will appear here.</p>
          <Link href="/practice" className="btn-primary mt-4 inline-block">
            Start practice
          </Link>
        </div>
      )}

      {total > 0 && (
        <div className="mt-6 space-y-5">
          {/* Stat cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className={statCard}>
              <div className="text-sm text-muted">Overall accuracy</div>
              <div className="font-display mt-1 text-4xl font-bold">
                <CountUp value={accuracy} suffix="%" />
              </div>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-gold to-[#f59e0b] p-5 text-[#06191c] transition hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(251,191,36,0.3)]">
              <div className="text-sm">Practice streak</div>
              <div className="font-display mt-1 text-4xl font-bold">
                <CountUp value={streak} suffix={streak === 1 ? " day" : " days"} />
              </div>
            </div>
            <div className={statCard}>
              <div className="text-sm text-muted">Total attempts</div>
              <div className="font-display mt-1 text-4xl font-bold">
                <CountUp value={total} />
              </div>
            </div>
            <div className={statCard}>
              <div className="text-sm text-muted">Weakest area</div>
              <div className="font-display mt-1 text-3xl font-bold text-gold">
                {weak ? weak.category : "None yet"}
              </div>
              {weak && <div className="text-sm text-muted">{weak.accuracy}% accuracy</div>}
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-5 lg:grid-cols-5">
            <div className="card p-5 lg:col-span-3">
              <div className="font-semibold">Accuracy trend</div>
              <p className="text-xs text-muted">
                Rolling accuracy over your last 20 attempts. Hover the line for details.
              </p>
              {trend.length < 2 ? (
                <p className="mt-10 text-center text-muted">
                  Answer a few more questions to see your trend.
                </p>
              ) : (
                <div className="mt-4 h-[280px] [&_.recharts-area-curve]:drop-shadow-[0_0_8px_rgba(94,234,212,0.7)]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="accFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5EEAD4" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="#5EEAD4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                      <XAxis
                        dataKey="n"
                        tick={{ fill: "#9CC5C0", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        width={44}
                        tickFormatter={(v: number) => `${v}%`}
                        tick={{ fill: "#9CC5C0", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={<TrendTooltip />}
                        cursor={{ stroke: "#5EEAD4", strokeOpacity: 0.5, strokeDasharray: "4 4" }}
                      />
                      <Area
                        type="monotone"
                        dataKey="rolling"
                        stroke="#5EEAD4"
                        strokeWidth={3}
                        fill="url(#accFill)"
                        animationDuration={1300}
                        dot={false}
                        activeDot={{ r: 8, stroke: "#5EEAD4", strokeWidth: 3, fill: "#06191C" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card p-5 lg:col-span-2">
              <div className="font-semibold">Accuracy by category</div>
              <div className="mt-4 space-y-2">
                {cats.map((c) => {
                  const isWeak = weak?.category === c.category;
                  return (
                    <div
                      key={c.category}
                      className="rounded-xl p-2 transition hover:bg-white/5"
                      title={`${c.correct} of ${c.attempts} correct`}
                    >
                      <div className="flex justify-between text-sm">
                        <span>{c.category}</span>
                        <span className={isWeak ? "text-gold" : "text-mint"}>
                          {c.accuracy}%{" "}
                          <span className="text-muted">
                            ({c.correct}/{c.attempts})
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full transition-all duration-1000 ease-out ${
                            isWeak ? "bg-gold" : "bg-mint"
                          }`}
                          style={{ width: `${mounted ? c.accuracy : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="card overflow-x-auto p-5">
            <div className="font-semibold">Accuracy by category and difficulty</div>
            <table className="mt-3 w-full min-w-[520px] text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 font-medium">Category</th>
                  {DIFFICULTIES.map((d) => (
                    <th key={d} className="py-2 font-medium">
                      {d}
                    </th>
                  ))}
                  <th className="py-2 font-medium">Attempts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.category} className="border-t border-white/10 transition hover:bg-white/5">
                    <td className="py-3">{r.category}</td>
                    {r.cells.map((c) => (
                      <td
                        key={c.difficulty}
                        className={c.attempts === 0 ? "text-muted" : c.accuracy < 60 ? "text-gold" : ""}
                      >
                        {c.attempts === 0 ? "-" : `${c.accuracy}%`}
                        {c.attempts > 0 && <span className="text-xs text-muted"> ({c.attempts})</span>}
                      </td>
                    ))}
                    <td>{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">
              Amber means below 60%. The number in brackets is how many questions you tried.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}