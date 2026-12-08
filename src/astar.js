// The A* search. Pure JavaScript, no browser code, so the tests can run it in Node.
//
// The contract between the search and the page (keep it stable: the page and the tests rely on it):
//   one function, findRoute(map, { portalOpen, heuristic })
//   heuristic 'zero':      h = 0 on every tile (behaves like Dijkstra)
//   heuristic 'manhattan': h = |dx| + |dy| to the treasure, the same formula with the portal open or closed
//   g = lowest energy found so far to reach a tile; always expand the tile with the smallest f = g + h
//   moves: up, down, left, right onto a tile that isn't a wall, plus the portal jump when the current tile is the
//          entrance and the portal is open. Costs are in map.js (ENTER_COST, PORTAL_JUMP_COST).
//   a cheaper route to a tile updates its cost and previous tile and puts it back in the queue (even if already
//   expanded); old queue entries are skipped when popped
//   stop when the treasure is POPPED from the queue, not when it is first seen
//   ties in f are broken the same way on every run

import { ENTER_COST, PORTAL_JUMP_COST, WALL } from './map.js';

/**
 * @typedef {import('./map.js').GameMap} GameMap
 * @typedef {import('./map.js').Tile} Tile
 * @typedef {'zero' | 'manhattan'} Heuristic
 * @typedef {{ found: true, route: Tile[], energy: number, explored: Tile[] }} RouteFound
 * @typedef {{ found: false, explored: Tile[] }} RouteUnreachable
 */

// up, down, left, right
const STEPS = [
  { dx: 0, dy: -1 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 1, dy: 0 },
];

/** The heuristic h(tile): an estimate of the energy still needed to reach the treasure. */
const HEURISTICS = {
  zero: () => 0,
  manhattan: (tile, goal) => Math.abs(tile.x - goal.x) + Math.abs(tile.y - goal.y),
};

/**
 * Min-heap of queue entries. Ties in f go to the smaller h (the tile that looks closer to the treasure),
 * then to the entry pushed first, so every run expands tiles in the same order.
 */
class Queue {
  constructor() {
    this.items = [];
    this.pushed = 0;
  }
  get size() {
    return this.items.length;
  }
  static before(a, b) {
    if (a.f !== b.f) return a.f < b.f;
    if (a.h !== b.h) return a.h < b.h;
    return a.order < b.order;
  }
  push(entry) {
    entry.order = this.pushed++;
    const items = this.items;
    items.push(entry);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!Queue.before(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]];
      i = parent;
    }
  }
  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let best = i;
        if (left < items.length && Queue.before(items[left], items[best])) best = left;
        if (right < items.length && Queue.before(items[right], items[best])) best = right;
        if (best === i) break;
        [items[i], items[best]] = [items[best], items[i]];
        i = best;
      }
    }
    return top;
  }
}

const sameTile = (a, b) => a.x === b.x && a.y === b.y;

/** The tiles reachable in one move from `tile`, with the energy each move costs. */
function movesFrom(map, tile, portalOpen) {
  const moves = [];
  for (const { dx, dy } of STEPS) {
    const x = tile.x + dx;
    const y = tile.y + dy;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    const kind = map.kinds[y][x];
    if (kind === WALL) continue;
    moves.push({ tile: { x, y }, cost: ENTER_COST[kind] });
  }
  if (portalOpen && sameTile(tile, map.portal.entrance)) {
    moves.push({ tile: { ...map.portal.exit }, cost: PORTAL_JUMP_COST });
  }
  return moves;
}

/**
 * Find the route from map.start to map.treasure.
 * @param {GameMap} map
 * @param {{ portalOpen: boolean, heuristic: Heuristic }} options
 * @returns {RouteFound | RouteUnreachable}
 *   route: the tiles in walking order, start first, treasure last (a portal jump is two tiles in a row that
 *   aren't next to each other). energy: the sum of the move costs. explored: tiles in the order they were expanded.
 */
export function findRoute(map, options) {
  const { portalOpen, heuristic } = options;
  const h = HEURISTICS[heuristic];
  if (!h) throw new Error(`unknown heuristic "${heuristic}": use 'zero' or 'manhattan'`);

  const id = (tile) => tile.y * map.width + tile.x;
  const goal = map.treasure;

  /** @type {Map<number, number>} lowest energy found so far to reach each tile */
  const g = new Map([[id(map.start), 0]]);
  /** @type {Map<number, Tile>} the tile we came from on that cheapest route */
  const previous = new Map();
  /** @type {Tile[]} */
  const explored = [];

  const queue = new Queue();
  const startH = h(map.start, goal);
  queue.push({ tile: map.start, g: 0, h: startH, f: startH });

  while (queue.size > 0) {
    const entry = queue.pop();
    // An old entry: a cheaper route to this tile was found after it was pushed.
    if (entry.g > g.get(id(entry.tile))) continue;

    explored.push(entry.tile);

    // Stop when the treasure is popped, not when it is first seen.
    if (sameTile(entry.tile, goal)) {
      const route = [entry.tile];
      let tile = entry.tile;
      while (!sameTile(tile, map.start)) {
        tile = previous.get(id(tile));
        route.push(tile);
      }
      route.reverse();
      return { found: true, route, energy: entry.g, explored };
    }

    for (const move of movesFrom(map, entry.tile, portalOpen)) {
      const newG = entry.g + move.cost;
      const key = id(move.tile);
      // A cheaper route updates the tile and puts it back in the queue, even if it was already expanded.
      if (!g.has(key) || newG < g.get(key)) {
        g.set(key, newG);
        previous.set(key, entry.tile);
        const moveH = h(move.tile, goal);
        queue.push({ tile: move.tile, g: newG, h: moveH, f: newG + moveH });
      }
    }
  }

  return { found: false, explored };
}
