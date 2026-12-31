import type { Position } from "./types.js";
export declare const INITIAL_SFEN = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";
export declare function parseSfen(sfen: string): Position;
export declare function formatSfen(pos: Position): string;
