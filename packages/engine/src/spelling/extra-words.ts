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

/**
 * Proper nouns that English always capitalises: days, months, languages, nationalities
 * and countries. Written lowercase ("on monday", "from pakistan", "speaks urdu"), the
 * fix is the capital, not a look-alike word. Written for Nightingale (no outside source).
 * Left out on purpose because the lowercase word is also an ordinary word: may, march,
 * august, china, turkey, polish, jordan, chad, guinea, japan, roman, swiss, latin, dutch.
 */
const PROPER_LIST = [
  // Days (and plurals: "on mondays").
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
  "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays",
  // Months.
  "January", "February", "April", "June", "July", "September", "October", "November", "December",
  // Languages.
  "English", "Urdu", "Hindi", "Arabic", "Punjabi", "Bengali", "Bangla", "Persian", "Farsi", "Pashto",
  "Sindhi", "Tamil", "Telugu", "Marathi", "Gujarati", "Malayalam", "Kannada", "Nepali", "Sinhala",
  "French", "Spanish", "German", "Italian", "Portuguese", "Russian", "Chinese", "Mandarin",
  "Cantonese", "Japanese", "Korean", "Turkish", "Indonesian", "Malay", "Swahili", "Hebrew", "Greek",
  // Nationalities (and plurals).
  "Pakistani", "Pakistanis", "Indian", "Indians", "Bangladeshi", "Bangladeshis", "British", "American",
  "Americans", "Canadian", "Canadians", "Australian", "Australians", "Egyptian", "Egyptians", "Saudi",
  "Saudis", "Mexican", "Mexicans", "Nigerian", "Nigerians", "Afghan", "Afghans", "Iranian", "Iranians",
  "Emirati", "Emiratis",
  "Malaysian", "Malaysians", "Filipino", "Filipinos", "Italians", "Germans", "Russians",
  // Countries and regions.
  "Pakistan", "India", "Bangladesh", "Nepal", "Afghanistan", "Iran", "Iraq", "Egypt", "Qatar",
  "Kuwait", "Oman", "Bahrain", "Dubai", "England", "Scotland", "Wales", "Britain", "Ireland",
  "America", "Canada", "Australia", "Mexico", "Germany", "France", "Spain", "Italy", "Russia",
  "Malaysia", "Indonesia", "Singapore", "Nigeria", "Kenya", "Europe", "Asia", "Africa",
];

/** lowercase → capitalised form. Single words only. */
export const PROPER_NOUNS: ReadonlyMap<string, string> = new Map(
  PROPER_LIST.filter((w) => !w.includes(" ")).map((w) => [w.toLowerCase(), w]),
);
