# astar-simulation

Class: CS 5800/3000 Fall 2026\
Project: A* algorithm simulation

- A browser demo: an explorer uses A* to reach a treasure while spending as little energy as possible.
- Two views show the same map searched with two heuristics, **Zero** and **Manhattan**, so you can compare their routes and energy.
- A portal toggle opens a shortcut that Manhattan doesn't account for.

Written using plain JavaScript, HTML and CSS. The map is drawn in a pixel-art style on a 2D canvas.

## Setup

You need **Node.js 22** (see `.nvmrc`) and **pnpm**. If you don't have pnpm: `npm install -g pnpm` or
`brew install pnpm`.

```sh
pnpm install
```

## Commands

| command        | what it does                                                      |
| -------------- | ----------------------------------------------------------------- |
| `pnpm dev`     | start the dev server at http://localhost:5173 (reloads on save)   |
| `pnpm test`    | run the tests once (`pnpm test:watch` reruns them on save)        |
| `pnpm lint`    | check the code with ESLint                                        |
| `pnpm format`  | format every file with Prettier (`pnpm format:check` only checks) |
| `pnpm build`   | build the site into `dist/`: static files you can host anywhere   |
| `pnpm preview` | serve the `dist/` build locally, to check it before sharing       |

GitHub Actions runs lint, the format check, the tests and the build on every push and pull request
(`.github/workflows/ci.yml`).

## Credits

- AI tools: Claude Code
- Fonts: Press Start 2P and Pixelify Sans (SIL Open Font License), bundled through Fontsource
