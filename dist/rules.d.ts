import { type HandicapName } from "./handicap.js";
import type { Color, Game, Position } from "./types.js";
export declare function positionKey(pos: Position): string;
export type RepetitionOutcome = {
    type: "none";
    occurrences: number;
} | {
    type: "draw";
    occurrences: number;
    perpetualCheckers: Color[];
} | {
    type: "perpetual-check";
    occurrences: number;
    loser: Color;
};
export declare function repetitionOutcome(game: Game): RepetitionOutcome;
export declare function enteringKingPoints(pos: Position, color: Color): number;
export declare function piecesInEnemyCamp(pos: Position, color: Color): number;
export declare function kingInEnemyCamp(pos: Position, color: Color): boolean;
export declare function enteringKingThreshold(color: Color): number;
export declare function canDeclareEnteringKing(pos: Position, color: Color): boolean;
export type DeclarationRejection = "not-own-turn" | "king-not-in-enemy-camp" | "fewer-than-10-pieces-in-enemy-camp" | "insufficient-points" | "in-check" | "move-count-500-or-more";
export interface DeclarationCheck {
    valid: boolean;
    points: number;
    threshold: number;
    rejections: DeclarationRejection[];
}
export declare function checkEnteringKingDeclaration(pos: Position, color: Color): DeclarationCheck;
export interface OfficialDeclarationCheck {
    valid: boolean;
    outcome: "win" | "draw" | "loss";
    points: number;
    rejections: DeclarationRejection[];
}
export declare function checkOfficialEnteringKingDeclaration(pos: Position, color: Color, moveCount?: number): OfficialDeclarationCheck;
export declare function isImpassePosition(pos: Position): boolean;
export declare function impassePoints(pos: Position, color: Color): number;
export interface ImpasseOptions {
    rule?: "24-point" | "27-point";
    equal27?: "draw" | "gote-win";
    handicap?: HandicapName;
}
export type ImpasseOutcome = {
    type: "not-impasse";
    points: Record<Color, number>;
} | {
    type: "draw";
    points: Record<Color, number>;
} | {
    type: "win";
    winner: Color;
    points: Record<Color, number>;
} | {
    type: "both-below-threshold";
    points: Record<Color, number>;
};
export declare function impasseOutcome(pos: Position, options?: ImpasseOptions): ImpasseOutcome;
