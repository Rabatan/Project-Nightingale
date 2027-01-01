import type { Rule } from "../rule.js";
import { phraseRule } from "./phrase.js";

// Verb patterns learners often get wrong: "enjoy to swim" (→ swimming), "made me to stay" (→ stay),
// "how about go" (→ going), "decided going" (→ to go).
// Only verbs from closed lists are touched, so a noun after "to" or a preposition is never changed.

/** Verbs that are (almost) never nouns, so "without say", "looking forward to meet" can only be the verb. */
const PURE = ("go come eat meet see hear say tell speak write take make give get buy pay leave arrive finish " +
  "wake think know do send bring learn ask swim join attend inform explain understand receive choose decide " +
  "lose win spend wear keep discuss sing teach forget remember prepare complete submit reach wash " +
  "argue apply hire move release accept").split(" ");
/** Extra verbs that are also nouns; used only right after "to", where they must be verbs. */
const AFTER_TO = ("read cook visit use paint check share drink book play drive live rewrite cancel " +
  "call work help start watch try travel study stay wait sleep shop clean open close order answer reply " +
  "contact change review plan run sit stop smoke walk talk fix test deliver").split(" ");

// Final consonant doubled before -ing in these (one-syllable CVC words and stressed endings).
const DOUBLE = new Set("swim run sit get put shop stop plan begin win cut chat forget submit admit regret prefer refer omit".split(" "));
const ING_IRREGULAR: Record<string, string> = { lie: "lying", die: "dying", tie: "tying", see: "seeing", be: "being", travel: "travelling" };

/** Base verb → -ing form. */
export function gerund(base: string): string {
  const v = base.toLowerCase();
  if (ING_IRREGULAR[v]) return ING_IRREGULAR[v]!;
  if (DOUBLE.has(v)) return v + v[v.length - 1] + "ing";
  if (/[^aeiouy]e$/.test(v) || /[^e]ue$/.test(v)) return v.slice(0, -1) + "ing";
  return v + "ing";
}

const ALL = [...PURE, ...AFTER_TO];
const ING_TO_BASE: Record<string, string> = Object.fromEntries(PURE.concat(AFTER_TO).map((v) => [gerund(v), v]));
// Gerunds that are commonly nouns ("hope building", "agreed meeting") are not turned into "to …".
const ING_FOR_INF = Object.keys(ING_TO_BASE).filter((g) => !/^(?:meeting|building|training|housing|shopping|reading|booking|opening|closing|running|cooking|painting|drinking|swimming|spending|teaching|understanding|working|living|sitting|helping|changing|planning|timing|ending|offering|wedding|stopping|parking)$/.test(g));

const ALL_RE = ALL.join("|");
const PURE_RE = PURE.join("|");
const ing = (m: RegExpMatchArray) => [gerund(m[1]!)];
// Not after a form of "be"/"get" (passive: "was suggested to …", "is considered to be").
const NOT_PASSIVE = "(?<!\\b(?:is|are|was|were|be|been|being|am|get|got|gets|'s|'re|’s|’re) )";
const FOLLOW = "(?![\\p{L}'’-])";
// "She decided going abroad was a mistake": the -ing word starts a clause, so it is right.
const NOT_CLAUSE = "(?!(?: [\\p{L}'’]+){0,3} (?:was|is|were|are|would|will|could|might|had|has|seemed|made|sounded)\\b)";

const rule = phraseRule({
  id: "verb-patterns",
  category: "grammar",
  description: "Fixes verb patterns: \"enjoy to swim\" → \"enjoy swimming\", \"made me to stay\" → \"made me stay\", \"how about go\" → \"how about going\", \"decided going\" → \"decided to go\".",
  confidence: 0.8,
  phrases: [
    // ── verbs followed by -ing, not "to" ──
    { find: `(?<=\\b${NOT_PASSIVE}(?:enjoy|enjoys|enjoyed|enjoying|avoid|avoids|avoided|avoiding|finish|finishes|finished|suggest|suggests|suggested|consider|considers|considering|deny|denies|miss|misses|postpone|postpones|(?<!\\bin )mind) )to (${ALL_RE})${FOLLOW}`, replace: ing, why: "This verb is followed by the -ing form, not \"to\": \"enjoy swimming\", \"avoid using\"." },
    { find: `(?<=\\b(?:look|looks|looking|looked) forward to )(${PURE_RE}|${["work", "visit", "receive", "welcome", "talk", "help", "travel", "start", "study"].join("|")})(?= (?:you|him|her|them|us|it|from|with|your|the|a|an|this|that|our|my|more|on|in|at|to|back|soon)\\b)`, replace: ing, why: "In \"look forward to\", \"to\" is a preposition, so the -ing form follows: \"look forward to meeting you\"." },
    { find: `(?<=\\b(?:I am|I'm|I’m|we are|we're|we’re|they are|they're|they’re|you are|you're|you’re|get|gets|got|getting|become|became) used to )(${PURE_RE}|live|drive|cook|work|travel|sleep|walk|stay|eat|talk)${FOLLOW}`, replace: ing, why: "\"Be used to\" (accustomed to) is followed by the -ing form: \"I'm used to waking up early\"." },
    // ── let/make + object + bare verb ──
    { find: `(?<=\\b(?:let|lets|make|makes|made|making) (?:me|him|her|us|them) )to (${ALL_RE})${FOLLOW}`, replace: (m) => [m[1]!], why: "After \"let\" and \"make\" + person, the verb has no \"to\": \"made me stay\"." },
    // ── preposition + base verb ──
    { find: `(?<=\\b(?:how about|what about|instead of|without|thanks for|thank you for) )(${PURE_RE})(?= (?:to|the|a|an|my|your|his|her|our|their|this|that|these|those|me|him|them|us|it|you|goodbye|for|by|up|out|back|home|some|any|all)\\b)`, replace: ing, why: "After a preposition, use the -ing form: \"how about going\", \"without saying\"." },
    // ── verbs followed by "to", not -ing ──
    { find: "(?<=\\b(?:hope|hoped|hoping) )(seeing|meeting|hearing|working)(?= (?:from |with )?(?:you|him|her|them|everyone)\\b)", replace: (m) => [`to ${ING_TO_BASE[m[1]!.toLowerCase()] ?? m[1]!}`], why: "\"Hope\" is followed by \"to\" + verb: \"I hope to see you\"." },
    { find: `(?<=\\b(?:decide|decides|decided|agree|agrees|agreed|refuse|refuses|refused|promise|promises|promised|manage|managed|hope|hoped|afford) )(${ING_FOR_INF.join("|")})(?= \\p{Ll})${NOT_CLAUSE}`, replace: (m) => [`to ${ING_TO_BASE[m[1]!.toLowerCase()]}`], why: "This verb is followed by \"to\" + verb: \"decided to go\", \"agreed to pay\"." },
  ],
});

/** After "forward to", only a plain verb may become -ing: "looking forward to lunch" stays. */
function acceptsForwardTo(text: string, start: number, end: number, replacement: string): boolean {
  if (!/\bforward to\s+$/i.test(text.slice(0, start))) return true;
  const word = text.slice(start, end).toLowerCase();
  if (!/ing$/i.test(replacement)) return true;
  return PURE.includes(word);
}

export const verbPatterns: Rule = { ...rule, accepts: acceptsForwardTo };
