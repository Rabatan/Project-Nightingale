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
  reply: "replies", ask: "asks", feel: "feels", enjoy: "enjoys", prefer: "prefers", understand: "understands",
  remember: "remembers", give: "gives", tell: "tells", bring: "brings", keep: "keeps",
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

/** Regular -s form of a verb: return → returns, crash → crashes, try → tries. */
const plus3 = (v: string) => /(?:s|sh|ch|x|z)$/.test(v) ? v + "es" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ies" : v + "s";

// Singular software nouns that are the subject in bug reports and code reviews.
const TECH_SUBJ = "function|method|script|command|endpoint|service|module|class|query|job|server|handler|helper|" +
  "parser|worker|hook|component|library|package|program|app|tool|request|plugin|middleware|controller|test";
// Verbs whose base form can't be a noun right before "a"/"the"/"null" in this slot.
// Left out: verbs that also form compounds with these nouns ("function call", "server load", "app store").
const TECH_VERB = "return|fail|throw|crash|need|send|create|contain|include|expect|require|accept|handle|" +
  "print|save|cause|trigger|skip|ignore|generate|produce|emit|parse|fetch|take";
const OBJ_START = "a|an|the|null|undefined|true|false|nothing|no|all|every|each|this|that|these|those|its|my|our|your|their|\\d";

// Heads that end in -s but are singular or uncountable ("The news from…", "The status of…").
const SINGULAR_S = /(?:ss|us|is|ics|ous)$|^(?:news|series|species|means|lens|gas|atlas|canvas|chaos|bias|odds|headquarters|whereabouts)$/;
const AGREE_PL: Record<string, string> = {
  is: "are", was: "were", has: "have", does: "do", shows: "show", says: "say", contains: "contain",
  includes: "include", needs: "need", fails: "fail", looks: "look", seems: "seem", returns: "return",
};
// Singular people and things that can't take a plural verb in British English either
// (collective nouns such as team, family, company and government are left out on purpose).
const ROLES = "manager|boss|teacher|principal|landlord|landlady|client|doctor|director|owner|driver|supervisor|professor|tutor";
const THINGS = "phone|laptop|computer|car|house|flat|apartment|room|bike|account|printer|app|website|fridge|camera|battery|bag|router|charger";
const POSS = "(?:My|Your|His|Her|Our|Their|my|your|his|her|our|their)";
const NUM_PL = "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|many|several|dozens|hundreds|thousands";
// Sums of time or money take a singular verb: "There is ten minutes left".
const AMOUNT = "minutes|hours|seconds|days|weeks|months|years|dollars|pounds|rupees|euros|miles|kilometres|kilometers|km|percent|per";
const TO_SING: Record<string, string> = { are: "is", were: "was", have: "has", do: "does", "don't": "doesn't" };
const toSing = (v: string) => TO_SING[v.toLowerCase()] ?? S3[v.toLowerCase()];
const NOT_SLOT = "(?!(?:that|which|who|whom|whose|where|when|and|or|but|is|are|was|were|has|have)\\b)";

const PATTERNS: Pattern[] = [
  {
    // "The parse() function return a dict" → "returns"
    re: WI(`(?:the|this|that|each|every|our|my|your|its) (?:[\\p{L}\\p{N}_.()-]+ )?(?:${TECH_SUBJ}) (${TECH_VERB})(?= (?:${OBJ_START})(?![\\p{L}'’]))`),
    fix(m, text) {
      // "does the function return", "make the function return": the bare verb is right.
      const before = prevWord(text, m.index ?? 0);
      if (BLOCK_BEFORE.has(before) || before.endsWith("n't") || ["sure", "and", "or"].includes(before)) return null;
      const verb = m[1]!;
      return { at: m[0].length - verb.length, span: verb, to: cap(verb, plus3(verb.toLowerCase())) };
    },
    why: "The subject is singular, so the verb takes -s.",
  },
  {
    // "The logs from the nightly run shows" → "show": the verb agrees with "logs", not "run".
    re: new RegExp(`(?<=(?:^|[.!?]\\s+))(?:The|These|Those|All the|Our|My|Your|Their|Its|His|Her) (?:[\\p{L}\\p{N}-]+ )?(\\p{Ll}+s) (?:from|in|of|on|for|with|at|about|inside|under) (?:the|a|an|this|that|our|my|your|their|his|her|its|each|every|both|all|last|next) (?:${NOT_SLOT}[\\p{L}\\p{N}-]+ ){0,2}(${Object.keys(AGREE_PL).join("|")})(?![\\p{L}'’])`, "gu"),
    fix(m) {
      if (SINGULAR_S.test(m[1]!)) return null;
      const verb = m[2]!;
      return { at: m[0].length - verb.length, span: verb, to: AGREE_PL[verb]! };
    },
    why: "The subject is plural, so the verb must be plural too.",
  },
  {
    // "he always study" → "studies"; "My brother work" → "works"
    re: W(`((?:[Hh]e|[Ss]he)|(?:[Mm]y|[Hh]is|[Hh]er|[Oo]ur|[Yy]our|[Tt]heir) (?:${FAMILY})|(?<=(?:^|[.!?]\\s+))The (?:${FAMILY}|${ROLES})) ${ADV}(${verbs3})(?! (?:permit|visa|ethic|schedule|shift|experience|place|load|hours|station|history|life|ID|card)s?\\b)`),
    fix(m, text) {
      const at = m.index ?? 0;
      const before = prevWord(text, at);
      if (BLOCK_BEFORE.has(before) || before.endsWith("n't")) return null;
      // "and his brother live" may have a plural subject: "my sister and his brother live".
      if (before === "and" || before === "or" || before === "nor") return null;
      // A past-time sentence wants the past tense, not -s: leave it to the past-tense pattern.
      const sentence = (text.slice(0, at).split(/[.!?]\s+/).pop() ?? "") + (text.slice(at).split(/[.!?](?:\s|$)/)[0] ?? "");
      if (/\b(?:yesterday|last (?:night|week|month|year|weekend)|ago)\b/i.test(sentence)) return null;
      // "The client work was late": the verb-looking word is a noun in a compound.
      const after = text.slice(at + m[0].length).match(/^\s+([\p{L}'’]+)/u)?.[1]?.toLowerCase() ?? "";
      if (/^(?:is|was|were|are|has|had|will|would|can|could|should|must|may|might)$/.test(after)) return null;
      const verb = m[2]!;
      return { at: m[0].length - verb.length, span: verb, to: S3[verb]! };
    },
    why: "With he, she or a single person as the subject, the verb takes -s.",
  },
  {
    // "Each of the reports need" → "needs"
    re: WI(`(each|every one|neither|either) of (?:the|these|those|my|our|your|their|his|her) \\p{L}+s (${verbs3}|are|were|don't)(?![\\p{L}'’])`),
    fix(m) {
      const verb = m[2]!;
      // "Neither of them are…" is common and widely accepted; only each/every one is strict.
      if (TO_SING[verb.toLowerCase()] && !/^(?:each|every one)$/i.test(m[1]!) && !S3[verb.toLowerCase()]) return null;
      return { at: m[0].length - verb.length, span: verb, to: toSing(verb)! };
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

  {
    // "Every student in the class have to…" → "has" (sentence start, singular head noun)
    re: new RegExp(`(?<=(?:^|[.!?]\\s+))(?:Every|Each) (\\p{Ll}+) (?:(?:in|of|on|at|from|with) (?:the|this|that|our|my|your|their|his|her) \\p{Ll}+ )?(have|are|were|don't)(?![\\p{L}'’])`, "gu"),
    fix(m) {
      if (/(?<![su])s$/.test(m[1]!) || /^(?:one|day|time|week|year|morning|night|evening)$/.test(m[1]!)) return null;
      const verb = m[2]!;
      return { at: m[0].length - verb.length, span: verb, to: toSing(verb)! };
    },
    why: "\"Every…\" and \"Each…\" are singular, so the verb is singular too.",
  },
  {
    // "One of my friends live in Toronto" → "lives"; "One of the best features of this phone are" → "is"
    re: new RegExp(`(?<=(?:^|[.!?]\\s+))One of (?:the|my|our|your|his|her|their|these|those) (?:${NOT_SLOT}\\p{Ll}+ ){0,2}?(\\p{Ll}+s) (?:(?:of|in|at|from|on|for|with) (?:the|this|that|our|my|your|their|his|her|its|these|those) (?:${NOT_SLOT}[\\p{L}\\p{N}-]+ ){1,2}?)?(${verbs3}|are|were|don't)(?![\\p{L}'’])`, "gu"),
    fix(m) {
      if (SINGULAR_S.test(m[1]!)) return null;
      const verb = m[2]!;
      return { at: m[0].length - verb.length, span: verb, to: toSing(verb)! };
    },
    why: "The subject is \"one\", so the verb is singular.",
  },
  {
    // "There is many problems" → "There are many problems"
    re: new RegExp(`(?<![\\p{L}'’])(?:There|there) (is|was) (?=(?:${NUM_PL})(?![\\p{L}'’-]) (?!(?:${AMOUNT})\\b|of\\b))`, "gu"),
    fix(m) {
      const verb = m[1]!;
      return { at: m[0].length - verb.length - 1, span: verb, to: verb === "is" ? "are" : "were" };
    },
    why: "The noun after \"there\" is plural, so use \"there are\" / \"there were\".",
  },
  {
    // "My father don't like…" / "The app don't load" → "doesn't"; "My phone have no storage" / "It have" → "has"
    re: new RegExp(`(?<=(?:^|[.!?]\\s+|\\b(?:but|because|so|since|when|if) ))(?:${POSS} (?:${FAMILY})|(?:The|This|the|this|${POSS}) (?:${THINGS})|It|it) (have|don't)(?![\\p{L}'’])`, "gu"),
    fix(m, text) {
      const verb = m[1]!;
      if (/^it /i.test(m[0]) && verb === "don't") return null; // Harper already handles "it don't"
      // "make it have", "does it have", "will it have": the bare form is right after these.
      const before = prevWord(text, m.index ?? 0);
      if (BLOCK_BEFORE.has(before) || before.endsWith("n't")) return null;
      return { at: m[0].length - verb.length, span: verb, to: toSing(verb)! };
    },
    why: "The subject is singular, so the verb is singular too.",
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
