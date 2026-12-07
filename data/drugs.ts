export type Drug = {
  name: string;
  className: string;
  brands: string;
  uses: string;
  adultDose: string;
  pediatric: string;
  caution: string;
  source: string;
  lastChecked: string;
};

const DOSE = "[ADD FROM SOURCE]";
const BRANDS = "[ADD LOCAL BRANDS]";
const SOURCE = "[ADD SOURCE]";
const DATE = "[DATE]";

// Builds a drug card with the blank fields filled in as placeholders.
// Uses and cautions are general statements. Dose ranges, brands, sources and dates
// must come from a verified reference (MedlinePlus, WHO, DailyMed, DRAP),
// then be confirmed by your teacher or textbook.
function make(name: string, className: string, uses: string, caution: string): Drug {
  return {
    name,
    className,
    brands: BRANDS,
    uses,
    adultDose: DOSE,
    pediatric: DOSE,
    caution,
    source: SOURCE,
    lastChecked: DATE,
  };
}

export const DRUGS: Drug[] = [
  make("Paracetamol", "Analgesic", "Pain relief, fever", "Liver disease, alcohol use, total daily dose from all products"),
  make("Amoxicillin", "Antibiotic", "Bacterial infections such as otitis media", "Penicillin allergy, kidney impairment"),
  make("Ibuprofen", "NSAID", "Pain, fever, inflammation", "Stomach ulcers or bleeding, kidney disease, asthma"),
  make("Metformin", "Antidiabetic", "Type 2 diabetes", "Kidney impairment, contrast dye procedures"),
  make("Gentamicin", "Aminoglycoside antibiotic", "Serious bacterial infections", "Kidney and hearing damage, needs dose adjustment in renal impairment"),
  make("Digoxin", "Cardiac glycoside", "Heart failure, atrial fibrillation", "Narrow therapeutic range, kidney impairment, low potassium"),
  make("Furosemide", "Loop diuretic", "Fluid retention (edema), heart failure, high blood pressure", "Dehydration, low potassium and other electrolyte imbalances, kidney function"),
  make("Warfarin", "Anticoagulant", "Prevention and treatment of blood clots", "Bleeding risk, needs INR monitoring, many drug and food interactions, avoided in pregnancy"),
  make("Heparin", "Anticoagulant", "Prevention and treatment of blood clots", "Bleeding risk, drop in platelets, dosed in units, high-alert medicine"),
  make("Ceftriaxone", "Cephalosporin antibiotic", "Serious bacterial infections", "Cephalosporin or penicillin allergy, avoid with calcium-containing IV fluids in newborns"),
  make("Salbutamol", "Bronchodilator", "Asthma and wheezing", "Fast heart rate, tremor, low potassium with high doses"),
  make("Lisinopril", "ACE inhibitor", "High blood pressure, heart failure", "Avoided in pregnancy, kidney impairment, high potassium, facial swelling (angioedema)"),
];

export function needsVerification(d: Drug) {
  return Object.values(d).some((v) => /\[(ADD|DATE)/.test(v));
}