import { phraseRule } from "./phrase.js";

const NUM = "(?:\\d|a dozen|a hundred|half|once|twice|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty)";

/**
 * Phrases that non-native writers (often South Asian or Arabic speakers) use and
 * that careful editors always change: an extra particle or the wrong preposition.
 * Each pattern is narrowed so the correct uses nearby ("back pay", "angry on her
 * behalf", "mentioned about 20 times", "in the other hand" meaning a real hand) stay unflagged.
 */
export const learnerPhrases = phraseRule({
  id: "learner-phrases",
  category: "grammar",
  description: "Fixes phrases common in learners' English, such as \"cope up with\" and \"explain me\".",
  confidence: 0.85,
  phrases: [
    { find: "(return|returns|returned|returning|revert|reverts|reverted|reverting) back(?! (?:issues?|pay|taxes|rent|orders?|copies|numbers?))", fix: "$1", why: "\"Back\" is already part of the meaning." },
    { find: "(cope|copes|coped|coping) up with", fix: "$1 with", why: "The phrase is \"cope with\"." },
    { find: "(emphasi[sz]e|emphasi[sz]es|emphasi[sz]ed|emphasi[sz]ing) on(?! (?:the )?(?:page|slide|screen|label|cover|website|site)s?(?![\\p{L}]))", fix: "$1", why: "\"Emphasize\" takes a direct object, without \"on\"." },
    { find: "(mention|mentioned|mentions|mentioning) about(?! " + NUM + ")", fix: "$1", why: "\"Mention\" takes a direct object, without \"about\"." },
    { find: "([Ee]xplain(?:s|ed|ing)?) (me|us)", fix: "$1 to $2", why: "Use \"explain to me\" or \"explain it to me\".", caseSensitive: true },
    { find: "(angry|annoyed) on(?= (?:me|him|us|them|you|her)\\b(?! behalf))", fix: "$1 with", why: "You are angry with someone." },
    { find: "(?<=^|[.!?]\\s+)In the other hand(?=,)", fix: "On the other hand", why: "The phrase is \"on the other hand\".", caseSensitive: true },
    { find: "(repeat|repeats|repeated|repeating) again(?! and again)", fix: "$1", why: "\"Repeat\" already means doing it again." },
    { find: "(one of (?:my|his|her|our|their|your|the|these|those) (?:friend|brother|sister|cousin|colleague|student|teacher|uncle|aunt|neighbour|neighbor|classmate|relative|customer|client|employee|member|team member))", fix: "$1s", why: "After \"one of\", use the plural noun." },
  ],
});
