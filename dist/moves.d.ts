import type { Color, Move, Piece, Position, Square } from "./types.js";
import { opponent } from "./types.js";
export declare function attacksFrom(pos: Position, from: Square, piece: Piece): Square[];
export declare function isInCheck(pos: Position, color: Color): boolean;
export declare function legalMoves(pos: Position): Move[];
export declare function perft(pos: Position, depth: number): number;
export declare function hasNoLegalMove(pos: Position): boolean;
export { opponent };
