import type { Game, Move, Position } from "./types.js";
export declare function formatUsiMove(move: Move): string;
export declare function parseUsiMove(text: string): Move;
export declare function formatUsiGame(game: Game): string;
export declare function parseUsiGame(text: string): Game;
export declare function replay(game: Game): Position;
