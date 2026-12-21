import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/**
 * Grammar mistakes common in learners' English (Arabic, Spanish, Chinese, Urdu,
 * Hindi speakers…) whose fix depends on the words around them, so a plain phrase
 * list is not enough. Every pattern is narrowed to contexts where the correct
 * reading is (almost) impossible; anything doubtful is left alone.
 */

/** Bare verb → third-person singular. Verbs whose past equals the base (read, put, cut…) are left out. */
const S3: Record<string, string> = {
  study: "studies", work: "works", go: "goes", do: "does", have: "has", live: "lives", like: "likes",
  want: "wants", need: "needs", know: "knows", play: "plays", watch: "watches", teach: "teaches",
  come: "comes", take: "takes", make: "makes", say: "says", get: "gets", think: "thinks",
  drive: "drives", speak: "speaks", write: "writes", eat: "eats", try: "tries", finish: "finishes",
  help: "helps", call: "calls", use: "uses", love: "loves", seem: "seems", look: "looks",
  send: "sends", stay: "stays", leave: "leaves", wake: "wakes", sleep: "sleeps", own: "owns",
  require: "requires", include: "includes", contain: "contains", show: "shows", agree: "agrees",
  depend: "depends", consist: "consists", belong: "belongs", mean: "means", cost: "costs",
};

/** Bare verb → -ing form, for "she is study" → "she is studying". */
const ING: Record<string, string> = {
  study: "studying", work: "working", play: "playing", do: "doing", read: "reading",
  write: "writing", make: "making", take: "taking", come: "coming", eat: "eating", watch: "watching",
  wait: "waiting", learn: "learning", prepare: "preparing", teach: "teaching", try: "trying",
  sleep: "sleeping", run: "running", drive: "driving", stay: "staying", cook: "cooking",
  travel: "travelling", search: "searching", plan: "planning", sit: "sitting", listen: "listening",
};

/** Irregular and common past forms, for "Yesterday I go" → "Yesterday I went". */
const PAST: Record<string, string> = {
  go: "went", come: "came", eat: "ate", take: "took", give: "gave", tell: "told", buy: "bought",
  bring: "brought", write: "wrote", speak: "spoke", forget: "forgot", get: "got", think: "thought",
  drive: "drove", see: "saw", meet: "met", say: "said", leave: "left", lose: "lost", make: "made",
  have: "had", find: "found", pay: "paid", send: "sent", spend: "spent", visit: "visited",
  call: "called", watch: "watched", play: "played", work: "worked", study: "studied", finish: "finished",
  start: "started", arrive: "arrived", stay: "stayed", travel: "travelled", ask: "asked", want: "wanted",
};
for (const [base, s] of Object.entries(S3)) if (PAST[base]) PAST[s] = PAST[base]!;

/** Words before a subject that make a bare verb correct: "does he work", "let her go", "insist she study". */
const BLOCK_BEFORE = new Set(("do does did don't doesn't didn't can can't could will won't would shall should " +
  "may might must let lets make makes made help helps helped watch watched see saw hear heard have has had " +
  "that suggest suggested insist insisted recommend recommended demand demanded request requested " +
  "require required ask asked if lest whether not why how where when what to").split(" "));

const ADV = "(?:(?:always|usually|often|never|sometimes|also|still|really|just|only|rarely|normally|generally) )?";
const FAMILY = "brother|sister|father|mother|friend|son|daughter|husband|wife|boss|manager|teacher|uncle|aunt|cousin|neighbour|neighbor|roommate|colleague|grandfather|grandmother|dad|mom|mum";
const PLURALS = "people|children|students|men|women|employees|workers|teachers|parents|customers|users|members|kids|players|doctors";
const NUM = "(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|several|many|a few)";
const UNITS = "(?:years|months|weeks|days|hours|minutes|decades)";

const BE_FOR: Record<string, string> = { i: "am", he: "is", she: "is", we: "are", you: "are", they: "are" };

const cap = (orig: string, r: string) => (/^\p{Lu}/u.test(orig) ? r[0]!.toUpperCase() + r.slice(1) : r);
const prevWord = (text: string, at: number) => (text.slice(0, at).match(/([\p{L}'’]+)[^\p{L}'’]*$/u)?.[1] ?? "").toLowerCase().replace("’", "'");

/**
 * For "depend of" / "consist in": the bare verb after a singular noun subject
 * should also gain -s ("The price depends on…"). Pronouns, auxiliaries and
 * plural-looking nouns keep the bare form.
 */
function agreeWithPrev(text: string, at: number, verb: string): string {
  const lower = verb.toLowerCase();
  if (!S3[lower]) return verb;
  const p = prevWord(text, at);
  if (!p || BLOCK_BEFORE.has(p) || ["i", "you", "we", "they", "who", "which"].includes(p)) return verb;
  if (["he", "she", "it", "this", "that", "everyone", "everybody", "nobody", "someone", "each"].includes(p)) return cap(verb, S3[lower]!);
  if (/(?<![su])s$/.test(p) || /^(people|children|men|women|police|staff)$/.test(p)) return verb;
  if (/ly$/.test(p)) return verb; // an adverb: we can't see the subject
  return cap(verb, S3[lower]!);
}

interface Pattern {
  re: RegExp;
  /** Returns [start offset within match, matched span, replacement] or null to skip. */
  fix(m: RegExpMatchArray, text: string): { at: number; span: string; to: string } | null;
  why: string;
}

const W = (s: string) => new RegExp(`(?<![\\p{L}'’])${s}(?![\\p{L}'’])`, "gu");
const WI = (s: string) => new RegExp(`(?<![\\p{L}'’])${s}(?![\\p{L}'’])`, "giu");
const verbs3 = Object.keys(S3).join("|");

const PATTERNS: Pattern[] = [
  {
    // "he always study" → "studies"; "My brother work" → "works"
    re: W(`((?:[Hh]e|[Ss]he)|(?:[Mm]y|[Hh]is|[Hh]er|[Oo]ur|[Yy]our|[Tt]heir) (?:${FAMILY})) ${ADV}(${verbs3})(?! (?:permit|visa|ethic|schedule|shift|experience|place|load|hours|station|history|life|ID|card)s?\\b)`),
    fix(m, text) {
      const at = m.index ?? 0;
      const before = prevWord(text, at);
      if (BLOCK_BEFORE.has(before) || before.endsWith("n't")) return null;
      // "and his brother live" may have a plural subject: "my sister and his brother live".
      if (before === "and" || before === "or" || before === "nor") return null;
      // A past-time sentence wants the past tense, not -s: leave it to the past-tense pattern.
      const sentence = text.slice(0, at).split(/[.!?]\s+/).pop() ?? "";
      if (/\b(?:yesterday|last (?:night|week|month|year|weekend)|ago)\b/i.test(sentence)) return null;
      const verb = m[2]!;
      return { at: m[0].length - verb.length, span: verb, to: S3[verb]! };
    },
    why: "With he, she or a single person as the subject, the verb takes -s.",
  },
  {
    // "Each of the reports need" → "needs"
    re: WI(`(?:each|every one|neither|either) of (?:the|these|those|my|our|your|their|his|her) \\p{L}+s (${verbs3})`),
    fix(m) {
      const verb = m[1]!;
      return { at: m[0].length - verb.length, span: verb, to: S3[verb.toLowerCase()]! };
    },
    why: "\"Each of…\" is singular, so the verb takes -s.",
  },
  {
    // "The people is" → "The people are" (sentence start only)
    re: new RegExp(`(?<=(?:^|[.!?]\\s+)(?:The|These|Those|My|Our|Your|Their|His|Her|Many|Some|All the|Most) )(${PLURALS}) (is|was|has|does)(?![\\p{L}'’])`, "gu"),
    fix(m) {
      const to = { is: "are", was: "were", has: "have", does: "do" }[m[2]!]!;
      return { at: 0, span: m[0], to: `${m[1]} ${to}` };
    },
    why: "The subject is plural, so the verb must be plural too.",
  },
  {
    // "She is study hard" → "She is studying hard"
    re: W(`((?:I|[Hh]e|[Ss]he|[Ww]e|[Tt]hey|[Yy]ou) (?:am|is|are|was|were)) (${Object.keys(ING).join("|")})(?= (?:hard|now|right now|today|tonight|tomorrow|late|very|for|at|in|on|with|the|a|an|my|his|her|our|their|every|all|this|these|English|math|maths)\\b)`),
    fix(m) {
      const subj = m[1]!.split(" ")[0]!.toLowerCase();
      const be = m[1]!.split(" ")[1]!;
      const want = { i: ["am", "was"], he: ["is", "was"], she: ["is", "was"] }[subj as "i"] ?? ["are", "were"];
      if (!want.includes(be)) return null; // a different mistake; leave it to agreement checks
      const verb = m[2]!;
      return { at: m[1]!.length - be.length, span: `${be} ${verb}`, to: `${be} ${ING[verb]!}` };
    },
    why: "After am/is/are, use the -ing form: \"is studying\".",
  },
  {
    // "Yesterday I go to the bank" → "went"
    re: new RegExp(`(?<=(?:^|[.!?]\\s+)(?:Yesterday|Last (?:night|week|month|year|weekend|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)),? (?:I|we|he|she|they|you|my \\p{L}+) )(${Object.keys(PAST).join("|")})(?![\\p{L}'’])`, "gu"),
    fix(m) {
      return { at: 0, span: m[0], to: PAST[m[1]!]! };
    },
    why: "The sentence is about the past, so use the past tense.",
  },
  {
    // "depend of" → "depend on" (and "depends on" after a singular noun)
    re: WI(`(depend|depends|depended|depending) of`),
    fix(m, text) {
      const v = agreeWithPrev(text, m.index ?? 0, m[1]!);
      return { at: 0, span: m[0], to: `${v} on` };
    },
    why: "The phrase is \"depend on\".",
  },
  {
    // "The team consist in five engineers" → "consists of" (only before a number: "consists in small things" is fine)
    re: WI(`(consist|consists|consisted|consisting) in(?= (?:\\d|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|a few|several|many)\\b)`),
    fix(m, text) {
      const v = agreeWithPrev(text, m.index ?? 0, m[1]!);
      return { at: 0, span: m[0], to: `${v} of` };
    },
    why: "To list parts, use \"consist of\".",
  },
  {
    // "I have 30 years and…" → "I am 30 years old"
    re: W(`(I|[Hh]e|[Ss]he|[Ww]e|[Tt]hey|[Yy]ou) (?:have|has) ([1-9]\\d) years(?=\\s*[.,;!?]|\\s+and\\s)`),
    fix(m) {
      const be = BE_FOR[m[1]!.toLowerCase()]!;
      return { at: 0, span: m[0], to: `${m[1]} ${be} ${m[2]} years old` };
    },
    why: "In English you are an age: \"I am 30 years old\".",
  },
  {
    // "since three years" → "for three years"
    re: WI(`(since) (${NUM} ${UNITS})(?! (?:ago|earlier|later|before|after|back|had|have|has|passed|went|elapsed|were|are|is)\\b)`),
    fix(m) {
      return { at: 0, span: m[0], to: cap(m[1]!, "for") + " " + m[2] };
    },
    why: "Use \"for\" with a length of time and \"since\" with a starting point.",
  },
  {
    // "I am agree" → "I agree"
    re: W(`([Aa]m|[Ii]s|[Aa]re) agree`),
    fix(m) {
      return { at: 0, span: m[0], to: m[1]!.toLowerCase() === "is" ? "agrees" : "agree" };
    },
    why: "\"Agree\" is a verb: say \"I agree\", not \"I am agree\".",
  },
  {
    // "Although X, but Y" / "Because X, so Y": drop the second conjunction
    re: /(?<=(?:^|[.!?]\s+)(?:Although|Though|Even though|Because(?! of))\b[^.!?;:,]*?,\s+)(but|so)\s+(?!(?:also|that|many|much|far|long|few|little)\b)/gu,
    fix(m, text) {
      const at = m.index ?? 0;
      const head = text.slice(0, at).match(/(?:^|[.!?]\s+)(Although|Though|Even though|Because(?! of))\b[^.!?,]*,\s*$/u)?.[1];
      if (!head) return null;
      if ((head === "Because") !== (m[1] === "so")) return null; // only Although…but and Because…so
      return { at: 0, span: m[0], to: "" };
    },
    why: "Use one linking word, not two: \"Although it rained, we went\" (no \"but\").",
  },
];

export const learnerGrammar: Rule = {
  id: "learner-grammar",
  category: "grammar",
  description: "Fixes learners' grammar mistakes such as \"he always study\", \"depend of\" and \"since three years\".",
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    for (const p of PATTERNS) {
      p.re.lastIndex = 0;
      for (const m of text.matchAll(p.re)) {
        const f = p.fix(m, text);
        if (!f) continue;
        const start = (m.index ?? 0) + f.at;
        const to = f.to ? cap(f.span, f.to) : f.to;
        out.push(makeSuggestion({
          start, end: start + f.span.length, original: f.span, replacements: [to],
          category: "grammar", confidence: 0.8, source: "library", ruleId: "learner-grammar",
          explanation: p.why,
        }));
      }
    }
    return out;
  },
};
