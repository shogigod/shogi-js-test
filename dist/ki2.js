// KI2 record format: parse and format games.
import { parseDiagramRow, parseHandValue } from "./diagram.js";
import { handicapPosition } from "./handicap.js";
import { formatMoveText, resolveMove } from "./movetext.js";
import { applyMove, emptyPosition, initialPosition } from "./position.js";
import { squareIndex } from "./types.js";
// Initial position for a 手合割 (teaiwari) header value.
function teaiwariPosition(value) {
    const name = value.replace(/[\s　]/g, "");
    switch (name) {
        case "平手":
            return initialPosition();
        case "香落ち":
        case "左香落ち":
            return handicapPosition("lance");
        case "右香落ち": {
            const pos = initialPosition();
            pos.board[squareIndex({ file: 9, rank: 1 })] = null;
            return pos;
        }
        case "角落ち":
            return handicapPosition("bishop");
        case "飛車落ち":
            return handicapPosition("rook");
        case "飛香落ち":
            return handicapPosition("rook-lance");
        case "二枚落ち":
            return handicapPosition("two-piece");
        case "三枚落ち": {
            // Rook, bishop, and the left lance (file 1) are removed.
            const pos = handicapPosition("two-piece");
            pos.board[squareIndex({ file: 1, rank: 1 })] = null;
            return pos;
        }
        case "四枚落ち":
            return handicapPosition("four-piece");
        case "六枚落ち":
            return handicapPosition("six-piece");
        case "八枚落ち":
            return handicapPosition("eight-piece");
        case "十枚落ち":
            return handicapPosition("ten-piece");
        default:
            throw new Error(`unknown teaiwari: ${value}`);
    }
}
// Format a game as KI2 text.
export function formatKi2Game(game) {
    const lines = [];
    for (const [key, value] of Object.entries(game.metadata ?? {})) {
        lines.push(`${key}：${value}`);
    }
    for (const comment of game.headerComments ?? []) {
        lines.push(`*${comment}`);
    }
    const parts = [];
    let pos = game.initial;
    let prevTo = null;
    for (const move of game.moves) {
        const mark = pos.turn === "sente" ? "▲" : "△";
        parts.push(mark + formatMoveText(pos, move, prevTo, false));
        prevTo = move.to;
        pos = applyMove(pos, move);
    }
    if (parts.length > 0) {
        lines.push(parts.join(" "));
    }
    if (game.result) {
        lines.push(game.result);
    }
    return `${lines.join("\n")}\n`;
}
// Position being built before the first move.
function pendingPosition(state) {
    state.pos ??= initialPosition();
    return state.pos;
}
// One move token, with optional ▲/△ side mark.
function ki2MoveToken(state, token) {
    let text = token;
    let mark = null;
    if (text.startsWith("▲") || text.startsWith("☗")) {
        mark = "sente";
        text = text.slice(1);
    }
    else if (text.startsWith("△") || text.startsWith("☖")) {
        mark = "gote";
        text = text.slice(1);
    }
    const pos = pendingPosition(state);
    if (state.moves.length === 0) {
        // The first mark decides who moves first; some handicap records
        // have the upper player move first.
        if (mark) {
            pos.turn = mark;
        }
        state.initial = structuredClone(pos);
    }
    else if (mark && mark !== pos.turn) {
        throw new Error(`move mark out of turn: ${token}`);
    }
    const move = resolveMove(pos, text, state.prevTo);
    state.moves.push(move);
    state.moveComments.push(null);
    state.prevTo = move.to;
    state.pos = applyMove(pos, move);
}
// One KI2 move line: several marked moves, space separated.
function ki2MoveLine(state, line) {
    const tokens = line
        .replace(/([▲△☗☖])/g, " $1")
        .split(/[\s　]+/)
        .filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
        let token = tokens[i] ?? "";
        // The fullwidth space after 同 splits one move in two.
        if (/^[▲△☗☖]?同$/.test(token) && i + 1 < tokens.length) {
            token += tokens[i + 1];
            i += 1;
        }
        ki2MoveToken(state, token);
    }
}
// One KI2 header line; false when the line is not a header.
function ki2HeaderLine(state, line) {
    const header = /^([^：\s][^：]*)：(.*)$/.exec(line);
    if (!header) {
        return false;
    }
    const key = header[1] ?? "";
    const value = header[2] ?? "";
    state.metadata[key] = value;
    if (key === "手合割" && !state.sawDiagram) {
        state.pos = teaiwariPosition(value);
    }
    return true;
}
// One KI2 line applied to the parse state.
function ki2Line(state, line) {
    if (line.startsWith("*")) {
        const index = state.moves.length - 1;
        if (index >= 0 && !state.result) {
            const prior = state.moveComments[index];
            state.moveComments[index] = prior ? `${prior}\n${line.slice(1)}` : line.slice(1);
        }
        else {
            state.headerComments.push(line.slice(1));
        }
        return;
    }
    if (line.startsWith("|")) {
        if (!state.sawDiagram) {
            state.pos = emptyPosition();
            state.sawDiagram = true;
        }
        state.rank += 1;
        parseDiagramRow(pendingPosition(state), line, state.rank);
        return;
    }
    if (line.startsWith("+--") || /^[９８７６５４３２１][\s　]/.test(line)) {
        return;
    }
    const hand = /^(先手|後手|下手|上手)の持駒：(.+)$/.exec(line);
    if (hand && state.moves.length === 0) {
        const color = hand[1] === "先手" || hand[1] === "下手" ? "sente" : "gote";
        parseHandValue(pendingPosition(state), color, hand[2] ?? "");
        return;
    }
    if (/^まで\d+手で/.test(line)) {
        // The stated move count is preserved as written; a source record
        // whose count disagrees with its moves still parses.
        state.result = line;
        return;
    }
    if (state.result) {
        // Trailing lines after the result are preserved as comments.
        state.headerComments.push(line);
        return;
    }
    if (/^[▲△☗☖０-９同]/.test(line)) {
        ki2MoveLine(state, line);
        return;
    }
    if (state.moves.length === 0 && ki2HeaderLine(state, line)) {
        return;
    }
    if (state.moves.length === 0) {
        // Unmarked comment line before the moves.
        state.headerComments.push(line);
        return;
    }
    throw new Error(`unrecognized KI2 line: ${line}`);
}
// Parse KI2 text: a full record, or a bare move sequence.
export function parseKi2Game(text, initial) {
    const state = {
        initial: null,
        pos: initial ? structuredClone(initial) : null,
        moves: [],
        prevTo: null,
        metadata: {},
        headerComments: [],
        moveComments: [],
        rank: 0,
        sawDiagram: false,
    };
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (line !== "") {
            ki2Line(state, line);
        }
    }
    const game = {
        initial: state.initial ?? pendingPosition(state),
        moves: state.moves,
    };
    if (state.result) {
        game.result = state.result;
    }
    if (Object.keys(state.metadata).length > 0) {
        game.metadata = state.metadata;
    }
    if (state.headerComments.length > 0) {
        game.headerComments = state.headerComments;
    }
    if (state.moveComments.some((comment) => comment !== null)) {
        game.moveComments = state.moveComments;
    }
    return game;
}
// Decode KI2 bytes: UTF-8 when valid, otherwise Shift_JIS.
export function decodeKi2Bytes(bytes) {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    catch {
        return new TextDecoder("shift_jis").decode(bytes);
    }
}
// Parse a KI2 record from raw bytes (UTF-8 or Shift_JIS).
export function parseKi2GameBytes(bytes) {
    return parseKi2Game(decodeKi2Bytes(bytes));
}
