import { HarperChecker } from "@nightingale/adapter-harper";
import { Pipeline } from "@nightingale/core";
import { SpellingChecker } from "@nightingale/engine";
import { Library } from "@nightingale/library";
import { binaryInlined } from "harper.js/binaryInlined";

/** The same pipeline the extension and playground use, for Node. */
export function makePipeline(): Pipeline {
  const library = new Library();
  return new Pipeline({
    checkers: [
      library,
      new SpellingChecker({ accepts: (t, s, e, r) => library.accepts(t, s, e, r) }),
      new HarperChecker(binaryInlined, { skipKinds: ["Spelling"], accepts: (t, s, e, r) => library.accepts(t, s, e, r) }),
    ],
  });
}
