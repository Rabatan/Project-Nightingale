import { HarperChecker } from "@nightingale/adapter-harper";
import { applySuggestion, Pipeline, type Suggestion } from "@nightingale/core";
import { SpellingChecker } from "@nightingale/engine";
import { Library, readability } from "@nightingale/library";
import { createBinaryModuleFromUrl } from "harper.js";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const txt = $<HTMLTextAreaElement>("txt");
const mir = $("mir");
const list = $("list");
const fixAllBtn = $<HTMLButtonElement>("fixall");

const COLOR: Record<string, string> = {
  spelling: "var(--red)", grammar: "var(--red)", mechanics: "var(--amber)",
};
const LABEL: Record<string, string> = {
  spelling: "Spelling", grammar: "Grammar", mechanics: "Mechanics",
  clarity: "Clarity", style: "Style", tone: "Tone", other: "Other",
};

let suggestions: Suggestion[] = [];
let ignored = new Set<string>();
let active: string | null = null;
let version = 0;
let timer: number | undefined;

const library = new Library();
const harper = new HarperChecker(
  createBinaryModuleFromUrl(new URL("harper_wasm_slim_bg.wasm", location.href).href),
  // spelling comes from Nightingale's own engine; the library can veto Harper's fixes
  { skipKinds: ["Spelling"], accepts: (t, s, e, r) => library.accepts(t, s, e, r) },
);
const spelling = new SpellingChecker({ accepts: (t, s, e, r) => library.accepts(t, s, e, r) });
const pipeline = new Pipeline({ checkers: [library, spelling, harper] });

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function check() {
  const text = txt.value;
  const v = ++version;
  const t0 = performance.now();
  const result = await pipeline.check(text);
  if (v !== version) return;
  $("st-ms").textContent = String(Math.round(performance.now() - t0));
  $("st-state").textContent = "Engine ready, running offline";
  suggestions = result.filter((s) => !ignored.has(key(s, text)));
  render();
}

const key = (s: Suggestion, text: string) => `${s.ruleId}|${s.original}|${text.slice(Math.max(0, s.start - 12), s.start)}`;

function render() {
  const text = txt.value;
  // underline mirror
  let html = "", pos = 0;
  for (const s of suggestions) {
    if (s.start < pos || s.scope === "sentence") continue;
    html += esc(text.slice(pos, s.start));
    html += `<span class="mk ${s.category}${s.id === active ? " on" : ""}">${esc(text.slice(s.start, s.end)) || "\u200b"}</span>`;
    pos = s.end;
  }
  mir.innerHTML = html + esc(text.slice(pos)) + "\n";
  mir.scrollTop = txt.scrollTop;

  // panel
  const words = (text.match(/\p{L}+/gu) ?? []).length;
  $("st-words").textContent = String(words);
  $("count").textContent = String(suggestions.length);
  $("count-l").textContent = suggestions.length === 1 ? "issue found" : "issues found";
  const n = (cats: string[]) => suggestions.filter((s) => cats.includes(s.category)).length;
  $("n-cor").textContent = String(n(["spelling", "grammar"]));
  $("n-mec").textContent = String(n(["mechanics"]));
  $("n-cla").textContent = String(n(["clarity", "style", "tone", "other"]));
  fixAllBtn.disabled = !suggestions.some((s) => s.replacements.length);
  const rd = readability(text);
  $("rd-score").textContent = rd ? String(rd.score) : "–";
  $("rd-label").textContent = rd ? rd.label : "";
  $("rd-grade").textContent = rd ? `grade ${rd.grade} · ${rd.sentences} sentence${rd.sentences === 1 ? "" : "s"}` : "";

  list.innerHTML = suggestions.length
    ? suggestions.map((s, i) => `
      <li data-i="${i}" class="${s.id === active ? "on" : ""}" style="--c:${COLOR[s.category] ?? "var(--blue)"}">
        <div class="cat">${LABEL[s.category] ?? "Other"}</div>
        <div class="msg">${esc(s.explanation.replace(/`/g, '"'))}</div>
        <span class="orig">${esc(s.original.trim() || "space")}</span>
        ${s.replacements.slice(0, 3).map((r, j) =>
          `<button class="fx${j === 0 ? " p" : ""}" data-i="${i}" data-r="${j}">${r === "" ? "Remove" : esc(r.trim() || "single space")}</button>`).join("")}
        <button class="ig" data-i="${i}" data-ignore="1">Ignore</button>
      </li>`).join("")
    : `<li class="empty" style="border:0;cursor:default">No issues. Clean writing.</li>`;
}

function apply(s: Suggestion, r = 0) {
  const caret = txt.selectionStart;
  const next = applySuggestion(txt.value, s, r);
  txt.value = next;
  const delta = (s.replacements[r] ?? "").length - (s.end - s.start);
  const c = caret > s.end ? caret + delta : Math.min(caret, s.start + (s.replacements[r] ?? "").length);
  txt.setSelectionRange(c, c);
  active = null;
  schedule(0);
}

function schedule(ms = 300) {
  clearTimeout(timer);
  timer = window.setTimeout(check, ms);
}

list.addEventListener("click", (e) => {
  const el = e.target as HTMLElement;
  const i = Number(el.closest<HTMLElement>("[data-i]")?.dataset.i);
  const s = suggestions[i];
  if (!s) return;
  if (el.dataset.r !== undefined) return apply(s, Number(el.dataset.r));
  if (el.dataset.ignore) {
    ignored.add(key(s, txt.value));
    suggestions = suggestions.filter((x) => x !== s);
    return render();
  }
  active = s.id;
  txt.focus();
  txt.setSelectionRange(s.start, s.end);
  render();
});

function syncActiveFromCaret() {
  const c = txt.selectionStart;
  const s = suggestions.find((x) => x.scope !== "sentence" && c >= x.start && c <= x.end);
  const id = s?.id ?? null;
  if (id === active) return;
  active = id;
  render();
  list.querySelector(".on")?.scrollIntoView({ block: "nearest" });
}

fixAllBtn.addEventListener("click", async () => {
  // Apply first fixes repeatedly: later checks can reveal new issues (their → Their → There).
  for (let round = 0; round < 5; round++) {
    const fixable = suggestions.filter((s) => s.replacements.length);
    if (!fixable.length) break;
    let text = txt.value;
    for (const s of [...fixable].reverse()) text = applySuggestion(text, s);
    txt.value = text;
    await check();
  }
});

txt.addEventListener("input", () => { active = null; schedule(); });
txt.addEventListener("scroll", () => { mir.scrollTop = txt.scrollTop; });
txt.addEventListener("click", syncActiveFromCaret);
txt.addEventListener("keyup", (e) => { if (e.key.startsWith("Arrow")) syncActiveFromCaret(); });
new ResizeObserver(() => { mir.style.height = `${txt.offsetHeight}px`; }).observe(txt);

check().catch((err) => {
  $("st-state").textContent = "The engine failed to load in this browser.";
  console.error(err);
});
