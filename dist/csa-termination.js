// CSA termination tokens and outcome semantics.
// CSA V2.2 termination tokens and their outcome semantics.
export const CSA_TERMINATION_TOKENS = [
    "%TORYO",
    "%CHUDAN",
    "%SENNICHITE",
    "%TIME_UP",
    "%ILLEGAL_MOVE",
    "%+ILLEGAL_ACTION",
    "%-ILLEGAL_ACTION",
    "%JISHOGI",
    "%KACHI",
    "%HIKIWAKE",
    "%MATTA",
    "%TSUMI",
    "%FUZUMI",
    "%ERROR",
];
// Classify a termination token; turn is the side to move at the end.
export function csaTermination(token, turn) {
    const known = CSA_TERMINATION_TOKENS.includes(token);
    const other = turn === "sente" ? "gote" : "sente";
    let winner = null;
    switch (token) {
        case "%TORYO":
        case "%TIME_UP":
        case "%ILLEGAL_MOVE":
        case "%TSUMI":
            // Side to move resigns, flags, fouls, or stands mated.
            winner = other;
            break;
        case "%KACHI":
            // Entering-king declaration by the side to move.
            winner = turn;
            break;
        case "%+ILLEGAL_ACTION":
            winner = "gote";
            break;
        case "%-ILLEGAL_ACTION":
            winner = "sente";
            break;
        case "%SENNICHITE":
        case "%JISHOGI":
        case "%HIKIWAKE":
            winner = "draw";
            break;
        default:
            winner = null;
    }
    return { token, known, winner };
}
