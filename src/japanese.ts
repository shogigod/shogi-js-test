// Japanese piece names and numerals for KIF and KI2.

import type { BaseKind, PieceKind } from "./types.ts";

// Kanji name per kind; promoted minors use single-kanji forms.
export const KANJI_NAMES: Record<PieceKind, string> = {
  P: "歩",
  L: "香",
  N: "桂",
  S: "銀",
  G: "金",
  B: "角",
  R: "飛",
  K: "玉",
  "+P": "と",
  "+L": "杏",
  "+N": "圭",
  "+S": "全",
  "+B": "馬",
  "+R": "龍",
};

// Long promoted names accepted on parse.
const LONG_NAMES: Record<string, PieceKind> = {
  成香: "+L",
  成桂: "+N",
  成銀: "+S",
  竜: "+R",
  王: "K",
};

// Kind for a kanji name, long or short.
export function kindOfKanji(name: string): PieceKind | undefined {
  const short = Object.entries(KANJI_NAMES).find(([, kanji]) => kanji === name);
  return (short?.[0] as PieceKind | undefined) ?? LONG_NAMES[name];
}

// Kanji numerals for ranks and counts.
export const KANJI_DIGITS = "一二三四五六七八九";

// Fullwidth digits for files.
export const FULLWIDTH_DIGITS = "１２３４５６７８９";

// Rank kanji for 1-9.
export function rankKanji(rank: number): string {
  return KANJI_DIGITS[rank - 1] ?? "";
}

// File fullwidth digit for 1-9.
export function fileFullwidth(file: number): string {
  return FULLWIDTH_DIGITS[file - 1] ?? "";
}

// Parse a kanji numeral 一-九十九 style count.
export function parseKanjiCount(text: string): number {
  if (text === "十") {
    return 10;
  }
  const ten = text.indexOf("十");
  if (ten >= 0) {
    const head = ten === 0 ? 1 : KANJI_DIGITS.indexOf(text[0] ?? "") + 1;
    const tail = ten === text.length - 1 ? 0 : KANJI_DIGITS.indexOf(text[ten + 1] ?? "") + 1;
    return head * 10 + tail;
  }
  return KANJI_DIGITS.indexOf(text) + 1;
}

// Kanji count text for hand pieces.
export function kanjiCount(count: number): string {
  if (count < 10) {
    return KANJI_DIGITS[count - 1] ?? "";
  }
  const tens = Math.floor(count / 10);
  const ones = count % 10;
  return `${tens > 1 ? KANJI_DIGITS[tens - 1] : ""}十${ones ? KANJI_DIGITS[ones - 1] : ""}`;
}

// Hand kinds in KIF display order.
export const HAND_KANJI_ORDER: Exclude<BaseKind, "K">[] = ["R", "B", "G", "S", "N", "L", "P"];
