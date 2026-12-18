import type { Suggestion } from "@nightingale/core";

export type Request =
  | { type: "check"; text: string }
  | { type: "addWord"; word: string };

export type CheckResponse = { suggestions: Suggestion[] } | { error: string };
