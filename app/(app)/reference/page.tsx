"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Search } from "lucide-react";
import { DRUGS, needsVerification } from "@/data/drugs";

// ---------- converter ----------
type Unit = { id: string; label: string; group: "mass" | "volume" | "temp"; factor: number };

const UNITS: Unit[] = [
  { id: "ng", label: "ng", group: "mass", factor: 0.000001 },
  { id: "mcg", label: "mcg", group: "mass", factor: 0.001 },
  { id: "mg", label: "mg", group: "mass", factor: 1 },
  { id: "g", label: "g", group: "mass", factor: 1000 },
  { id: "kg", label: "kg", group: "mass", factor: 1000000 },
  { id: "lb", label: "lb", group: "mass", factor: 453592.37 },
  { id: "mL", label: "mL", group: "volume", factor: 1 },
  { id: "L", label: "L", group: "volume", factor: 1000 },
  { id: "tsp", label: "tsp", group: "volume", factor: 5 },
  { id: "tbsp", label: "tbsp", group: "volume", factor: 15 },
  { id: "C", label: "°C", group: "temp", factor: 1 },
  { id: "F", label: "°F", group: "temp", factor: 1 },
];

const GROUPS = [
  { id: "mass", label: "Weight" },
  { id: "volume", label: "Volume" },
  { id: "temp", label: "Temperature" },
];

function convert(value: number, from: Unit, to: Unit) {
  if (from.group === "temp") {
    if (from.id === to.id) return value;
    return from.id === "C" ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
  }
  return (value * from.factor) / to.factor;
}

function fmt(n: number) {
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString("en-US", { maximumSignificantDigits: 6 });
}

// ---------- reference cards ----------
const REF_CARDS = [
  { title: "Weight", rows: [["1 kg", "2.2 lb"], ["1 g", "1,000 mg"], ["1 mg", "1,000 mcg"], ["1 mcg", "1,000 ng"]] },
  { title: "Volume", rows: [["1 L", "1,000 mL"], ["1 tsp", "5 mL"], ["1 tbsp", "15 mL"], ["1 mL", "1 cc"]] },
  { title: "Concentration", rows: [["1%", "10 mg/mL"], ["1:1,000", "1 mg/mL"], ["1:10,000", "0.1 mg/mL"]] },
  { title: "Temperature", rows: [["°C to °F", "(°C × 9/5) + 32"], ["°F to °C", "(°F − 32) × 5/9"]] },
];

// ---------- formulas ----------
type Field = { key: string; label: string; unit: string; initial: string; kind?: "check" };
type Formula = {
  name: string;
  formula: string;
  note: string;
  fields: Field[];
  calc: (v: Record<string, number>) => { value: number; unit: string } | null;
};

const ok = (...n: number[]) => n.every((x) => Number.isFinite(x) && x > 0);

const FORMULAS: Formula[] = [
  {
    name: "Weight-based dose",
    formula: "Dose (mg) = mg/kg × weight (kg)",
    note: "If the order is per day, divide by the number of doses to get one dose.",
    fields: [
      { key: "w", label: "Weight", unit: "kg", initial: "16" },
      { key: "d", label: "Dose", unit: "mg/kg", initial: "40" },
    ],
    calc: (v) => (ok(v.w, v.d) ? { value: v.w * v.d, unit: "mg" } : null),
  },
  {
    name: "Volume to give",
    formula: "Volume (mL) = dose (mg) ÷ concentration (mg/mL)",
    note: "Convert mcg or g to mg first so the units match.",
    fields: [
      { key: "dose", label: "Dose", unit: "mg", initial: "250" },
      { key: "c", label: "Concentration", unit: "mg/mL", initial: "50" },
    ],
    calc: (v) => (ok(v.dose, v.c) ? { value: v.dose / v.c, unit: "mL" } : null),
  },
  {
    name: "IV drip rate",
    formula: "Drops/min = volume (mL) × drop factor (gtt/mL) ÷ time (min)",
    note: "The drop factor is printed on the IV tubing package.",
    fields: [
      { key: "v", label: "Volume", unit: "mL", initial: "1000" },
      { key: "df", label: "Drop factor", unit: "gtt/mL", initial: "15" },
      { key: "t", label: "Time", unit: "min", initial: "480" },
    ],
    calc: (v) => (ok(v.v, v.df, v.t) ? { value: (v.v * v.df) / v.t, unit: "gtt/min" } : null),
  },
  {
    name: "Body surface area (Mosteller)",
    formula: "BSA (m²) = √(height (cm) × weight (kg) ÷ 3600)",
    note: "Used for chemotherapy and some pediatric doses.",
    fields: [
      { key: "h", label: "Height", unit: "cm", initial: "170" },
      { key: "w", label: "Weight", unit: "kg", initial: "70" },
    ],
    calc: (v) => (ok(v.h, v.w) ? { value: Math.sqrt((v.h * v.w) / 3600), unit: "m²" } : null),
  },
  {
    name: "Creatinine clearance (Cockcroft-Gault)",
    formula: "CrCl (mL/min) = (140 − age) × weight (kg) ÷ (72 × serum creatinine), × 0.85 if female",
    note: "An estimate only. This calculator uses the weight you enter. Check with your textbook which weight to use.",
    fields: [
      { key: "age", label: "Age", unit: "years", initial: "70" },
      { key: "w", label: "Weight", unit: "kg", initial: "70" },
      { key: "scr", label: "Serum creatinine", unit: "mg/dL", initial: "1.2" },
      { key: "f", label: "Female patient", unit: "", initial: "0", kind: "check" },
    ],
    calc: (v) => {
      if (!ok(v.age, v.w, v.scr) || v.age >= 140) return null;
      const base = ((140 - v.age) * v.w) / (72 * v.scr);
      return { value: v.f ? base * 0.85 : base, unit: "mL/min" };
    },
  },
];

const field =
  "w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-ink placeholder:text-muted/60 outline-none focus:border-mint [&>option]:bg-[#0b2428] [&>optgroup]:bg-[#0b2428]";

function FormulaCard({ f }: { f: Formula }) {
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(f.fields.map((x) => [x.key, x.initial]))
  );
  const nums: Record<string, number> = {};
  for (const x of f.fields) {
    nums[x.key] = x.kind === "check" ? (vals[x.key] === "1" ? 1 : 0) : parseFloat(vals[x.key]);
  }
  const out = f.calc(nums);

  return (
    <div className="card p-5 transition hover:border-mint/30">
      <div className="font-semibold">{f.name}</div>
      <p className="mt-1 rounded-lg bg-black/25 px-3 py-2 font-mono text-sm text-mint">{f.formula}</p>
      <p className="mt-2 text-xs text-muted">{f.note}</p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {f.fields.map((x) =>
          x.kind === "check" ? (
            <label key={x.key} className="col-span-2 flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={vals[x.key] === "1"}
                onChange={(e) => setVals({ ...vals, [x.key]: e.target.checked ? "1" : "0" })}
                className="h-5 w-5 accent-[#5EEAD4]"
              />
              {x.label}
            </label>
          ) : (
            <label key={x.key} className="block text-xs text-muted">
              {x.label} ({x.unit})
              <input
                className={`${field} mt-1 py-2`}
                inputMode="decimal"
                value={vals[x.key]}
                onChange={(e) => setVals({ ...vals, [x.key]: e.target.value })}
              />
            </label>
          )
        )}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-accent/40 bg-accent/10 px-4 py-3">
        <span className="text-sm text-muted">Result</span>
        <span className="font-display text-2xl font-bold text-mint">
          {out ? `${fmt(Number(out.value.toPrecision(4)))} ${out.unit}` : "Enter values"}
        </span>
      </div>
    </div>
  );
}

type Tab = "units" | "formulas" | "drugs";

export default function ReferencePage() {
  const [tab, setTab] = useState<Tab>("units");
  const [q, setQ] = useState("");
  const [value, setValue] = useState("250");
  const [fromId, setFromId] = useState("mg");
  const [toId, setToId] = useState("mcg");

  const from = UNITS.find((u) => u.id === fromId)!;
  const to = UNITS.find((u) => u.id === toId)!;
  const n = parseFloat(value);
  const result = Number.isNaN(n) ? "-" : `${fmt(convert(n, from, to))} ${to.label}`;

  function onFrom(id: string) {
    const next = UNITS.find((u) => u.id === id)!;
    setFromId(id);
    if (to.group !== next.group) {
      setToId(UNITS.find((u) => u.group === next.group && u.id !== id)!.id);
    }
  }

  function swap() {
    setFromId(toId);
    setToId(fromId);
  }

  const term = q.trim().toLowerCase();
  const match = (...parts: string[]) => !term || parts.join(" ").toLowerCase().includes(term);

  const cards = REF_CARDS.filter((c) => match(c.title, ...c.rows.flat()));
  const formulas = FORMULAS.filter((f) => match(f.name, f.formula));
  const drugs = DRUGS.filter((d) => match(d.name, d.className, d.uses, d.brands));

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "units", label: "Unit conversions", count: cards.length },
    { id: "formulas", label: "Formulas", count: formulas.length },
    { id: "drugs", label: "Drug notes", count: drugs.length },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Quick reference</h1>
          <p className="mt-1 text-muted">Unit conversions, formulas and drug notes for fast lookup.</p>
        </div>
        <label className="relative block w-full sm:w-72">
          <span className="sr-only">Search</span>
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className={`${field} pl-10`}
            placeholder="Search drugs, units or formulas"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-sm transition ${
              tab === t.id
                ? "bg-mint font-semibold text-[#06191c]"
                : "bg-white/10 text-muted hover:bg-white/15 hover:text-ink"
            }`}
          >
            {t.label}
            {term ? ` (${t.count})` : ""}
          </button>
        ))}
      </div>

      {/* ---------- Unit conversions ---------- */}
      {tab === "units" && (
        <div className="mt-5 space-y-5">
          <div className="card p-6">
            <div className="font-display text-lg font-semibold">Live converter</div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto_1fr] sm:items-end">
              <label className="block text-sm text-muted">
                Value
                <input
                  className={`${field} mt-1`}
                  inputMode="decimal"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </label>
              <label className="block text-sm text-muted">
                From
                <select className={`${field} mt-1`} value={fromId} onChange={(e) => onFrom(e.target.value)}>
                  {GROUPS.map((g) => (
                    <optgroup key={g.id} label={g.label}>
                      {UNITS.filter((u) => u.group === g.id).map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={swap}
                aria-label="Swap units"
                className="rounded-xl bg-white/10 p-3 text-mint transition hover:bg-white/15"
              >
                <ArrowLeftRight size={18} />
              </button>
              <label className="block text-sm text-muted">
                To
                <select className={`${field} mt-1`} value={toId} onChange={(e) => setToId(e.target.value)}>
                  {UNITS.filter((u) => u.group === from.group).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent/10 px-5 py-4">
              <span className="text-muted">
                {value || "0"} {from.label} equals
              </span>
              <span className="font-display text-3xl font-bold text-mint">{result}</span>
            </div>
          </div>

          {cards.length === 0 ? (
            <p className="text-muted">No conversions match your search. Try another tab.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {cards.map((c) => (
                <div key={c.title} className="card p-5 transition hover:border-mint/30">
                  <div className="font-semibold">{c.title}</div>
                  <ul className="mt-2 divide-y divide-white/10 text-sm">
                    {c.rows.map(([a, b]) => (
                      <li key={a} className="flex justify-between py-2">
                        <span className="text-muted">{a}</span>
                        <b>{b}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-gold/40 bg-gold/10 px-5 py-4 text-sm text-gold">
            <b>Common traps:</b> mg vs mcg (a factor of 1,000), misplaced decimal points, and total daily dose
            vs dose per administration.
          </div>
        </div>
      )}

      {/* ---------- Formulas ---------- */}
      {tab === "formulas" && (
        <div className="mt-5">
          {formulas.length === 0 ? (
            <p className="text-muted">No formulas match your search. Try another tab.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {formulas.map((f) => (
                <FormulaCard key={f.name} f={f} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------- Drug notes ---------- */}
      {tab === "drugs" && (
        <div className="mt-5">
          {drugs.length === 0 ? (
            <p className="text-muted">No drugs match your search. Try another tab.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {drugs.map((d) => {
                const rows: [string, string][] = [
                  ["Uses", d.uses],
                  ["Adult dose", d.adultDose],
                  ["Pediatric", d.pediatric],
                  ["Caution", d.caution],
                ];
                return (
                  <div key={d.name} className="card flex flex-col p-5 transition hover:-translate-y-1 hover:border-mint/30">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-display text-xl font-bold">{d.name}</div>
                      <span className="shrink-0 rounded-full bg-accent/20 px-3 py-1 text-xs text-mint">
                        {d.className}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">Brand names: {d.brands}</p>
                    <ul className="mt-3 divide-y divide-white/10 text-sm">
                      {rows.map(([k, v]) => (
                        <li key={k} className="flex justify-between gap-4 py-2">
                          <span className="text-muted">{k}</span>
                          <b className={`text-right ${v.startsWith("[") ? "font-medium text-gold" : ""}`}>{v}</b>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted">
                      Source: {d.source}. Last checked {d.lastChecked}
                    </p>
                    {needsVerification(d) && (
                      <p className="mt-2 inline-block self-start rounded-full bg-gold/20 px-3 py-1 text-xs font-semibold text-gold">
                        Verify before use
                      </p>
                    )}
                    <Link
                      href={`/practice?drug=${encodeURIComponent(d.name)}`}
                      className="btn-primary mt-4 block text-center"
                    >
                      Practice this drug
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-4 text-xs text-muted">For exam/study use only. Not for real clinical dosing decisions.</p>
        </div>
      )}
    </div>
  );
}