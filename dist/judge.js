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
// Whether the side to move can checkmate in one.
export function hasMatingMove(pos) {
    return matingMoves(pos).length > 0;
}
// Position with the turn passed to the other side.
function passed(pos) {
    return { ...pos, turn: opponent(pos.turn) };
}
// Hisshi: every legal reply still allows mate next move.
export function isHisshi(pos) {
    if (isCheckmate(pos)) {
        return false;
    }
    const replies = legalMoves(pos);
    if (replies.length === 0) {
        return false;
    }
    return replies.every((reply) => hasMatingMove(applyMove(pos, reply)));
}
// Tsumero: mate threatens next move unless defended; not hisshi.
export function isTsumero(pos) {
    if (isCheckmate(pos) || isHisshi(pos)) {
        return false;
    }
    return hasMatingMove(passed(pos));
}
// Full judgement of a position.
export function judge(pos) {
    return {
        inCheck: isInCheck(pos, pos.turn),
        checkmate: isCheckmate(pos),
        stalemate: isStalemate(pos),
        hisshi: isHisshi(pos),
        tsumero: isTsumero(pos),
        legalMoveCount: legalMoves(pos).length,
    };
}
// Color whose king is mated, if any.
export function matedColor(pos) {
    return isCheckmate(pos) ? pos.turn : null;
}
