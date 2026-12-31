// USI notation: moves and position commands.
import { applyMove, initialPosition } from "./position.js";
import { formatSfen, INITIAL_SFEN, parseSfen } from "./sfen.js";
// USI square text: file digit plus rank letter a-i.
function formatSquare(square) {
    return `${square.file}${"abcdefghi"[square.rank - 1]}`;
}
// Parse a USI square.
function parseSquare(text) {
    const file = Number(text[0]);
    const rank = "abcdefghi".indexOf(text[1] ?? "") + 1;
    if (!(file >= 1 && file <= 9) || rank < 1) {
        throw new Error(`invalid USI square: ${text}`);
    }
    return { file, rank };
}
// Format a move in USI notation.
export function formatUsiMove(move) {
    if (move.kind === "drop") {
        return `${move.piece}*${formatSquare(move.to)}`;
    }
    return `${formatSquare(move.from)}${formatSquare(move.to)}${move.promote ? "+" : ""}`;
}
// Parse a USI move.
export function parseUsiMove(text) {
    const drop = /^([PLNSGBR])\*([1-9][a-i])$/.exec(text);
    if (drop) {
        return {
            kind: "drop",
            piece: drop[1],
            to: parseSquare(drop[2] ?? ""),
        };
    }
    const board = /^([1-9][a-i])([1-9][a-i])(\+)?$/.exec(text);
    if (!board) {
        throw new Error(`invalid USI move: ${text}`);
    }
    return {
        kind: "move",
        from: parseSquare(board[1] ?? ""),
        to: parseSquare(board[2] ?? ""),
        promote: board[3] === "+",
    };
}
// Format a game as a USI position command.
export function formatUsiGame(game) {
    const sfen = formatSfen(game.initial);
    const head = sfen === INITIAL_SFEN ? "position startpos" : `position sfen ${sfen}`;
    if (game.moves.length === 0) {
        return head;
    }
    return `${head} moves ${game.moves.map(formatUsiMove).join(" ")}`;
}
// Parse a USI position command into a game.
export function parseUsiGame(text) {
    const tokens = text.trim().split(/\s+/);
    if (tokens[0] !== "position") {
        throw new Error(`USI game must start with position: ${text}`);
    }
    let initial;
    let rest;
    if (tokens[1] === "startpos") {
        initial = initialPosition();
        rest = tokens.slice(2);
    }
    else if (tokens[1] === "sfen") {
        initial = parseSfen(tokens.slice(2, 6).join(" "));
        rest = tokens.slice(6);
    }
    else {
        throw new Error(`invalid USI position: ${text}`);
    }
    const moveTexts = rest[0] === "moves" ? rest.slice(1) : [];
    return { initial, moves: moveTexts.map(parseUsiMove) };
}
// Replay a game to its final position.
export function replay(game) {
    return game.moves.reduce(applyMove, game.initial);
}
