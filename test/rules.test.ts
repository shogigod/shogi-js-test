// Formal tests: handicaps, repetition, entering king, metadata.
import { describe, expect, it } from "vitest";
import { checkpointPath, shouldSpill } from "../bench/checkpoint.ts";
import {
  canDeclareEnteringKing,
  enteringKingPoints,
  formatCsaGame,
  formatKifGame,
  formatSfen,
  handicapPosition,
  isImpassePosition,
  parseCsaGame,
  parseKifGame,
  parseKifGameBytes,
  parseSfen,
  parseUsiGame,
  repetitionOutcome,
  type HandicapName,
} from "../src/index.ts";

describe("handicap presets", () => {
  // Standard handicap SFENs, shitate to move.
  const cases: [HandicapName, string][] = [
    ["lance", "lnsgkgsn1/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["bishop", "lnsgkgsnl/1r7/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["rook", "lnsgkgsnl/7b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["rook-lance", "lnsgkgsn1/7b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["two-piece", "lnsgkgsnl/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["four-piece", "1nsgkgsn1/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["six-piece", "2sgkgs2/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["eight-piece", "3gkg3/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
    ["ten-piece", "4k4/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1"],
  ];
  it.each(cases)("%s matches the standard position", (name, sfen) => {
    expect(formatSfen(handicapPosition(name))).toBe(sfen);
  });
});

describe("repetition", () => {
  it("fourfold king shuttle is a draw", () => {
    const cycle = "5i5h 5a5b 5h5i 5b5a";
    const game = parseUsiGame(
      `position sfen 4k4/9/9/9/9/9/9/9/4K4 b - 1 moves ${cycle} ${cycle} ${cycle}`,
    );
    expect(repetitionOutcome(game)).toEqual({ type: "draw", occurrences: 4 });
  });

  it("perpetual check loses for the checking side", () => {
    const cycle = "1e2e 2a1a 2e1e 1a2a";
    const game = parseUsiGame(
      `position sfen 7k1/9/9/9/8R/9/9/9/K8 b - 1 moves ${cycle} ${cycle} ${cycle}`,
    );
    expect(repetitionOutcome(game)).toEqual({
      type: "perpetual-check",
      occurrences: 4,
      loser: "sente",
    });
  });

  it("threefold repetition is not yet an outcome", () => {
    const cycle = "5i5h 5a5b 5h5i 5b5a";
    const game = parseUsiGame(`position sfen 4k4/9/9/9/9/9/9/9/4K4 b - 1 moves ${cycle} ${cycle}`);
    expect(repetitionOutcome(game)).toEqual({ type: "none", occurrences: 3 });
  });
});

describe("entering king and impasse", () => {
  // Sente king and 18 pieces in camp; board points 26.
  const board = "LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/9/9/8k b";
  it("points count big pieces as 5 and others as 1", () => {
    expect(enteringKingPoints(parseSfen(`${board} 2G 1`), "sente")).toBe(28);
    expect(enteringKingPoints(parseSfen(`${board} G 1`), "sente")).toBe(27);
    // Board pieces outside the enemy camp do not count.
    const outside = "9/9/4K4/9/4R4/9/9/9/8k b - 1";
    expect(enteringKingPoints(parseSfen(outside), "sente")).toBe(0);
  });

  it("sente declaration needs 28 points", () => {
    expect(canDeclareEnteringKing(parseSfen(`${board} 2G 1`), "sente")).toBe(true);
    expect(canDeclareEnteringKing(parseSfen(`${board} G 1`), "sente")).toBe(false);
  });

  it("both kings in the enemy camp is an impasse position", () => {
    expect(isImpassePosition(parseSfen("4K4/9/9/9/9/9/9/9/4k4 b - 1"))).toBe(true);
    expect(isImpassePosition(parseSfen("4k4/9/9/9/9/9/9/9/4K4 b - 1"))).toBe(false);
  });
});

describe("KIF metadata", () => {
  const text = [
    "開始日時：2026/12/31 15:20:00",
    "手合割：平手",
    "先手：Alice",
    "後手：Bob",
    "手数----指手---------消費時間--",
    "   1 ７六歩(77) ( 0:01/00:00:01)",
    "*opening comment",
    "   2 ３四歩(33) ( 0:02/00:00:02)",
    "変化：2手目",
    "   2 ８四歩(83)",
    "",
  ].join("\n");

  it("headers, times, comments, and variations are preserved", () => {
    const game = parseKifGame(text);
    expect(game.metadata).toEqual({
      開始日時: "2026/12/31 15:20:00",
      手合割: "平手",
      先手: "Alice",
      後手: "Bob",
    });
    expect(game.moveTimes).toEqual(["0:01/00:00:01", "0:02/00:00:02"]);
    expect(game.moveComments).toEqual(["opening comment", null]);
    expect(game.variations).toBe("変化：2手目\n   2 ８四歩(83)");
    expect(game.moves).toHaveLength(2);
  });

  it("metadata round-trips through formatting", () => {
    const game = parseKifGame(text);
    const again = parseKifGame(formatKifGame(game));
    expect(again.metadata).toEqual(game.metadata);
    expect(again.moveTimes).toEqual(game.moveTimes);
    expect(again.moveComments).toEqual(game.moveComments);
    expect(again.variations).toBe(game.variations);
  });

  it("Shift_JIS bytes decode and parse", () => {
    const hex =
      "90e68ee88146416c6963650a8ce38ee88146426f620a8ee890942d2d2d2d8e778ee82d2d2d2d2d2d2d2d2d8fc194ef8e9e8ad42d2d0a20202031208256985a95e0283737290a";
    const bytes = Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
    const game = parseKifGameBytes(bytes);
    expect(game.metadata).toEqual({ 先手: "Alice", 後手: "Bob" });
    expect(game.moves).toHaveLength(1);
  });
});

describe("CSA metadata", () => {
  it("names, event, time, comment, and PI handicap are preserved", () => {
    const game = parseCsaGame(
      [
        "V2.2",
        "N+Alice",
        "N-Bob",
        "$EVENT:Test",
        "PI82HI22KA",
        "+",
        "+7776FU",
        "T12",
        "'comment",
        "%TORYO",
        "",
      ].join("\n"),
    );
    expect(game.metadata).toEqual({ "N+": "Alice", "N-": "Bob", $EVENT: "Test" });
    expect(formatSfen(game.initial)).toBe(formatSfen(handicapPosition("two-piece")));
    expect(game.moveTimes).toEqual(["T12"]);
    expect(game.moveComments).toEqual(["comment"]);
    const again = parseCsaGame(formatCsaGame(game));
    expect(again.metadata).toEqual(game.metadata);
    expect(again.moveTimes).toEqual(game.moveTimes);
    expect(again.moveComments).toEqual(game.moveComments);
  });

  it("hand counts above one round-trip", () => {
    const initial = parseSfen("4k4/9/9/9/9/9/9/9/4K4 b 2P3p 1");
    const again = parseCsaGame(formatCsaGame({ initial, moves: [] }));
    expect(again.initial.hands).toEqual({ sente: { P: 2 }, gote: { P: 3 } });
  });
});

describe("bench checkpoint", () => {
  it("spill threshold triggers at a lowered limit", () => {
    expect(shouldSpill(2 * 1024 * 1024, 1)).toBe(true);
    expect(shouldSpill(512 * 1024, 1)).toBe(false);
  });

  it("long runs refuse to start without a checkpoint path", () => {
    expect(() => checkpointPath([])).toThrow("--checkpoint");
    expect(checkpointPath(["--checkpoint", "x.json"])).toBe("x.json");
  });
});
