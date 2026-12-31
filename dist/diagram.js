// Board diagram and hand lines shared by KIF and KI2 records.
import { kindOfKanji, parseKanjiCount } from "./japanese.js";
import { baseKind } from "./piece.js";
import { squareIndex } from "./types.js";
// Parse one diagram row into the position.
export function parseDiagramRow(pos, line, rank) {
    const cells = line.slice(1, line.lastIndexOf("|"));
    const chars = [...cells];
    for (let i = 0; i < 9; i++) {
        const mark = chars[i * 2] ?? " ";
        const kanji = chars[i * 2 + 1] ?? "・";
        if (kanji === "・") {
            continue;
        }
        const kind = kindOfKanji(kanji);
        if (!kind) {
            throw new Error(`invalid diagram cell: ${mark}${kanji}`);
        }
        pos.board[squareIndex({ file: 9 - i, rank })] = {
            color: mark === "v" ? "gote" : "sente",
            kind,
        };
    }
}
// Parse a hand line value into counts.
export function parseHandValue(pos, color, value) {
    if (value.trim() === "なし") {
        return;
    }
    for (const part of value.trim().split(/[\s　]+/)) {
        const kind = kindOfKanji(part[0] ?? "");
        if (!kind || kind === "K") {
            throw new Error(`invalid hand piece: ${part}`);
        }
        const countText = part.slice(1);
        pos.hands[color][baseKind(kind)] =
            countText === "" ? 1 : parseKanjiCount(countText);
    }
}
