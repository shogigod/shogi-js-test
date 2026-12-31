import type { Game } from "./types.js";
export declare function formatKifGame(game: Game): string;
export declare function parseKifGame(text: string): Game;
export declare function decodeKifBytes(bytes: Uint8Array): string;
export declare function parseKifGameBytes(bytes: Uint8Array): Game;
export declare function formatKifGameBytes(game: Game): Uint8Array;
