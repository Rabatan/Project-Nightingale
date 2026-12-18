import type { Token, TokenKind } from "./types.js";

// Words may contain inner apostrophes or hyphens: don't, ten-year-old.
const TOKEN_RE =
  /(\p{L}[\p{L}\p{M}]*(?:['’\-][\p{L}\p{M}]+)*)|(\p{N}+(?:[.,]\p{N}+)*)|(\r?\n)|([^\S\r\n]+)|(\p{P}|\p{S})|(.)/gsu;

/** Splits text into tokens with exact offsets. Lossless: tokens cover the whole input. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    const start = m.index ?? 0;
    let kind: TokenKind;
    if (m[1]) kind = "word";
    else if (m[2]) kind = "number";
    else if (m[3]) kind = "newline";
    else if (m[4]) kind = "space";
    else if (m[5]) kind = "punct";
    else kind = "other";
    out.push({ kind, text: m[0], start, end: start + m[0].length });
  }
  return out;
}
