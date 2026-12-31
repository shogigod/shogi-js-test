// Legal move enumeration: movement, drops, nifu, uchifuzume.
import { baseKind, dropForbidden, forwardSign, inPromotionZone, isPromoted, MOVEMENTS, mustPromote, PROMOTES_TO, } from "./piece.js";
import { kingSquare, pieceAt } from "./position.js";
import { makeMove, unmakeMove } from "./make-move.js";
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
// Distinct step offsets across all kinds, sente orientation.
const STEP_OFFSETS = [
    ...new Map(Object.values(MOVEMENTS)
        .flatMap((movement) => movement.steps)
        .map((step) => [`${step.df},${step.dr}`, step])).values(),
];
// Distinct slide directions across all kinds, sente orientation.
const SLIDE_DIRECTIONS = [
    ...new Map(Object.values(MOVEMENTS)
        .flatMap((movement) => movement.slides)
        .map((ray) => [`${ray.df},${ray.dr}`, ray])).values(),
];
// Whether a color's king is under attack.
export function isInCheck(pos, color) {
    const king = kingSquare(pos, color);
    return king !== null && isInCheckAt(pos, color, king);
}
// Check test at a known king square, by reverse lookup from the king:
// step attackers sit at king-minus-step, slide attackers are the first
// piece on each ray from the king.
function isInCheckAt(pos, color, king) {
    const attacker = opponent(color);
    const sign = forwardSign(attacker) === -1 ? 1 : -1;
    for (const step of STEP_OFFSETS) {
        const file = king.file - step.df * sign;
        const rank = king.rank - step.dr * sign;
        if (file < 1 || file > 9 || rank < 1 || rank > 9) {
            continue;
        }
        const cell = pos.board[(rank - 1) * 9 + (9 - file)];
        if (cell?.color === attacker &&
            MOVEMENTS[cell.kind].steps.some((s) => s.df === step.df && s.dr === step.dr)) {
            return true;
        }
    }
    for (const ray of SLIDE_DIRECTIONS) {
        const df = ray.df * sign;
        const dr = ray.dr * sign;
        let file = king.file + df;
        let rank = king.rank + dr;
        while (file >= 1 && file <= 9 && rank >= 1 && rank <= 9) {
            const cell = pos.board[(rank - 1) * 9 + (9 - file)];
            if (cell) {
                if (cell.color === attacker &&
                    MOVEMENTS[cell.kind].slides.some((s) => s.df === -ray.df && s.dr === -ray.dr)) {
                    return true;
                }
                break;
            }
            file += df;
            rank += dr;
        }
    }
    return false;
}
// Push promotion variants of one board move.
function pushBoardMove(out, piece, from, to) {
    const base = baseKind(piece.kind);
    const canPromote = !isPromoted(piece.kind) &&
        PROMOTES_TO[base] !== undefined &&
        (inPromotionZone(piece.color, from.rank) || inPromotionZone(piece.color, to.rank));
    if (!canPromote) {
        out.push({ kind: "move", from, to, promote: false });
        return;
    }
    if (mustPromote(base, piece.color, to.rank)) {
        out.push({ kind: "move", from, to, promote: true });
        return;
    }
    out.push({ kind: "move", from, to, promote: false });
    out.push({ kind: "move", from, to, promote: true });
}
// Pseudo-legal board moves of the side to move, generated in place
// without intermediate attack lists.
function boardMoves(pos) {
    const out = [];
    const sign = forwardSign(pos.turn) === -1 ? 1 : -1;
    for (let index = 0; index < 81; index++) {
        const cell = pos.board[index];
        if (!cell || cell.color !== pos.turn) {
            continue;
        }
        const from = indexSquare(index);
        const movement = MOVEMENTS[cell.kind];
        for (const step of movement.steps) {
            const file = from.file + step.df * sign;
            const rank = from.rank + step.dr * sign;
            if (file < 1 || file > 9 || rank < 1 || rank > 9) {
                continue;
            }
            if (pos.board[(rank - 1) * 9 + (9 - file)]?.color !== pos.turn) {
                pushBoardMove(out, cell, from, { file, rank });
            }
        }
        for (const ray of movement.slides) {
            const df = ray.df * sign;
            const dr = ray.dr * sign;
            let file = from.file + df;
            let rank = from.rank + dr;
            while (file >= 1 && file <= 9 && rank >= 1 && rank <= 9) {
                const target = pos.board[(rank - 1) * 9 + (9 - file)];
                if (target?.color !== pos.turn) {
                    pushBoardMove(out, cell, from, { file, rank });
                }
                if (target) {
                    break;
                }
                file += df;
                rank += dr;
            }
        }
    }
    return out;
}
// Files already holding an unpromoted pawn of the color (nifu).
function pawnFiles(pos, color) {
    const files = new Set();
    pos.board.forEach((cell, index) => {
        if (cell?.color === color && cell.kind === "P") {
            files.add(9 - (index % 9));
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
            const file = 9 - (index % 9);
            const rank = Math.floor(index / 9) + 1;
            if (dropForbidden(piece, pos.turn, rank)) {
                continue;
            }
            if (piece === "P" && nifuFiles?.has(file)) {
                continue;
            }
            out.push({ kind: "drop", piece, to: { file, rank } });
        }
    }
    return out;
}
// Legal moves; the flag disables nested uchifuzume judgement.
// The position is mutated transiently and restored before returning.
function legalMovesInternal(pos, judgeUchifuzume) {
    const mover = pos.turn;
    const moverKing = kingSquare(pos, mover);
    const opponentKing = kingSquare(pos, opponent(mover));
    const out = [];
    function consider(move) {
        const undo = makeMove(pos, move);
        try {
            const king = move.kind === "move" &&
                moverKing !== null &&
                move.from.file === moverKing.file &&
                move.from.rank === moverKing.rank
                ? move.to
                : moverKing;
            if (king !== null && isInCheckAt(pos, mover, king)) {
                return;
            }
            // Uchifuzume: a pawn drop that checkmates is illegal.
            if (judgeUchifuzume &&
                move.kind === "drop" &&
                move.piece === "P" &&
                opponentKing !== null &&
                isInCheckAt(pos, pos.turn, opponentKing) &&
                legalMovesInternal(pos, false).length === 0) {
                return;
            }
            out.push(move);
        }
        finally {
            unmakeMove(pos, move, undo);
        }
    }
    for (const move of boardMoves(pos)) {
        consider(move);
    }
    for (const move of dropMoves(pos)) {
        consider(move);
    }
    return out;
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
    let sum = 0;
    for (const move of moves) {
        const undo = makeMove(pos, move);
        try {
            sum += perft(pos, depth - 1);
        }
        finally {
            unmakeMove(pos, move, undo);
        }
    }
    return sum;
}
// Side to move has no legal move.
export function hasNoLegalMove(pos) {
    return legalMoves(pos).length === 0;
}
// Opponent color re-exported for judgement helpers.
export { opponent };
