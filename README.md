# shogi-js-test

[WIP] Shogi library in TypeScript.

## Features

- Legal move enumeration, including nifu, dead-end pieces, forced
  promotion, and uchifuzume (pawn-drop checkmate is illegal).
- Judgement: check, checkmate, stalemate, hisshi (every reply still
  allows mate next move), and tsumero (mate threatens next move
  unless defended, but the position is not hisshi).
- Record format conversion between KIF, KI2, CSA (V2.2), SFEN
  (positions), and USI (moves and position commands), through a
  common `Game` value: an initial `Position` plus a move sequence.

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
`pnpm exec nx test-mutation`.

## Undefined

The following are not yet defined and must not be assumed:

- Public API stability, package name, and publishing form.
- KIF metadata preservation (players, dates, time controls,
  comments, variations) and Shift_JIS decoding; records are read
  and written as UTF-8 text with board diagram and move list only.
- CSA metadata beyond the termination token (`%TORYO` and kin).
- Repetition (sennichi-te), impasse (jishogi), and entering-king
  declaration judgement.
- Handicap initial positions as named presets.
- Performance targets for move generation.

## License

MIT
