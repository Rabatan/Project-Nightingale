import type { Suggestion } from "@nightingale/core";

// ---- Suggestion card ----

let card: HTMLDivElement | null = null;


export function hideCard() {
  card?.remove();
  card = null;
}

export function showCard(
  s: Suggestion,
  anchor: DOMRect,
  actions: { apply(r: string): void; ignore(): void; addWord?: () => void },
) {
  hideCard();
  card = document.createElement("div");
  card.className = "ng-card";

  const cat = document.createElement("div");
  cat.className = "ng-cat";
  cat.textContent = s.category;
  const msg = document.createElement("div");
  msg.className = "ng-msg";
  msg.textContent = s.explanation;
  card.append(cat, msg);

  for (const r of s.replacements.slice(0, 3)) {
    const b = document.createElement("button");
    b.className = "ng-fix";
    b.textContent = r === "" ? "Remove" : r.trim() === "" ? "␣" : r;
    b.addEventListener("mousedown", (e) => { e.preventDefault(); actions.apply(r); });
    card.append(b);
  }

  const row = document.createElement("div");
  row.className = "ng-actions";
  const link = (label: string, fn: () => void) => {
    const b = document.createElement("button");
    b.className = "ng-link";
    b.textContent = label;
    b.addEventListener("mousedown", (e) => { e.preventDefault(); fn(); hideCard(); });
    row.append(b);
  };
  link("Ignore", actions.ignore);
  if (actions.addWord) link("Add to dictionary", actions.addWord);
  card.append(row);

  document.body.appendChild(card);
  card.style.top = `${anchor.bottom + scrollY + 6}px`;
  card.style.left = `${Math.max(8, anchor.left + scrollX)}px`;
}

document.addEventListener("mousedown", (e) => {
  if (card && !card.contains(e.target as Node)) hideCard();
});

