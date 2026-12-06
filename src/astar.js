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

/**
 * @typedef {import('./map.js').GameMap} GameMap
 * @typedef {import('./map.js').Tile} Tile
 * @typedef {'zero' | 'manhattan'} Heuristic
 * @typedef {{ found: true, route: Tile[], energy: number, explored: Tile[] }} RouteFound
 * @typedef {{ found: false, explored: Tile[] }} RouteUnreachable
 */

/**
 * Find the route from map.start to map.treasure.
 * @param {GameMap} map
 * @param {{ portalOpen: boolean, heuristic: Heuristic }} options
 * @returns {RouteFound | RouteUnreachable}
 *   route: the tiles in walking order, start first, treasure last (a portal jump is two tiles in a row that
 *   aren't next to each other). energy: the sum of the move costs. explored: tiles in the order they were expanded.
 */
// eslint-disable-next-line no-unused-vars -- stub: delete this line once findRoute is written
export function findRoute(map, options) {
  throw new Error('findRoute is not written yet: see the contract at the top of src/astar.js');
}
