// Legal move enumeration: movement, drops, nifu, uchifuzume.
import { baseKind, dropForbidden, forwardSign, inPromotionZone, isPromoted, MOVEMENTS, mustPromote, PROMOTES_TO, } from "./piece.js";
import { applyMove, kingSquare, pieceAt } from "./position.js";
import { indexSquare, opponent } from "./types.js";
// Squares a piece attacks, ignoring whose piece stands there.
export function attacksFrom(pos, from, piece) {
    const sign = forwardSign(piece.color) === -1 ? 1 : -1;
    const movement = MOVEMENTS[piece.kind];
    const out = [];
    for (const step of movement.steps) {
        const to = { file: from.file + step.df * sign, rank: from.rank + step.dr * sign };
        if (onBoard(to)) {
            out.push(to);
        }
    }
    for (const ray of movement.slides) {
        slide(pos, from, ray.df * sign, ray.dr * sign, out);
    }
    return out;
}
// One sliding ray until the board edge or a blocking piece.
function slide(pos, from, df, dr, out) {
    let to = { file: from.file + df, rank: from.rank + dr };
    while (onBoard(to)) {
        out.push(to);
        if (pieceAt(pos, to)) {
            break;
        }
        to = { file: to.file + df, rank: to.rank + dr };
    }
}
// Square inside the 9x9 board.
function onBoard(square) {
    return square.file >= 1 && square.file <= 9 && square.rank >= 1 && square.rank <= 9;
}
// Whether one piece attacks a target square, without allocating.
function attacksSquare(pos, from, piece, target) {
    const sign = forwardSign(piece.color) === -1 ? 1 : -1;
    const movement = MOVEMENTS[piece.kind];
    for (const step of movement.steps) {
        if (from.file + step.df * sign === target.file && from.rank + step.dr * sign === target.rank) {
            return true;
        }
    }
    for (const ray of movement.slides) {
        const df = ray.df * sign;
        const dr = ray.dr * sign;
        let file = from.file + df;
        let rank = from.rank + dr;
        while (file >= 1 && file <= 9 && rank >= 1 && rank <= 9) {
            if (file === target.file && rank === target.rank) {
                return true;
            }
            if (pieceAt(pos, { file, rank })) {
                break;
            }
            file += df;
            rank += dr;
        }
    }
    return false;
}
// Whether a color's king is under attack.
export function isInCheck(pos, color) {
    const king = kingSquare(pos, color);
    if (!king) {
        return false;
    }
    return pos.board.some((cell, index) => {
        if (!cell || cell.color === color) {
            return false;
        }
        return attacksSquare(pos, indexSquare(index), cell, king);
    });
}
// Promotion variants of one board move.
function promotionVariants(piece, from, to) {
    const base = baseKind(piece.kind);
    const canPromote = !isPromoted(piece.kind) &&
        PROMOTES_TO[base] !== undefined &&
        (inPromotionZone(piece.color, from.rank) || inPromotionZone(piece.color, to.rank));
    if (!canPromote) {
        return [{ kind: "move", from, to, promote: false }];
    }
    if (mustPromote(base, piece.color, to.rank)) {
        return [{ kind: "move", from, to, promote: true }];
    }
    return [
        { kind: "move", from, to, promote: false },
        { kind: "move", from, to, promote: true },
    ];
}
// Pseudo-legal board moves of the side to move.
function boardMoves(pos) {
    const out = [];
    pos.board.forEach((cell, index) => {
        if (!cell || cell.color !== pos.turn) {
            return;
        }
        const from = indexSquare(index);
        for (const to of attacksFrom(pos, from, cell)) {
            if (pieceAt(pos, to)?.color !== pos.turn) {
                out.push(...promotionVariants(cell, from, to));
            }
        }
    });
    return out;
}
// Files already holding an unpromoted pawn of the color (nifu).
function pawnFiles(pos, color) {
    const files = new Set();
    pos.board.forEach((cell, index) => {
        if (cell?.color === color && cell.kind === "P") {
            files.add(indexSquare(index).file);
        }
    });
    return files;
}
// Pseudo-legal drops of the side to move.
function dropMoves(pos) {
    const out = [];
    const hand = pos.hands[pos.turn];
    const nifuFiles = hand.P ? pawnFiles(pos, pos.turn) : null;
    for (const [kind, count] of Object.entries(hand)) {
        if (!count) {
            continue;
        }
        const piece = kind;
        for (let index = 0; index < 81; index++) {
            if (pos.board[index]) {
                continue;
            }
            const to = indexSquare(index);
            if (dropForbidden(piece, pos.turn, to.rank)) {
                continue;
            }
            if (piece === "P" && nifuFiles?.has(to.file)) {
                continue;
            }
            out.push({ kind: "drop", piece, to });
        }
    }
    return out;
}
// Uchifuzume: a pawn drop that checkmates is illegal.
function isUchifuzume(move, next) {
    if (move.kind !== "drop" || move.piece !== "P") {
        return false;
    }
    if (!isInCheck(next, next.turn)) {
        return false;
    }
    return legalMovesInternal(next, false).length === 0;
}
// Legal moves; the flag disables nested uchifuzume judgement.
function legalMovesInternal(pos, judgeUchifuzume) {
    return [...boardMoves(pos), ...dropMoves(pos)].filter((move) => {
        const next = applyMove(pos, move);
        if (isInCheck(next, pos.turn)) {
            return false;
        }
        return !judgeUchifuzume || !isUchifuzume(move, next);
    });
}
// All legal moves of the side to move.
export function legalMoves(pos) {
    return legalMovesInternal(pos, true);
}
// Perft: legal move tree leaf count at a depth.
export function perft(pos, depth) {
    if (depth === 0) {
        return 1;
    }
    const moves = legalMoves(pos);
    if (depth === 1) {
        return moves.length;
    }
    return moves.reduce((sum, move) => sum + perft(applyMove(pos, move), depth - 1), 0);
}
// Side to move has no legal move.
export function hasNoLegalMove(pos) {
    return legalMoves(pos).length === 0;
}
// Opponent color re-exported for judgement helpers.
export { opponent };
