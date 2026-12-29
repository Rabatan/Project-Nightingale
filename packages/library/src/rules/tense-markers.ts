import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/**
 * Tense that clashes with a time expression in the same clause, common in South Asian,
 * Arabic, Chinese and Spanish speakers' English:
 *   "We visit the office last month" → "visited"
 *   "I have seen him yesterday"      → "saw"
 *   "I am living here since 2015"    → "have been living"
 * Each pattern needs both the verb and the time expression inside one clause, and
 * backs off whenever the sentence could be correct (questions, relative clauses,
 * reported speech, "last year's", "since" meaning "because").
 */

/** Base verb → simple past. Only verbs whose base can't be read as past ("put", "read", "cut" are left out). */
const PAST: Record<string, string> = {
  go: "went", come: "came", eat: "ate", take: "took", give: "gave", tell: "told", buy: "bought",
  bring: "brought", write: "wrote", speak: "spoke", forget: "forgot", get: "got", drive: "drove",
  see: "saw", meet: "met", leave: "left", lose: "lost", find: "found", pay: "paid", send: "sent",
  spend: "spent", visit: "visited", call: "called", ask: "asked", start: "started", finish: "finished",
  arrive: "arrived", move: "moved", join: "joined", order: "ordered", book: "booked", reply: "replied",
  receive: "received", sign: "signed", submit: "submitted", attend: "attended", buys: "bought",
  complete: "completed", inform: "informed", travel: "travelled", contact: "contacted", decide: "decided",
  tells: "told", goes: "went", comes: "came", gives: "gave", takes: "took", sends: "sent", calls: "called",
};
/** Verbs whose -s form we accept after he/she ("Yesterday he goes" → "went"). Reporting verbs are left out. */
const S_FORMS = new Set(["goes", "comes", "gives", "takes", "sends", "calls", "buys"]);

/** Past participle → simple past, for "have seen … yesterday" → "saw". Regular -ed participles map to themselves. */
const PP_TO_PAST: Record<string, string> = {
  seen: "saw", gone: "went", written: "wrote", taken: "took", given: "gave", eaten: "ate", done: "did",
  spoken: "spoke", driven: "drove", chosen: "chose", broken: "broke", forgotten: "forgot", come: "came",
  sent: "sent", bought: "bought", met: "met", made: "made", paid: "paid", told: "told", lost: "lost",
  left: "left", found: "found", brought: "brought", spent: "spent", heard: "heard", won: "won", got: "got",
};

const DAY = "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday";
const LAST = `last (?:night|week|weekend|month|year|summer|winter|spring|autumn|term|semester|${DAY})`;
const AGO = "(?:\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|a few|few|several) (?:seconds?|minutes?|hours?|days?|nights?|weeks?|months?|years?|decades?) ago";
/** A finished past time. "since/from/the … last week" and "last week's" are not markers. */
const PAST_MARKER = new RegExp(
  `(?<![\\p{L}'’])(?<!(?:since|from|the|of|until|till|than|this|before|after) )(?:yesterday|${LAST}|${AGO})(?![\\p{L}'’])`, "giu");
const YEAR_MARKER = /(?<![\p{L}'’])(?<!(?:since|from|between|until|till|to|before|after|of) )in (?:19|20)\d\d(?![\p{N}\p{L}])/giu;

const SUBJECT = "(?:I|[Ww]e|[Tt]hey|[Yy]ou|[Hh]e|[Ss]he|(?:[Mm]y|[Oo]ur|[Yy]our|[Hh]is|[Hh]er|[Tt]heir|[Tt]he) (?:\\p{Ll}+ )?\\p{Ll}+)";
/** Words before a subject that make a bare verb right: "did you go", "saw him leave", "let them come". */
const BLOCK_BEFORE = new Set(("do does did don't doesn't didn't can can't could couldn't will won't would wouldn't shall should " +
  "shouldn't may might must let lets make makes made help helps helped watch watched see saw seen hear heard have has had " +
  "to not if whether why how where when what who which that please").split(" "));
const AUX_AFTER = /^(?:is|was|were|are|has|had|have|will|would|can|could|should|must|may|might|does|did|do)$/;
/** Habit or future words: "Last year I visit my aunt every Sunday" is a different problem. */
const HABIT = /\b(?:every|usually|always|often|normally|generally|sometimes|still|will|tomorrow|next|going to|now|today|nowadays|these days)\b/i;
/** Comparisons: "We pay less than we did a year ago", "the same bus as last year". */
const COMPARE = /\b(?:than|as|compared|like|unlike|same)\b/i;
/** Clause breaks. A leading time phrase ("Yesterday, I…") is merged into the next clause. */
const BREAK = /[.!?;:]+\s*|,\s*|\s+(?:but|and|so|because|although|though|while|whereas|then|that|who|which)\s+/giu;

const cap = (orig: string, r: string) => (/^\p{Lu}/u.test(orig) ? r[0]!.toUpperCase() + r.slice(1) : r);
const prevWord = (text: string, at: number) =>
  (text.slice(0, at).match(/([\p{L}'’]+)[^\p{L}'’]*$/u)?.[1] ?? "").toLowerCase().replace("’", "'");
const isPastForm = (w: string) => /^\p{Ll}+ed$/u.test(w) || w === "did" || Object.values(PAST).includes(w) || w in PP_TO_PAST;

interface Clause { start: number; text: string }

function clauses(text: string): Clause[] {
  const out: Clause[] = [];
  let last = 0;
  BREAK.lastIndex = 0;
  for (const m of text.matchAll(BREAK)) {
    out.push({ start: last, text: text.slice(last, m.index) });
    last = (m.index ?? 0) + m[0].length;
  }
  out.push({ start: last, text: text.slice(last) });
  // "Yesterday, I go…": a clause that is only a time phrase belongs to the next one.
  const merged: Clause[] = [];
  for (let i = 0; i < out.length; i++) {
    const c = out[i]!;
    const only = new RegExp(`^(?:yesterday|${LAST}|${AGO})$`, "iu");
    if (only.test(c.text.trim()) && out[i + 1]) {
      const n = out[i + 1]!;
      out[i + 1] = { start: c.start, text: text.slice(c.start, n.start + n.text.length) };
      continue;
    }
    merged.push(c);
  }
  return merged.filter((c) => c.text.trim());
}

function markersIn(c: Clause, years: boolean): { at: number; len: number }[] {
  const res: { at: number; len: number }[] = [];
  for (const re of years ? [PAST_MARKER, YEAR_MARKER] : [PAST_MARKER]) {
    re.lastIndex = 0;
    for (const m of c.text.matchAll(re)) res.push({ at: m.index ?? 0, len: m[0].length });
  }
  return res;
}

type Hit = { start: number; end: number; original: string; to: string[]; why: string };

/** "We visit the office last month" → "visited". */
function bareVerb(text: string, c: Clause): Hit[] {
  const marks = markersIn(c, false);
  if (!marks.length || HABIT.test(c.text) || COMPARE.test(c.text)) return [];
  const re = new RegExp(`(?<![\\p{L}'’])(${SUBJECT}) (${Object.keys(PAST).join("|")})(?![\\p{L}'’-])`, "gu");
  const out: Hit[] = [];
  for (const m of c.text.matchAll(re)) {
    const subj = m[1]!, verb = m[2]!;
    const at = (m.index ?? 0), vAt = at + subj.length + 1;
    const pronoun = /^(?:I|we|they|you|he|she)$/i.test(subj);
    const third = /^(?:he|she)$/i.test(subj);
    if (S_FORMS.has(verb) && !third) continue; // "the client sends" stays out
    if (/s$/.test(verb) && !S_FORMS.has(verb)) continue;
    const before = prevWord(text, c.start + at);
    if (BLOCK_BEFORE.has(before) || before.endsWith("n't")) continue;
    const [after = "", after2 = ""] = (c.text.slice(vAt + verb.length).match(/[\p{L}'’]+/gu) ?? []).map((w) => w.toLowerCase());
    if (AUX_AFTER.test(after)) continue;
    // A noun subject may start a compound noun ("the sales call ended", "the client visit reports were late"):
    // the word after must not be a verb, nor a plural noun that is itself followed by a verb.
    if (!pronoun && isPastForm(after)) continue;
    if (!pronoun && /^\p{Ll}+s$/u.test(after) && !/^(?:us|this|his|its)$/.test(after) &&
      (!after2 || AUX_AFTER.test(after2) || isPastForm(after2) || /^\p{Ll}+s$/u.test(after2))) continue;
    // Reported speech: "He tells me she left yesterday": a past verb sits between this verb and the marker.
    const firstMark = marks.find((k) => k.at > vAt);
    const between = firstMark ? c.text.slice(vAt + verb.length, firstMark.at) : "";
    if (between.split(/[^\p{L}'’]+/u).some((w) => isPastForm(w.toLowerCase()))) continue;
    out.push({
      start: c.start + vAt, end: c.start + vAt + verb.length, original: verb, to: [cap(verb, PAST[verb]!)],
      why: "The time phrase puts this in the past, so use the past tense.",
    });
    break; // one per clause
  }
  return out;
}

/** "I have seen him yesterday" → "saw"; "She has joined in 2019" → "joined". */
function perfectWithPast(text: string, c: Clause): Hit[] {
  const marks = markersIn(c, true);
  if (!marks.length || /\b(?:since|from|between|until|till|now|today|so far|yet|ever|already|just)\b/i.test(c.text)) return [];
  const re = /(?<![\p{L}'’])(?:I|[Ww]e|[Tt]hey|[Yy]ou|[Hh]e|[Ss]he|[Ii]t|\p{Ll}+) (have|has|'ve) (\p{Ll}+)(?![\p{L}'’-])/gu;
  const out: Hit[] = [];
  for (const m of c.text.matchAll(re)) {
    const pp = m[2]!;
    if (pp === "been" || pp === "had" || pp === "got") continue;
    const past = PP_TO_PAST[pp] ?? (/^\p{Ll}{2,}ed$/u.test(pp) && !/^(?:need|feed|bleed|breed|speed|seed|weed|shed|bed|red|wed|led|fed|bred|sled)$/.test(pp) ? pp : undefined);
    if (!past) continue;
    const at = (m.index ?? 0) + m[0].indexOf(` ${m[1]} `) + 1;
    // "would have seen him yesterday", "should've finished it last week": the perfect is right after a modal.
    const before = c.text.slice(0, at).trim().split(/\s+/).slice(-2).join(" ").toLowerCase();
    if (/\b(?:would|could|should|might|must|may|will|to|not)\b/.test(before)) continue;
    if (!marks.some((k) => k.at > at)) continue; // the time phrase must come after the verb
    const span = `${m[1]} ${pp}`;
    out.push({
      start: c.start + at, end: c.start + at + span.length, original: span, to: [past],
      why: "With a finished time such as \"yesterday\" or \"last year\", use the simple past, not \"have\" + participle.",
    });
    break;
  }
  return out;
}

const MONTH = "January|February|March|April|May|June|July|August|September|October|November|December";
/** "since" + a starting point (not "since you…", which means "because"). */
const SINCE_POINT = new RegExp(
  `(?<![\\p{L}'’])since (?:(?:19|20)\\d\\d|${MONTH}|${DAY}|${LAST}|yesterday|morning|this morning|childhood|birth|(?:his|her|my|our|their) (?:birth|childhood)|` +
  `\\d{1,2}(?:[:.]\\d\\d)? ?(?:am|pm|a\\.m\\.|p\\.m\\.|o'clock)|the (?:wedding|morning|weekend|summer|lockdown|pandemic|start|beginning))(?=\\s*(?:[.,;!?]|$|and\\b|but\\b))`, "giu");

/** Present form → [participle for "have X", -ing form] for "I know him since…" → "have known". */
const SINCE_VERB: Record<string, [string, string | null]> = {
  know: ["known", null], live: ["lived", "living"], work: ["worked", "working"], stay: ["stayed", "staying"],
  study: ["studied", "studying"], teach: ["taught", "teaching"], wait: ["waited", "waiting"], use: ["used", "using"],
};

/** "I am living here since 2015" → "have been living"; "I know him since childhood" → "have known". */
function presentWithSince(text: string, c: Clause): Hit[] {
  SINCE_POINT.lastIndex = 0;
  const point = SINCE_POINT.exec(c.text);
  if (!point) return [];
  const head = c.text.slice(0, point.index);
  const out: Hit[] = [];
  // Continuous: "am/is/are + -ing".
  const cont = new RegExp(`(?<![\\p{L}'’])(${SUBJECT}) (am|is|are) (\\p{Ll}{2,}ing)(?![\\p{L}'’])`, "gu").exec(head);
  if (cont && !BLOCK_BEFORE.has(prevWord(text, c.start + cont.index)) && !/^(?:going)$/.test(cont[3]!)) {
    const be = cont[2]!;
    const at = cont.index + cont[1]!.length + 1, span = `${be} ${cont[3]}`;
    out.push({
      start: c.start + at, end: c.start + at + span.length, original: span, to: [`${be === "is" ? "has" : "have"} been ${cont[3]}`],
      why: "With \"since\" and a starting point, use the present perfect: \"have been living since 2015\".",
    });
    return out;
  }
  // Simple present of a few verbs that mean a state or habit.
  const simple = new RegExp(`(?<![\\p{L}'’])(${SUBJECT}) (${Object.keys(SINCE_VERB).map((v) => `${v}|${v.replace(/y$/, "ie")}s|${v}s`).join("|")})(?![\\p{L}'’])`, "gu").exec(head);
  if (simple && !BLOCK_BEFORE.has(prevWord(text, c.start + simple.index))) {
    const verb = simple[2]!, base = Object.keys(SINCE_VERB).find((v) => verb === v || verb === `${v}s` || verb === `${v.replace(/y$/, "ie")}s`)!;
    const third = verb !== base;
    const pronoun = /^(?:I|we|they|you)$/i.test(simple[1]!);
    if (!third && !pronoun) return out; // "the kids live since…": rare; leave plural nouns alone
    const aux = third ? "has" : "have";
    const [pp, ing] = SINCE_VERB[base]!;
    const at = simple.index + simple[1]!.length + 1;
    out.push({
      start: c.start + at, end: c.start + at + verb.length, original: verb,
      to: ing ? [`${aux} been ${ing}`, `${aux} ${pp}`] : [`${aux} ${pp}`],
      why: "With \"since\" and a starting point, use the present perfect: \"have known him since…\".",
    });
  }
  return out;
}

export const tenseMarkers: Rule = {
  id: "tense-markers",
  category: "grammar",
  description: "Fixes tenses that clash with a time phrase: \"we visit last month\", \"have seen him yesterday\", \"am living here since 2015\".",
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    for (const c of clauses(text)) {
      if (/\?\s*$/.test(text.slice(c.start, c.start + c.text.length + 2))) continue; // questions: too many correct readings
      for (const h of [...bareVerb(text, c), ...perfectWithPast(text, c), ...presentWithSince(text, c)]) {
        out.push(makeSuggestion({
          start: h.start, end: h.end, original: h.original, replacements: h.to,
          category: "grammar", confidence: 0.8, source: "library", ruleId: "tense-markers", explanation: h.why,
        }));
      }
    }
    return out;
  },
};
