// KIF variation branch semantics.

import { resolveMove } from "./movetext.ts";
import { applyMove } from "./position.ts";
import type { Game, Position, Square, Variation } from "./types.ts";

// Position before main-line move number (1-based).
export function positionBefore(game: Game, moveNumber: number): Position {
  let pos = game.initial;
  for (let i = 0; i < moveNumber - 1 && i < game.moves.length; i++) {
    const move = game.moves[i];
    if (move) {
      pos = applyMove(pos, move);
    }
  }
  return pos;
}

// Parse raw variation lines into structured branch semantics.
export function parseKifVariations(game: Game, lines: string[]): Variation[] {
  const variations: Variation[] = [];
  let current: Variation | null = null;
  let pos: Position | null = null;
  let prevTo: Square | null = null;
  for (const line of lines) {
    const header = /^変化：(\d+)手目?/.exec(line);
    if (header) {
      current = { branchAt: Number(header[1]), moves: [] };
      variations.push(current);
      pos = positionBefore(game, current.branchAt);
      prevTo = game.moves[current.branchAt - 2]?.to ?? null;
      continue;
    }
    if (!current || !pos) {
      continue;
    }
    const termination =
      /^\s*\d+\s+(投了|詰み|中断|持将棋|千日手|反則勝ち|反則負け|入玉勝ち|不戦勝|不戦敗|引き分け|勝ち|負け)(?:\s|\(|$)/.exec(
        line,
      );
    const moveLine = termination ? null : /^\s*\d+\s+(\S+?)(?:\s|\(|$)/.exec(line);
    if (termination) {
      current.result = termination[1] ?? "";
    } else if (moveLine) {
      let moveText = moveLine[1] ?? "";
      if (moveText === "同") {
        // A fullwidth space separates 同 from the piece name.
        moveText += /^\s*\d+\s+同[\s　]+(\S+?)(?:\s|\(|$)/.exec(line)?.[1] ?? "";
      }
      const text = moveText + (/\((\d\d)\)/.exec(line)?.[0] ?? "");
      const move = resolveMove(pos, text, prevTo);
      current.moves.push(move);
      prevTo = move.to;
      pos = applyMove(pos, move);
    } else if (line.includes("勝ち") || line.includes("投了") || line.includes("千日手")) {
      current.result = line;
    }
  }
  return variations.filter((variation) => variation.moves.length > 0);
}
