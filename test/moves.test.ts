// Formal tests: legal moves from shogi rules, known perft values.
import { describe, expect, it } from "vitest";
import {
  formatUsiMove,
  initialPosition,
  isCheckmate,
  isHisshi,
  isInCheck,
  isTsumero,
  judge,
  legalMoves,
  parseSfen,
  perft,
} from "../src/index.ts";

describe("legal moves", () => {
  it("initial position has 30 legal moves", () => {
    expect(legalMoves(initialPosition())).toHaveLength(30);
  });

  it("perft matches known values 30 / 900 / 25470", () => {
    const pos = initialPosition();
    expect(perft(pos, 1)).toBe(30);
    expect(perft(pos, 2)).toBe(900);
    expect(perft(pos, 3)).toBe(25470);
  });

  it("nifu forbids a second unpromoted pawn on a file", () => {
    const pos = parseSfen("4k4/9/9/9/4P4/9/9/9/4K4 b P 1");
    const drops = legalMoves(pos).filter((m) => m.kind === "drop" && m.to.file === 5);
    expect(drops).toHaveLength(0);
  });

  it("dead-end drops are forbidden on the last rank", () => {
    const pos = parseSfen("4k4/9/9/9/9/9/9/9/4K4 b PNL 1");
    const drops = legalMoves(pos).filter((m) => m.kind === "drop" && m.to.rank === 1);
    expect(drops.map((m) => (m.kind === "drop" ? m.piece : ""))).toEqual(["L"].filter(() => false));
    expect(drops).toHaveLength(0);
  });

  it("pawn and lance must promote on the last rank", () => {
    const pos = parseSfen("4k4/4P4/9/9/9/9/9/9/4K4 b - 1");
    const pawnMoves = legalMoves(pos).filter(
      (m) => m.kind === "move" && m.from.file === 5 && m.from.rank === 2,
    );
    expect(pawnMoves).toEqual([
      { kind: "move", from: { file: 5, rank: 2 }, to: { file: 5, rank: 1 }, promote: true },
    ]);
  });

  it("uchifuzume: pawn-drop checkmate is illegal, gold-drop mate is legal", () => {
    const pos = parseSfen("R7k/9/7G1/9/9/9/9/9/K8 b PG 1");
    const texts = legalMoves(pos).map(formatUsiMove);
    expect(texts).not.toContain("P*1b");
    expect(texts).toContain("G*1b");
  });

  it("king may not move into check", () => {
    const pos = parseSfen("4k4/9/9/9/9/9/9/4r4/4K4 b - 1");
    expect(isInCheck(pos, "sente")).toBe(true);
    const kingMoves = legalMoves(pos).filter((m) => m.kind === "move" && m.from.rank === 9);
    expect(kingMoves.map((m) => m.to)).not.toContainEqual({ file: 6, rank: 8 });
    expect(kingMoves.map((m) => m.to)).toContainEqual({ file: 5, rank: 8 });
  });
});

describe("check detection by piece movement", () => {
  it("knight checks from two ranks ahead, not one", () => {
    expect(isInCheck(parseSfen("4k4/9/9/9/9/9/5n3/9/4K4 b - 1"), "sente")).toBe(true);
    expect(isInCheck(parseSfen("4k4/9/9/9/9/9/9/5n3/4K4 b - 1"), "sente")).toBe(false);
  });

  it("lance check is blocked by an intervening piece", () => {
    expect(isInCheck(parseSfen("4l4/9/9/9/9/9/9/9/4K4 b - 1"), "sente")).toBe(true);
    expect(isInCheck(parseSfen("4l4/9/9/9/4P4/9/9/9/4K4 b - 1"), "sente")).toBe(false);
  });

  it("silver does not attack sideways, but attacks diagonally forward", () => {
    expect(isInCheck(parseSfen("4kS3/9/9/9/9/9/9/9/9 w - 1"), "gote")).toBe(false);
    expect(isInCheck(parseSfen("4k4/5S3/9/9/9/9/9/9/9 w - 1"), "gote")).toBe(true);
  });

  it("promoted bishop gains the orthogonal step a bishop lacks", () => {
    expect(isInCheck(parseSfen("4kB3/9/9/9/9/9/9/9/9 w - 1"), "gote")).toBe(false);
    expect(isInCheck(parseSfen("4k+B3/9/9/9/9/9/9/9/9 w - 1"), "gote")).toBe(true);
  });

  it("legalMoves and perft leave the position exactly unchanged", () => {
    const pos = parseSfen("4k4/9/9/9/4p4/9/9/9/4RK3 b P 1");
    const snapshot = structuredClone(pos);
    legalMoves(pos);
    perft(pos, 2);
    expect(pos).toEqual(snapshot);
  });
});

describe("judgement", () => {
  it("checkmate: gold and silver cover every escape", () => {
    const pos = parseSfen("8k/7G1/7S1/9/9/9/9/9/K8 w - 1");
    expect(isCheckmate(pos)).toBe(true);
  });

  it("hisshi: every reply still allows mate", () => {
    const pos = parseSfen("8k/9/7S1/9/9/9/9/9/K5R2 w G 1");
    expect(isCheckmate(pos)).toBe(false);
    expect(isHisshi(pos)).toBe(true);
    expect(isTsumero(pos)).toBe(false);
  });

  it("tsumero: mate threatens but an escape exists", () => {
    const pos = parseSfen("4k4/9/3S5/9/9/9/9/9/K8 w G 1");
    expect(isHisshi(pos)).toBe(false);
    expect(isTsumero(pos)).toBe(true);
  });

  it("initial position is neither hisshi nor tsumero", () => {
    const pos = initialPosition();
    expect(isHisshi(pos)).toBe(false);
    expect(isTsumero(pos)).toBe(false);
  });

  it("judge summary matches the individual definitions", () => {
    expect(judge(initialPosition())).toEqual({
      inCheck: false,
      checkmate: false,
      stalemate: false,
      hisshi: false,
      tsumero: false,
      legalMoveCount: 30,
    });
    expect(judge(parseSfen("8k/7G1/7S1/9/9/9/9/9/K8 w - 1"))).toEqual({
      inCheck: true,
      checkmate: true,
      stalemate: false,
      hisshi: false,
      tsumero: false,
      legalMoveCount: 0,
    });
  });
});
