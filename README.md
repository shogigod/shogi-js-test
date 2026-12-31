# shogi-js-test

[WIP] Shogi library in TypeScript.

## Features

- Legal move enumeration, including nifu, dead-end pieces, forced
  promotion, and uchifuzume (pawn-drop checkmate is illegal).
- Judgement: check, checkmate, stalemate, hisshi (every reply still
  allows mate next move), and tsumero (mate threatens next move
  unless defended, but the position is not hisshi).
- Game-level rules: fourfold repetition with perpetual-check loss
  (mutual perpetual check is a draw listing both checkers; a
  perpetual-check foul is decided at the fourth occurrence),
  impasse positions and agreed-impasse adjudication (24-point rule,
  plus the 27-point variant with its 27-27 organizer choice, and
  handicap games counting removed pieces as uwate's), and
  entering-king declaration checks: the 27-point rule (sente 28,
  gote 27) and the official declaration (31+ points wins, 24-30
  draws, below 500 moves, any unmet condition loses).
- Standard handicap presets, from lance to ten-piece.
- Record format conversion between KIF, KI2, CSA (V2.2), SFEN
  (positions), and USI (moves and position commands), through a
  common `Game` value: an initial `Position` plus a move sequence.
  KIF, KI2, and CSA header metadata, per-move elapsed times, and
  comments are preserved as written; KI2 records parse with their
  手合割 (teaiwari) handicap, board diagram, and result line, from
  UTF-8 or Shift_JIS bytes; KIF `#` header lines are preserved, and
  KIF variations are preserved as raw text plus parsed branch
  semantics (`variationGames`). KIF bytes are decoded as UTF-8,
  falling back to Shift_JIS, and can be encoded back to Shift_JIS.
  All fourteen CSA V2.2 termination tokens are classified by
  `csaTermination`. Canonical CSA header keys (`$EVENT`, `$SITE`,
  `$START_TIME`, `$END_TIME`, `$TIME_LIMIT`, `$OPENING`, plus
  `N+`/`N-` names) map to a typed view via `csaMetadata`, with
  unknown keys preserved in `extra`; `$TIME_LIMIT` and date-time
  values parse strictly.

## Usage

```ts
import { initialPosition, legalMoves, parseUsiGame, formatKifGame } from "shogi-js-test";

const moves = legalMoves(initialPosition()); // 30 moves
const game = parseUsiGame("position startpos moves 7g7f 3c3d");
console.log(formatKifGame(game));
```

## Development

Tasks are Nx targets in `project.json`:

```sh
pnpm install
pnpm exec nx check
```

`check` runs format check, typecheck, lint, export check (knip),
a `dist/` freshness check, and the formal test suite in `test/`.
The transpile result in `dist/` (ESM JavaScript plus type
declarations) is committed, so consumers can pin a commit and load
`dist/index.js` directly; rebuild it with `pnpm exec nx build`
after changing `src/`. Mutation testing is periodic:
`pnpm exec nx test-mutation`. The perft benchmark
`pnpm exec nx bench` checkpoints after every case and resumes from
`bench/checkpoint.json`. A KI2 corpus can be verified end to end
(every file parsed and replayed legally) with
`node scripts/verify-ki2-corpus.mjs <corpus-dir> <checkpoint.json>`;
the run checkpoints per file and resumes after interruption. On
2026-12-31 the kifu-test corpus of 3,312 Edo-to-Taisho games
(385,262 moves) verified with zero failures.

## Undefined

The following are not yet defined and must not be assumed:

- Public API stability, package name, and publishing form.
- Nested KIF variations (a branch inside a branch), the original
  position of `#` lines within a record (re-emitted at the top),
  and Shift_JIS characters outside the platform decoder's map.
- CSA metadata semantics beyond the canonical keys above.
- Non-standard handicaps, and repetition opened by playing on
  after the fourth occurrence (official rules art. 8-3) beyond
  the final-position outcome.
- Performance targets for move generation.

## License

MIT
