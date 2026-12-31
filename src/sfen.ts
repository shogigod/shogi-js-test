// SFEN position notation: parse and format.

import { emptyPosition } from "./position.ts";
import type { BaseKind, Color, PieceKind, Position } from "./types.ts";
import { squareIndex } from "./types.ts";

// Hand order in SFEN: R B G S N L P.
const HAND_ORDER: Exclude<BaseKind, "K">[] = ["R", "B", "G", "S", "N", "L", "P"];

// Initial position SFEN.
export const INITIAL_SFEN = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";

// Parse one SFEN board row into the position.
function parseRow(pos: Position, row: string, rank: number): void {
  let file = 9;
  let promoted = false;
  for (const ch of row) {
    if (ch >= "1" && ch <= "9") {
      file -= Number(ch);
    } else if (ch === "+") {
      promoted = true;
    } else {
      const color: Color = ch === ch.toUpperCase() ? "sente" : "gote";
      const kind = `${promoted ? "+" : ""}${ch.toUpperCase()}` as PieceKind;
      pos.board[squareIndex({ file, rank })] = { color, kind };
      file -= 1;
      promoted = false;
    }
  }
  if (file !== 0) {
    throw new Error(`SFEN row does not sum to 9: ${row}`);
  }
}

// Parse the SFEN hand field.
function parseHands(pos: Position, field: string): void {
  if (field === "-") {
    return;
  }
  let count = "";
  for (const ch of field) {
    if (ch >= "0" && ch <= "9") {
      count += ch;
    } else {
      const color: Color = ch === ch.toUpperCase() ? "sente" : "gote";
      const kind = ch.toUpperCase() as Exclude<BaseKind, "K">;
      pos.hands[color][kind] = count === "" ? 1 : Number(count);
      count = "";
    }
  }
}

// Parse an SFEN string into a position.
export function parseSfen(sfen: string): Position {
  const fields = sfen.trim().split(/\s+/);
  const [boardField, turnField, handField, moveField] = fields;
  if (!boardField || !turnField || !handField) {
    throw new Error(`invalid SFEN: ${sfen}`);
  }
  const rows = boardField.split("/");
  if (rows.length !== 9) {
    throw new Error(`SFEN board needs 9 rows: ${boardField}`);
  }
  const pos = emptyPosition();
  rows.forEach((row, i) => parseRow(pos, row, i + 1));
  pos.turn = turnField === "b" ? "sente" : "gote";
  parseHands(pos, handField);
  pos.moveNumber = moveField ? Number(moveField) : 1;
  return pos;
}

// Format one board row.
function formatRow(pos: Position, rank: number): string {
  let out = "";
  let empty = 0;
  for (let file = 9; file >= 1; file--) {
    const cell = pos.board[squareIndex({ file, rank })];
    if (!cell) {
      empty += 1;
      continue;
    }
    if (empty > 0) {
      out += String(empty);
      empty = 0;
    }
    const letter = cell.color === "sente" ? cell.kind : cell.kind.toLowerCase();
    out += letter;
  }
  return empty > 0 ? out + String(empty) : out;
}

// Format hands of one color.
function formatHand(pos: Position, color: Color): string {
  let out = "";
  for (const kind of HAND_ORDER) {
    const count = pos.hands[color][kind] ?? 0;
    if (count > 0) {
      const letter = color === "sente" ? kind : kind.toLowerCase();
      out += (count > 1 ? String(count) : "") + letter;
    }
  }
  return out;
}

// Format a position as SFEN.
export function formatSfen(pos: Position): string {
  const rows = Array.from({ length: 9 }, (_, i) => formatRow(pos, i + 1)).join("/");
  const hands = formatHand(pos, "sente") + formatHand(pos, "gote");
  const turn = pos.turn === "sente" ? "b" : "w";
  return `${rows} ${turn} ${hands === "" ? "-" : hands} ${pos.moveNumber}`;
}
