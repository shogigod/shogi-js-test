// Piece movement tables and promotion rules.
const F = { df: 0, dr: -1 };
const B = { df: 0, dr: 1 };
const L = { df: 1, dr: 0 };
const R = { df: -1, dr: 0 };
const FL = { df: 1, dr: -1 };
const FR = { df: -1, dr: -1 };
const BL = { df: 1, dr: 1 };
const BR = { df: -1, dr: 1 };
// Gold movement, shared by gold and promoted minor pieces.
const GOLD = { steps: [F, FL, FR, L, R, B], slides: [] };
// Movement per kind, sente orientation.
export const MOVEMENTS = {
    P: { steps: [F], slides: [] },
    L: { steps: [], slides: [F] },
    N: {
        steps: [
            { df: 1, dr: -2 },
            { df: -1, dr: -2 },
        ],
        slides: [],
    },
    S: { steps: [F, FL, FR, BL, BR], slides: [] },
    G: GOLD,
    B: { steps: [], slides: [FL, FR, BL, BR] },
    R: { steps: [], slides: [F, B, L, R] },
    K: { steps: [F, B, L, R, FL, FR, BL, BR], slides: [] },
    "+P": GOLD,
    "+L": GOLD,
    "+N": GOLD,
    "+S": GOLD,
    "+B": { steps: [F, B, L, R], slides: [FL, FR, BL, BR] },
    "+R": { steps: [FL, FR, BL, BR], slides: [F, B, L, R] },
};
// Promotion result per base kind; gold and king never promote.
export const PROMOTES_TO = {
    P: "+P",
    L: "+L",
    N: "+N",
    S: "+S",
    B: "+B",
    R: "+R",
};
// Base kind of any piece kind.
export function baseKind(kind) {
    return (kind.startsWith("+") ? kind.slice(1) : kind);
}
// Whether a kind is promoted.
export function isPromoted(kind) {
    return kind.startsWith("+");
}
// Rank direction sign: sente moves toward rank 1.
export function forwardSign(color) {
    return color === "sente" ? -1 : 1;
}
// Promotion zone ranks for a color.
export function inPromotionZone(color, rank) {
    return color === "sente" ? rank <= 3 : rank >= 7;
}
// Dead-end rule: a piece that could never move again must promote.
export function mustPromote(kind, color, rank) {
    if (kind === "P" || kind === "L") {
        return color === "sente" ? rank === 1 : rank === 9;
    }
    if (kind === "N") {
        return color === "sente" ? rank <= 2 : rank >= 8;
    }
    return false;
}
// Dead-end rule for drops: same ranks as forced promotion.
export function dropForbidden(kind, color, rank) {
    return mustPromote(kind, color, rank);
}
