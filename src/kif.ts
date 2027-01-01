// KIF record format: parse and format games.

import { HAND_KANJI_ORDER, KANJI_NAMES, kanjiCount, rankKanji } from "./japanese.ts";
import { parseDiagramRow, parseHandValue } from "./diagram.ts";
import { parseKifVariations, positionBefore } from "./kif-variations.ts";
import { formatMoveText, resolveMove } from "./movetext.ts";
import { applyMove, emptyPosition, initialPosition } from "./position.ts";
import type { Color, Game, Move, Position, Square, Variation } from "./types.ts";
import { encodeShiftJis } from "./shift-jis.ts";
import { squareIndex } from "./types.ts";

// Board diagram lines for KIF.
function formatDiagram(pos: Position): string[] {
  const lines = ["  ９ ８ ７ ６ ５ ４ ３ ２ １", "+---------------------------+ "];
  for (let rank = 1; rank <= 9; rank++) {
    let line = "|";
    for (let file = 9; file >= 1; file--) {
      const cell = pos.board[squareIndex({ file, rank })];
      line += cell ? `${cell.color === "gote" ? "v" : " "}${KANJI_NAMES[cell.kind]}` : " ・";
    }
    lines.push(`${line}|${rankKanji(rank)}`);
  }
  lines.push("+---------------------------+ ");
  return lines;
}

// Hand line text for KIF headers.
function formatHandLine(pos: Position, color: Color): string {
  const parts = HAND_KANJI_ORDER.filter((kind) => pos.hands[color][kind]).map((kind) => {
    const count = pos.hands[color][kind] ?? 0;
    return KANJI_NAMES[kind] + (count > 1 ? kanjiCount(count) : "");
  });
  return parts.length > 0 ? parts.join("　") : "なし";
}

// Standard KIF version header naming the encoding, as the first line
// of a KIF file produced for interchange.
export const KIF_VERSION_HEADER = "KIF version=2.0 encoding=UTF-8";

// KIF formatting options.
export interface KifFormatOptions {
  // Prepend the "#KIF version=2.0 encoding=UTF-8" version header.
  versionHeader?: boolean;
}

// Format a game as a KIF record.
export function formatKifGame(game: Game, options?: KifFormatOptions): string {
  const metadata = Object.entries(game.metadata ?? {}).map(([key, value]) => `${key}：${value}`);
  const versionHeader = options?.versionHeader === true;
  // The version header replaces an identical header comment, so a
  // parsed record re-exported with the header does not duplicate it.
  const headerComments = versionHeader
    ? (game.headerComments ?? []).filter((comment) => comment !== KIF_VERSION_HEADER)
    : (game.headerComments ?? []);
  const lines = [
    ...(versionHeader ? [`#${KIF_VERSION_HEADER}`] : []),
    ...headerComments.map((comment) => `#${comment}`),
    ...metadata,
    `後手の持駒：${formatHandLine(game.initial, "gote")}`,
    ...formatDiagram(game.initial),
    `先手の持駒：${formatHandLine(game.initial, "sente")}`,
    "手数----指手---------消費時間--",
  ];
  let pos = game.initial;
  let prevTo: Square | null = null;
  game.moves.forEach((move, i) => {
    const time = game.moveTimes?.[i];
    const suffix = time ? ` (${time})` : "";
    lines.push(`${String(i + 1).padStart(4)} ${formatMoveText(pos, move, prevTo, true)}${suffix}`);
    const comment = game.moveComments?.[i];
    if (comment) {
      for (const part of comment.split("\n")) {
        lines.push(`*${part}`);
      }
    }
    prevTo = move.to;
    pos = applyMove(pos, move);
  });
  if (game.result) {
    lines.push(game.result);
  }
  if (game.variations) {
    lines.push(game.variations);
  } else if (game.variationGames) {
    for (const variation of game.variationGames) {
      lines.push(...formatVariation(game, variation));
    }
  }
  return `${lines.join("\n")}\n`;
}

// Format one structured variation as a KIF variation block.
function formatVariation(game: Game, variation: Variation): string[] {
  const lines = [`変化：${variation.branchAt}手`];
  let pos = positionBefore(game, variation.branchAt);
  let prevTo: Square | null = game.moves[variation.branchAt - 2]?.to ?? null;
  variation.moves.forEach((move, i) => {
    const number = variation.branchAt + i;
    lines.push(`${String(number).padStart(4)} ${formatMoveText(pos, move, prevTo, true)}`);
    prevTo = move.to;
    pos = applyMove(pos, move);
  });
  if (variation.result) {
    lines.push(variation.result);
  }
  return lines;
}

// Header state while parsing KIF.
interface KifState {
  pos: Position;
  sawDiagram: boolean;
  moves: Move[];
  prevTo: Square | null;
  result?: string;
  rank: number;
  metadata: Record<string, string>;
  moveTimes: (string | null)[];
  moveComments: (string | null)[];
  variationLines: string[];
  inVariations: boolean;
  headerComments: string[];
}

// One KIF line applied to the parse state.
function kifLine(state: KifState, line: string): void {
  if (state.inVariations || line.startsWith("変化")) {
    kifNonDiagramLine(state, line);
    return;
  }
  if (line.startsWith("|")) {
    if (!state.sawDiagram) {
      state.pos = emptyPosition();
      state.sawDiagram = true;
    }
    state.rank += 1;
    parseDiagramRow(state.pos, line, state.rank);
    return;
  }
  kifNonDiagramLine(state, line);
}

// One numbered KIF move or termination line; false when neither.
function kifMoveLine(state: KifState, line: string): boolean {
  const termination =
    /^\s*\d+\s+(投了|詰み|中断|持将棋|千日手|反則勝ち|反則負け|入玉勝ち|不戦勝|不戦敗|引き分け|勝ち|負け)(?:\s|\(|$)/.exec(
      line,
    );
  if (termination) {
    state.result = termination[1] ?? "";
    return true;
  }
  const moveLine = /^\s*\d+\s+(\S+?)(?:\s|\(|$)/.exec(line);
  if (moveLine && !line.includes("手数")) {
    let moveText = moveLine[1] ?? "";
    if (moveText === "同") {
      // A fullwidth space separates 同 from the piece name.
      moveText += /^\s*\d+\s+同[\s　]+(\S+?)(?:\s|\(|$)/.exec(line)?.[1] ?? "";
    }
    const text = moveText + (/\((\d\d)\)/.exec(line)?.[0] ?? "");
    const move = resolveMove(state.pos, text, state.prevTo);
    state.moves.push(move);
    state.moveTimes.push(/\((\s*\d+:\d\d\/[^)]*)\)/.exec(line)?.[1]?.trim() ?? null);
    state.moveComments.push(null);
    state.prevTo = move.to;
    state.pos = applyMove(state.pos, move);
    return true;
  }
  return false;
}

// Non-diagram KIF lines: headers, moves, result.
function kifNonDiagramLine(state: KifState, line: string): void {
  if (state.inVariations || line.startsWith("変化")) {
    state.inVariations = true;
    state.variationLines.push(line);
    return;
  }
  if (line.startsWith("*")) {
    const index = state.moves.length - 1;
    if (index >= 0) {
      const prior = state.moveComments[index];
      state.moveComments[index] = prior ? `${prior}\n${line.slice(1)}` : line.slice(1);
    }
    return;
  }
  const hand = /^(先手|後手)の持駒：(.+)$/.exec(line);
  if (hand) {
    parseHandValue(state.pos, hand[1] === "先手" ? "sente" : "gote", hand[2] ?? "");
    return;
  }
  if (line === "後手番") {
    state.pos.turn = "gote";
    return;
  }
  if (kifMoveLine(state, line)) {
    return;
  }
  if (line.includes("勝ち") || line.includes("投了") || line.includes("千日手")) {
    state.result = line;
    return;
  }
  const header = /^([^：\s][^：]*)：(.*)$/.exec(line);
  if (header && state.moves.length === 0) {
    state.metadata[header[1] ?? ""] = header[2] ?? "";
  }
}

// Parse a KIF record into a game.
export function parseKifGame(text: string): Game {
  const state: KifState = {
    pos: initialPosition(),
    sawDiagram: false,
    moves: [],
    prevTo: null,
    rank: 0,
    metadata: {},
    moveTimes: [],
    moveComments: [],
    variationLines: [],
    inVariations: false,
    headerComments: [],
  };
  const initialHolder: { initial?: Position } = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.startsWith("#")) {
      state.headerComments.push(line.slice(1));
      continue;
    }
    if (line === "" || line.startsWith("+--") || line.startsWith("  ９")) {
      continue;
    }
    if (/^\s*\d+\s/.test(line) && !initialHolder.initial) {
      initialHolder.initial = structuredClone(state.pos);
    }
    kifLine(state, line);
  }
  const initial = initialHolder.initial ?? state.pos;
  return assembleKifGame(state, initial);
}

// Assemble the parsed game value from header state.
function assembleKifGame(state: KifState, initial: Position): Game {
  const game: Game = { initial, moves: state.moves };
  if (state.result) {
    game.result = state.result;
  }
  if (Object.keys(state.metadata).length > 0) {
    game.metadata = state.metadata;
  }
  if (state.moveTimes.some((time) => time !== null)) {
    game.moveTimes = state.moveTimes;
  }
  if (state.moveComments.some((comment) => comment !== null)) {
    game.moveComments = state.moveComments;
  }
  if (state.variationLines.length > 0) {
    game.variations = state.variationLines.join("\n");
    const parsed = parseKifVariations(game, state.variationLines);
    if (parsed.length > 0) {
      game.variationGames = parsed;
    }
  }
  if (state.headerComments.length > 0) {
    game.headerComments = state.headerComments;
  }
  return game;
}

// Decode KIF bytes: UTF-8 when valid, otherwise Shift_JIS.
export function decodeKifBytes(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("shift_jis").decode(bytes);
  }
}

// Parse a KIF record from raw bytes (UTF-8 or Shift_JIS).
export function parseKifGameBytes(bytes: Uint8Array): Game {
  return parseKifGame(decodeKifBytes(bytes));
}

// Encode a game as Shift_JIS KIF bytes.
export function formatKifGameBytes(game: Game): Uint8Array {
  return encodeShiftJis(formatKifGame(game));
}
