import { phraseRule } from "./phrase.js";

// Words that can only follow "you're / they're / who's" (a state or an -ing verb), never a
// possessive. Hyphenated forms ("your so-called fix") are excluded by the patterns.
const STATE = "(?:so|such|gonna|probably|definitely|literally|kidding|joking)";
// Degree adjectives that "quite" (not "quiet") modifies after a linking verb.
const DEGREE = "(?:amazing|good|nice|sure|interesting|impressive|different|similar|expensive|cheap|difficult|hard|easy|useful|happy|sad|bad|clear|true|busy|tired|surprised|possible|common|rare|popular|tricky|simple|complex|complicated|helpful|funny|beautiful|lovely|big|small|far|close|right)";
// What follows "we're" at the start of a statement (not a question: "Were you going?").
const WE_STATE = "(?:going|gonna|almost|done|ready|happy|sorry|looking|getting|having|meeting|leaving|heading|running|on our way)";
const OBJ = "(?:me|us|him|them)";

/**
 * Homophones and near-homophones that writers mix up (they're/their, whose/who's,
 * quite/quiet, whether/weather…). Each pattern needs a context in which only one of
 * the pair is possible, so correct uses ("your very own", "the weather we had",
 * "a quiet small town", "the Peace of Westphalia") stay unflagged.
 */
export const confusedWords = phraseRule({
  id: "confused-words",
  category: "grammar",
  description: "Fixes commonly confused words such as \"who's/whose\", \"quiet/quite\" and \"weather/whether\".",
  confidence: 0.85,
  phrases: [
    { find: `your(?= (?:the|${STATE})(?![\\p{L}'’-]))`, fix: "you're", why: "Use \"you're\" (you are) here; \"your\" shows possession." },
    // "You're welcome to join"; not "your welcome to the team" (the noun).
    { find: "your(?= welcome to (?!the|our|my|your|his|her|their|this|a|an)\\p{Ll})", fix: "you're", why: "Use \"you're welcome to\" (you are welcome to) to invite someone." },
    { find: `your(?= welcome\\s*[.!,]|\\s+welcome$)`, fix: "you're", why: "The reply is \"you're welcome\" (you are welcome)." },
    { find: `their(?= (?:${STATE}|going to)(?![\\p{L}'’-]))`, fix: "they're", why: "Use \"they're\" (they are) here; \"their\" shows possession." },
    { find: "their(?= (?:is|was|are|were|isn't|wasn't|aren't|weren't)(?![\\p{L}'’-]))", fix: "there", why: "Use \"there\" in \"there is / there are\"." },
    { find: "(?<=\\b(?:way|far|is|was|it's|that's|be|been|spend|spent|spending|eat|ate|drink|drank|cost|costs) )to(?= much (?!less|more|better|worse|[\\p{L}]+er\\b))", fix: "too", why: "Use \"too\" to mean \"more than enough\": \"too much\"." },
    { find: "(?<=\\b(?:way|far) )to(?= many\\b)", fix: "too", why: "Use \"too\" to mean \"more than enough\": \"too many\"." },
    { find: "who's(?= (?:phone|bike|car|bag|turn|idea|fault|job|book|coat|keys|house|dog|cat|jacket|wallet|laptop|pen|seat|responsibility|side|name|team|money|kid|child|son|daughter|umbrella)s? (?:is|was|are|were|this|that|it)\\b)", fix: "whose", why: "Use \"whose\" to ask who something belongs to." },
    { find: "whose(?= (?:going|coming|been|gonna|joining|bringing|presenting|hosting|in charge|responsible for)\\b)", fix: "who's", why: "Use \"who's\" (who is / who has) here; \"whose\" shows possession." },
    { find: `(?<=^|[.!]\\s+)Were(?= ${WE_STATE}\\b[^.!?]*(?:[.!]|$))`, fix: "We're", why: "Use \"we're\" (we are) here; \"were\" is a past verb.", caseSensitive: true },
    // After an interjection ("Sorry, …") or a thanks phrase that has no subject ("Thanks for the
    // invite, but …"), "were" has no subject to belong to, so it must be "we're".
    { find: `(?<=(?:^|[.!]\\s+)(?:(?:Sorry|Unfortunately|Sadly|Honestly|Yes|No|Okay|Ok|Well|Anyway|Actually),\\s+|(?:Thanks|Thank you|Sorry)\\b[^.!?;,]{0,60},\\s+but\\s+))were(?= (?:not|${WE_STATE})\\b[^.!?]*(?:[.!]|$))`, fix: "we're", why: "Use \"we're\" (we are) here; \"were\" is a past verb.", caseSensitive: true },
    { find: "(?<=\\b(?:meet|meeting|met|see|wait for|find) (?:me|us|him|her|them) )were(?= (?:the|we|you|I|they|he|she|it|our|your|my)\\b)", fix: "where", why: "Use \"where\" for a place." },
    { find: `(?<=\\b(?:is|was|are|were|be|been|it's|that's|feel|felt|seems?|seemed|looks?|looked|sounds?|sounded) )quiet(?= ${DEGREE}\\b(?![-]))`, fix: "quite", why: "Use \"quite\" (fairly, very); \"quiet\" means not loud." },
    { find: "quiet(?= a (?:bit|lot|few|while|long time)\\b)", fix: "quite", why: "Use \"quite\" (fairly, very); \"quiet\" means not loud." },
    { find: `(?<=\\b(?:can|could|would|will|please|pls|kindly|should|may|might|to)(?: (?:anyone|someone|somebody|you))? )advice(?= ${OBJ}\\b)`, fix: "advise", why: "\"Advise\" is the verb; \"advice\" is the noun." },
    { find: "(?<=\\b(?:can|could|would|will|please|kindly) )advice(?= you\\b)", fix: "advise", why: "\"Advise\" is the verb; \"advice\" is the noun." },
    { find: "(?<=\\b(?:this|my|your|his|our|their|good|legal|expert|professional|medical|great|bad|helpful|useful|financial|much|your kind) )advise(?=\\s*[.,!?;]| (?:on|about|into|from|and|is|was|for)\\b)", fix: "advice", why: "\"Advice\" is the noun; \"advise\" is the verb." },
    { find: "(?<=\\b(?:sure|know|knows|knew|wonder|wondering|wondered|decide|decided|decides|asked|asking|check|checked|examine|examined|examines|investigate|investigated|investigates|tested|unclear|doubt|determine|determined|tell|matter|matters|whether) )weather(?= (?:or not|we|you|they|I|he|she|it|this|that|the|there|our|your|their|his|her|its|anyone|someone|to)\\b)", fix: "whether", why: "Use \"whether\" for a choice or doubt; \"weather\" is rain and sun.", caseSensitive: false },
    { find: "(?<=\\b(?:included|invited|attended|finished|done|present|closed|open|available|allowed) )accept(?= (?:for (?:the|a|one|two)|the (?:one|two|three|last|first)|one|two|three)\\b)", fix: "except", why: "Use \"except\" (apart from); \"accept\" means agree or receive." },
    { find: "(?<=\\b(?:a|one|each|every|another|small|big|tiny|huge|last|single) )(peace)(?= of (?!mind\\b))", fix: "piece", why: "Use \"piece\" (a part of something); \"peace\" means calm." },
    { find: "(?<=\\b(?:more|less) )([\\p{L}]+(?:ant|ent|ful|ous|ive|ible|able|ical|less|ular)) then(?![\\p{L}-])", fix: "$1 than", why: "Use \"than\" for comparisons." },
  ],
});
