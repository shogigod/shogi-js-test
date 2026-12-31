import type { Game, Position, Variation } from "./types.js";
export declare function positionBefore(game: Game, moveNumber: number): Position;
export declare function parseKifVariations(game: Game, lines: string[]): Variation[];
