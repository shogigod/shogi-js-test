import type { Color } from "./types.js";
export declare const CSA_TERMINATION_TOKENS: readonly ["%TORYO", "%CHUDAN", "%SENNICHITE", "%TIME_UP", "%ILLEGAL_MOVE", "%+ILLEGAL_ACTION", "%-ILLEGAL_ACTION", "%JISHOGI", "%KACHI", "%HIKIWAKE", "%MATTA", "%TSUMI", "%FUZUMI", "%ERROR"];
export type CsaTerminationToken = (typeof CSA_TERMINATION_TOKENS)[number];
export interface CsaTermination {
    token: string;
    known: boolean;
    winner: Color | "draw" | null;
}
export declare function csaTermination(token: string, turn: Color): CsaTermination;
