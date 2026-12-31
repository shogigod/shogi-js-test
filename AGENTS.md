# AGENTS.md

- Tests live in root `test/`, never `src/`. Expected values come from shogi rules and format specifications, never from implementation output.
- Tasks are Nx targets in `project.json`; `package.json` scripts are test variants and `mutate` only.
- Dependencies stay at the latest version in `^` ranges; `pnpm outdated` must be empty.
- Code comments are concise headlinese English per meaning unit.
- Public README is English only.
