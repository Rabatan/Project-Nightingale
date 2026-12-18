import type { Suggestion } from "@nightingale/core";
import { hideCard, showCard } from "./card.js";
import type { CheckResponse, Request } from "./messages.js";
import { RichField } from "./rich.js";

/**
 * MVP: underlines mistakes in <textarea> fields and shows a card with fixes.
 * contenteditable editors (Gmail, Docs, Notion) come in the next step.
 */

const DEBOUNCE_MS = 400;
const MIRRORED_STYLES = [
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight",
  "textTransform", "wordSpacing", "textIndent", "tabSize", "direction", "textAlign",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "borderTopStyle", "borderRightStyle", "borderBottomStyle", "borderLeftStyle",
] as const;

class Field {
  private mirror = document.createElement("div");
  private suggestions: Suggestion[] = [];
  private timer: number | undefined;
  private version = 0;

  constructor(private el: HTMLTextAreaElement) {
    this.mirror.className = "ng-mirror";
    document.body.appendChild(this.mirror);
    el.addEventListener("input", () => this.schedule());
    el.addEventListener("scroll", () => this.syncScroll());
    el.addEventListener("click", () => this.onCaret());
    el.addEventListener("keyup", (e) => { if (e.key.startsWith("Arrow")) this.onCaret(); });
    new ResizeObserver(() => this.layout()).observe(el);
    this.schedule();
  }

  private schedule() {
    clearTimeout(this.timer);
    hideCard();
    this.timer = window.setTimeout(() => this.check(), DEBOUNCE_MS);
  }

  private async check() {
    const text = this.el.value;
    const v = ++this.version;
    if (!text.trim()) return this.render([]);
    const res = (await chrome.runtime.sendMessage({ type: "check", text } satisfies Request)) as CheckResponse;
    if (v !== this.version || this.el.value !== text) return; // stale result
    if ("error" in res) return console.warn("[nightingale]", res.error);
    this.render(res.suggestions);
  }

  private render(suggestions: Suggestion[]) {
    // Whole-sentence notes (e.g. "too long") aren't underlined in the extension yet.
    this.suggestions = suggestions.filter((s) => s.scope !== "sentence");
    suggestions = this.suggestions;
    const text = this.el.value;
    const frag = document.createDocumentFragment();
    let pos = 0;
    for (const s of suggestions) {
      if (s.start < pos) continue;
      frag.append(text.slice(pos, s.start));
      const mark = document.createElement("span");
      mark.className = `ng-mark ng-${s.category}`;
      // Zero-width or whitespace-only spans still need something to underline.
      mark.textContent = text.slice(s.start, s.end) || "\u200b";
      frag.append(mark);
      pos = s.end;
    }
    frag.append(text.slice(pos) + "\n");
    this.mirror.replaceChildren(frag);
    this.layout();
  }

  private layout() {
    if (!this.el.isConnected) return this.destroy();
    const cs = getComputedStyle(this.el);
    const r = this.el.getBoundingClientRect();
    const m = this.mirror.style;
    for (const k of MIRRORED_STYLES) m[k] = cs[k];
    m.top = `${r.top + scrollY}px`;
    m.left = `${r.left + scrollX}px`;
    m.width = `${r.width}px`;
    m.height = `${r.height}px`;
    m.display = r.width && r.height ? "block" : "none";
    this.syncScroll();
  }

  private syncScroll() {
    this.mirror.scrollTop = this.el.scrollTop;
    this.mirror.scrollLeft = this.el.scrollLeft;
  }

  private onCaret() {
    const caret = this.el.selectionStart;
    const s = this.suggestions.find((x) => caret >= x.start && caret <= x.end);
    if (!s) return hideCard();
    const markIndex = this.suggestions.indexOf(s);
    const mark = this.mirror.querySelectorAll<HTMLElement>(".ng-mark")[markIndex];
    const rect = (mark ?? this.el).getBoundingClientRect();
    showCard(s, rect, {
      apply: (replacement) => this.apply(s, replacement),
      ignore: () => this.render(this.suggestions.filter((x) => x !== s)),
      addWord: s.category === "spelling"
        ? () => { chrome.runtime.sendMessage({ type: "addWord", word: s.original } satisfies Request); this.render(this.suggestions.filter((x) => x.original !== s.original)); }
        : undefined,
    });
  }

  private apply(s: Suggestion, replacement: string) {
    this.el.focus();
    this.el.setSelectionRange(s.start, s.end);
    // execCommand keeps the browser's undo history; fall back to setRangeText.
    if (!document.execCommand("insertText", false, replacement)) {
      this.el.setRangeText(replacement, s.start, s.end, "end");
      this.el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    hideCard();
  }

  private destroy() {
    this.mirror.remove();
    fields.delete(this.el);
  }
}

// ---- Attach to textareas and rich editors, including ones added later ----

const fields = new Map<HTMLTextAreaElement, Field>();
const richFields = new Map<HTMLElement, RichField>();

function attach(el: HTMLTextAreaElement) {
  if (fields.has(el) || el.readOnly || el.disabled || el.spellcheck === false && el.dataset.ngForce !== "true") return;
  fields.set(el, new Field(el));
}

/** The outermost contenteditable element that contains `el`. */
function editorRoot(el: HTMLElement): HTMLElement | null {
  if (!el.isContentEditable) return null;
  let root = el;
  while (root.parentElement?.isContentEditable) root = root.parentElement;
  return root;
}

document.addEventListener("focusin", (e) => {
  const t = e.target;
  if (t instanceof HTMLTextAreaElement) return attach(t);
  if (!(t instanceof HTMLElement)) return;
  const root = editorRoot(t);
  if (!root || root.spellcheck === false && root.dataset.ngForce !== "true") return;
  for (const [el, f] of richFields) if (el !== root) f.deactivate();
  let f = richFields.get(root);
  if (!f) { f = new RichField(root, check); richFields.set(root, f); }
  f.activate();
});

/** Ask the background engine to check some text. */
async function check(text: string): Promise<Suggestion[] | null> {
  const res = (await chrome.runtime.sendMessage({ type: "check", text } satisfies Request)) as CheckResponse;
  if ("error" in res) { console.warn("[nightingale]", res.error); return null; }
  return res.suggestions;
}
