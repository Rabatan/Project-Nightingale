import { phraseRule } from "./phrase.js";

// Nouns that are uncountable in standard English but often counted by learners.
const UNCOUNT = "feedback|homework|news|advice|information|furniture|luggage|baggage|equipment|evidence|machinery|stationery|jewellery|jewelry|software|traffic|research|progress";
// Also uncountable, but "a good knowledge of" and "a vocabulary of 5,000 words" are right, so only the verb check uses them.
const UNCOUNT_VERB = UNCOUNT + "|knowledge|vocabulary";
// Adjectives that can sit between a stray "a" and an uncountable noun. "little" is left out: "a little advice" is right.
const ADJ = "good|great|bad|positive|negative|useful|helpful|valuable|important|detailed|quick|sad|wonderful|exciting|excellent|constructive|honest|new|nice";
// What may follow the noun, so compounds like "a news article" or "a feedback form" never match.
const AFTER_NOUN = "(?=\\s*[.,!?;:]|\\s+(?:for|about|on|to|from|that|which|regarding|in|at|with|today|yesterday|tonight)\\b)";
// Count nouns for "much people" → "many people".
const COUNT_PL = "people|students|children|employees|problems|questions|mistakes|things|cars|books|friends|countries|times|days|years|hours|options|reasons|users|customers";
// Nouns that, as singular countables, need an article after "is the best / is best".
const ROLE_NOUNS = "player|student|employee|teacher|worker|team|option|choice|way|time|place|city|restaurant|company|candidate|person|doctor|book|movie|film|song|singer|actor|product|hotel|school|university|thing|idea|solution|example|method|approach|answer|policy";
// Verbs that link a subject to an adjective: "is more good than".
const LINK = "(?<=\\b(?:is|are|was|were|be|been|seems?|seemed|looks?|looked|sounds?|tastes?|feels?) )";
const LANGS = "English|French|Arabic|Urdu|Hindi|Spanish|German|Chinese|Mandarin|Japanese|Russian|Italian|Portuguese|Punjabi|Bengali|Turkish|Persian|Korean|Tamil|Telugu";

/**
 * Comparatives, uncountable nouns and articles that learners (Urdu, Hindi, Chinese,
 * Arabic, Russian, Spanish speakers…) often get wrong. Every pattern is narrowed so
 * the correct look-alikes stay unflagged: "does more good than harm", "regarded as
 * better than", "a little advice", "a news article", "a same-sex couple",
 * "the both of us", "best friends with", "If the traffic were lighter".
 */
export const learnerNouns = phraseRule({
  id: "learner-nouns",
  category: "grammar",
  description: "Fixes comparatives (\"more good than\", \"superior than\"), counted uncountables (\"a feedback\", \"machineries\") and missing or extra articles (\"have question\", \"the both\").",
  confidence: 0.8,
  phrases: [
    // ── comparatives ──
    { find: "(?<!-)gooder(?= than\\b)", fix: "better", why: "The comparative of \"good\" is \"better\"." },
    { find: LINK + "more good than", fix: "better than", why: "The comparative of \"good\" is \"better\"." },
    { find: LINK + "more bad than", fix: "worse than", why: "The comparative of \"bad\" is \"worse\"." },
    { find: "(superior|inferior|senior|junior|prior) than", fix: "$1 to", why: "These words take \"to\": \"superior to\", \"senior to\"." },
    { find: "elder than", fix: "older than", why: "Use \"older than\"; \"elder\" goes before a noun (\"my elder sister\")." },
    { find: "(?<=\\b(?:is|are|was|were|be|been|not|just|almost|nearly|twice|half|equally) )as (?!(?:more|less|better|worse|rather|other|much|many|well)\\b)(\\p{L}+)(?<!er) than", fix: "as $1 as", why: "The pattern is \"as … as\": \"as good as\"." },
    // ── uncountable nouns ──
    { find: "(feedback|homework|luggage|baggage)s", fix: "$1", why: "This noun is uncountable, so it has no plural." },
    { find: "(machiner|stationer|jeweller|jewelr)ies", fix: "$1y", why: "This noun is uncountable, so it has no plural." },
    { find: "(?<=\\b(?:enough|more|much|some|any|no|new|strong|clear|of|the|further|sufficient) )evidences", fix: "evidence", why: "\"Evidence\" is uncountable, so it has no plural." },
    { find: "(?<=\\b(?:more|many|enough|fewer|few|several|extra|additional|new|\\d+) )staffs", fix: "staff", why: "\"Staff\" already means the people; it has no plural here." },
    { find: "(?:an?) ((?:(?:" + ADJ + ") )?(?:" + UNCOUNT + "))" + AFTER_NOUN, fix: "$1", why: "This noun is uncountable, so it takes no \"a\"." },
    ...([["are", "is"], ["were", "was"], ["have", "has"]] as const).map(([pl, sg]) => (
      { find: "(?<=(?:^|[.!?]\\s+)The )(" + UNCOUNT_VERB + ") " + pl + "(?![\\p{L}'’])", fix: "$1 " + sg, why: "This noun is uncountable, so the verb is singular.", caseSensitive: true })),
    { find: "(?<!\\b(?:thanks|thank you) (?:so|very) )much (" + COUNT_PL + ")(?=\\s+\\p{L})", fix: "many $1", why: "Use \"many\" with plural nouns and \"much\" with uncountable ones." },
    // ── articles ──
    { find: "the both(?= \\p{L}+s\\b)", fix: "both", why: "\"Both\" takes no \"the\" before a noun." },
    { find: "(?<=\\b(?:in|at|on|of|from|to|with|for|is|was|the|a) )a same(?![-\\p{L}])", fix: "the same", why: "Say \"the same\", not \"a same\"." },
    { find: "(?<=\\b(?:speak|speaks|spoke|speaking|learn|learns|learned|learnt|learning|study|studies|studied|studying) )the (" + LANGS + ")(?=\\s*[.,!?;]| (?:very|well|fluently|at|in|every|now|and|because|but|so|too|with|for)\\b)", fix: "$1", why: "Languages take no \"the\": \"She speaks English\".", caseSensitive: true },
    { find: "(?<=\\b(?:is|was|are|were|am|be) )(best|worst)(?= (?:" + ROLE_NOUNS + ")\\b)", fix: "the $1", why: "A superlative before a noun needs \"the\": \"the best player\"." },
    { find: "(?<=\\b(?:is|was|are|were|am|be) )most(?= \\p{L}+(?<!ly) (?:" + ROLE_NOUNS + ")\\b)", fix: "the most", why: "A superlative before a noun needs \"the\": \"the most reliable employee\"." },
    { find: "(?<=\\b(?:I|[Ww]e|[Yy]ou|[Tt]hey|[Hh]e|[Ss]he) )(have|has|had) (question|problem|query|suggestion|request|complaint|idea|pen|car|meeting|appointment|interview|exam|headache)(?=\\s*[.,!?]| (?:about|for|with|regarding|on|at|in|tomorrow|today|tonight|again|that|I|to|from)\\b)", fix: "$1 a $2", why: "A single countable noun needs \"a\": \"I have a question\".", caseSensitive: true },
    { find: "(?<=\\b[Tt]here )(is|was) (problem|issue|question|meeting|mistake|bug|delay)(?=\\s*[.,!?]| (?:with|in|on|at|about|for|regarding|today|tomorrow|again)\\b)", fix: "$1 a $2", why: "A single countable noun needs \"a\": \"There is a problem\".", caseSensitive: true },
  ],
});
