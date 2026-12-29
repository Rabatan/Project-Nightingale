import { phraseRule, type Phrase } from "./phrase.js";

/** Base form → past participle, for verbs whose base form can't follow "was" ("was build" → "was built"). */
const PARTICIPLE: Record<string, string> = {
  build: "built", send: "sent", buy: "bought", bring: "brought", teach: "taught", catch: "caught",
  write: "written", break: "broken", choose: "chosen", steal: "stolen", forget: "forgotten",
  push: "pushed", merge: "merged", deploy: "deployed", install: "installed", delete: "deleted",
  create: "created", fix: "fixed", ask: "asked", invite: "invited", inform: "informed",
};

// Not before a number ("the last good one was build 42") or a hyphen ("was build-ready").
const participles: Phrase[] = Object.entries(PARTICIPLE).map(([base, pp]) => ({
  find: `(was|were|been|being) ${base}(?![\\p{L}\\p{N}-])(?! ?\\d)`,
  fix: `$1 ${pp}`,
  why: `After "was", "were", "been" or "being", use the past participle "${pp}".`,
}));

/** High-precision fixes for mistakes that are almost never intended. */
export const commonErrors = phraseRule({
  id: "common-errors",
  category: "grammar",
  description: "Fixes well-known mistakes such as \"could of\" and \"alot\".",
  confidence: 0.9,
  phrases: [
    { find: "(could|should|would|must|might) of", fix: "$1 have", why: "Use \"have\" after could, should, would, must or might." },
    { find: "alot", fix: "a lot", why: "\"A lot\" is two words." },
    { find: "(its) (a|an|the|not|been|going|very|so|really|time|okay|ok|true|important)", fix: "it's $2", why: "Use \"it's\" (it is) here; \"its\" shows possession." },
    { find: "(it's) (own)", fix: "its $2", why: "Use \"its\" to show possession." },
    { find: "(?:could|should|would) care less", fix: "couldn't care less", why: "The idiom is \"couldn't care less\"." },
    { find: "for all intensive purposes", fix: "for all intents and purposes", why: "The phrase is \"for all intents and purposes\"." },
    { find: "irregardless", fix: "regardless", why: "\"Irregardless\" is nonstandard; use \"regardless\"." },
    { find: "(?:a|the) (?:whole|entire) nother", fix: "a whole other", why: "Use \"a whole other\"." },
    { find: "(more|less|better|worse|bigger|smaller|faster|slower|older|younger|stricter|larger|higher|lower|easier|harder|cheaper|quicker|simpler|safer|greater|fewer|stronger|weaker|heavier|lighter|cleaner|wider|rather) then(?!-)", fix: "$1 than", why: "Use \"than\" for comparisons." },
    { find: "(?<=\\b(?:can|can't|cannot|could|couldn't|will|won't|would|wouldn't|should|shouldn't|might|may|must|to|not|don't|doesn't|didn't|never|I|you|we|they) )loose(?= (?:the|your|my|our|their|his|her|its|a|an|any|all|some|this|that|these|those|weight|money|time|track|access|data|interest|control|sleep|hope|faith|touch|credit|points|marks|everything|sight|focus|patience|customers)\\b)", fix: "lose", why: "\"Lose\" is the verb (to lose something); \"loose\" means not tight." },
    { find: "(?<=\\b(?:an|any|no|the|little|big|positive|negative|significant|major|minor|huge|real|direct|lasting|great|some|much) )affect(?= on\\b)", fix: "effect", why: "The noun is \"effect\": something has an effect on something else." },
    { find: "your(?= (?:going to|not|done)(?![\\p{L}-]))", fix: "you're", why: "Use \"you're\" (you are) here; \"your\" shows possession." },
    { find: "(supposably)", fix: "supposedly", why: "The word is \"supposedly\"." },
    { find: "(?<!(?:have|has|had|having|haven't|hasn't|hadn't) )(?:i|you|we|they) seen", fix: undefined, why: "Use \"saw\" or \"have seen\"." },
    ...participles,
  ],
});
