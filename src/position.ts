// Position construction and move application.

import { baseKind, PROMOTES_TO } from "./piece.ts";
import type { Color, Move, Piece, PieceKind, Position, Square } from "./types.ts";
import { opponent, squareIndex } from "./types.ts";

// Empty board, empty hands, sente to move.
export function emptyPosition(): Position {
  return {
    board: Array.from({ length: 81 }, () => null),
    hands: { sente: {}, gote: {} },
    turn: "sente",
    moveNumber: 1,
  };
}

// Place a piece on a board under construction.
function place(pos: Position, file: number, rank: number, color: Color, kind: PieceKind): void {
  pos.board[squareIndex({ file, rank })] = { color, kind };
}

// One back-rank row of the initial position.
function backRank(pos: Position, rank: number, color: Color): void {
  const kinds: PieceKind[] = ["L", "N", "S", "G", "K", "G", "S", "N", "L"];
  kinds.forEach((kind, i) => place(pos, 9 - i, rank, color, kind));
}

// Standard initial position (hirate).
export function initialPosition(): Position {
  const pos = emptyPosition();
  backRank(pos, 1, "gote");
  place(pos, 8, 2, "gote", "R");
  place(pos, 2, 2, "gote", "B");
  backRank(pos, 9, "sente");
  place(pos, 2, 8, "sente", "R");
  place(pos, 8, 8, "sente", "B");
  for (let file = 1; file <= 9; file++) {
    place(pos, file, 3, "gote", "P");
    place(pos, file, 7, "sente", "P");
  }
  return pos;
}

// Deep copy of a position.
export function clonePosition(pos: Position): Position {
  return {
    board: pos.board.map((cell) => (cell ? { ...cell } : null)),
    hands: { sente: { ...pos.hands.sente }, gote: { ...pos.hands.gote } },
    turn: pos.turn,
    moveNumber: pos.moveNumber,
  };
}

// Piece on a square, or null.
export function pieceAt(pos: Position, square: Square): Piece | null {
  return pos.board[squareIndex(square)] ?? null;
}

// King square of a color, or null when absent.
export function kingSquare(pos: Position, color: Color): Square | null {
  const index = pos.board.findIndex((cell) => cell?.color === color && cell.kind === "K");
  if (index < 0) {
    return null;
  }
  return { file: 9 - (index % 9), rank: Math.floor(index / 9) + 1 };
}

// Add a captured piece to the mover's hand, demoted.
function capture(pos: Position, mover: Color, captured: Piece): void {
  const kind = baseKind(captured.kind);
  if (kind !== "K") {
    pos.hands[mover][kind] = (pos.hands[mover][kind] ?? 0) + 1;
  }
}

// Apply a board move to a cloned position.
function applyBoardMove(next: Position, move: Extract<Move, { kind: "move" }>): void {
  const piece = pieceAt(next, move.from);
  if (!piece) {
    throw new Error(`no piece at ${move.from.file}${move.from.rank}`);
  }
  const captured = pieceAt(next, move.to);
  if (captured) {
    capture(next, piece.color, captured);
  }
  const promoted = move.promote ? PROMOTES_TO[baseKind(piece.kind)] : undefined;
  next.board[squareIndex(move.to)] = { color: piece.color, kind: promoted ?? piece.kind };
  next.board[squareIndex(move.from)] = null;
}

// Apply a drop to a cloned position.
function applyDrop(next: Position, move: Extract<Move, { kind: "drop" }>): void {
  const hand = next.hands[next.turn];
  const count = hand[move.piece] ?? 0;
  if (count <= 0) {
    throw new Error(`no ${move.piece} in hand`);
  }
  hand[move.piece] = count - 1;
  next.board[squareIndex(move.to)] = { color: next.turn, kind: move.piece };
}

// Apply a move, returning the next position; input is untouched.
// Piece objects are never mutated, so the board copy is shallow.
export function applyMove(pos: Position, move: Move): Position {
  const next: Position = {
    board: pos.board.slice(),
    hands: { sente: { ...pos.hands.sente }, gote: { ...pos.hands.gote } },
    turn: pos.turn,
    moveNumber: pos.moveNumber,
  };
  if (move.kind === "move") {
    applyBoardMove(next, move);
  } else {
    applyDrop(next, move);
  }
  next.turn = opponent(pos.turn);
  next.moveNumber = pos.moveNumber + 1;
  return next;
}
