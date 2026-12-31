// CSA record format (V2.2): parse and format games.

import { legalMoves } from "./moves.ts";
import { applyMove, emptyPosition, initialPosition, pieceAt } from "./position.ts";
import type { BaseKind, Color, Game, Move, PieceKind, Position } from "./types.ts";
import { squareIndex } from "./types.ts";

// CSA two-letter piece codes per kind.
export const CSA_CODES: Record<PieceKind, string> = {
  P: "FU",
  L: "KY",
  N: "KE",
  S: "GI",
  G: "KI",
  B: "KA",
  R: "HI",
  K: "OU",
  "+P": "TO",
  "+L": "NY",
  "+N": "NK",
  "+S": "NG",
  "+B": "UM",
  "+R": "RY",
};

// Reverse lookup from CSA code to kind.
const KIND_OF: Record<string, PieceKind> = Object.fromEntries(
  Object.entries(CSA_CODES).map(([kind, code]) => [code, kind as PieceKind]),
);

// Format the board rows P1..P9.
function formatBoard(pos: Position): string[] {
  const lines: string[] = [];
  for (let rank = 1; rank <= 9; rank++) {
    let line = `P${rank}`;
    for (let file = 9; file >= 1; file--) {
      const cell = pos.board[squareIndex({ file, rank })];
      line += cell ? `${cell.color === "sente" ? "+" : "-"}${CSA_CODES[cell.kind]}` : " * ";
    }
    lines.push(line);
  }
  return lines;
}

// Format hand lines P+ and P-.
function formatHands(pos: Position): string[] {
  const lines: string[] = [];
  for (const color of ["sente", "gote"] as Color[]) {
    const entries = Object.entries(pos.hands[color]).filter(([, n]) => n);
    if (entries.length > 0) {
      const sign = color === "sente" ? "+" : "-";
      const cells = entries
        .map(([kind, count]) => `00${CSA_CODES[kind as PieceKind]}`.repeat(count ?? 0))
        .join("");
      lines.push(`P${sign}${cells}`);
    }
  }
  return lines;
}

// Format one move in CSA notation given the position before it.
function formatMove(pos: Position, move: Move): string {
  const sign = pos.turn === "sente" ? "+" : "-";
  if (move.kind === "drop") {
    return `${sign}00${move.to.file}${move.to.rank}${CSA_CODES[move.piece]}`;
  }
  const piece = pieceAt(pos, move.from);
  if (!piece) {
    throw new Error("CSA format: empty from square");
  }
  const kind = move.promote ? (`+${piece.kind}` as PieceKind) : piece.kind;
  return `${sign}${move.from.file}${move.from.rank}${move.to.file}${move.to.rank}${CSA_CODES[kind]}`;
}

// Format a game as a CSA record.
export function formatCsaGame(game: Game): string {
  const metadata = Object.entries(game.metadata ?? {}).map(([key, value]) =>
    key.startsWith("$") ? `${key}:${value}` : `${key}${value}`,
  );
  const lines = ["V2.2", ...metadata, ...formatBoard(game.initial), ...formatHands(game.initial)];
  lines.push(game.initial.turn === "sente" ? "+" : "-");
  let pos = game.initial;
  game.moves.forEach((move, i) => {
    lines.push(formatMove(pos, move));
    const time = game.moveTimes?.[i];
    if (time) {
      lines.push(time.startsWith("T") ? time : `T${time}`);
    }
    const comment = game.moveComments?.[i];
    if (comment) {
      for (const part of comment.split("\n")) {
        lines.push(`'${part}`);
      }
    }
    pos = applyMove(pos, move);
  });
  if (game.result) {
    lines.push(game.result);
  }
  return `${lines.join("\n")}\n`;
}

// Parse board rows into a position under construction.
function parseBoardRow(pos: Position, line: string): void {
  const rank = Number(line[1]);
  for (let i = 0; i < 9; i++) {
    const cell = line.slice(2 + i * 3, 5 + i * 3);
    if (cell.trim() === "*") {
      continue;
    }
    const color: Color = cell[0] === "+" ? "sente" : "gote";
    const kind = KIND_OF[cell.slice(1)];
    if (!kind) {
      throw new Error(`invalid CSA cell: ${cell}`);
    }
    pos.board[squareIndex({ file: 9 - i, rank })] = { color, kind };
  }
}

// Parse a hand line P+00FU00FU into counts.
function parseHandLine(pos: Position, line: string): void {
  const color: Color = line[1] === "+" ? "sente" : "gote";
  const rest = line.slice(2);
  for (let i = 0; i + 4 <= rest.length; i += 4) {
    const kind = KIND_OF[rest.slice(i + 2, i + 4)] as Exclude<BaseKind, "K">;
    pos.hands[color][kind] = (pos.hands[color][kind] ?? 0) + 1;
  }
}

// Resolve a CSA move line against legal moves.
function parseMoveLine(pos: Position, line: string): Move {
  const from = { file: Number(line[1]), rank: Number(line[2]) };
  const to = { file: Number(line[3]), rank: Number(line[4]) };
  const kindAfter = KIND_OF[line.slice(5, 7)];
  const match = legalMoves(pos).find((move) => {
    if (move.to.file !== to.file || move.to.rank !== to.rank) {
      return false;
    }
    if (from.file === 0) {
      return move.kind === "drop" && move.piece === kindAfter;
    }
    if (move.kind !== "move" || move.from.file !== from.file || move.from.rank !== from.rank) {
      return false;
    }
    const piece = pieceAt(pos, move.from);
    const kind = move.promote && piece ? (`+${piece.kind}` as PieceKind) : piece?.kind;
    return kind === kindAfter;
  });
  if (!match) {
    throw new Error(`illegal or unknown CSA move: ${line}`);
  }
  return match;
}

// Initial position from a PI line, with handicap removals.
function parsePiLine(line: string): Position {
  const pos = initialPosition();
  const rest = line.slice(2);
  for (let i = 0; i + 4 <= rest.length; i += 4) {
    const file = Number(rest[i]);
    const rank = Number(rest[i + 1]);
    pos.board[squareIndex({ file, rank })] = null;
  }
  return pos;
}

// Parse state while reading a CSA record.
interface CsaState {
  pos: Position;
  started: boolean;
  moves: Move[];
  metadata: Record<string, string>;
  moveTimes: (string | null)[];
  moveComments: (string | null)[];
  result?: string;
}

// One CSA line applied to the parse state.
function csaLine(state: CsaState, line: string): void {
  if (line.startsWith("N+") || line.startsWith("N-")) {
    state.metadata[line.slice(0, 2)] = line.slice(2);
  } else if (line.startsWith("$")) {
    const colon = line.indexOf(":");
    if (colon > 0) {
      state.metadata[line.slice(0, colon)] = line.slice(colon + 1);
    }
  } else if (line.startsWith("'")) {
    const index = state.moves.length - 1;
    if (index >= 0) {
      const prior = state.moveComments[index];
      state.moveComments[index] = prior ? `${prior}\n${line.slice(1)}` : line.slice(1);
    }
  } else if (/^T\d+$/.test(line)) {
    if (state.moves.length > 0) {
      state.moveTimes[state.moves.length - 1] = line;
    }
  } else if (line.startsWith("PI")) {
    state.pos = parsePiLine(line);
  } else if (/^P[1-9]/.test(line)) {
    parseBoardRow(state.pos, line);
  } else if (/^P[+-]/.test(line)) {
    parseHandLine(state.pos, line);
  } else if (line === "+" || line === "-") {
    state.pos.turn = line === "+" ? "sente" : "gote";
    state.started = true;
  } else if (line.startsWith("%")) {
    state.result = line;
  } else if (/^[+-]\d{4}[A-Z]{2}/.test(line)) {
    if (!state.started) {
      throw new Error("CSA move before turn line");
    }
    const move = parseMoveLine(state.pos, line);
    state.moves.push(move);
    state.moveTimes.push(null);
    state.moveComments.push(null);
    state.pos = applyMove(state.pos, move);
  }
}

// Parse a CSA record into a game.
export function parseCsaGame(text: string): Game {
  const state: CsaState = {
    pos: emptyPosition(),
    started: false,
    moves: [],
    metadata: {},
    moveTimes: [],
    moveComments: [],
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line !== "" && !line.startsWith("V")) {
      csaLine(state, line);
    }
  }
  const game: Game = { initial: replayInitial(text), moves: state.moves };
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
  return game;
}

// Rebuild the initial position by re-reading the header lines.
function replayInitial(text: string): Position {
  let pos = emptyPosition();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("PI")) {
      pos = parsePiLine(line);
    } else if (/^P[1-9]/.test(line)) {
      parseBoardRow(pos, line);
    } else if (/^P[+-]/.test(line)) {
      parseHandLine(pos, line);
    } else if (line === "+" || line === "-") {
      pos.turn = line === "+" ? "sente" : "gote";
      break;
    }
  }
  return pos;
}
