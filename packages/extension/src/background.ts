import { HarperChecker } from "@nightingale/adapter-harper";
import { Pipeline } from "@nightingale/core";
import { SpellingChecker } from "@nightingale/engine";
import { Library } from "@nightingale/library";
import { createBinaryModuleFromUrl } from "harper.js";
import type { CheckResponse, Request } from "./messages.js";

// Everything runs locally inside the extension. No text ever leaves the browser.
// The .wasm file is copied into dist/ by build.mjs.
const library = new Library();
const harper = new HarperChecker(
  createBinaryModuleFromUrl(chrome.runtime.getURL("harper_wasm_slim_bg.wasm")),
  // spelling comes from Nightingale's own engine; the library can veto Harper's fixes
  { skipKinds: ["Spelling"], accepts: (t, s, e, r) => library.accepts(t, s, e, r) },
);
const spelling = new SpellingChecker({ accepts: (t, s, e, r) => library.accepts(t, s, e, r) });
const pipeline = new Pipeline({ checkers: [library, spelling, harper] });

async function loadDictionary() {
  const { userDictionary = [] } = await chrome.storage.local.get("userDictionary");
  for (const w of userDictionary as string[]) pipeline.addToDictionary(w);
}
const ready = Promise.all([harper.setup(), loadDictionary()]);

chrome.runtime.onMessage.addListener((msg: Request, _sender, sendResponse) => {
  (async () => {
    await ready;
    if (msg.type === "check") {
      const suggestions = await pipeline.check(msg.text);
      sendResponse({ suggestions } satisfies CheckResponse);
    } else if (msg.type === "addWord") {
      pipeline.addToDictionary(msg.word);
      const { userDictionary = [] } = await chrome.storage.local.get("userDictionary");
      await chrome.storage.local.set({ userDictionary: [...new Set([...(userDictionary as string[]), msg.word.toLowerCase()])] });
      sendResponse({ ok: true });
    }
  })().catch((err) => sendResponse({ error: String(err) } satisfies CheckResponse));
  return true; // keep the channel open for the async response
});
