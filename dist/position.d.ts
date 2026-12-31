import type { Color, Move, Piece, Position, Square } from "./types.js";
export declare function emptyPosition(): Position;
export declare function initialPosition(): Position;
export declare function clonePosition(pos: Position): Position;
export declare function pieceAt(pos: Position, square: Square): Piece | null;
export declare function kingSquare(pos: Position, color: Color): Square | null;
export declare function applyMove(pos: Position, move: Move): Position;
