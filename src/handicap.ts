// Standard handicap initial positions (teaiwari presets).

import { initialPosition } from "./position.ts";
import type { Position, Square } from "./types.ts";
import { squareIndex } from "./types.ts";

// Standard handicap names, lightest first.
export type HandicapName =
  | "lance"
  | "bishop"
  | "rook"
  | "rook-lance"
  | "two-piece"
  | "four-piece"
  | "six-piece"
  | "eight-piece"
  | "ten-piece";

// Gote squares removed per handicap, in removal order.
const REMOVED: Record<HandicapName, Square[]> = {
  lance: [{ file: 1, rank: 1 }],
  bishop: [{ file: 2, rank: 2 }],
  rook: [{ file: 8, rank: 2 }],
  "rook-lance": [
    { file: 8, rank: 2 },
    { file: 1, rank: 1 },
  ],
  "two-piece": [
    { file: 8, rank: 2 },
    { file: 2, rank: 2 },
  ],
  "four-piece": [
    { file: 8, rank: 2 },
    { file: 2, rank: 2 },
    { file: 9, rank: 1 },
    { file: 1, rank: 1 },
  ],
  "six-piece": [
    { file: 8, rank: 2 },
    { file: 2, rank: 2 },
    { file: 9, rank: 1 },
    { file: 1, rank: 1 },
    { file: 8, rank: 1 },
    { file: 2, rank: 1 },
  ],
  "eight-piece": [
    { file: 8, rank: 2 },
    { file: 2, rank: 2 },
    { file: 9, rank: 1 },
    { file: 1, rank: 1 },
    { file: 8, rank: 1 },
    { file: 2, rank: 1 },
    { file: 7, rank: 1 },
    { file: 3, rank: 1 },
  ],
  "ten-piece": [
    { file: 8, rank: 2 },
    { file: 2, rank: 2 },
    { file: 9, rank: 1 },
    { file: 1, rank: 1 },
    { file: 8, rank: 1 },
    { file: 2, rank: 1 },
    { file: 7, rank: 1 },
    { file: 3, rank: 1 },
    { file: 6, rank: 1 },
    { file: 4, rank: 1 },
  ],
};

// All standard handicap names, lightest first.
export const HANDICAP_NAMES: HandicapName[] = [
  "lance",
  "bishop",
  "rook",
  "rook-lance",
  "two-piece",
  "four-piece",
  "six-piece",
  "eight-piece",
  "ten-piece",
];

// Impasse points of the removed pieces: in a handicap game
// the removed pieces count as uwate's (big 5, small 1).
export function handicapRemovedPoints(name: HandicapName): number {
  const pos = initialPosition();
  let points = 0;
  for (const square of REMOVED[name]) {
    const cell = pos.board[squareIndex(square)];
    if (cell) {
      points += cell.kind === "R" || cell.kind === "B" ? 5 : 1;
    }
  }
  return points;
}

// Handicap initial position; shitate (sente) moves first.
export function handicapPosition(name: HandicapName): Position {
  const pos = initialPosition();
  for (const square of REMOVED[name]) {
    pos.board[squareIndex(square)] = null;
  }
  pos.turn = "sente";
  pos.moveNumber = 1;
  return pos;
}
