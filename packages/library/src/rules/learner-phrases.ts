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
    { find: "assist(s|ed|ing)? to(?= (?:the|a|an|this|that|our|my|your|his|her|their|tomorrow's|today's|next|every) (?:[\\p{L}']+ )?(?:meeting|class|classes|conference|event|lecture|ceremony|wedding|party|seminar|session|course|workshop|interview|school|church|mass)s?(?![\\p{L}]))", fix: "attend$1", why: "In English you \"attend\" a meeting; \"assist\" means help." },
    { find: "(enter|enters|entered|entering) in(?= (?:the|my|his|her|our|their|your|a) (?:room|office|building|class|classroom|hall|house|kitchen|lab|shop|store|bank|car|bus|train|lift|elevator)(?![\\p{L}]))", fix: "$1", why: "\"Enter\" takes a direct object: \"entered the room\"." },
    { find: "(?<=could you |can you |would you |will you |please )borrow (me|us)(?= (?:your|his|her|their|a|an|some|the)\\b)", fix: "lend $1", why: "You borrow from someone; they lend to you." },
    { find: "(open|opens|opened|opening) the (lights?)(?=\\s*[.,!?;]| (?:please|now|for|when|so|and|in the|before|after|because)\\b)", fix: "turn on the $2", why: "Lights are turned on, not opened." },
    { find: "(?<=\\b(?:I|we|you|they|he|she) )very (like|likes|liked|love|loves|loved|enjoy|enjoyed|enjoys|appreciate|appreciated)", fix: "really $1", why: "\"Very\" can't modify a verb; use \"really\" or \"very much\"." },
    { find: "(?<=\\breason (?:is|was) )because(?!-)", fix: "that", why: "\"The reason is because\" repeats itself; use \"the reason is that\"." },
    { find: "(?<=^|[.!?]\\s+)The most of(?= (?:the|my|our|your|their|his|her|these|those|them|us)\\b)", fix: "Most of", why: "Say \"most of\", without \"the\".", caseSensitive: true },
    { find: "(?<=\\b(?:is|am|are|was|were|got|get|gets|getting) )married with(?= (?:a|an) (?:doctor|engineer|teacher|lawyer|nurse|pilot|banker|businessman|businesswoman|man|woman|girl|boy|guy|soldier|farmer|professor)\\b)", fix: "married to", why: "You are married to someone." },
    { find: "(?<=(?:^|[.!?]\\s+))The (life|happiness|nature)(?= (?:is|was) (?:hard|difficult|short|beautiful|good|bad|unfair|precious|strange|easy|simple|wonderful|amazing)\\b)", fix: "$1", why: "Use no article for things in general: \"Life is hard\"." , caseSensitive: true },
    { find: "(?<=\\b(?:I|[Hh]e|[Ss]he) )(am|is|was) (student|teacher|doctor|nurse|lawyer|manager|developer|designer|programmer|banker|pilot|farmer|journalist|writer)(?= (?:of(?! the (?:month|week|year))|at|in|from|and|who|before|until)\\b|[.,!?])", fix: "$1 a $2", why: "Use \"a\" before a job or role: \"I am a student\".", caseSensitive: true },
    { find: "(?<=\\b(?:I|[Hh]e|[Ss]he) )(am|is|was) (engineer|accountant|architect|artist|actor|editor|officer|employee|intern)(?= (?:of|at|in|from|and|who)\\b|[.,!?])", fix: "$1 an $2", why: "Use \"an\" before a job or role: \"I am an engineer\".", caseSensitive: true },
    { find: "(one of (?:my|his|her|our|their|your|the|these|those) (?:friend|brother|sister|cousin|colleague|student|teacher|uncle|aunt|neighbour|neighbor|classmate|relative|customer|client|employee|member|team member))", fix: "$1s", why: "After \"one of\", use the plural noun." },
  ],
});
