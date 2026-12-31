import type { Move, Position, Square } from "./types.js";
export declare function resolveMove(pos: Position, text: string, prevTo: Square | null): Move;
export declare function formatMoveText(pos: Position, move: Move, prevTo: Square | null, kif: boolean): string;
