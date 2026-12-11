import Logo from "@/components/Logo";

// Edit these three lines with your own details
const AUTHOR = "Zainab Hassan";
const INSTITUTION = "Punjab College Ayub Park Campus";
const SUPERVISOR = "[TEACHER NAME]";

const STEPS = [
  {
    title: "Set up a patient",
    text: "Choose a patient type and a difficulty. You can name a drug, age, weight and condition, or leave them blank and let the app choose.",
  },
  {
    title: "Get a scenario",
    text: "An AI model writes a realistic scenario and returns the numbers behind it, such as weight, dose per kilogram and doses per day.",
  },
  {
    title: "Answer it",
    text: "You work out the dose yourself, the way you would in an exam or on a ward.",
  },
  {
    title: "See exactly where you went wrong",
    text: "The app calculates the correct answer from those numbers, shows each step, and points out the likely mistake, such as giving the daily total instead of one dose.",
  },
];

const FEATURES = [
  ["Grading done in code", "The correct answer is calculated by the program, not guessed by the AI, so a right answer is never marked wrong because of a language model slip."],
  ["Dosing trap mode", "Adds a classic real-world error to the question, such as a mg and mcg mismatch or a daily total versus a single dose."],
  ["Weak-area suggestion", "Finds the patient category where your accuracy is lowest and opens a practice session for it."],
  ["Daily streak", "Tracks how many days in a row you have practiced."],
  ["History and progress", "Every attempt is saved with the scenario, your answer and the explanation. Charts show your accuracy over time and by category and difficulty."],
  ["Quick reference", "Unit conversions, a live converter, formula calculators and drug notes for fast lookup."],
];

const TECH = [
  ["Next.js and React", "Pages, routing and the server routes"],
  ["Tailwind CSS", "Styling"],
  ["Supabase", "Login, database and row-level security so each student sees only their own data"],
  ["Recharts", "Charts"],
  ["Google Gemini", "Writing the practice scenarios (Hugging Face is supported as an alternative)"],
];

export default function AboutPage() {
  return (
    <div className="max-w-4xl">
      <div className="flex items-center gap-4">
        <Logo size={48} />
        <div>
          <h1 className="font-display text-3xl font-bold">About DoseDrill</h1>
          <p className="mt-1 text-muted">Practice dosage calculations until the maths is automatic.</p>
        </div>
      </div>

      <div className="card mt-8 p-6">
        <h2 className="font-display text-xl font-semibold">Why it exists</h2>
        <p className="mt-3 leading-relaxed">
          Dosage calculation is a skill that nursing and pharmacy students have to get right every
          time, and the usual way to learn it is a fixed set of textbook questions. Once those are
          worked through, there is nothing new to practice on and no feedback on why an answer was
          wrong.
        </p>
        <p className="mt-3 leading-relaxed">
          DoseDrill generates fresh scenarios on demand, checks each answer exactly, and explains the
          mistake. It also keeps a record of what you get wrong, so practice goes where it is needed.
        </p>
      </div>

      <h2 className="font-display mt-10 text-xl font-semibold">How it works</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <div key={s.title} className="card p-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/25 font-display font-bold text-mint">
              {i + 1}
            </div>
            <div className="mt-3 font-semibold">{s.title}</div>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </div>
        ))}
      </div>

      <div className="card mt-8 border-mint/30 p-6">
        <h2 className="font-display text-xl font-semibold">Why the code does the grading</h2>
        <p className="mt-3 leading-relaxed">
          Language models are good at writing scenarios and explanations, but they can make
          arithmetic mistakes. In a tool about drug doses, a wrong answer key is the worst possible
          failure. So the AI only supplies the scenario and its numbers. The program then does the
          calculation, compares it with your answer using a small tolerance, and builds the
          explanation from the same numbers.
        </p>
        <p className="mt-3 leading-relaxed">
          The app also checks that the numbers the AI returned actually appear in the scenario text
          before showing it to you. A few advanced multi-step questions cannot be reduced to a single
          formula. Those are graded by the AI and are labelled &quot;Graded by AI&quot; in your
          history. If the AI service is unavailable, the app falls back to a small set of built-in
          questions so practice can continue.
        </p>
      </div>

      <h2 className="font-display mt-10 text-xl font-semibold">What it includes</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {FEATURES.map(([title, text]) => (
          <div key={title} className="card p-5 transition hover:border-mint/30">
            <div className="font-semibold">{title}</div>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </div>
        ))}
      </div>

      <h2 className="font-display mt-10 text-xl font-semibold">Built with</h2>
      <ul className="card mt-4 divide-y divide-white/10 px-5">
        {TECH.map(([name, use]) => (
          <li key={name} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
            <b>{name}</b>
            <span className="text-muted">{use}</span>
          </li>
        ))}
      </ul>

      <div className="mt-10 rounded-xl border border-gold/40 bg-gold/10 p-5 text-sm text-gold">
        <div className="font-semibold">Please read</div>
        <p className="mt-2 leading-relaxed">
          DoseDrill is a study tool. It is not medical advice and must never be used to decide a real
          patient&apos;s dose. Practice scenarios are written by an AI and can contain unrealistic or
          incorrect clinical details, even when the arithmetic is checked. The drug notes in Quick
          reference are for learning only, and any dose or brand information in them should be
          confirmed against a current reference such as MedlinePlus, WHO or DailyMed before you rely
          on it.
        </p>
      </div>

      <div className="card mt-8 p-6">
        <h2 className="font-display text-xl font-semibold">About the project</h2>
        <p className="mt-3 leading-relaxed">
          DoseDrill was built by {AUTHOR} as an AI project at {INSTITUTION}.
        </p>
      </div>
    </div>
  );
}