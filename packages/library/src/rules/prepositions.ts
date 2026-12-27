import { phraseRule } from "./phrase.js";

/**
 * Wrong prepositions after adjectives and verbs ("interested for", "afraid from",
 * "capable to do") and with times ("in Monday", "at the morning", "on 5 pm"),
 * common in the English of Urdu, Hindi, Arabic, Spanish and Chinese speakers.
 * Every pattern is narrowed so the correct look-alikes stay unflagged:
 * "good in a crisis", "afraid from the start", "arrived to find", "responsible of you",
 * "proud on the day", "in Monday's meeting", "the morning briefing", "night school",
 * "the weekend edition", "a look at January", "at 1900", "at 2019 levels".
 */

/** What may follow a time phrase, so attributive uses ("Monday trading", "night mode") never match. */
const AFTER_T = "(?=\\s*[.,!?;:)]|\\s*$| (?:and|or|but|so|because|when|while|before|after|until|for|with|by|at|on|in|to|from|next|last|this|every|each|I|we|you|he|she|they|it|the|my|our|morning|afternoon|evening|night|again|too|please|today|tomorrow|tonight|sharp)(?![\\p{L}'’]))";
const DAYS = "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday";
const MONTHS = "January|February|March|April|June|July|August|September|October|November|December";
// School subjects and skills, for "good in maths" → "good at maths". Not "good in a crisis / in red".
const SKILLS = "math|maths|mathematics|English|physics|chemistry|biology|science|history|geography|economics|accounting|statistics|drawing|painting|cooking|sports?|football|cricket|programming|coding|spelling|grammar|data analysis|public speaking";

/** Bare verb → -ing form: "handle" → "handling", "run" → "running", "die" → "dying". */
export function ingForm(verb: string): string {
  const v = verb.toLowerCase();
  if (v === "be" || v === "see" || /(?:ee|oe|ye)$/.test(v)) return v + "ing";
  if (v.endsWith("ie")) return v.slice(0, -2) + "ying";
  if (/[^aeiou]e$/.test(v)) return v.slice(0, -1) + "ing";
  if (/^[^aeiou]*[aeiou][bdgmnprt]$/.test(v)) return v + v.slice(-1) + "ing";
  return v + "ing";
}

export const prepositions = phraseRule({
  id: "prepositions",
  category: "grammar",
  description: "Fixes wrong prepositions such as \"interested for\", \"afraid from\", \"in Monday\" and \"at the morning\".",
  confidence: 0.85,
  phrases: [
    // ── after adjectives and verbs ──
    { find: "interested (?:for|on)(?! (?:years|months|weeks|ages|a while|long|now|" + DAYS + ")\\b)", fix: "interested in", why: "You are interested in something." },
    { find: "(?<=\\b(?:am|is|are|was|were|be|been|not|very|really|so|quite|pretty|I'm|you're|he's|she's|we're|they're) )good in(?= (?:" + SKILLS + ")(?![\\p{L}]))", fix: "good at", why: "You are good at a skill or subject." },
    { find: "afraid from(?! (?:the )?(?:very )?(?:start|beginning|outset|first|moment|day|childhood|then|now)\\b)", fix: "afraid of", why: "You are afraid of something." },
    { find: "(depend|depends|depended|depending) from(?! (?:day|time|week|month|year|case|person|place|one \\p{L}+) to\\b)", fix: "$1 on", why: "The verb is \"depend on\"." },
    { find: "([Aa]rrive|[Aa]rrives|[Aa]rrived|[Aa]rriving) to(?= the\\b)", fix: "$1 at", why: "You arrive at a place (or in a city), not \"to\" it.", caseSensitive: true },
    { find: "([Aa]rrive|[Aa]rrives|[Aa]rrived|[Aa]rriving) to(?= (?!(?:Mr|Mrs|Ms|Dr)\\b)\\p{Lu}\\p{Ll}+)", fix: "$1 in", why: "You arrive in a city or country, not \"to\" it.", caseSensitive: true },
    {
      find: "capable to (?!(?:the|a|an|his|her|my|your|our|their|this|that|it|me|him|us|them)\\b)(\\p{Ll}+)",
      replace: (m) => ["capable of " + ingForm(m[1]!)],
      why: "The pattern is \"capable of doing\".",
      caseSensitive: true,
    },
    { find: "proud on(?= (?:me|you|him|us|them|myself|yourself|himself|herself|ourselves|themselves)\\b| (?:my|your|his|her|our|their|the|this|these|those) (?!(?:[\\p{L}'’]+ )?(?:day|stage|behalf|occasion|night|morning|evening|podium|birthday|wedding)\\b))", fix: "proud of", why: "You are proud of someone or something." },
    { find: "(?<!\\b(?:it|that|this) (?:is|was|would be|seems|seemed) (?:(?:very|so|quite|really|most|extremely) )?)(?<!\\b(?:it's|that's) (?:(?:very|so|quite|really|most|extremely) )?)responsible of(?! (?:me|you|him|her|us|them|it)\\b)", fix: "responsible for", why: "You are responsible for something." },
    { find: "(listen|listens|listened|listening) (music|songs|the radio|podcasts|the news)", fix: "$1 to $2", why: "You listen to something." },
    { find: "(?<=\\b(?:I|[Hh]e|[Ss]he|[Ww]e|[Tt]hey|\\p{Lu}\\p{Ll}+) )married with(?= \\p{Lu}\\p{Ll}+)", fix: "married", why: "You marry someone, with no \"with\".", caseSensitive: true },
    // ── with times ──
    { find: "in (" + DAYS + ")(?!['’])" + AFTER_T, fix: "on $1", why: "Use \"on\" with days: \"on Monday\"." },
    { find: "at the (morning|afternoon|evening)" + AFTER_T, fix: "in the $1", why: "Say \"in the morning\", \"in the evening\"." },
    { find: "in night" + AFTER_T, fix: "at night", why: "Say \"at night\"." },
    { find: "(?<!\\b(?:report|reports|reported|reporting|comment|comments|commented|focus|focuses|focused|based|data|work|works|worked|working|spent|spend|reflect|reflected|update|updates|notes?|depends?|depended|relies|rely|relied|look|looks|looked|looking|back) )on ((?:19|20)\\d\\d)" + AFTER_T, fix: "in $1", why: "Use \"in\" with years: \"in 2019\"." },
    { find: "(?:in|on) (\\d{1,2}(?::\\d\\d)? ?(?:am|pm|a\\.m\\.|p\\.m\\.)|\\d{1,2} o['’]clock)" + AFTER_T, fix: "at $1", why: "Use \"at\" with clock times: \"at 5 pm\"." },
    { find: "(?<!\\b(?:look|looks|looked|looking|glance|glanced|aim|aimed|aiming|targeted|aimed) )at (" + MONTHS + ")(?!['’]|\\s*\\d)" + AFTER_T, fix: "in $1", why: "Use \"in\" with months: \"in January\"." },
    { find: "in the weekend" + AFTER_T, fixes: ["at the weekend", "on the weekend"], why: "Say \"at the weekend\" (British) or \"on the weekend\" (American)." },
  ],
});
