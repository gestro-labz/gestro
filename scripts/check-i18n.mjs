import fs from "node:fs";
import path from "node:path";

const DICTIONARIES_DIR = path.resolve(process.cwd(), "src/i18n/dictionaries");
const BASE_LOCALE = "en-US";
const TARGET_LOCALES = ["pt-BR"];

function loadDictionary(locale) {
  const filePath = path.join(DICTIONARIES_DIR, `${locale}.json`);
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function collectLeafEntries(obj, prefix = "") {
  const entries = new Map();
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      for (const [nestedKey, nestedVal] of collectLeafEntries(value, fullKey)) {
        entries.set(nestedKey, nestedVal);
      }
    } else {
      entries.set(fullKey, value);
    }
  }
  return entries;
}

const baseEntries = collectLeafEntries(loadDictionary(BASE_LOCALE));
let hasErrors = false;

for (const locale of TARGET_LOCALES) {
  const targetEntries = collectLeafEntries(loadDictionary(locale));

  for (const [key, baseVal] of baseEntries.entries()) {
    if (!targetEntries.has(key)) {
      console.error(`[i18n-parity] Missing key in ${locale}: "${key}"`);
      hasErrors = true;
    } else {
      const targetVal = targetEntries.get(key);
      if (typeof targetVal !== "string" || targetVal.trim().length === 0) {
        console.error(`[i18n-parity] Empty or non-string value in ${locale} for "${key}"`);
        hasErrors = true;
      }
    }
    if (typeof baseVal !== "string" || baseVal.trim().length === 0) {
      console.error(`[i18n-parity] Empty or non-string value in ${BASE_LOCALE} for "${key}"`);
      hasErrors = true;
    }
  }

  for (const key of targetEntries.keys()) {
    if (!baseEntries.has(key)) {
      console.error(`[i18n-parity] Extra key in ${locale} missing from ${BASE_LOCALE}: "${key}"`);
      hasErrors = true;
    }
  }
}

if (hasErrors) {
  process.exit(1);
}

console.log(
  `i18n parity check passed: ${baseEntries.size} keys verified across [${BASE_LOCALE}, ${TARGET_LOCALES.join(", ")}].`
);
