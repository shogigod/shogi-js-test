// Core vocabulary: colors, piece kinds, squares, positions, moves.

export type Color = "sente" | "gote";

// Unpromoted piece kinds; K is the king.
export type BaseKind = "P" | "L" | "N" | "S" | "G" | "B" | "R" | "K";

// Promoted kinds carry a leading plus.
export type PromotedKind = "+P" | "+L" | "+N" | "+S" | "+B" | "+R";

export type PieceKind = BaseKind | PromotedKind;

export interface Piece {
  color: Color;
  kind: PieceKind;
}

// File 1-9 right to left from sente, rank 1-9 top to bottom.
export interface Square {
  file: number;
  rank: number;
}

// Hand pieces: counts per unpromoted kind, king excluded.
export type Hand = Partial<Record<Exclude<BaseKind, "K">, number>>;

// Board cells in SFEN order: rank 1 first, file 9 down to 1.
export interface Position {
  board: (Piece | null)[];
  hands: Record<Color, Hand>;
  turn: Color;
  moveNumber: number;
}

export type Move =
  | { kind: "move"; from: Square; to: Square; promote: boolean }
  | { kind: "drop"; piece: Exclude<BaseKind, "K">; to: Square };

// One KIF variation: alternative moves replacing main-line move branchAt.
export interface Variation {
  // 1-based main-line move number the variation branches from.
  branchAt: number;
  moves: Move[];
  result?: string;
}

// A game record: initial position plus the move sequence.
export interface Game {
  initial: Position;
  moves: Move[];
  // Termination token as written in the source record, if any.
  result?: string;
  // Header metadata as written, keyed by the source format's key.
  metadata?: Record<string, string>;
  // Per-move elapsed-time text as written, parallel to moves.
  moveTimes?: (string | null)[];
  // Per-move comment text as written, parallel to moves.
  moveComments?: (string | null)[];
  // Raw variation text as written, preserved verbatim.
  variations?: string;
  // Parsed variations with branch semantics, when resolvable.
  variationGames?: Variation[];
  // KIF '#' header lines as written, without the leading '#'.
  headerComments?: string[];
}

// Opposite color.
export function opponent(color: Color): Color {
  return color === "sente" ? "gote" : "sente";
}

// Board index for a square.
export function squareIndex(square: Square): number {
  return (square.rank - 1) * 9 + (9 - square.file);
}

// Square for a board index.
export function indexSquare(index: number): Square {
  return { file: 9 - (index % 9), rank: Math.floor(index / 9) + 1 };
}

// Square equality.
export function sameSquare(a: Square, b: Square): boolean {
  return a.file === b.file && a.rank === b.rank;
}
