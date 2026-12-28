import type { Rule } from "../rule.js";
import { phraseRule, type Phrase } from "./phrase.js";

/**
 * Apostrophe mistakes: contractions typed without the apostrophe ("dont", "Im", "Ive"),
 * "its" where "it's" is meant and the reverse, and apostrophes used to make plurals
 * ("two apple's"). Each pattern only fires where the other reading is impossible, so
 * "as is his wont", "she lets me", "its own", "my car's in the garage" stay unflagged.
 */

// Contractions whose apostrophe-less spelling is not an English word.
const NOT_WORDS: Record<string, string> = {
  dont: "don't", doesnt: "doesn't", didnt: "didn't", isnt: "isn't", wasnt: "wasn't", werent: "weren't",
  arent: "aren't", couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't", havent: "haven't",
  hasnt: "hasn't", hadnt: "hadn't", mustnt: "mustn't", neednt: "needn't", youre: "you're", theyre: "they're",
  thats: "that's", whats: "what's", theres: "there's", youve: "you've", weve: "we've", theyve: "they've",
  youll: "you'll", theyll: "they'll", wouldve: "would've", couldve: "could've", shouldve: "should've",
};

const notWords: Phrase[] = Object.entries(NOT_WORDS).map(([bare, full]) => ({
  find: `(${bare})`,
  fix: full,
  why: `"${full}" needs an apostrophe.`,
}));

// "cant" (insincere talk) and "wont" (habit) are real words, but never before a bare verb.
const VERB_AFTER = "(?:be|let|stop|work|start|happen|help|believe|wait|find|get|go|come|do|make|take|see|say|tell|afford|stand|remember|open|load|connect|access|approve|attend|join|reply|send|pay|sleep|eat|understand|hear|think|imagine|hold|keep|leave|change|fix|use|login|log|sign|print|move|accept|have|need|want|even|really|just|ever|always|never|possibly)";

// Words that can follow "it's" (it is / it has) but never the possessive "its".
const ITS_IS = "(?:already|almost|raining|snowing|pouring|freezing|gonna|never|always|probably|definitely|literally|actually|too)(?![\\p{L}-])";
const ITS_IS_ADJ_TO = "(?:hard|easy|nice|good|great|impossible|possible|difficult|important|better|best|safe|fun|sad|useful|necessary|worth)";

// Nouns that "its" commonly owns; after a preposition or a transitive verb, "it's" + one of
// these is the possessive ("on it's way", "changed it's logo").
const OWNED = "(?:way|kind|type|name|size|shape|place|value|price|users|customers|members|staff|employees|logo|website|app|services|products|history|origin|future|goals?|mission|purpose|survey|report|results|data|contents|design|features|quality|launch|release|parent|owner|polic(?:y|ies)|rules|budget|share|surface|height|weight|length|colou?r|brand|name|headquarters|office|offices|annual|own)";
const OWNING_VERB = "(?:changed|updated|lost|launched|announced|released|redesigned|raised|cut|improved|reduced|increased|opened|closed|sold|expanded|moved|renamed|published|posted|doubled|halved|lowered)";

// Quantifiers that force a plural noun: "two chair's" can only mean "two chairs".
const QUANT = "(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|hundred|several|many|few|various|multiple|both|these|those|numerous|all)";
// After the noun: a word that cannot start the possessed noun phrase, or punctuation.
const AFTER_PLURAL = "(?=\\s*[.,!?;:]|\\s+(?:and|or|but|at|in|on|for|from|with|about|to|this|that|these|were|are|have|had|will|would|can|could|which|who|so|because|than|plus|last|each|every|of|left|ago|per)\\b)";
// Possessives that are right after a quantifier: "many people's", "all today's news".
const IRREGULAR = "(?:people|children|men|women|today|tomorrow|yesterday|everyone|everybody|year|month|week|day|hour|minute|night|world|mankind)";

function plural(base: string): string {
  if (/(?:s|x|z|ch|sh)$/i.test(base)) return base + "es";
  if (/[^aeiou]y$/i.test(base)) return base.slice(0, -1) + "ies";
  return base + "s";
}

const rule = phraseRule({
  id: "apostrophes",
  category: "grammar",
  description: "Fixes missing apostrophes in contractions (\"dont\", \"Im\"), its/it's, and apostrophes in plurals (\"two apple's\").",
  confidence: 0.9,
  phrases: [
    ...notWords,
    { find: "(Im|im)(?= (?:\\p{Ll}|I\\b))", fix: "I'm", why: "\"I'm\" (I am) needs an apostrophe.", caseSensitive: true },
    // "Ive" is also a surname ("Jony Ive"), so not after a capitalised word.
    { find: "(?<!\\p{Lu}\\p{Ll}* )(Ive|ive)(?= (?:been|got|had|done|seen|made|sent|attached|finished|never|just|always|already|heard|read|told|tried|asked|added|updated|checked|received|uploaded|shared|completed|booked|forgotten|lost|found|started|written|spoken|called|noticed|decided|worked|lived|known|missed|changed|fixed)\\b)", fix: "I've", why: "\"I've\" (I have) needs an apostrophe.", caseSensitive: true },
    { find: `(cant)(?= ${VERB_AFTER}\\b)`, fix: "can't", why: "\"Can't\" (cannot) needs an apostrophe." },
    { find: `(wont)(?= ${VERB_AFTER}\\b)`, fix: "won't", why: "\"Won't\" (will not) needs an apostrophe." },
    // "Lets" with no subject before it is "let's" (let us): "Lets meet at six."
    { find: "(?<=(?:^|[.!?,]\\s+))(Lets|lets)(?= (?:go|meet|get|start|do|try|have|see|talk|discuss|grab|catch|make|take|keep|plan|hope|not|eat|play|wait|move|check|finish|begin|work|focus|call|review|celebrate|wrap|schedule)\\b)", fix: "let's", why: "Use \"let's\" (let us) to suggest doing something together." },
    { find: `(its)(?= ${ITS_IS}\\b)`, fix: "it's", why: "Use \"it's\" (it is / it has) here; \"its\" shows possession." },
    { find: `(its)(?= ${ITS_IS_ADJ_TO} to\\b)`, fix: "it's", why: "Use \"it's\" (it is) here; \"its\" shows possession." },
    { find: `(?<=\\b(?:on|of|in|into|from|with|by|for|at|to|about|under) )(it's|it’s)(?= ${OWNED}\\b)`, fix: "its", why: "Use \"its\" to show possession; \"it's\" means \"it is\"." },
    { find: `(?<=\\b${OWNING_VERB} )(it's|it’s)(?= ${OWNED}\\b)`, fix: "its", why: "Use \"its\" to show possession; \"it's\" means \"it is\"." },
    {
      find: `(?<=\\b${QUANT} )(?!${IRREGULAR}['’])([\\p{L}][\\p{L}-]*)['’]s${AFTER_PLURAL}`,
      replace: (m) => [plural(m[1]!)],
      why: "Plurals don't take an apostrophe.",
    },
  ],
});

/**
 * "Wont" is a real word in "as is his wont" and "she was wont to sing": there, other
 * checkers must not change it ("wont" → "want").
 */
function acceptsWont(text: string, start: number, end: number, replacement: string): boolean {
  if (text.slice(start, end).toLowerCase() !== "wont" || replacement.toLowerCase() === "won't") return true;
  const before = text.slice(0, start).match(/([\p{L}]+)\s+$/u)?.[1]?.toLowerCase() ?? "";
  const idiom = /^(?:his|her|their|its|my|your|our)$/.test(before) || /^\s+to\b/i.test(text.slice(end));
  return !idiom;
}

export const apostrophes: Rule = { ...rule, accepts: acceptsWont };
