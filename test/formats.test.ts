// Formal tests: record format conversion round-trips.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  csaTermination,
  CSA_TERMINATION_TOKENS,
  decodeKifBytes,
  encodeShiftJis,
  formatKifGameBytes,
  parseKifGameBytes,
  formatCsaGame,
  formatKifGame,
  formatKi2Game,
  formatSfen,
  formatUsiGame,
  formatUsiMove,
  INITIAL_SFEN,
  initialPosition,
  legalMoves,
  parseCsaGame,
  parseKifGame,
  parseKi2Game,
  parseKi2GameBytes,
  parseSfen,
  parseUsiGame,
  type Game,
  type Position,
} from "../src/index.ts";

// Sample opening in USI notation.
const SAMPLE =
  "position startpos moves 7g7f 3c3d 2g2f 8c8d 2f2e 8d8e 6i7h 3a3b 2e2d 2c2d 2h2d 8e8f 8g8f 8b8f 2d3d 8f7f";

// Move sequence as USI strings for identity comparison.
function usiMoves(game: Game): string[] {
  return game.moves.map(formatUsiMove);
}

// Deterministic pseudo-random playout from a seed.
function playout(seed: number, plies: number): Game {
  let state = seed >>> 0 || 1;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state;
  };
  let pos: Position = initialPosition();
  const moves = [];
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(pos);
    if (legal.length === 0) {
      break;
    }
    const move = legal[next() % legal.length];
    if (!move) {
      break;
    }
    moves.push(move);
    pos = applyMove(pos, move);
  }
  return { initial: initialPosition(), moves };
}

describe("SFEN", () => {
  it("initial position round-trips", () => {
    expect(formatSfen(parseSfen(INITIAL_SFEN))).toBe(INITIAL_SFEN);
    expect(formatSfen(initialPosition())).toBe(INITIAL_SFEN);
  });

  it("hands and promoted pieces round-trip", () => {
    const sfen = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b RB2Pg 1";
    expect(formatSfen(parseSfen(sfen))).toBe(sfen);
    const promoted = "8k/7+P1/9/9/9/9/9/9/K8 w - 1";
    expect(formatSfen(parseSfen(promoted))).toBe(promoted);
  });
});

describe("game format conversion", () => {
  it("USI sample parses and reformats identically", () => {
    expect(formatUsiGame(parseUsiGame(SAMPLE))).toBe(SAMPLE);
  });

  it("CSA round-trip preserves the move sequence", () => {
    const game = parseUsiGame(SAMPLE);
    expect(usiMoves(parseCsaGame(formatCsaGame(game)))).toEqual(usiMoves(game));
  });

  it("KIF round-trip preserves the move sequence", () => {
    const game = parseUsiGame(SAMPLE);
    expect(usiMoves(parseKifGame(formatKifGame(game)))).toEqual(usiMoves(game));
  });

  it("KIF version header is prepended on request and survives a round-trip", () => {
    const game = parseUsiGame(SAMPLE);
    const withHeader = formatKifGame(game, { versionHeader: true });
    expect(withHeader.startsWith("#KIF version=2.0 encoding=UTF-8\n")).toBe(true);
    expect(formatKifGame(game).startsWith("#KIF")).toBe(false);
    const reparsed = parseKifGame(withHeader);
    expect(reparsed.headerComments).toEqual(["KIF version=2.0 encoding=UTF-8"]);
    expect(usiMoves(parseKifGame(formatKifGame(reparsed, { versionHeader: true })))).toEqual(
      usiMoves(game),
    );
  });

  it("KI2 round-trip preserves the move sequence", () => {
    const game = parseUsiGame(SAMPLE);
    expect(usiMoves(parseKi2Game(formatKi2Game(game)))).toEqual(usiMoves(game));
  });

  it("cross-format: CSA to KIF to KI2 to USI is identity", () => {
    const game = parseUsiGame(SAMPLE);
    const viaCsa = parseCsaGame(formatCsaGame(game));
    const viaKif = parseKifGame(formatKifGame(viaCsa));
    const viaKi2 = parseKi2Game(formatKi2Game(viaKif));
    expect(formatUsiGame(viaKi2)).toBe(SAMPLE);
  });

  it("CSA termination token is preserved", () => {
    const game = { ...parseUsiGame(SAMPLE), result: "%TORYO" };
    expect(parseCsaGame(formatCsaGame(game)).result).toBe("%TORYO");
  });
});

describe("property-based round-trips", () => {
  it("random games round-trip through every format", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100000 }), (seed) => {
        const game = playout(seed, 40);
        const expected = usiMoves(game);
        expect(usiMoves(parseUsiGame(formatUsiGame(game)))).toEqual(expected);
        expect(usiMoves(parseCsaGame(formatCsaGame(game)))).toEqual(expected);
        expect(usiMoves(parseKifGame(formatKifGame(game)))).toEqual(expected);
        expect(usiMoves(parseKi2Game(formatKi2Game(game)))).toEqual(expected);
      }),
      { numRuns: 30 },
    );
  });

  it("random positions round-trip through SFEN", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100000 }), (seed) => {
        const game = playout(seed, 40);
        let pos = game.initial;
        for (const move of game.moves) {
          pos = applyMove(pos, move);
          expect(formatSfen(parseSfen(formatSfen(pos)))).toBe(formatSfen(pos));
        }
      }),
      { numRuns: 30 },
    );
  });
});

describe("KIF headers, variations, Shift_JIS", () => {
  it("# header lines are preserved and re-emitted", () => {
    const game = parseUsiGame(SAMPLE);
    const text = `#KIF version=2.0 encoding=UTF-8\n${formatKifGame(game)}`;
    const parsed = parseKifGame(text);
    expect(parsed.headerComments).toEqual(["KIF version=2.0 encoding=UTF-8"]);
    expect(formatKifGame(parsed).startsWith("#KIF version=2.0")).toBe(true);
    expect(usiMoves(parsed)).toEqual(usiMoves(game));
  });

  it("variation branch semantics resolve against the main line", () => {
    const game = parseUsiGame("position startpos moves 7g7f 3c3d");
    const text = `${formatKifGame(game)}変化：2手目\n   2 ８四歩(83)\n`;
    const parsed = parseKifGame(text);
    expect(parsed.variationGames).toHaveLength(1);
    expect(parsed.variationGames?.[0]?.branchAt).toBe(2);
    expect(parsed.variationGames?.[0]?.moves.map(formatUsiMove)).toEqual(["8c8d"]);
    // Structured variation alone re-formats to a resolvable block.
    const structured = { ...parsed };
    delete structured.variations;
    const reparsed = parseKifGame(formatKifGame(structured));
    expect(reparsed.variationGames?.[0]?.moves.map(formatUsiMove)).toEqual(["8c8d"]);
  });

  it("Shift_JIS encoding round-trips a KIF record", () => {
    const game = parseUsiGame(SAMPLE);
    const bytes = formatKifGameBytes(game);
    expect(decodeKifBytes(bytes)).toBe(formatKifGame(game));
    expect(usiMoves(parseKifGameBytes(bytes))).toEqual(usiMoves(game));
    expect(() => encodeShiftJis("😀")).toThrow(/Shift_JIS/);
  });
});

describe("CSA termination tokens", () => {
  it("every known token is preserved through a round-trip", () => {
    const game = parseUsiGame(SAMPLE);
    for (const token of CSA_TERMINATION_TOKENS) {
      const parsed = parseCsaGame(formatCsaGame({ ...game, result: token }));
      expect(parsed.result).toBe(token);
      expect(csaTermination(token, "sente").known).toBe(true);
    }
  });

  it("token outcomes follow CSA semantics", () => {
    expect(csaTermination("%TORYO", "sente").winner).toBe("gote");
    expect(csaTermination("%KACHI", "gote").winner).toBe("gote");
    expect(csaTermination("%+ILLEGAL_ACTION", "gote").winner).toBe("gote");
    expect(csaTermination("%-ILLEGAL_ACTION", "sente").winner).toBe("sente");
    expect(csaTermination("%SENNICHITE", "sente").winner).toBe("draw");
    expect(csaTermination("%CHUDAN", "sente").winner).toBeNull();
    expect(csaTermination("%UNKNOWN", "sente").known).toBe(false);
  });
});

describe("KI2 records", () => {
  it("headers, teaiwari, upper-player-first, and result parse", () => {
    const text = [
      "開始日時：1914/03/10",
      "手合割：香落ち",
      "下手：田原鶴之助",
      "上手：土居市太郎",
      "*棋戦詳細：（東朝）将棋新手合",
      "△３四歩    ▲７六歩    △４四歩",
      "まで3手で下手の勝ち",
      "",
    ].join("\n");
    const game = parseKi2Game(text);
    expect(game.metadata?.["手合割"]).toBe("香落ち");
    expect(game.headerComments).toEqual(["棋戦詳細：（東朝）将棋新手合"]);
    expect(game.result).toBe("まで3手で下手の勝ち");
    expect(usiMoves(game)).toEqual(["3c3d", "7g7f", "4c4d"]);
    // Lance handicap removes the upper player's file-1 lance.
    expect(formatSfen(game.initial)).toContain("lnsgkgsn1");
    expect(usiMoves(parseKi2Game(formatKi2Game(game)))).toEqual(usiMoves(game));
  });

  it("right/left hints name the candidate's relative position", () => {
    // The right gold (file 4) and the left gold (file 6) both reach 5八.
    expect(usiMoves(parseKi2Game("▲５八金右"))).toEqual(["4i5h"]);
    expect(usiMoves(parseKi2Game("▲５八金左"))).toEqual(["6i5h"]);
    // Two dragons on rank 1: the rightmost one (file 1) moves to 1二.
    const pos = parseSfen("l6+R+R/4gs3/p1p2k1pp/9/9/9/9/9/4K4 b - 1");
    expect(usiMoves(parseKi2Game("▲１二龍右", pos))).toEqual(["1a1b"]);
  });

  it("drops may omit 打, and moves may glue after 成", () => {
    const pos = parseSfen("4k4/9/9/9/9/9/9/9/4K4 b P 1");
    expect(usiMoves(parseKi2Game("▲５五歩", pos))).toEqual(["P*5e"]);
    const glued = parseKi2Game("▲７六歩 △３四歩 ▲２二角成△同　銀");
    expect(usiMoves(glued)).toEqual(["7g7f", "3c3d", "8h2b+", "3a2b"]);
  });

  it("行 is the old spelling of an advancing hint", () => {
    const pos = parseSfen(
      "lns4+Pl/1k2g1+B2/pppp1p3/2ng3p1/1L2p4/2P2+rP2/PPSPP4/2K2S2P/LNS1G+r3 w GPbn2p 91",
    );
    expect(usiMoves(parseKi2Game("△４八龍行", pos))).toEqual(["4f4h"]);
  });

  it("Shift_JIS KI2 bytes parse", () => {
    const text = "手合割：平手\n▲７六歩 △３四歩\n";
    expect(usiMoves(parseKi2GameBytes(encodeShiftJis(text)))).toEqual(["7g7f", "3c3d"]);
  });
});

describe("real KIF quirks", () => {
  it("同　歩 with fullwidth space and a numbered termination line parse", () => {
    const text = [
      "手合割：平手",
      "手数----指手---------消費時間--",
      "   1 ７六歩(77)    ( 0:01/00:00:01)",
      "   2 ３四歩(33)    ( 0:01/00:00:01)",
      "   3 ２二角成(88)  ( 0:01/00:00:02)",
      "   4 同　銀(31)    ( 0:01/00:00:02)",
      "   5 投了           ( 0:01/00:00:03)",
      "",
    ].join("\n");
    const game = parseKifGame(text);
    expect(usiMoves(game)).toEqual(["7g7f", "3c3d", "8h2b+", "3a2b"]);
    expect(game.result).toBe("投了");
    expect(game.moveTimes).toHaveLength(4);
  });
});
