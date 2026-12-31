import type { Game, Position } from "./types.js";
export declare function formatKi2Game(game: Game): string;
export declare function parseKi2Game(text: string, initial?: Position): Game;
export declare function decodeKi2Bytes(bytes: Uint8Array): string;
export declare function parseKi2GameBytes(bytes: Uint8Array): Game;
