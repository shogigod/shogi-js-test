// Game-level rules: repetition, impasse, entering-king declaration.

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

// Repetition outcome of a game at its final position.
export type RepetitionOutcome =
  | { type: "none"; occurrences: number }
  | { type: "draw"; occurrences: number }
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
  // Moves of the cycle, from the first occurrence to the fourth.
  const start = indices[0] ?? 0;
  const perpetual: Color[] = [];
  for (const color of ["sente", "gote"] as Color[]) {
    let ownMoves = 0;
    let allCheck = true;
    for (let i = start; i + 1 < positions.length; i++) {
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
  return { type: "draw", occurrences };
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

// 27-point entering-king declaration eligibility for one color.
export function canDeclareEnteringKing(pos: Position, color: Color): boolean {
  const needed = color === "sente" ? 28 : 27;
  return (
    kingInEnemyCamp(pos, color) &&
    piecesInEnemyCamp(pos, color) >= 10 &&
    enteringKingPoints(pos, color) >= needed &&
    !isInCheck(pos, color)
  );
}

// Impasse position: both kings stand in the enemy camp.
export function isImpassePosition(pos: Position): boolean {
  return kingInEnemyCamp(pos, "sente") && kingInEnemyCamp(pos, "gote");
}
