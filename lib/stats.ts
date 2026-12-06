export type Attempt = {
  id: string;
  drug: string | null;
  category: string | null;
  difficulty: string | null;
  trap_mode: boolean | null;
  question: string | null;
  student_answer: string | null;
  correct: boolean | null;
  correct_answer: string | null;
  explanation: string | null;
  graded_by: string | null;
  created_at: string;
};

export type CategoryStat = {
  category: string;
  attempts: number;
  correct: number;
  accuracy: number;
};

export type TrendPoint = {
  n: number;
  rolling: number;
  drug: string;
  correct: boolean;
};

export const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];

export function pct(correct: number, total: number) {
  return total ? Math.round((correct / total) * 100) : 0;
}

function dayKey(d: Date) {
  return d.toLocaleDateString("en-CA"); // YYYY-MM-DD in the local time zone
}

// Consecutive days with at least one attempt. Still alive if you practiced yesterday.
export function computeStreak(attempts: Attempt[]): number {
  const days = new Set(attempts.map((a) => dayKey(new Date(a.created_at))));
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function byCategory(attempts: Attempt[]): CategoryStat[] {
  const map = new Map<string, { attempts: number; correct: number }>();
  for (const a of attempts) {
    const key = a.category || "Other";
    const cur = map.get(key) || { attempts: 0, correct: 0 };
    cur.attempts++;
    if (a.correct) cur.correct++;
    map.set(key, cur);
  }
  return Array.from(map, ([category, v]) => ({
    category,
    attempts: v.attempts,
    correct: v.correct,
    accuracy: pct(v.correct, v.attempts),
  })).sort((a, b) => b.attempts - a.attempts);
}

// Lowest accuracy, preferring categories with at least 3 attempts
export function weakestCategory(cats: CategoryStat[]): CategoryStat | null {
  const pool = cats.filter((c) => c.attempts >= 3);
  const list = pool.length ? pool : cats;
  if (!list.length) return null;
  return [...list].sort((a, b) => a.accuracy - b.accuracy)[0];
}

// attemptsAsc must be oldest first
export function rollingTrend(attemptsAsc: Attempt[], window = 5, last = 20): TrendPoint[] {
  const points = attemptsAsc.map((a, i) => {
    const slice = attemptsAsc.slice(Math.max(0, i - window + 1), i + 1);
    const ok = slice.filter((x) => x.correct).length;
    return {
      n: i + 1,
      rolling: Math.round((ok / slice.length) * 100),
      drug: a.drug || "Unknown drug",
      correct: !!a.correct,
    };
  });
  return points.slice(-last);
}

export function matrix(attempts: Attempt[]) {
  return byCategory(attempts).map((c) => ({
    category: c.category,
    total: c.attempts,
    cells: DIFFICULTIES.map((d) => {
      const list = attempts.filter(
        (a) => (a.category || "Other") === c.category && a.difficulty === d
      );
      return {
        difficulty: d,
        attempts: list.length,
        accuracy: pct(list.filter((a) => a.correct).length, list.length),
      };
    }),
  }));
}