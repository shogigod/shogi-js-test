import type { Position } from "./types.js";
export type HandicapName = "lance" | "bishop" | "rook" | "rook-lance" | "two-piece" | "four-piece" | "six-piece" | "eight-piece" | "ten-piece";
export declare const HANDICAP_NAMES: HandicapName[];
export declare function handicapRemovedPoints(name: HandicapName): number;
export declare function handicapPosition(name: HandicapName): Position;
