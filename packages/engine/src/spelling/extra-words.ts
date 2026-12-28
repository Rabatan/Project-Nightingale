/**
 * Everyday words that SCOWL leaves out, written for Nightingale (no outside source).
 * Each group has a frequency tier like the SCOWL lists (10 = common, 70 = rare).
 * Keep entries to words that are standard in their community's English and that
 * are not one edit away from a common English word, so they can't hide typos.
 */
export const EXTRA_WORDS: [number, string[]][] = [
  // South Asian English (en-PK, en-IN): food, clothes, greetings.
  [50, [
    "chai", "masala", "biryani", "mehndi", "kurta", "kurtas", "salwar", "kameez", "dupatta", "dupattas",
    "paratha", "parathas", "roti", "rotis", "chapati", "chapatis", "pakora", "pakoras", "jalebi", "jalebis",
    "tandoori", "dhaba", "dhabas", "inshallah", "mashallah", "alhamdulillah", "assalamualaikum", "yaar",
    "prepone", "prepones", "preponed", "preponing",
  ]],
  // Everyday software terms (developer chat, READMEs, bug reports).
  [50, [
    "npm", "lockfile", "lockfiles", "rebase", "rebases", "rebased", "rebasing", "fixup", "fixups",
    "config", "configs", "localhost", "stdout", "stderr", "stdin", "codebase", "codebases",
    "refactor", "refactors", "refactored", "refactoring", "linter", "linters", "frontend", "backend",
    "offline",
  ]],
  // British school subjects and clock abbreviations ("good at maths", "at 5 pm").
  [35, ["maths", "pm"]],
  // Loanword parts usually typed without accents ("deja vu", "creme brulee").
  [60, ["deja", "vu", "creme", "brulee"]],
];

/**
 * Common first names (South Asian, Arabic and other Muslim names) that SCOWL lacks and
 * that sit close to English words ("Ahmed" ~ "ahead"). Accepted only when capitalised,
 * so a lowercase typo is still caught. Written for Nightingale (no outside source).
 */
export const COMMON_NAMES = new Set([
  "ahmed", "ahmad", "muhammad", "mohammed", "mohammad", "ali", "hassan", "hussain", "hussein",
  "omar", "umar", "usman", "osman", "bilal", "hamza", "imran", "faisal", "tariq", "zain", "zainab",
  "ayesha", "aisha", "fatima", "fatma", "maryam", "sana", "nadia", "hina", "saira", "amna", "khadija",
  "priya", "ravi", "rahul", "arjun", "anil", "sunil", "deepak", "pooja", "neha", "anjali", "kavya",
  "safwan", "rizwan", "farhan", "kamran", "salman", "adnan", "junaid", "waqar", "asif", "arif",
]);
