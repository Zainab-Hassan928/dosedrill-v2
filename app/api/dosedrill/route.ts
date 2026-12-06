import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const HF_URL = "https://router.huggingface.co/v1/chat/completions";
const HF_MODEL = process.env.HF_MODEL || "openai/gpt-oss-120b:fastest";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

type Inputs = Record<string, number | string>;

const GEN_SYSTEM = `You write dosage-calculation practice questions for nursing and pharmacy students. Reply with ONE JSON object only, no markdown, no extra text.
Shape: {"drug": string, "scenario": string, "calc_type": "weight_dose"|"volume"|"unit_conversion"|"none", "inputs": object, "hint": string}
calc_type rules (inputs must match exactly, numbers only except units):
- weight_dose: {"weight_kg","mg_per_kg_per_day","doses_per_day"}; the student answers mg per dose.
- volume: {"dose_value","dose_unit":"mg"|"mcg"|"g","concentration_mg_per_ml"}; the student answers mL to give.
- unit_conversion: {"value","from_unit","to_unit"} with units from g, mg, mcg, ng.
- none: {} for multi-step or renal/hepatic/pregnancy adjustment questions you cannot express above.
The scenario must contain every number used in inputs, ask exactly one question, and never reveal the answer. The hint must not give the answer.
Beginner: weight_dose or volume. Intermediate: unit_conversion, or volume where the order is in mcg or g. Advanced: multi-step, use "none" if needed.
If trap is true, build in one classic error trap (daily total vs dose per administration, mcg vs mg) and still follow the input shapes.
Use realistic textbook-style numbers. For study practice only.`;

const EXPLAIN_SYSTEM = `You are a patient dosage-calculation tutor. The correct answer is already computed, so never change it. In under 100 words, show the steps that lead to it. If the student was wrong, name the most likely mistake. Plain text, no markdown.`;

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

async function generate(b: Record<string, string | boolean>) {
  const user = `Category: ${b.category || "Adult"}
Difficulty: ${b.difficulty || "Beginner"}
Trap: ${b.trap ? "true" : "false"}
Drug: ${b.drug || "choose one"}
Age: ${b.age || "choose"}
Weight: ${b.weight || "choose"}
Condition: ${b.condition || "choose"}`;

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
      if (!ans) continue; // bad numbers from the AI, try once more
      return { scenario: q.scenario, calc_type: calcType, inputs, unit: ans.unit, hint: q.hint || "", drug: q.drug || "" };
    } catch (e) {
      if (attempt === 1) throw e;
    }
  }
  throw new Error("Could not generate a valid question. Please try again.");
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
    // The code decides right or wrong (2% tolerance). The AI only explains.
    const correct = Math.abs(student - ans.value) <= ans.value * 0.02;
    let explanation = `Correct answer: ${ans.value} ${ans.unit}.`;
    try {
      const text = await askAI(
        EXPLAIN_SYSTEM,
        `Question: ${b.scenario}\nCorrect answer (already computed): ${ans.value} ${ans.unit}\nStudent answer: ${student}\nThe student was ${correct ? "correct" : "incorrect"}.`
      );
      if (text.trim()) explanation = text.trim();
    } catch {
      // keep the fallback explanation
    }
    return { correct, correct_answer: `${ans.value} ${ans.unit}`, explanation, graded_by: "code" };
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