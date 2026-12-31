// Piece movement tables and promotion rules.

import type { BaseKind, Color, PieceKind, PromotedKind } from "./types.ts";

// One step direction in file/rank deltas, sente orientation.
export interface Step {
  df: number;
  dr: number;
}

// Movement definition: single steps plus sliding rays.
export interface Movement {
  steps: Step[];
  slides: Step[];
}

const F: Step = { df: 0, dr: -1 };
const B: Step = { df: 0, dr: 1 };
const L: Step = { df: 1, dr: 0 };
const R: Step = { df: -1, dr: 0 };
const FL: Step = { df: 1, dr: -1 };
const FR: Step = { df: -1, dr: -1 };
const BL: Step = { df: 1, dr: 1 };
const BR: Step = { df: -1, dr: 1 };

// Gold movement, shared by gold and promoted minor pieces.
const GOLD: Movement = { steps: [F, FL, FR, L, R, B], slides: [] };

// Movement per kind, sente orientation.
export const MOVEMENTS: Record<PieceKind, Movement> = {
  P: { steps: [F], slides: [] },
  L: { steps: [], slides: [F] },
  N: {
    steps: [
      { df: 1, dr: -2 },
      { df: -1, dr: -2 },
    ],
    slides: [],
  },
  S: { steps: [F, FL, FR, BL, BR], slides: [] },
  G: GOLD,
  B: { steps: [], slides: [FL, FR, BL, BR] },
  R: { steps: [], slides: [F, B, L, R] },
  K: { steps: [F, B, L, R, FL, FR, BL, BR], slides: [] },
  "+P": GOLD,
  "+L": GOLD,
  "+N": GOLD,
  "+S": GOLD,
  "+B": { steps: [F, B, L, R], slides: [FL, FR, BL, BR] },
  "+R": { steps: [FL, FR, BL, BR], slides: [F, B, L, R] },
};

// Promotion result per base kind; gold and king never promote.
export const PROMOTES_TO: Partial<Record<BaseKind, PromotedKind>> = {
  P: "+P",
  L: "+L",
  N: "+N",
  S: "+S",
  B: "+B",
  R: "+R",
};

// Base kind of any piece kind.
export function baseKind(kind: PieceKind): BaseKind {
  return (kind.startsWith("+") ? kind.slice(1) : kind) as BaseKind;
}

// Whether a kind is promoted.
export function isPromoted(kind: PieceKind): boolean {
  return kind.startsWith("+");
}

// Rank direction sign: sente moves toward rank 1.
export function forwardSign(color: Color): number {
  return color === "sente" ? -1 : 1;
}

// Promotion zone ranks for a color.
export function inPromotionZone(color: Color, rank: number): boolean {
  return color === "sente" ? rank <= 3 : rank >= 7;
}

// Dead-end rule: a piece that could never move again must promote.
export function mustPromote(kind: BaseKind, color: Color, rank: number): boolean {
  if (kind === "P" || kind === "L") {
    return color === "sente" ? rank === 1 : rank === 9;
  }
  if (kind === "N") {
    return color === "sente" ? rank <= 2 : rank >= 8;
  }
  return false;
}

// Dead-end rule for drops: same ranks as forced promotion.
export function dropForbidden(kind: BaseKind, color: Color, rank: number): boolean {
  return mustPromote(kind, color, rank);
}
