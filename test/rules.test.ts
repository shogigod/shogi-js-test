// Formal tests: handicaps, repetition, entering king, metadata.
import { describe, expect, it } from "vitest";
import { checkpointPath, shouldSpill } from "../bench/checkpoint.ts";
import {
  canDeclareEnteringKing,
  checkEnteringKingDeclaration,
  checkOfficialEnteringKingDeclaration,
  csaMetadata,
  enteringKingPoints,
  enteringKingThreshold,
  formatCsaGame,
  formatKifGame,
  formatSfen,
  handicapPosition,
  handicapRemovedPoints,
  impasseOutcome,
  impassePoints,
  isCsaMetadataKey,
  isImpassePosition,
  parseCsaDateTime,
  parseCsaGame,
  parseCsaTimeLimit,
  parseKifGame,
  parseKifGameBytes,
  parseSfen,
  parseUsiGame,
  repetitionOutcome,
  toCsaMetadata,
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

  // Removed-piece impasse points: big pieces 5, small pieces 1.
  const removed: [HandicapName, number][] = [
    ["lance", 1],
    ["bishop", 5],
    ["rook", 5],
    ["rook-lance", 6],
    ["two-piece", 10],
    ["four-piece", 12],
    ["six-piece", 14],
    ["eight-piece", 16],
    ["ten-piece", 18],
  ];
  it.each(removed)("%s removed pieces count %i impasse points", (name, points) => {
    expect(handicapRemovedPoints(name)).toBe(points);
  });
});

describe("repetition", () => {
  it("fourfold king shuttle is a draw", () => {
    const cycle = "5i5h 5a5b 5h5i 5b5a";
    const game = parseUsiGame(
      `position sfen 4k4/9/9/9/9/9/9/9/4K4 b - 1 moves ${cycle} ${cycle} ${cycle}`,
    );
    expect(repetitionOutcome(game)).toEqual({
      type: "draw",
      occurrences: 4,
      perpetualCheckers: [],
    });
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

  it("play after the fourth occurrence cannot undo perpetual check", () => {
    // The checking cycle decides the game at the fourth
    // occurrence; a later non-checking loop back to the same
    // position is a fifth occurrence and changes nothing.
    const cycle = "1e2e 2a1a 2e1e 1a2a";
    const quiet = "1e1d 2a2b 1d1e 2b2a";
    const game = parseUsiGame(
      `position sfen 7k1/9/9/9/8R/9/9/9/K8 b - 1 moves ${cycle} ${cycle} ${cycle} ${quiet}`,
    );
    expect(repetitionOutcome(game)).toEqual({
      type: "perpetual-check",
      occurrences: 5,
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

describe("official 24/31-point declaration and impasse adjudication", () => {
  // Both armies in the enemy camp: sente 26 (king in pawn rank),
  // gote 27 (nine pawns) impasse points.
  const both = "LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/ppppppppp/1b5r1/lnsgkgsnl b - 1";

  it("27-point thresholds are sente 28 and gote 27", () => {
    expect(enteringKingThreshold("sente")).toBe(28);
    expect(enteringKingThreshold("gote")).toBe(27);
  });

  it("official declaration wins at 31, draws at 24-30, loses below", () => {
    // Camp points 26 plus hand: 5 golds make 31, none makes 26.
    const board = "LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/9/9/8k b";
    expect(checkOfficialEnteringKingDeclaration(parseSfen(`${board} 5G 1`), "sente")).toEqual({
      valid: true,
      outcome: "win",
      points: 31,
      rejections: [],
    });
    expect(checkOfficialEnteringKingDeclaration(parseSfen(`${board} - 1`), "sente").outcome).toBe(
      "draw",
    );
    // Camp points 24 exactly still draws; 23 loses.
    const at24 = parseSfen("LNSG1GSNL/1R5B1/PPPPKPP2/9/9/9/9/9/8k b - 1");
    expect(checkOfficialEnteringKingDeclaration(at24, "sente")).toMatchObject({
      outcome: "draw",
      points: 24,
    });
    const at23 = parseSfen("LNSG1GSNL/1R5B1/PPPPKPP2/9/9/9/9/9/8k w - 1");
    const lost = checkOfficialEnteringKingDeclaration(at23, "sente");
    expect(lost.outcome).toBe("loss");
    expect(lost.rejections).toContain("not-own-turn");
  });

  it("official declaration is unavailable at 500 moves", () => {
    const board = parseSfen("LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/9/9/8k b 5G 1");
    expect(checkOfficialEnteringKingDeclaration(board, "sente", 499).outcome).toBe("win");
    const late = checkOfficialEnteringKingDeclaration(board, "sente", 500);
    expect(late.outcome).toBe("loss");
    expect(late.rejections).toContain("move-count-500-or-more");
  });

  it("agreed impasse counts every own piece against 24 points", () => {
    expect(impassePoints(parseSfen(both), "sente")).toBe(26);
    expect(impassePoints(parseSfen(both), "gote")).toBe(27);
    expect(impasseOutcome(parseSfen(both))).toEqual({
      type: "draw",
      points: { sente: 26, gote: 27 },
    });
    // Gote without rook and bishop: 17 points, below 24, loses.
    const weak = "LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/ppppppppp/9/lnsgkgsnl b - 1";
    expect(impasseOutcome(parseSfen(weak))).toEqual({
      type: "win",
      winner: "sente",
      points: { sente: 26, gote: 17 },
    });
    expect(impasseOutcome(parseSfen("4k4/9/9/9/9/9/9/9/4K4 b - 1")).type).toBe("not-impasse");
  });

  it("handicap impasse adds removed pieces to uwate", () => {
    // Gote has 17 points on the board; in a two-piece handicap
    // the removed rook and bishop add 10, reaching 27.
    const weak = "LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/ppppppppp/9/lnsgkgsnl b - 1";
    expect(impasseOutcome(parseSfen(weak), { handicap: "two-piece" })).toEqual({
      type: "draw",
      points: { sente: 26, gote: 27 },
    });
    // A bishop handicap adds only 5: 22 points, still below 24.
    expect(impasseOutcome(parseSfen(weak), { handicap: "bishop" })).toEqual({
      type: "win",
      winner: "sente",
      points: { sente: 26, gote: 22 },
    });
  });

  it("27-point variant: 27-27 draws or goes to gote by organizer rule", () => {
    // Sente 27 with a gold in hand; gote 26 with eight pawns.
    const pos = parseSfen("LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/pppppppp1/1b5r1/lnsgkgsnl b G 1");
    expect(impasseOutcome(pos, { rule: "27-point" })).toEqual({
      type: "win",
      winner: "sente",
      points: { sente: 27, gote: 26 },
    });
    const even = parseSfen("LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/ppppppppp/1b5r1/lnsgkgsnl b G 1");
    expect(impasseOutcome(even, { rule: "27-point" }).type).toBe("draw");
    expect(impasseOutcome(even, { rule: "27-point", equal27: "gote-win" })).toEqual({
      type: "win",
      winner: "gote",
      points: { sente: 27, gote: 27 },
    });
  });

  it("declaration procedure lists every rejection", () => {
    const board = "LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/9/9/8k w G 1";
    expect(checkEnteringKingDeclaration(parseSfen(board), "sente")).toEqual({
      valid: false,
      points: 27,
      threshold: 28,
      rejections: ["not-own-turn", "insufficient-points"],
    });
    const inCheck = parseSfen("4r4/9/4K4/9/9/9/9/9/4k4 b - 1");
    expect(checkEnteringKingDeclaration(inCheck, "sente").rejections).toContain("in-check");
    const ok = parseSfen("LNSG1GSNL/1R5B1/PPPPKPPPP/9/9/9/9/9/8k b 2G 1");
    expect(checkEnteringKingDeclaration(ok, "sente").valid).toBe(true);
  });
});

describe("CSA metadata semantics", () => {
  it("canonical keys map to typed fields, unknown keys stay extra", () => {
    const raw = {
      "N+": "Alice",
      "N-": "Bob",
      $EVENT: "Test",
      $SITE: "Tokyo",
      $START_TIME: "2026/12/31 15:20:00",
      $END_TIME: "2026/12/31 16:20:00",
      $TIME_LIMIT: "00:25+00",
      $OPENING: "Yagura",
      $CUSTOM: "kept",
    };
    const meta = csaMetadata(raw);
    expect(meta).toEqual({
      senteName: "Alice",
      goteName: "Bob",
      event: "Test",
      site: "Tokyo",
      startTime: "2026/12/31 15:20:00",
      endTime: "2026/12/31 16:20:00",
      timeLimit: "00:25+00",
      opening: "Yagura",
      extra: { $CUSTOM: "kept" },
    });
    expect(toCsaMetadata(meta)).toEqual(raw);
    expect(isCsaMetadataKey("$EVENT")).toBe(true);
    expect(isCsaMetadataKey("$CUSTOM")).toBe(false);
    expect(csaMetadata(undefined)).toEqual({ extra: {} });
  });

  it("time limit parses as main time plus byoyomi seconds", () => {
    expect(parseCsaTimeLimit("00:25+00")).toEqual({ mainSeconds: 1500, byoyomiSeconds: 0 });
    expect(parseCsaTimeLimit("01:00+30")).toEqual({ mainSeconds: 3600, byoyomiSeconds: 30 });
    expect(parseCsaTimeLimit("25:00")).toBeNull();
    expect(parseCsaTimeLimit("00:60+00")).toBeNull();
  });

  it("date time validates calendar ranges including leap years", () => {
    expect(parseCsaDateTime("2024/02/29 23:59:59")).toEqual({
      year: 2024,
      month: 2,
      day: 29,
      hour: 23,
      minute: 59,
      second: 59,
    });
    expect(parseCsaDateTime("2023/02/29 00:00:00")).toBeNull();
    expect(parseCsaDateTime("2026/13/01 00:00:00")).toBeNull();
    expect(parseCsaDateTime("2026/12/31 24:00:00")).toBeNull();
  });
});
