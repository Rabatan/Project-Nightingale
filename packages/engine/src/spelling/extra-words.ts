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
  ]],
  // Loanword parts usually typed without accents ("deja vu", "creme brulee").
  [60, ["deja", "vu", "creme", "brulee"]],
];
