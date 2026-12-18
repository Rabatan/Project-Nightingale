import { phraseRule } from "./phrase.js";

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
    { find: "(more|less|better|worse|bigger|smaller|faster|slower|older|younger) then", fix: "$1 than", why: "Use \"than\" for comparisons." },
    { find: "(supposably)", fix: "supposedly", why: "The word is \"supposedly\"." },
    { find: "(?:i|you|we|they) seen", fix: undefined, why: "Use \"saw\" or \"have seen\"." },
  ],
});
