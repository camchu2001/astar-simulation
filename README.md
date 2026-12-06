# astar-simulation

A* algorithm simulation - CS 5800/3000 Fall 2026

A browser demo: an explorer uses A* to reach a treasure while spending as little energy as possible. Two views show
the same map searched with two heuristics, **Zero** and **Manhattan**, so you can compare their routes and energy.
A portal toggle opens a shortcut that Manhattan doesn't account for.

Plain JavaScript, HTML and CSS (no framework). The map is drawn in a pixel-art style on a 2D canvas.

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

## Files

| file                | what it holds                                                                |
| ------------------- | ---------------------------------------------------------------------------- |
| `index.html`        | the page: portal toggle, Compare routes, two side-by-side views              |
| `src/main.js`       | wires the controls to the search and the views                               |
| `src/theme.css`     | the design system: every colour, font, size and spacing step                 |
| `src/style.css`     | page styles                                                                  |
| `src/map.js`        | tile kinds, energy costs, map parser, the hallway test map and the final map |
| `src/astar.js`      | the A* search (`findRoute`): the contract is at the top of the file          |
| `src/astar.test.js` | tests for the search                                                         |
| `src/view.js`       | draws a map and a search result (sprites at the top of the file)             |

## Credits

- AI tools: Claude Code
