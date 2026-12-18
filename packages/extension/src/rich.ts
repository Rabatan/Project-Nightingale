import type { Category, Suggestion } from "@nightingale/core";
import { hideCard, showCard } from "./card.js";
import type { Request } from "./messages.js";

/**
 * Rich editors (Gmail, Outlook web, Notion-style contenteditable).
 *
 * The page's DOM is never modified for underlines: they are drawn with the
 * CSS Custom Highlight API (Range objects + ::highlight() styles), so the
 * site's editor framework doesn't notice. Fixes go through
 * execCommand("insertText"), which editors treat as normal typing (undo works).
 */

const DEBOUNCE_MS = 450;
const BLOCK = new Set(["DIV", "P", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "TR", "UL", "OL", "TABLE", "SECTION", "ARTICLE"]);
const CATEGORIES: Category[] = ["spelling", "grammar", "mechanics", "clarity", "style", "tone", "other"];

interface Segment { node: Text; start: number }
interface Snapshot { text: string; segments: Segment[] }

type CheckFn = (text: string) => Promise<Suggestion[] | null>;

const supported = typeof CSS !== "undefined" && "highlights" in CSS;

/** Reads the editor's visible text, remembering which Text node each part came from. */
function snapshot(root: HTMLElement): Snapshot {
  let text = "";
  const segments: Segment[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n as Text;
      if (t.data) { segments.push({ node: t, start: text.length }); text += t.data; }
      return;
    }
    if (!(n instanceof HTMLElement)) return;
    if (n.tagName === "BR") { text += "\n"; return; }
    if (n.tagName === "SCRIPT" || n.tagName === "STYLE" || n.getAttribute("contenteditable") === "false") return;
    const block = BLOCK.has(n.tagName) && n !== root;
    if (block && text && !text.endsWith("\n")) text += "\n";
    for (const c of n.childNodes) walk(c);
    if (block && text && !text.endsWith("\n")) text += "\n";
  };
  walk(root);
  return { text, segments };
}

/** Maps a text offset back to a (Text node, offset) DOM position. */
function locate(snap: Snapshot, offset: number, preferEnd: boolean): [Text, number] | null {
  let found: Segment | undefined;
  for (const seg of snap.segments) {
    const end = seg.start + seg.node.data.length;
    if (offset >= seg.start && (offset < end || (preferEnd && offset === end))) { found = seg; break; }
    if (offset === end && !preferEnd) found = seg;
  }
  if (!found) return null;
  return [found.node, Math.min(offset - found.start, found.node.data.length)];
}

function toRange(snap: Snapshot, s: Suggestion): Range | null {
  const a = locate(snap, s.start, false), b = locate(snap, s.end, true);
  if (!a || !b) return null;
  const r = document.createRange();
  try { r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); } catch { return null; }
  return r;
}

/** Text offset of a DOM position (the caret). */
function offsetOf(snap: Snapshot, node: Node, offset: number): number | null {
  const seg = snap.segments.find((x) => x.node === node);
  return seg ? seg.start + offset : null;
}

export class RichField {
  private snap: Snapshot = { text: "", segments: [] };
  private items: { s: Suggestion; range: Range }[] = [];
  private timer: number | undefined;
  private version = 0;
  private active = false;

  constructor(private root: HTMLElement, private check: CheckFn) {
    root.addEventListener("input", () => this.schedule());
    root.addEventListener("click", () => this.onCaret());
    root.addEventListener("keyup", (e) => { if (e.key.startsWith("Arrow")) this.onCaret(); });
  }

  activate() {
    if (!supported) return;
    this.active = true;
    this.schedule(0);
  }

  deactivate() {
    this.active = false;
    this.items = [];
    this.paint();
  }

  private schedule(ms = DEBOUNCE_MS) {
    clearTimeout(this.timer);
    hideCard();
    this.timer = window.setTimeout(() => this.run(), ms);
  }

  private async run() {
    if (!this.active || !this.root.isConnected) return;
    const snap = snapshot(this.root);
    const v = ++this.version;
    const result = snap.text.trim() ? await this.check(snap.text) : [];
    if (v !== this.version || result === null) return;
    this.snap = snap;
    this.items = result
      .filter((s) => s.scope !== "sentence")
      .map((s) => ({ s, range: toRange(snap, s) }))
      .filter((x): x is { s: Suggestion; range: Range } => x.range !== null);
    this.paint();
  }

  private paint() {
    for (const cat of CATEGORIES) {
      const ranges = this.items.filter((x) => x.s.category === cat).map((x) => x.range);
      if (ranges.length) CSS.highlights.set(`ng-${cat}`, new Highlight(...ranges));
      else CSS.highlights.delete(`ng-${cat}`);
    }
  }

  private onCaret() {
    const sel = getSelection();
    if (!sel?.anchorNode || !this.items.length) return hideCard();
    const caret = offsetOf(this.snap, sel.anchorNode, sel.anchorOffset);
    const hit = caret === null ? undefined : this.items.find((x) => caret >= x.s.start && caret <= x.s.end);
    if (!hit) return hideCard();
    const { s, range } = hit;
    showCard(s, range.getBoundingClientRect(), {
      apply: (rep) => this.apply(range, rep),
      ignore: () => { this.items = this.items.filter((x) => x !== hit); this.paint(); },
      addWord: s.category === "spelling"
        ? () => {
            chrome.runtime.sendMessage({ type: "addWord", word: s.original } satisfies Request);
            this.items = this.items.filter((x) => x.s.original !== s.original);
            this.paint();
          }
        : undefined,
    });
  }

  private apply(range: Range, replacement: string) {
    const sel = getSelection();
    if (!sel) return;
    this.root.focus();
    sel.removeAllRanges();
    sel.addRange(range);
    if (replacement === "") document.execCommand("delete");
    else document.execCommand("insertText", false, replacement);
    hideCard();
    this.schedule(0);
  }
}
