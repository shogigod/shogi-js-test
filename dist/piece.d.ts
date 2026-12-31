import type { BaseKind, Color, PieceKind, PromotedKind } from "./types.js";
export interface Step {
    df: number;
    dr: number;
}
export interface Movement {
    steps: Step[];
    slides: Step[];
}
export declare const MOVEMENTS: Record<PieceKind, Movement>;
export declare const PROMOTES_TO: Partial<Record<BaseKind, PromotedKind>>;
export declare function baseKind(kind: PieceKind): BaseKind;
export declare function isPromoted(kind: PieceKind): boolean;
export declare function forwardSign(color: Color): number;
export declare function inPromotionZone(color: Color, rank: number): boolean;
export declare function mustPromote(kind: BaseKind, color: Color, rank: number): boolean;
export declare function dropForbidden(kind: BaseKind, color: Color, rank: number): boolean;
