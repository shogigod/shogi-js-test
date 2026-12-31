import type { BaseKind, Move, Piece, Position } from "./types.js";
export interface Undo {
    captured: Piece | null;
    moved: Piece | null;
    handKind?: Exclude<BaseKind, "K">;
    handCountBefore?: number | undefined;
}
export declare function makeMove(pos: Position, move: Move): Undo;
export declare function unmakeMove(pos: Position, move: Move, undo: Undo): void;
