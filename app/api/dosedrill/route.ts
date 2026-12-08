import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const HF_URL = "https://router.huggingface.co/v1/chat/completions";
const HF_MODEL = process.env.HF_MODEL || "openai/gpt-oss-120b:fastest";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

type Inputs = Record<string, number | string>;

const GEN_SYSTEM = `You write dosage-calculation practice questions for nursing and pharmacy students. Reply with ONE JSON object only, no markdown, no extra text.
Shape: {"drug": string, "scenario": string, "calc_type": "weight_dose"|"weight_per_dose"|"volume"|"unit_conversion"|"none", "inputs": object, "hint": string}
calc_type rules (inputs must match exactly, numbers only except units):
- weight_dose: {"weight_kg","mg_per_kg_per_day","doses_per_day"}. The order MUST be written per DAY, for example "40 mg/kg/day divided every 12 hours", and doses_per_day must match (every 12 hours = 2, every 8 hours = 3, every 6 hours = 4). The student answers mg per dose.
- weight_per_dose: {"weight_kg","mg_per_kg_per_dose"}. The order MUST be written per DOSE, for example "15 mg/kg per dose". The student answers mg per dose.
- volume: {"dose_value","dose_unit":"mg"|"mcg"|"g","concentration_mg_per_ml"}; the student answers mL to give.
- unit_conversion: {"value","from_unit","to_unit"} with units from g, mg, mcg, ng.
- none: {} for multi-step or renal/hepatic/pregnancy adjustment questions you cannot express above.
The scenario must contain every number used in inputs exactly as written there (weight, dose, value), ask exactly one question, and never reveal the answer. The hint must not give the answer.
Beginner: weight_dose, weight_per_dose or volume. Intermediate: unit_conversion, or volume where the order is in mcg or g. Advanced: multi-step, use "none" if needed.
If trap is true, build in one classic error trap (daily total vs dose per administration, mcg vs mg) and still follow the input shapes.
Use realistic textbook-style numbers. For study practice only.`;

const EXPLAIN_SYSTEM = `You are a friendly dosage-calculation tutor. The correct answer and the steps are already shown to the student, so never repeat them or change the answer. In under 60 words, give one short tip or memory trick about the mistake the student made, or a quick reinforcement if they were correct. Plain text, no markdown.`;

const GRADE_SYSTEM = `You grade dosage-calculation answers. Solve the question yourself step by step, then compare with the student's answer (accept within 2%). Reply with ONE JSON object only: {"correct": boolean, "correct_answer": string, "explanation": string}. Explanation under 100 words, plain text.`;

// ---------- AI providers ----------
async function askHF(system: string, user: string): Promise<string> {
  const res = await fetch(HF_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.HF_TOKEN}`,
    },
    body: JSON.stringify({
      model: HF_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: 2000,
      temperature: 0.4,
    }),
  });
  const data = await res.json();
  if (!res.ok || data.error) {
    const msg = typeof data.error === "string" ? data.error : data.error?.message;
    throw new Error(msg || `Hugging Face error ${res.status}`);
  }
  return data.choices?.[0]?.message?.content ?? "";
}

async function askGemini(system: string, user: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is missing in .env.local");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 3000 },
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini error ${res.status}`);
  const parts: { text?: string }[] = data.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p) => p.text || "").join("");
}

// Tries Hugging Face first, then Gemini. AI_PROVIDER=gemini skips Hugging Face.
async function askAI(system: string, user: string): Promise<string> {
  const order = process.env.AI_PROVIDER === "gemini" ? ["gemini"] : ["hf", "gemini"];
  let lastError: unknown = new Error("No AI provider available");
  for (const p of order) {
    try {
      return p === "hf" ? await askHF(system, user) : await askGemini(system, user);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

function extractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("AI did not return JSON");
  return JSON.parse(text.slice(start, end + 1));
}

// ---------- grading in code ----------
const TO_MG: Record<string, number> = { g: 1000, mg: 1, mcg: 0.001, ng: 0.000001 };

function computeAnswer(calcType: string, i: Inputs): { value: number; unit: string } | null {
  let value = NaN;
  let unit = "";
  if (calcType === "weight_dose") {
    value = (Number(i.weight_kg) * Number(i.mg_per_kg_per_day)) / Number(i.doses_per_day || 1);
    unit = "mg";
  } else if (calcType === "weight_per_dose") {
    value = Number(i.weight_kg) * Number(i.mg_per_kg_per_dose);
    unit = "mg";
  } else if (calcType === "volume") {
    value = (Number(i.dose_value) * TO_MG[String(i.dose_unit)]) / Number(i.concentration_mg_per_ml);
    unit = "mL";
  } else if (calcType === "unit_conversion") {
    value = (Number(i.value) * TO_MG[String(i.from_unit)]) / TO_MG[String(i.to_unit)];
    unit = String(i.to_unit);
  } else {
    return null;
  }
  if (!Number.isFinite(value) || value <= 0) return null;
  return { value: Number(value.toPrecision(4)), unit };
}

// Checks that the AI's scenario text agrees with the numbers it gave us.
function scenarioMatches(scenario: string, calcType: string, i: Inputs): boolean {
  const text = scenario.replace(/,/g, "");
  const mustAppear = ["weight_kg", "mg_per_kg_per_day", "mg_per_kg_per_dose", "dose_value", "value"];
  for (const key of mustAppear) {
    if (i[key] !== undefined && !text.includes(String(Number(i[key])))) return false;
  }
  if (calcType === "weight_dose" && !/(per day|a day|daily|\/day|per 24)/i.test(scenario)) return false;
  if (calcType === "weight_per_dose" && !/(per dose|each dose|\/dose|every dose)/i.test(scenario)) return false;
  return true;
}

// ---------- explanations built by code ----------
const f = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });

function mistakeHint(student: number, correct: number, calcType: string, i: Inputs): string {
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.abs(b) * 0.02;
  if (near(student, correct * 1000) || near(student, correct / 1000)) {
    return "Your answer is off by a factor of 1,000. That is usually a mg vs mcg (or g vs mg) slip.";
  }
  if (calcType === "weight_dose") {
    const doses = Number(i.doses_per_day || 1);
    if (doses > 1 && near(student, correct * doses)) {
      return `You gave the daily total. Divide it by the ${doses} doses to get one dose.`;
    }
  }
  if (near(student, correct * 10) || near(student, correct / 10)) {
    return "Your answer is off by a factor of 10. Check the decimal point.";
  }
  return "Recheck each step and your units.";
}

function codeExplanation(
  calcType: string,
  i: Inputs,
  ans: { value: number; unit: string },
  student: number,
  correct: boolean
): string {
  const steps: string[] = [];
  if (calcType === "weight_dose") {
    const w = Number(i.weight_kg);
    const m = Number(i.mg_per_kg_per_day);
    const d = Number(i.doses_per_day || 1);
    steps.push(`1. Daily total = weight × dose per kg = ${f(w)} kg × ${f(m)} mg/kg = ${f(w * m)} mg per day.`);
    steps.push(
      d > 1
        ? `2. Divide by the number of doses: ${f(w * m)} ÷ ${f(d)} = ${f(ans.value)} mg per dose.`
        : `2. It is one dose a day, so one dose = ${f(ans.value)} mg.`
    );
  } else if (calcType === "weight_per_dose") {
    steps.push(
      `1. Dose = weight × dose per kg = ${f(Number(i.weight_kg))} kg × ${f(Number(i.mg_per_kg_per_dose))} mg/kg = ${f(ans.value)} mg per dose.`
    );
  } else if (calcType === "volume") {
    const unit = String(i.dose_unit);
    const dv = Number(i.dose_value);
    const mg = dv * TO_MG[unit];
    const c = Number(i.concentration_mg_per_ml);
    steps.push(unit === "mg" ? `1. The dose is already in mg: ${f(dv)} mg.` : `1. Convert the dose to mg: ${f(dv)} ${unit} = ${f(mg)} mg.`);
    steps.push(`2. Volume = dose ÷ concentration = ${f(mg)} mg ÷ ${f(c)} mg/mL = ${f(ans.value)} mL.`);
  } else if (calcType === "unit_conversion") {
    const from = String(i.from_unit);
    const to = String(i.to_unit);
    const ratio = TO_MG[from] / TO_MG[to];
    steps.push(`1. 1 ${from} = ${f(Number(ratio.toPrecision(6)))} ${to}.`);
    steps.push(`2. ${f(Number(i.value))} ${from} × ${f(Number(ratio.toPrecision(6)))} = ${f(ans.value)} ${to}.`);
  }
  let text = `${steps.join("\n")}\nCorrect answer: ${f(ans.value)} ${ans.unit}.`;
  text += correct ? "\nWell done." : `\n${mistakeHint(student, ans.value, calcType, i)}`;
  return text;
}

// ---------- built-in questions (used if the AI is unavailable) ----------
type BankQ = {
  drug: string;
  scenario: string;
  calc_type: string;
  inputs: Inputs;
  unit: string;
  hint: string;
  trap: boolean;
};

// Numbers are for calculation practice only. Have your teacher review them.
const BANK: BankQ[] = [
  {
    drug: "Amoxicillin",
    scenario: "Amoxicillin for otitis media. Patient: 4-year-old, 16 kg. Order: 40 mg/kg/day divided every 12 hours. Calculate the dose per administration.",
    calc_type: "weight_dose",
    inputs: { weight_kg: 16, mg_per_kg_per_day: 40, doses_per_day: 2 },
    unit: "mg",
    hint: "Start with the daily total (weight × mg/kg), then divide by the number of doses.",
    trap: false,
  },
  {
    drug: "Cefalexin",
    scenario: "Cefalexin suspension is supplied as 125 mg per 5 mL. The order is 250 mg. How many mL should be given?",
    calc_type: "volume",
    inputs: { dose_value: 250, dose_unit: "mg", concentration_mg_per_ml: 25 },
    unit: "mL",
    hint: "First work out how many mg are in 1 mL, then divide the ordered dose by it.",
    trap: false,
  },
  {
    drug: "Paracetamol",
    scenario: "A child weighs 20 kg. Paracetamol is ordered at 15 mg/kg per dose. How many mg should be given per dose?",
    calc_type: "weight_per_dose",
    inputs: { weight_kg: 20, mg_per_kg_per_dose: 15 },
    unit: "mg",
    hint: "The order is already per dose, so multiply weight by mg/kg.",
    trap: false,
  },
  {
    drug: "Digoxin",
    scenario: "Digoxin is ordered as 250 mcg. The oral solution contains 0.5 mg per mL. How many mL should be given?",
    calc_type: "volume",
    inputs: { dose_value: 250, dose_unit: "mcg", concentration_mg_per_ml: 0.5 },
    unit: "mL",
    hint: "The order and the stock use different units. Convert before you divide.",
    trap: true,
  },
  {
    drug: "Levothyroxine",
    scenario: "A prescription reads 0.125 mg of levothyroxine. How many micrograms (mcg) is this?",
    calc_type: "unit_conversion",
    inputs: { value: 0.125, from_unit: "mg", to_unit: "mcg" },
    unit: "mcg",
    hint: "1 mg equals 1,000 mcg.",
    trap: true,
  },
  {
    drug: "Amoxicillin",
    scenario: "A child weighs 18 kg. Amoxicillin is ordered at 50 mg/kg/day divided every 8 hours. How many mg should be given per dose?",
    calc_type: "weight_dose",
    inputs: { weight_kg: 18, mg_per_kg_per_day: 50, doses_per_day: 3 },
    unit: "mg",
    hint: "The order is per day. Find the daily total, then divide by the number of doses.",
    trap: true,
  },
];

function fromBank(trap: boolean) {
  const pool = BANK.filter((q) => q.trap === trap);
  const list = pool.length ? pool : BANK;
  const { trap: _unused, ...q } = list[Math.floor(Math.random() * list.length)];
  void _unused;
  return { ...q, source: "bank" };
}

// ---------- modes ----------
async function generate(b: Record<string, string | boolean>) {
  const user = `Category: ${b.category || "Adult"}
Difficulty: ${b.difficulty || "Beginner"}
Trap: ${b.trap ? "true" : "false"}
Drug: ${b.drug || "choose one"}
Age: ${b.age || "choose"}
Weight: ${b.weight || "choose"}
Condition: ${b.condition || "choose"}`;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const q = extractJson(await askAI(GEN_SYSTEM, user));
      const calcType = String(q.calc_type || "none");
      const inputs = (q.inputs || {}) as Inputs;
      if (!q.scenario) continue;
      if (calcType === "none") {
        return { scenario: q.scenario, calc_type: "none", inputs: {}, unit: "", hint: q.hint || "", drug: q.drug || "" };
      }
      const ans = computeAnswer(calcType, inputs);
      if (!ans || !scenarioMatches(String(q.scenario), calcType, inputs)) {
        lastError = new Error("Scenario and numbers did not agree, retrying");
        continue; // protects students from a wrong "correct answer"
      }
      return { scenario: q.scenario, calc_type: calcType, inputs, unit: ans.unit, hint: q.hint || "", drug: q.drug || "" };
    } catch (e) {
      lastError = e;
    }
  }
  console.error("AI question generation failed, using a built-in question:", lastError);
  return fromBank(Boolean(b.trap));
}

async function check(b: {
  scenario: string;
  calc_type: string;
  inputs: Inputs;
  student_answer: string;
}) {
  const student = parseFloat(String(b.student_answer).replace(/,/g, ""));
  if (Number.isNaN(student)) throw new Error("Please enter a number.");

  const ans = b.calc_type === "none" ? null : computeAnswer(b.calc_type, b.inputs || {});

  if (ans) {
    // The code decides right or wrong (2% tolerance) and writes the steps.
    const correct = Math.abs(student - ans.value) <= ans.value * 0.02;
    let explanation = codeExplanation(b.calc_type, b.inputs || {}, ans, student, correct);

    // Optional: the AI adds a short tutor tip. Turn on with AI_EXPLAIN=true in .env.local
    if (process.env.AI_EXPLAIN === "true") {
      try {
        const tip = await askAI(
          EXPLAIN_SYSTEM,
          `Question: ${b.scenario}\nCorrect answer: ${ans.value} ${ans.unit}\nStudent answer: ${student}\nThe student was ${correct ? "correct" : "incorrect"}.`
        );
        if (tip.trim()) explanation += `\n\nTutor tip: ${tip.trim()}`;
      } catch (e) {
        console.error("AI tutor tip failed, showing the code explanation only:", e);
      }
    }
    return { correct, correct_answer: `${f(ans.value)} ${ans.unit}`, explanation, graded_by: "code" };
  }

  // Advanced questions that code cannot compute: the AI grades them
  const g = extractJson(await askAI(GRADE_SYSTEM, `Question: ${b.scenario}\nStudent answer: ${student}`));
  return {
    correct: Boolean(g.correct),
    correct_answer: String(g.correct_answer),
    explanation: String(g.explanation),
    graded_by: "ai",
  };
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  try {
    const body = await req.json();
    const result = body.mode === "check" ? await check(body) : await generate(body);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Server error" },
      { status: 500 }
    );
  }
}