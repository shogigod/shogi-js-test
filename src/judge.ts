// Judgement: checkmate, hisshi, tsumero.

import { isInCheck, legalMoves } from "./moves.ts";
import { applyMove } from "./position.ts";
import type { Color, Move, Position } from "./types.ts";
import { opponent } from "./types.ts";

// Checkmate: in check with no legal move.
export function isCheckmate(pos: Position): boolean {
  return isInCheck(pos, pos.turn) && legalMoves(pos).length === 0;
}

// No legal move without check (stalemate; a loss in shogi).
export function isStalemate(pos: Position): boolean {
  return !isInCheck(pos, pos.turn) && legalMoves(pos).length === 0;
}

// Moves of the side to move that checkmate the opponent.
export function matingMoves(pos: Position): Move[] {
  return legalMoves(pos).filter((move) => isCheckmate(applyMove(pos, move)));
}

// Whether the side to move can checkmate in one.
export function hasMatingMove(pos: Position): boolean {
  return matingMoves(pos).length > 0;
}

// Position with the turn passed to the other side.
function passed(pos: Position): Position {
  return { ...pos, turn: opponent(pos.turn) };
}

// Hisshi: every legal reply still allows mate next move.
export function isHisshi(pos: Position): boolean {
  if (isCheckmate(pos)) {
    return false;
  }
  const replies = legalMoves(pos);
  if (replies.length === 0) {
    return false;
  }
  return replies.every((reply) => hasMatingMove(applyMove(pos, reply)));
}

// Tsumero: mate threatens next move unless defended; not hisshi.
export function isTsumero(pos: Position): boolean {
  if (isCheckmate(pos) || isHisshi(pos)) {
    return false;
  }
  return hasMatingMove(passed(pos));
}

// Judgement summary for the side to move.
export interface Judgement {
  inCheck: boolean;
  checkmate: boolean;
  stalemate: boolean;
  hisshi: boolean;
  tsumero: boolean;
  legalMoveCount: number;
}

// Full judgement of a position.
export function judge(pos: Position): Judgement {
  return {
    inCheck: isInCheck(pos, pos.turn),
    checkmate: isCheckmate(pos),
    stalemate: isStalemate(pos),
    hisshi: isHisshi(pos),
    tsumero: isTsumero(pos),
    legalMoveCount: legalMoves(pos).length,
  };
}

// Color whose king is mated, if any.
export function matedColor(pos: Position): Color | null {
  return isCheckmate(pos) ? pos.turn : null;
}
