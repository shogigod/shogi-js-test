import type { Game } from "./types.js";
export declare const KIF_VERSION_HEADER = "KIF version=2.0 encoding=UTF-8";
export interface KifFormatOptions {
    versionHeader?: boolean;
}
export declare function formatKifGame(game: Game, options?: KifFormatOptions): string;
export declare function parseKifGame(text: string): Game;
export declare function decodeKifBytes(bytes: Uint8Array): string;
export declare function parseKifGameBytes(bytes: Uint8Array): Game;
export declare function formatKifGameBytes(game: Game): Uint8Array;
