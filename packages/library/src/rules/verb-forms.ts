import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/**
 * Wrong verb forms after auxiliaries, modals and "to", common in learners' English:
 *   "has went" → "has gone", "should came" → "should come",
 *   "want to went" → "want to go", "must to submit" → "must submit".
 * Each pattern only fires where the correct reading is (almost) impossible.
 */

/** Simple past → past participle, only where the two differ. Left out: forgot, got (dialects differ), rose (a noun: "have rose bushes"). */
const PARTICIPLE: Record<string, string> = {
  went: "gone", came: "come", ate: "eaten", took: "taken", wrote: "written", began: "begun",
  broke: "broken", saw: "seen", drank: "drunk", spoke: "spoken", gave: "given", knew: "known",
  threw: "thrown", flew: "flown", chose: "chosen", drove: "driven", stole: "stolen", wore: "worn",
  ran: "run", rode: "ridden", sang: "sung", swam: "swum", shook: "shaken", fell: "fallen",
  grew: "grown", hid: "hidden", forgave: "forgiven", mistook: "mistaken", undertook: "undertaken",
  overtook: "overtaken", became: "become", did: "done",
};

/** Simple past → base form, for unambiguous irregular verbs. "saw" is handled apart: "you can saw the plank". */
const BASE: Record<string, string> = {
  went: "go", came: "come", ate: "eat", took: "take", gave: "give", told: "tell", knew: "know",
  bought: "buy", brought: "bring", wrote: "write", spoke: "speak", broke: "break", forgot: "forget",
  got: "get", thought: "think", understood: "understand", drove: "drive", chose: "choose",
  drank: "drink", began: "begin", ran: "run", flew: "fly", threw: "throw", wore: "wear",
  stole: "steal", sent: "send", spent: "spend", paid: "pay", left: "leave", lost: "lose",
  made: "make", met: "meet", said: "say", heard: "hear", kept: "keep", taught: "teach", became: "become",
};

const ADV = "(?:(?:already|just|never|ever|not|recently|finally|also|always|still|really|probably|definitely|surely) )?";
const MODAL = "can|could|will|would|shall|should|may|might|must|can['’]t|cannot|couldn['’]t|won['’]t|wouldn['’]t|shouldn['’]t|mustn['’]t";
/** A word before the modal that makes it a noun: "the will", "a can", "with all his might", "in May". */
const NOUN_BEFORE = new Set(("the a an his her my your our their its this that all of in by against with from " +
  "last next early late since until free own").split(" "));
/** Verbs and adjectives that take "to + base verb": "want to go", "able to come". */
const TO_HEAD = new Set(("want wants wanted wanting need needs needed needing try tries tried trying decide decides " +
  "decided deciding plan plans planned planning hope hopes hoped hoping remember remembers remembered forget forgets " +
  "forgot choose chooses chose like likes liked love loves loved going used able unable agree agrees agreed refuse " +
  "refused refuses promise promised promises manage managed manages learn learned learnt start started begin began " +
  "continue continued expect expected wish wished prefer preferred seem seems seemed allowed asked told ready " +
  "happy glad sorry order have has had ought").split(" "));
/** Past forms that double as adjectives: "paid leave", "lost luggage", "left side", "sent items". */
const ADJ_PAST = new Set("paid lost left sent spent made kept".split(" "));
const PRONOUN = new Set("i you he she it we they who which".split(" "));
const CAN_NOUN = new Set("watering trash garbage tin paint spray soda beer oil gas jerry milk".split(" "));

const baseOf = (past: string) => (past.toLowerCase() === "saw" ? "see" : BASE[past.toLowerCase()]!);
/** Words that mean "saw" is about cutting: "can saw the plank in half", "could saw through it". */
const SAW_CUT = /\b(?:wood|woods|plank|planks|board|boards|branch|branches|log|logs|tree|trees|pipe|pipes|timber|lumber|metal|beam|beams|bone|bones|limb|limbs|leg|legs|through|off|half|down|apart|into|pieces)\b/;
const prevWord = (text: string, at: number) =>
  (text.slice(0, at).match(/([\p{L}'’]+)[^\p{L}'’]*$/u)?.[1] ?? "").toLowerCase().replace("’", "'");
const W = (s: string) => new RegExp(`(?<![\\p{L}'’-])${s}(?![\\p{L}'’-])`, "giu");
const cap = (orig: string, r: string) => (/^\p{Lu}/u.test(orig) ? r[0]!.toUpperCase() + r.slice(1) : r);

interface Pattern {
  re: RegExp;
  fix(m: RegExpMatchArray, text: string): { at: number; span: string; to: string } | null;
  why(m: RegExpMatchArray): string;
}

/** A capital "May"/"Will"/"Can" mid-sentence is a month or a name. */
const isProperMid = (text: string, at: number, word: string) =>
  /^\p{Lu}/u.test(word) && !/(?:^|[.!?:]\s+|["“(]\s*)$/u.test(text.slice(0, at));

const PATTERNS: Pattern[] = [
  {
    // "has went" → "has gone", "had already ate" → "had already eaten"
    re: W(`((?:have|has|had|having) ${ADV})(${Object.keys(PARTICIPLE).join("|")})`),
    fix(m) {
      const past = m[2]!;
      return { at: 0, span: m[0], to: m[1]! + cap(past, PARTICIPLE[past.toLowerCase()]!) };
    },
    why: (m) => `After "${m[1]!.split(" ")[0]!.toLowerCase()}", use the past participle "${PARTICIPLE[m[2]!.toLowerCase()]}".`,
  },
  {
    // "should came" → "should come"
    re: W(`((${MODAL}) ${ADV})(${[...Object.keys(BASE), "saw"].join("|")})`),
    fix(m, text) {
      const at = m.index ?? 0;
      // "saw" is also a verb (to cut): leave it when something is being cut nearby.
      if (m[3]!.toLowerCase() === "saw") {
        const next = text.slice(at + m[0].length).split(/[.!?;:,]/)[0]!.split(/\s+/).slice(0, 6).join(" ").toLowerCase();
        if (SAW_CUT.test(next)) return null;
      }
      if (NOUN_BEFORE.has(prevWord(text, at)) || isProperMid(text, at, m[2]!)) return null;
      if (/^(?:Will|May)$/.test(m[2]!)) return null; // "Will gave a talk": a name, not a question
      const past = m[3]!;
      return { at: 0, span: m[0], to: m[1]! + cap(past, baseOf(past)) };
    },
    why: (m) => `After "${m[2]!.toLowerCase()}", use the base form "${baseOf(m[3]!)}".`,
  },
  {
    // "want to went" → "want to go" (only after a verb or adjective that takes "to + verb")
    re: W(`(to) (${Object.keys(BASE).join("|")})`),
    fix(m, text) {
      if (m[1] !== "to" || m[2] !== m[2]!.toLowerCase()) return null; // "to Left Bank", "To" headings
      if (!TO_HEAD.has(prevWord(text, m.index ?? 0))) return null;
      // These also work as adjectives ("agreed to paid leave", "used to lost luggage"): need an object after them.
      const rest = text.slice((m.index ?? 0) + m[0].length);
      if (ADJ_PAST.has(m[2]!) && !/^ (?:the|a|an|my|your|his|her|our|their|its|it|them|him|me|us|some|any|this|that|money)(?![\p{L}'’])/u.test(rest)) return null;
      return { at: 0, span: m[0], to: `to ${BASE[m[2]!]}` };
    },
    why: (m) => `After "to", use the base form "${BASE[m[2]!.toLowerCase()]}".`,
  },
  {
    // "must to submit" → "must submit"
    re: W(`(must|should|can|could|might|will|would|shall) to (\\p{Ll}+)`),
    fix(m, text) {
      const at = m.index ?? 0;
      const prev = prevWord(text, at), modal = m[1]!.toLowerCase();
      if (NOUN_BEFORE.has(prev) || isProperMid(text, at, m[1]!)) return null;
      // "a strong will to live", "with all his might to push", "a watering can to water": nouns, not modals.
      if ((modal === "will" || modal === "might") && !PRONOUN.has(prev)) return null;
      if (modal === "can" && CAN_NOUN.has(prev)) return null;
      if (/^(?:the|a|an|this|that|these|those|my|your|his|her|our|their|its|be|and|or|me|him|us|them)$/.test(m[2]!)) return null;
      return { at: 0, span: m[0], to: `${m[1]} ${m[2]}` };
    },
    why: (m) => `After "${m[1]!.toLowerCase()}", drop "to": "${m[1]!.toLowerCase()} ${m[2]}".`,
  },
];

export const verbForms: Rule = {
  id: "verb-forms",
  category: "grammar",
  description: "Fixes verb forms after have, modals and \"to\": \"has went\", \"should came\", \"must to go\".",
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    for (const p of PATTERNS) {
      p.re.lastIndex = 0;
      for (const m of text.matchAll(p.re)) {
        const f = p.fix(m, text);
        if (!f) continue;
        const start = (m.index ?? 0) + f.at;
        out.push(makeSuggestion({
          start, end: start + f.span.length, original: f.span, replacements: [f.to],
          category: "grammar", confidence: 0.85, source: "library", ruleId: "verb-forms", explanation: p.why(m),
        }));
      }
    }
    return out;
  },
};
