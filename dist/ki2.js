// KI2 record format: parse and format games.
import { formatMoveText, resolveMove } from "./movetext.js";
import { applyMove, initialPosition } from "./position.js";
// Format a game as KI2 text.
export function formatKi2Game(game) {
    const parts = [];
    let pos = game.initial;
    let prevTo = null;
    for (const move of game.moves) {
        const mark = pos.turn === "sente" ? "▲" : "△";
        parts.push(mark + formatMoveText(pos, move, prevTo, false));
        prevTo = move.to;
        pos = applyMove(pos, move);
    }
    return `${parts.join(" ")}\n`;
}
// Parse KI2 text from the initial position.
export function parseKi2Game(text, initial = initialPosition()) {
    const tokens = text
        .replace(/[▲△]/g, " ")
        .trim()
        .split(/[\s　]+/)
        .filter(Boolean);
    const moves = [];
    let pos = initial;
    let prevTo = null;
    for (const token of tokens) {
        const move = resolveMove(pos, token, prevTo);
        moves.push(move);
        prevTo = move.to;
        pos = applyMove(pos, move);
    }
    return { initial, moves };
}
