import type { Rule } from "../rule.js";
import { phraseRule } from "./phrase.js";

// Count nouns learners often leave singular after a number, or pluralise after "every/each".
// Only nouns with one clear plural; "time" is left out ("a lot of time", "all the time" are right).
const PLURALS: Record<string, string> = {
  sister: "sisters", brother: "brothers", friend: "friends", cousin: "cousins", son: "sons", daughter: "daughters",
  day: "days", week: "weeks", month: "months", year: "years", hour: "hours", minute: "minutes",
  book: "books", student: "students", teacher: "teachers", employee: "employees", customer: "customers",
  passenger: "passengers", doctor: "doctors", farmer: "farmers", worker: "workers", boy: "boys", girl: "girls",
  problem: "problems", question: "questions", report: "reports", member: "members", colleague: "colleagues",
  car: "cars", room: "rooms", ticket: "tickets", file: "files", meeting: "meetings", idea: "ideas",
  option: "options", photo: "photos", house: "houses", shop: "shops", game: "games", player: "players",
  country: "countries", city: "cities", language: "languages", subject: "subjects", user: "users",
  person: "people",
};
const SINGULARS: Record<string, string> = Object.fromEntries(
  Object.entries(PLURALS).filter(([s]) => s !== "person").map(([s, p]) => [p, s]));
const SG = Object.keys(PLURALS).join("|");
const PL = Object.keys(SINGULARS).join("|");
// Time units read as a span in "all the year round", "all the day long".
const SG_NOT_TIME = Object.keys(PLURALS).filter((w) => !/^(?:day|week|month|year|hour|minute)$/.test(w)).join("|");

const NUM = "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred";
const QUANT = `${NUM}|many|several|these|those|various|numerous`;
const POSS = "my|his|her|our|their|your";
// What may follow the noun. Another noun after it ("two sister schools", "a two year contract",
// "three year old") means a compound, so it is never flagged.
const FOLLOW = "(?=\\s*[.,!?;:)]|\\s*$| (?:who|which|that|and|or|but|in|at|on|of|from|to|for|with|ago|back|later|before|after|are|were|is|was|have|has|had|will|would|can|could|must|should|live|work|came|went|this|last|next|so|because|since|during|here|there|now|today|yesterday)\\b)";

const plural = (m: RegExpMatchArray) => [PLURALS[m[1]!.toLowerCase()] ?? m[1]!];
const singular = (m: RegExpMatchArray) => [SINGULARS[m[1]!.toLowerCase()] ?? m[1]!];
const START = "(?<=(?:^|[.!?]\\s+))";
const DET = `the|${QUANT}|both|all|some|other|few|${POSS}`;

const rule = phraseRule({
  id: "noun-number",
  category: "grammar",
  description: "Fixes singular nouns after numbers (\"two sister\", \"one of my friend\"), plurals after \"every/each\" (\"every students\") and wrong irregular plurals (\"childs\", \"foots\", \"sheeps\").",
  confidence: 0.8,
  phrases: [
    // ── singular after a number or plural quantifier ──
    { find: `(?<=\\b(?:${QUANT}) )(${SG})${FOLLOW}`, replace: plural, why: "After a number or a word like \"many\", the noun is plural." },
    { find: `(?<=\\bboth )(${SG})(?! (?:and|or)\\b)${FOLLOW}`, replace: plural, why: "After \"both\", the noun is plural." },
    { find: `(?<=\\b(?:a lot of|lots of) )(${SG})${FOLLOW}`, replace: plural, why: "After \"a lot of\", a countable noun is plural." },
    { find: `(?<=\\ball the )(${SG_NOT_TIME})${FOLLOW}`, replace: plural, why: "After \"all the\", a countable noun is plural." },
    { find: `(?<=\\bone of (?:${POSS})(?: (?:best|closest|oldest|biggest|favourite|favorite|top|regular|new))? )(${SG})${FOLLOW}`, replace: plural, why: "\"One of\" is followed by a plural noun: \"one of my friends\"." },
    // ── plural after every/each ──
    { find: `(?<=\\b(?:every|each) )(${PL})(?=\\s+\\p{Ll}|\\s*[.,!?;:])`, replace: singular, why: "\"Every\" and \"each\" take a singular noun." },
    // ── irregular plurals ──
    { find: "childs|childrens", fix: "children", why: "The plural of \"child\" is \"children\".", caseSensitive: true },
    { find: START + "(?:Childs|Childrens)", fix: "Children", why: "The plural of \"child\" is \"children\".", caseSensitive: true },
    { find: "womans", fix: "women", why: "The plural of \"woman\" is \"women\"." },
    // "mans" and "foots" are also verbs ("she mans the desk", "he foots the bill"), "mens" a Latin word.
    { find: `(?<=\\b(?:${DET}) )mans`, fix: "men", why: "The plural of \"man\" is \"men\"." },
    { find: `(?<=\\b(?:${DET}) )mens${FOLLOW}`, fix: "men", why: "\"Men\" is already plural." },
    { find: `(?<=\\b(?:${DET}) )womens${FOLLOW}`, fix: "women", why: "\"Women\" is already plural." },
    { find: `(?<=\\b(?:${DET}) )foots`, fix: "feet", why: "The plural of \"foot\" is \"feet\"." },
    { find: "feets", fix: "feet", why: "\"Feet\" is already plural." },
    { find: "tooths|teeths", fix: "teeth", why: "The plural of \"tooth\" is \"teeth\"." },
    { find: `(?<=\\b(?:${DET}) )mouses`, fix: "mice", why: "The plural of \"mouse\" is \"mice\"." },
    { find: "(sheep|deer)s", fix: "$1", why: "This noun has the same form in the plural." },
    // "peoples" means nations ("the peoples of Asia"); only flag it where it plainly means persons.
    { find: `(?<=\\b(?:many|several|some|few|${NUM}) )peoples(?= (?:came|come|attended|joined|went|visited|called|asked|showed|turned|queued|waited|were waiting|are waiting)\\b)`, fix: "people", why: "\"People\" is already plural." },
    { find: "(?<=\\b(?:a lot of|lots of) )peoples", fix: "people", why: "\"People\" is already plural." },
  ],
});

/** "Every one of the students" is right; other checkers must not join it into "everyone". */
function acceptsEveryOne(text: string, start: number, end: number, replacement: string): boolean {
  if (!/^every one$/i.test(text.slice(start, end)) || !/^everyone$/i.test(replacement)) return true;
  return !/^\s+of\b/i.test(text.slice(end));
}

export const nounNumber: Rule = { ...rule, accepts: acceptsEveryOne };
