// Japanese move text shared by KIF and KI2.

import {
  fileFullwidth,
  FULLWIDTH_DIGITS,
  KANJI_DIGITS,
  KANJI_NAMES,
  kindOfKanji,
  rankKanji,
} from "./japanese.ts";
import { legalMoves } from "./moves.ts";
import { baseKind } from "./piece.ts";
import { pieceAt } from "./position.ts";
import type { Move, PieceKind, Position, Square } from "./types.ts";

// Move description shared by KIF and KI2 parsing.
interface MoveText {
  to: Square | "same";
  kind: PieceKind;
  promote: boolean | null;
  drop: boolean;
  from?: Square;
  hint: string;
}

// Parse the destination and piece part of a move text.
function parseMoveText(text: string): MoveText {
  let rest = text.replace(/[\s　]/g, "");
  let from: Square | undefined;
  const paren = /\((\d)(\d)\)$/.exec(rest);
  if (paren) {
    from = { file: Number(paren[1]), rank: Number(paren[2]) };
    rest = rest.slice(0, paren.index);
  }
  let to: Square | "same";
  if (rest.startsWith("同")) {
    to = "same";
    rest = rest.slice(1);
  } else {
    const file = FULLWIDTH_DIGITS.indexOf(rest[0] ?? "") + 1;
    const rank = KANJI_DIGITS.indexOf(rest[1] ?? "") + 1;
    if (file < 1 || rank < 1) {
      throw new Error(`invalid move destination: ${text}`);
    }
    to = { file, rank };
    rest = rest.slice(2);
  }
  return parsePiecePart(rest, to, from, text);
}

// Parse piece name, promotion, drop, and hint suffixes.
function parsePiecePart(
  rest: string,
  to: Square | "same",
  from: Square | undefined,
  whole: string,
): MoveText {
  let promote: boolean | null = null;
  let drop = false;
  if (rest.endsWith("不成")) {
    promote = false;
    rest = rest.slice(0, -2);
  } else if (rest.endsWith("成")) {
    promote = true;
    rest = rest.slice(0, -1);
  } else if (rest.endsWith("打")) {
    drop = true;
    rest = rest.slice(0, -1);
  }
  let hint = "";
  const hintMatch = /([右左直上引寄]{1,2})$/.exec(rest);
  if (hintMatch && !kindOfKanji(rest)) {
    hint = hintMatch[1] ?? "";
    rest = rest.slice(0, rest.length - hint.length);
  }
  const kind = kindOfKanji(rest);
  if (!kind) {
    throw new Error(`invalid piece in move: ${whole}`);
  }
  return from ? { to, kind, promote, drop, from, hint } : { to, kind, promote, drop, hint };
}

// Direction hint of a candidate relative to its destination.
function hintOf(pos: Position, move: Move): string {
  if (move.kind !== "move") {
    return "";
  }
  const forward = pos.turn === "sente" ? -1 : 1;
  const dr = (move.to.rank - move.from.rank) * forward;
  const vertical = dr > 0 ? "上" : dr < 0 ? "引" : "寄";
  const df = (move.to.file - move.from.file) * (pos.turn === "sente" ? 1 : -1);
  const horizontal = df > 0 ? "左" : df < 0 ? "右" : "直";
  return vertical + horizontal;
}

// Candidate filter for one parsed move text.
function matches(pos: Position, move: Move, text: MoveText, prevTo: Square | null): boolean {
  const to = text.to === "same" ? prevTo : text.to;
  if (!to || move.to.file !== to.file || move.to.rank !== to.rank) {
    return false;
  }
  if (text.drop) {
    return move.kind === "drop" && move.piece === baseKind(text.kind);
  }
  if (move.kind !== "move") {
    return false;
  }
  const piece = pieceAt(pos, move.from);
  if (!piece || piece.kind !== text.kind) {
    return false;
  }
  if (move.promote !== (text.promote ?? false)) {
    return false;
  }
  if (text.from && (move.from.file !== text.from.file || move.from.rank !== text.from.rank)) {
    return false;
  }
  return [...text.hint].every((ch) => hintOf(pos, move).includes(ch));
}

// Resolve a move text against legal moves.
export function resolveMove(pos: Position, text: string, prevTo: Square | null): Move {
  const parsed = parseMoveText(text);
  const candidates = legalMoves(pos).filter((move) => matches(pos, move, parsed, prevTo));
  if (candidates.length !== 1) {
    throw new Error(`move resolves to ${candidates.length} candidates: ${text}`);
  }
  return candidates[0] as Move;
}

// Japanese move text for KIF or KI2.
export function formatMoveText(
  pos: Position,
  move: Move,
  prevTo: Square | null,
  kif: boolean,
): string {
  const same = prevTo && prevTo.file === move.to.file && prevTo.rank === move.to.rank;
  const dest = same ? "同" : `${fileFullwidth(move.to.file)}${rankKanji(move.to.rank)}`;
  if (move.kind === "drop") {
    return `${dest}${KANJI_NAMES[move.piece]}打`;
  }
  const piece = pieceAt(pos, move.from);
  if (!piece) {
    throw new Error("format: empty from square");
  }
  const name = KANJI_NAMES[piece.kind];
  const ambiguous =
    !kif &&
    legalMoves(pos).filter(
      (other) =>
        other.kind === "move" &&
        other.to.file === move.to.file &&
        other.to.rank === move.to.rank &&
        other.promote === move.promote &&
        pieceAt(pos, other.from)?.kind === piece.kind,
    ).length > 1;
  const hint = ambiguous ? hintOf(pos, move) : "";
  const suffix = hint + (move.promote ? "成" : "");
  const from = kif ? `(${move.from.file}${move.from.rank})` : "";
  return `${dest}${name}${suffix}${from}`;
}
