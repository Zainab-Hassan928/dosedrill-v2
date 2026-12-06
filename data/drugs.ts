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

// Uses and cautions below are general statements. Dose ranges, brands, sources and
// dates are left blank on purpose: fill them from MedlinePlus, WHO, DailyMed or DRAP,
// then have your teacher or textbook confirm them.
export const DRUGS: Drug[] = [
  {
    name: "Paracetamol",
    className: "Analgesic",
    brands: BRANDS,
    uses: "Pain relief, fever",
    adultDose: DOSE,
    pediatric: DOSE,
    caution: "Liver disease, alcohol use, total daily dose from all products",
    source: SOURCE,
    lastChecked: DATE,
  },
  {
    name: "Amoxicillin",
    className: "Antibiotic",
    brands: BRANDS,
    uses: "Bacterial infections such as otitis media",
    adultDose: DOSE,
    pediatric: DOSE,
    caution: "Penicillin allergy, kidney impairment",
    source: SOURCE,
    lastChecked: DATE,
  },
  {
    name: "Ibuprofen",
    className: "NSAID",
    brands: BRANDS,
    uses: "Pain, fever, inflammation",
    adultDose: DOSE,
    pediatric: DOSE,
    caution: "Stomach ulcers or bleeding, kidney disease, asthma",
    source: SOURCE,
    lastChecked: DATE,
  },
  {
    name: "Metformin",
    className: "Antidiabetic",
    brands: BRANDS,
    uses: "Type 2 diabetes",
    adultDose: DOSE,
    pediatric: DOSE,
    caution: "Kidney impairment, contrast dye procedures",
    source: SOURCE,
    lastChecked: DATE,
  },
  {
    name: "Gentamicin",
    className: "Aminoglycoside antibiotic",
    brands: BRANDS,
    uses: "Serious bacterial infections",
    adultDose: DOSE,
    pediatric: DOSE,
    caution: "Kidney and hearing damage, needs dose adjustment in renal impairment",
    source: SOURCE,
    lastChecked: DATE,
  },
  {
    name: "Digoxin",
    className: "Cardiac glycoside",
    brands: BRANDS,
    uses: "Heart failure, atrial fibrillation",
    adultDose: DOSE,
    pediatric: DOSE,
    caution: "Narrow therapeutic range, kidney impairment, low potassium",
    source: SOURCE,
    lastChecked: DATE,
  },
];

export function needsVerification(d: Drug) {
  return Object.values(d).some((v) => /\[(ADD|DATE)/.test(v));
}