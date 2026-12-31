// Game-level rules: repetition, impasse, entering-king declaration.

import { handicapRemovedPoints, type HandicapName } from "./handicap.ts";
import { isInCheck } from "./moves.ts";
import { baseKind } from "./piece.ts";
import { applyMove, kingSquare } from "./position.ts";
import { formatSfen } from "./sfen.ts";
import type { Color, Game, Position } from "./types.ts";
import { indexSquare, opponent } from "./types.ts";

// Position identity for repetition: board, hands, and turn only.
export function positionKey(pos: Position): string {
  return formatSfen({ ...pos, moveNumber: 1 });
}

// Repetition outcome of a game at its final position. A draw
// lists every side that checked on all of its cycle moves:
// both sides listed is mutual perpetual check, still a draw
// because the loss rule applies to one side only.
export type RepetitionOutcome =
  | { type: "none"; occurrences: number }
  | { type: "draw"; occurrences: number; perpetualCheckers: Color[] }
  | { type: "perpetual-check"; occurrences: number; loser: Color };

// Fourfold repetition is a draw, unless one side checked perpetually.
export function repetitionOutcome(game: Game): RepetitionOutcome {
  const positions: Position[] = [game.initial];
  for (const move of game.moves) {
    const last = positions[positions.length - 1];
    if (last) {
      positions.push(applyMove(last, move));
    }
  }
  const final = positions[positions.length - 1] ?? game.initial;
  const key = positionKey(final);
  const indices = positions
    .map((pos, i) => (positionKey(pos) === key ? i : -1))
    .filter((i) => i >= 0);
  const occurrences = indices.length;
  if (occurrences < 4) {
    return { type: "none", occurrences };
  }
  // Moves of the cycle, from the first occurrence to the
  // fourth. Play after the fourth occurrence cannot change the
  // outcome, which was already decided there.
  const start = indices[0] ?? 0;
  const fourth = indices[3] ?? positions.length - 1;
  const perpetual: Color[] = [];
  for (const color of ["sente", "gote"] as Color[]) {
    let ownMoves = 0;
    let allCheck = true;
    for (let i = start; i < fourth; i++) {
      const before = positions[i];
      const after = positions[i + 1];
      if (!before || !after || before.turn !== color) {
        continue;
      }
      ownMoves += 1;
      if (!isInCheck(after, opponent(color))) {
        allCheck = false;
      }
    }
    if (ownMoves > 0 && allCheck) {
      perpetual.push(color);
    }
  }
  if (perpetual.length === 1 && perpetual[0]) {
    return { type: "perpetual-check", occurrences, loser: perpetual[0] };
  }
  return { type: "draw", occurrences, perpetualCheckers: perpetual };
}

// Enemy camp ranks for a color.
function inEnemyCamp(color: Color, rank: number): boolean {
  return color === "sente" ? rank <= 3 : rank >= 7;
}

// Declaration points: enemy-camp pieces plus hand; big 5, small 1.
export function enteringKingPoints(pos: Position, color: Color): number {
  let points = 0;
  pos.board.forEach((cell, index) => {
    if (
      !cell ||
      cell.color !== color ||
      cell.kind === "K" ||
      !inEnemyCamp(color, indexSquare(index).rank)
    ) {
      return;
    }
    const base = baseKind(cell.kind);
    points += base === "R" || base === "B" ? 5 : 1;
  });
  for (const [kind, count] of Object.entries(pos.hands[color])) {
    points += (kind === "R" || kind === "B" ? 5 : 1) * (count ?? 0);
  }
  return points;
}

// Own pieces in the enemy camp, king excluded.
export function piecesInEnemyCamp(pos: Position, color: Color): number {
  return pos.board.filter((cell, index) => {
    return (
      cell?.color === color && cell.kind !== "K" && inEnemyCamp(color, indexSquare(index).rank)
    );
  }).length;
}

// Whether the king stands in the enemy camp.
export function kingInEnemyCamp(pos: Position, color: Color): boolean {
  const king = kingSquare(pos, color);
  return king !== null && inEnemyCamp(color, king.rank);
}

// 27-point declaration threshold: sente 28, gote 27.
export function enteringKingThreshold(color: Color): number {
  return color === "sente" ? 28 : 27;
}

// 27-point entering-king declaration eligibility for one color.
export function canDeclareEnteringKing(pos: Position, color: Color): boolean {
  return (
    kingInEnemyCamp(pos, color) &&
    piecesInEnemyCamp(pos, color) >= 10 &&
    enteringKingPoints(pos, color) >= enteringKingThreshold(color) &&
    !isInCheck(pos, color)
  );
}

// Why a declaration is not valid, in declaration-procedure terms.
export type DeclarationRejection =
  | "not-own-turn"
  | "king-not-in-enemy-camp"
  | "fewer-than-10-pieces-in-enemy-camp"
  | "insufficient-points"
  | "in-check"
  | "move-count-500-or-more";

// Declaration procedure check: own turn plus every eligibility rule.
export interface DeclarationCheck {
  valid: boolean;
  points: number;
  threshold: number;
  rejections: DeclarationRejection[];
}

// Shared declaration conditions, points threshold aside.
function declarationRejections(pos: Position, color: Color): DeclarationRejection[] {
  const rejections: DeclarationRejection[] = [];
  if (pos.turn !== color) {
    rejections.push("not-own-turn");
  }
  if (!kingInEnemyCamp(pos, color)) {
    rejections.push("king-not-in-enemy-camp");
  }
  if (piecesInEnemyCamp(pos, color) < 10) {
    rejections.push("fewer-than-10-pieces-in-enemy-camp");
  }
  if (isInCheck(pos, color)) {
    rejections.push("in-check");
  }
  return rejections;
}

// Check a 27-point declaration, listing every failure.
export function checkEnteringKingDeclaration(pos: Position, color: Color): DeclarationCheck {
  const points = enteringKingPoints(pos, color);
  const threshold = enteringKingThreshold(color);
  const rejections = declarationRejections(pos, color);
  if (points < threshold) {
    rejections.push("insufficient-points");
  }
  return { valid: rejections.length === 0, points, threshold, rejections };
}

// Official declaration result: 31+ wins, 24-30 draws, else loses.
export interface OfficialDeclarationCheck {
  valid: boolean;
  outcome: "win" | "draw" | "loss";
  // Camp-plus-hand points, the official declaration count.
  points: number;
  rejections: DeclarationRejection[];
}

// Check an official entering-king declaration (JSA rules art. 9).
// Points count hand plus enemy-camp pieces only. A declaration
// below 500 moves wins at 31+ points and draws at 24-30; any
// unmet condition loses for the declaring side.
export function checkOfficialEnteringKingDeclaration(
  pos: Position,
  color: Color,
  moveCount?: number,
): OfficialDeclarationCheck {
  const points = enteringKingPoints(pos, color);
  const rejections = declarationRejections(pos, color);
  if (points < 24) {
    rejections.push("insufficient-points");
  }
  if (moveCount !== undefined && moveCount >= 500) {
    rejections.push("move-count-500-or-more");
  }
  const valid = rejections.length === 0;
  const outcome = !valid ? "loss" : points >= 31 ? "win" : "draw";
  return { valid, outcome, points, rejections };
}

// Impasse position: both kings stand in the enemy camp.
export function isImpassePosition(pos: Position): boolean {
  return kingInEnemyCamp(pos, "sente") && kingInEnemyCamp(pos, "gote");
}

// Agreed-impasse points: every own piece, board and hand, king
// excluded; big pieces 5, small pieces 1.
export function impassePoints(pos: Position, color: Color): number {
  let points = 0;
  for (const cell of pos.board) {
    if (cell?.color === color && cell.kind !== "K") {
      const base = baseKind(cell.kind);
      points += base === "R" || base === "B" ? 5 : 1;
    }
  }
  for (const [kind, count] of Object.entries(pos.hands[color])) {
    points += (kind === "R" || kind === "B" ? 5 : 1) * (count ?? 0);
  }
  return points;
}

// Agreed-impasse options: 24-point rule, or the 27-point variant.
export interface ImpasseOptions {
  rule?: "24-point" | "27-point";
  // At 27-27 the organizer chooses draw or gote win.
  equal27?: "draw" | "gote-win";
  // Handicap game: removed pieces count as uwate's (gote).
  handicap?: HandicapName;
}

// Agreed impasse adjudication by total point comparison.
export type ImpasseOutcome =
  | { type: "not-impasse"; points: Record<Color, number> }
  | { type: "draw"; points: Record<Color, number> }
  | { type: "win"; winner: Color; points: Record<Color, number> }
  | { type: "both-below-threshold"; points: Record<Color, number> };

// Adjudicate an agreed impasse: below the threshold loses, both
// at or above it draws (24-point), with the 27-27 organizer
// variant under the 27-point rule.
export function impasseOutcome(pos: Position, options?: ImpasseOptions): ImpasseOutcome {
  const points: Record<Color, number> = {
    sente: impassePoints(pos, "sente"),
    gote:
      impassePoints(pos, "gote") +
      (options?.handicap ? handicapRemovedPoints(options.handicap) : 0),
  };
  if (!isImpassePosition(pos)) {
    return { type: "not-impasse", points };
  }
  const threshold = options?.rule === "27-point" ? 27 : 24;
  const senteBelow = points.sente < threshold;
  const goteBelow = points.gote < threshold;
  if (senteBelow && goteBelow) {
    return { type: "both-below-threshold", points };
  }
  if (senteBelow) {
    return { type: "win", winner: "gote", points };
  }
  if (goteBelow) {
    return { type: "win", winner: "sente", points };
  }
  if (
    threshold === 27 &&
    points.sente === 27 &&
    points.gote === 27 &&
    options?.equal27 === "gote-win"
  ) {
    return { type: "win", winner: "gote", points };
  }
  return { type: "draw", points };
}
