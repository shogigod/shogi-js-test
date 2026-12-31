// Judgement: checkmate, hisshi, tsumero.
import { isInCheck, legalMoves } from "./moves.js";
import { applyMove } from "./position.js";
import { opponent } from "./types.js";
// Checkmate: in check with no legal move.
export function isCheckmate(pos) {
    return isInCheck(pos, pos.turn) && legalMoves(pos).length === 0;
}
// No legal move without check (stalemate; a loss in shogi).
export function isStalemate(pos) {
    return !isInCheck(pos, pos.turn) && legalMoves(pos).length === 0;
}
// Moves of the side to move that checkmate the opponent.
export function matingMoves(pos) {
    return legalMoves(pos).filter((move) => isCheckmate(applyMove(pos, move)));
}
// Whether the side to move can checkmate in one, stopping at the first.
export function hasMatingMove(pos) {
    for (const move of legalMoves(pos)) {
        if (isCheckmate(applyMove(pos, move))) {
            return true;
        }
    }
    return false;
}
// Position with the turn passed to the other side.
function passed(pos) {
    return { ...pos, turn: opponent(pos.turn) };
}
// Hisshi from precomputed replies: every reply still allows mate.
function hisshiFrom(pos, replies, checkmate) {
    if (checkmate || replies.length === 0) {
        return false;
    }
    return replies.every((reply) => hasMatingMove(applyMove(pos, reply)));
}
// Hisshi: every legal reply still allows mate next move.
export function isHisshi(pos) {
    return hisshiFrom(pos, legalMoves(pos), isCheckmate(pos));
}
// Tsumero: mate threatens next move unless defended; not hisshi.
export function isTsumero(pos) {
    const checkmate = isCheckmate(pos);
    if (checkmate || hisshiFrom(pos, legalMoves(pos), checkmate)) {
        return false;
    }
    return hasMatingMove(passed(pos));
}
// Full judgement of a position, sharing one legal-move enumeration.
export function judge(pos) {
    const inCheck = isInCheck(pos, pos.turn);
    const replies = legalMoves(pos);
    const checkmate = inCheck && replies.length === 0;
    const hisshi = hisshiFrom(pos, replies, checkmate);
    return {
        inCheck,
        checkmate,
        stalemate: !inCheck && replies.length === 0,
        hisshi,
        tsumero: !checkmate && !hisshi && hasMatingMove(passed(pos)),
        legalMoveCount: replies.length,
    };
}
// Color whose king is mated, if any.
export function matedColor(pos) {
    return isCheckmate(pos) ? pos.turn : null;
}
