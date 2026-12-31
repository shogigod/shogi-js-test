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
  const hintMatch = /([右左直上引寄行帰]{1,2})$/.exec(rest);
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

// Board-move candidates for one parsed move text, before hints.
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
  return true;
}

// Advance distance of a board move, positive toward the enemy camp.
function advanceOf(pos: Position, move: Move): number {
  if (move.kind !== "move") {
    return 0;
  }
  return (move.to.rank - move.from.rank) * (pos.turn === "sente" ? -1 : 1);
}

// Candidates narrowed by one hint character. Right/left name the
// candidate piece's relative position among the candidates, seen by
// the mover: sente's right is the low-file side, gote's the high-file
// side. 上/引/寄 name the movement direction; 直 is from directly
// behind on the same file; 行/帰 are the old spellings of 上/引.
function applyHintChar(pos: Position, candidates: Move[], ch: string): Move[] {
  const board = candidates.filter(
    (move): move is Extract<Move, { kind: "move" }> => move.kind === "move",
  );
  if (board.length === 0) {
    return candidates;
  }
  switch (ch) {
    case "右":
    case "左": {
      const files = board.map((move) => move.from.file);
      const extreme =
        (ch === "右") === (pos.turn === "sente") ? Math.min(...files) : Math.max(...files);
      return board.filter((move) => move.from.file === extreme);
    }
    case "上":
    case "行": {
      const advancing = board.filter((move) => advanceOf(pos, move) > 0);
      if (advancing.length <= 1) {
        return advancing;
      }
      const ranks = advancing.map((move) => move.from.rank);
      const front = pos.turn === "sente" ? Math.min(...ranks) : Math.max(...ranks);
      return advancing.filter((move) => move.from.rank === front);
    }
    case "引":
    case "帰":
      return board.filter((move) => advanceOf(pos, move) < 0);
    case "寄":
      return board.filter((move) => advanceOf(pos, move) === 0);
    case "直":
      return board.filter((move) => move.from.file === move.to.file && advanceOf(pos, move) > 0);
    default:
      return candidates;
  }
}

// Candidates narrowed by a whole hint string.
function applyHint(pos: Position, candidates: Move[], hint: string): Move[] {
  let narrowed = candidates;
  for (const ch of hint) {
    narrowed = applyHintChar(pos, narrowed, ch);
  }
  return narrowed;
}

// Resolve a move text against legal moves.
export function resolveMove(pos: Position, text: string, prevTo: Square | null): Move {
  const parsed = parseMoveText(text);
  let candidates = legalMoves(pos).filter((move) => matches(pos, move, parsed, prevTo));
  if (candidates.length === 0 && !parsed.drop) {
    // KI2 writes 打 only when a board move of the same kind could also
    // reach the square; without it, a drop is still meant when no board
    // piece can move there.
    candidates = legalMoves(pos).filter((move) =>
      matches(pos, move, { ...parsed, drop: true }, prevTo),
    );
  }
  if (parsed.hint) {
    candidates = applyHint(pos, candidates, parsed.hint);
  }
  if (candidates.length !== 1) {
    throw new Error(`move resolves to ${candidates.length} candidates: ${text}`);
  }
  return candidates[0] as Move;
}

// Shortest hint that identifies one candidate among its rivals.
function hintFor(pos: Position, move: Move, rivals: Move[]): string {
  function isMove(candidate: Move | undefined): boolean {
    return (
      candidate?.kind === "move" &&
      move.kind === "move" &&
      candidate.from.file === move.from.file &&
      candidate.from.rank === move.from.rank &&
      candidate.promote === move.promote
    );
  }
  const options = ["右", "左", "直", "上", "引", "寄"];
  for (const option of options) {
    const narrowed = applyHint(pos, rivals, option);
    if (narrowed.length === 1 && isMove(narrowed[0])) {
      return option;
    }
  }
  for (const first of options) {
    for (const second of options) {
      const narrowed = applyHint(pos, rivals, first + second);
      if (narrowed.length === 1 && isMove(narrowed[0])) {
        return first + second;
      }
    }
  }
  return "";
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
  const rivals = kif
    ? []
    : legalMoves(pos).filter(
        (other) =>
          other.kind === "move" &&
          other.to.file === move.to.file &&
          other.to.rank === move.to.rank &&
          other.promote === move.promote &&
          pieceAt(pos, other.from)?.kind === piece.kind,
      );
  const hint = rivals.length > 1 ? hintFor(pos, move, rivals) : "";
  const suffix = hint + (move.promote ? "成" : "");
  const from = kif ? `(${move.from.file}${move.from.rank})` : "";
  return `${dest}${name}${suffix}${from}`;
}
