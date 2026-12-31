import type { Game, PieceKind } from "./types.js";
export declare const CSA_CODES: Record<PieceKind, string>;
export declare function formatCsaGame(game: Game): string;
export declare function parseCsaGame(text: string): Game;
