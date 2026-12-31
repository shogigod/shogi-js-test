// In-place move application with exact undo, for legality and perft.
import { baseKind, PROMOTES_TO } from "./piece.js";
import { opponent, squareIndex } from "./types.js";
// Apply a move in place; unmakeMove restores the exact prior state.
export function makeMove(pos, move) {
    const mover = pos.turn;
    let undo;
    if (move.kind === "move") {
        const fromIndex = squareIndex(move.from);
        const toIndex = squareIndex(move.to);
        const moved = pos.board[fromIndex] ?? null;
        if (!moved) {
            throw new Error(`no piece at ${move.from.file}${move.from.rank}`);
        }
        const captured = pos.board[toIndex] ?? null;
        undo = { captured, moved };
        if (captured) {
            const kind = baseKind(captured.kind);
            if (kind !== "K") {
                undo.handKind = kind;
                undo.handCountBefore = pos.hands[mover][kind];
                pos.hands[mover][kind] = (undo.handCountBefore ?? 0) + 1;
            }
        }
        const promoted = move.promote ? PROMOTES_TO[baseKind(moved.kind)] : undefined;
        pos.board[toIndex] = { color: moved.color, kind: promoted ?? moved.kind };
        pos.board[fromIndex] = null;
    }
    else {
        const hand = pos.hands[mover];
        const count = hand[move.piece] ?? 0;
        if (count <= 0) {
            throw new Error(`no ${move.piece} in hand`);
        }
        undo = { captured: null, moved: null, handKind: move.piece, handCountBefore: count };
        hand[move.piece] = count - 1;
        pos.board[squareIndex(move.to)] = { color: mover, kind: move.piece };
    }
    pos.turn = opponent(mover);
    pos.moveNumber += 1;
    return undo;
}
// Restore the state before makeMove, including hand key presence.
export function unmakeMove(pos, move, undo) {
    pos.moveNumber -= 1;
    pos.turn = opponent(pos.turn);
    const mover = pos.turn;
    if (move.kind === "move") {
        pos.board[squareIndex(move.from)] = undo.moved;
        pos.board[squareIndex(move.to)] = undo.captured;
    }
    else {
        pos.board[squareIndex(move.to)] = null;
    }
    if (undo.handKind) {
        if (undo.handCountBefore === undefined) {
            delete pos.hands[mover][undo.handKind];
        }
        else {
            pos.hands[mover][undo.handKind] = undo.handCountBefore;
        }
    }
}
