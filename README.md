# shogi-js-test

[WIP] Shogi library in TypeScript.

## Features

- Legal move enumeration, including nifu, dead-end pieces, forced
  promotion, and uchifuzume (pawn-drop checkmate is illegal).
- Judgement: check, checkmate, stalemate, hisshi (every reply still
  allows mate next move), and tsumero (mate threatens next move
  unless defended, but the position is not hisshi).
- Game-level rules: fourfold repetition with perpetual-check loss,
  impasse positions, and 27-point entering-king declaration
  eligibility.
- Standard handicap presets, from lance to ten-piece.
- Record format conversion between KIF, KI2, CSA (V2.2), SFEN
  (positions), and USI (moves and position commands), through a
  common `Game` value: an initial `Position` plus a move sequence.
  KIF and CSA header metadata, per-move elapsed times, and comments
  are preserved as written; KIF variations are preserved as raw
  text. KIF bytes are decoded as UTF-8, falling back to Shift_JIS.

## Usage

```ts
import {
  initialPosition,
  legalMoves,
  parseUsiGame,
  formatKifGame,
} from "shogi-js-test";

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
and the formal test suite in `test/`. Mutation testing is periodic:
`pnpm exec nx test-mutation`. The perft benchmark
`pnpm exec nx bench` checkpoints after every case and resumes from
`bench/checkpoint.json`.

## Undefined

The following are not yet defined and must not be assumed:

- Public API stability, package name, and publishing form.
- KIF variation semantics (preserved as raw text only), `#` header
  lines, and Shift_JIS encoding; decoding is supported.
- CSA metadata semantics beyond preservation as written, and
  termination tokens beyond `%TORYO` and kin.
- Impasse adjudication beyond position detection (point comparison
  and declaration procedure), the 24/31-point declaration variant,
  mutual perpetual check, and non-standard handicaps.
- Performance targets for move generation.

## License

MIT
