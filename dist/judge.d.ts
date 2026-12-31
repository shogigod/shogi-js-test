import type { Color, Move, Position } from "./types.js";
export declare function isCheckmate(pos: Position): boolean;
export declare function isStalemate(pos: Position): boolean;
export declare function matingMoves(pos: Position): Move[];
export declare function hasMatingMove(pos: Position): boolean;
export declare function isHisshi(pos: Position): boolean;
export declare function isTsumero(pos: Position): boolean;
export interface Judgement {
    inCheck: boolean;
    checkmate: boolean;
    stalemate: boolean;
    hisshi: boolean;
    tsumero: boolean;
    legalMoveCount: number;
}
export declare function judge(pos: Position): Judgement;
export declare function matedColor(pos: Position): Color | null;
