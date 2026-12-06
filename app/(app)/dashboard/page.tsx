"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, History, Play, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAttempts } from "@/lib/useAttempts";
import {
  byCategory,
  computeStreak,
  pct,
  rollingTrend,
  weakestCategory,
  type Attempt,
  type TrendPoint,
} from "@/lib/stats";

const COLORS: Record<string, string> = {
  Adult: "#2DD4BF",
  Pediatric: "#FBBF24",
  Geriatric: "#38BDF8",
  Pregnancy: "#A78BFA",
  "Renal impairment": "#94A3B8",
};
const FALLBACK = ["#F472B6", "#FB923C", "#34D399"];
function colorFor(name: string, i: number) {
  return COLORS[name] ?? FALLBACK[i % FALLBACK.length];
}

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

function lastSevenDays(attempts: Attempt[]) {
  const days = new Set(attempts.map((a) => new Date(a.created_at).toLocaleDateString("en-CA")));
  const out: { label: string; done: boolean; today: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({
      label: d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2),
      done: days.has(d.toLocaleDateString("en-CA")),
      today: i === 0,
    });
  }
  return out;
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

const ACTIONS = [
  { href: "/practice", title: "Start practice", sub: "Pick a difficulty and patient type", Icon: Play, primary: true },
  { href: "/history", title: "Review history", sub: "See past scenarios and answers", Icon: History, primary: false },
  { href: "/progress", title: "View progress", sub: "Charts, streaks and weak areas", Icon: TrendingUp, primary: false },
];

export default function DashboardPage() {
  const { attempts, loading, error } = useAttempts();
  const [name, setName] = useState("");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name")
        .eq("id", user.id)
        .maybeSingle();
      setName(profile?.first_name || user.user_metadata?.first_name || "there");
    });
  }, []);

  const total = attempts.length;
  const correct = attempts.filter((a) => a.correct).length;
  const accuracy = pct(correct, total);
  const streak = useMemo(() => computeStreak(attempts), [attempts]);
  const week = useMemo(() => lastSevenDays(attempts), [attempts]);
  const cats = useMemo(() => byCategory(attempts), [attempts]);
  const weak = useMemo(() => weakestCategory(cats), [cats]);
  const trend = useMemo(() => rollingTrend(attempts), [attempts]);
  const recent = useMemo(() => [...attempts].reverse().slice(0, 5), [attempts]);

  const target = weak && weak.accuracy < 80 ? weak : null;

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Hi{name ? `, ${name}` : ""}</h1>
          <p className="mt-1 text-muted">Ready for today&apos;s drill?</p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gold font-bold text-[#06191c]">
          {(name || "S").charAt(0).toUpperCase()}
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {ACTIONS.map(({ href, title, sub, Icon, primary }) => (
          <Link
            key={href}
            href={href}
            className={`group flex items-center gap-4 rounded-2xl p-5 transition hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(94,234,212,0.25)] ${
              primary
                ? "bg-gradient-to-br from-mint to-accent text-[#06191c]"
                : "card hover:border-mint/40"
            }`}
          >
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                primary ? "bg-[#06191c]/15" : "bg-accent/20 text-mint"
              }`}
            >
              <Icon size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{title}</div>
              <div className={`text-sm ${primary ? "text-[#06191c]/75" : "text-muted"}`}>{sub}</div>
            </div>
            <ArrowRight size={18} className="shrink-0 transition group-hover:translate-x-1" />
          </Link>
        ))}
      </div>

      {loading && <p className="mt-6 text-muted">Loading your dashboard...</p>}
      {error && <p className="mt-6 text-gold">Could not load your data: {error}</p>}

      {!loading && !error && total === 0 && (
        <div className="card mt-6 p-10 text-center">
          <p className="font-display text-2xl font-bold">Your dashboard fills up as you practice</p>
          <p className="mt-2 text-muted">
            Answer a few questions and your accuracy, streak and weak areas will appear here.
          </p>
          <Link href="/practice" className="btn-primary mt-5 inline-block">
            Start your first drill
          </Link>
        </div>
      )}

      {total > 0 && (
        <div className="mt-6 space-y-5">
          {/* Trend + accuracy/streak */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <div className="font-semibold">Accuracy trend</div>
              <p className="text-xs text-muted">Rolling accuracy over your last 20 attempts. Hover for details.</p>
              {trend.length < 2 ? (
                <p className="mt-16 text-center text-muted">Answer a few more questions to see your trend.</p>
              ) : (
                <div className="mt-4 h-[260px] [&_.recharts-area-curve]:drop-shadow-[0_0_8px_rgba(94,234,212,0.7)]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="dashFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5EEAD4" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="#5EEAD4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                      <XAxis dataKey="n" tick={{ fill: "#9CC5C0", fontSize: 12 }} axisLine={false} tickLine={false} />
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
                        fill="url(#dashFill)"
                        animationDuration={1300}
                        dot={false}
                        activeDot={{ r: 8, stroke: "#5EEAD4", strokeWidth: 3, fill: "#06191C" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="flex flex-col rounded-2xl bg-gradient-to-br from-gold to-[#f59e0b] p-6 text-[#06191c] transition hover:shadow-[0_12px_32px_rgba(251,191,36,0.3)]">
              <div className="text-sm">Overall accuracy</div>
              <div className="font-display text-5xl font-bold">
                <CountUp value={accuracy} suffix="%" />
              </div>
              <div className="mt-4 text-sm">Practice streak</div>
              <div className="font-display text-4xl font-bold">
                <CountUp value={streak} suffix={streak === 1 ? " day" : " days"} />
              </div>
              <div className="mt-auto pt-5">
                <div className="flex justify-between">
                  {week.map((d, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                          d.done ? "bg-[#06191c] text-gold" : "border border-[#06191c]/30"
                        } ${d.today ? "ring-2 ring-[#06191c]/60 ring-offset-2 ring-offset-[#f9ad1c]" : ""}`}
                      >
                        {d.done ? "✓" : ""}
                      </div>
                      <span className="text-[10px] font-medium">{d.label}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs">Practice every day to keep your streak alive.</p>
              </div>
            </div>
          </div>

          {/* Donut + weak area */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <div className="font-semibold">Practice split by patient type</div>
              <div className="mt-4 flex flex-wrap items-center gap-6">
                <div className="relative h-[180px] w-[180px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={cats}
                        dataKey="attempts"
                        nameKey="category"
                        innerRadius={58}
                        outerRadius={84}
                        paddingAngle={3}
                        stroke="none"
                        animationDuration={1200}
                      >
                        {cats.map((c, i) => (
                          <Cell key={c.category} fill={colorFor(c.category, i)} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "#0b2428",
                          border: "1px solid rgba(255,255,255,0.15)",
                          borderRadius: 12,
                          color: "#E8FBF8",
                        }}
                        itemStyle={{ color: "#E8FBF8" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <div className="font-display text-3xl font-bold">{total}</div>
                    <div className="text-xs text-muted">attempts</div>
                  </div>
                </div>
                <ul className="space-y-2 text-sm">
                  {cats.map((c, i) => (
                    <li key={c.category} className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded-full" style={{ background: colorFor(c.category, i) }} />
                      <span>
                        {c.category} {pct(c.attempts, total)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-2xl border border-accent/40 bg-gradient-to-br from-accent/25 to-[#0b2a2e] p-6 transition hover:border-mint/60">
              <div className="text-xs font-semibold uppercase tracking-widest text-mint">
                {target ? "Suggested for you" : "Keep it up"}
              </div>
              <h2 className="font-display mt-2 text-2xl font-bold">
                {target ? `Weakest area: ${target.category}` : "No weak spots right now"}
              </h2>
              <p className="mt-2 text-muted">
                {target
                  ? target.category === "Pediatric"
                    ? "Weight-based calculations need more practice."
                    : "A few targeted questions will strengthen this area."
                  : "Your accuracy is solid across categories. Keep practicing to stay sharp."}
              </p>
              {target && (
                <p className="mt-1 text-sm text-muted">
                  {target.correct} of {target.attempts} correct ({target.accuracy}%)
                </p>
              )}
              <div className="mt-5">
                <Link
                  href={target ? `/practice?category=${encodeURIComponent(target.category)}` : "/practice"}
                  className="btn-primary inline-block"
                >
                  {target ? "Practice it" : "Keep practicing"}
                </Link>
              </div>
            </div>
          </div>

          {/* Recent activity */}
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <div className="font-semibold">Recent activity</div>
              <Link href="/history" className="text-sm text-mint hover:underline">
                View all
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-white/10">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center gap-4 py-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      a.correct ? "bg-accent/30 text-mint" : "bg-gold/25 text-gold"
                    }`}
                  >
                    {a.correct ? "Correct" : "Incorrect"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{a.drug || "Untitled drug"}</div>
                    <div className="text-sm text-muted">
                      {a.category} · {a.difficulty}
                    </div>
                  </div>
                  <span className="hidden text-sm text-muted sm:block">
                    {new Date(a.created_at).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}