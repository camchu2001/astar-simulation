// Maps and tile rules. Pure data, no browser code, so the search and the tests can import it in Node.
//
// A map is written as rows of characters:
//   .  floor           (1 energy to enter)
//   R  rock            (4 energy to enter, in total)
//   #  wall            (can't enter)
//   S  start           (counts as floor)
//   T  treasure        (counts as floor)
//   P  portal entrance (counts as floor)
//   X  portal exit     (counts as floor)
//   F  torch           (counts as wall: only decoration, hung on the wall's front face, so the tile below must be open)

export const FLOOR = 'floor';
export const ROCK = 'rock';
export const WALL = 'wall';

/** Energy to ENTER a tile of each kind. A wall can't be entered. */
export const ENTER_COST = { [FLOOR]: 1, [ROCK]: 4 };

/** Energy for the one-way jump from the portal entrance to the exit (only when the portal is open). */
export const PORTAL_JUMP_COST = 1;

/**
 * Whether the move from tile `a` to the next tile of a route, `b`, is the portal jump: the only move between tiles that
 * aren't side by side.
 * @param {Tile} a
 * @param {Tile} b
 * @returns {boolean}
 */
export function isPortalJump(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1;
}

/**
 * Energy for the move from tile `a` to tile `b`: the portal jump, or entering `b`.
 * @param {GameMap} map
 * @param {Tile} a
 * @param {Tile} b
 * @returns {number}
 */
export function moveCost(map, a, b) {
  if (isPortalJump(a, b)) return PORTAL_JUMP_COST;
  return ENTER_COST[map.kinds[b.y][b.x]];
}

const KIND_OF = { '.': FLOOR, R: ROCK, '#': WALL, S: FLOOR, T: FLOOR, P: FLOOR, X: FLOOR, F: WALL };

/**
 * @typedef {{ x: number, y: number }} Tile
 * @typedef {{
 *   name: string,
 *   width: number,
 *   height: number,
 *   kinds: string[][],
 *   start: Tile,
 *   treasure: Tile,
 *   portal: { entrance: Tile, exit: Tile },
 *   torches: Tile[],
 * }} GameMap
 */

/**
 * Turn rows of characters into a map. Throws if a row has the wrong length, a character is unknown,
 * S, T, P or X is missing or appears twice, or a torch has no open tile below it.
 * @param {string} name
 * @param {string[]} rows
 * @returns {GameMap}
 */
export function parseMap(name, rows) {
  const width = rows[0].length;
  /** @type {Record<string, Tile[]>} */
  const marks = { S: [], T: [], P: [], X: [] };
  /** @type {Tile[]} */
  const torches = [];
  const kinds = rows.map((row, y) => {
    if (row.length !== width) throw new Error(`${name}: row ${y} has ${row.length} tiles, expected ${width}`);
    return [...row].map((ch, x) => {
      if (!(ch in KIND_OF)) throw new Error(`${name}: unknown tile "${ch}" at ${x},${y}`);
      if (ch in marks) marks[ch].push({ x, y });
      if (ch === 'F') torches.push({ x, y });
      return KIND_OF[ch];
    });
  });
  for (const [ch, positions] of Object.entries(marks)) {
    if (positions.length !== 1) throw new Error(`${name}: expected exactly one "${ch}", found ${positions.length}`);
  }
  for (const { x, y } of torches) {
    if (y + 1 === kinds.length || kinds[y + 1][x] === WALL) {
      throw new Error(`${name}: the torch at ${x},${y} needs an open tile below it to hang over`);
    }
  }
  return {
    name,
    width,
    height: rows.length,
    kinds,
    start: marks.S[0],
    treasure: marks.T[0],
    portal: { entrance: marks.P[0], exit: marks.X[0] },
    torches,
  };
}

// Hallway sanity test. The treasure is 6 steps right of the start, the portal entrance is 1 step left of the start,
// and the exit is 1 step past the treasure.
//   Portal closed: walk 6.  Portal open: entrance 1 + jump 1 + back to the treasure 1 = 3.
// prettier-ignore
export const HALLWAY = parseMap('Hallway test', [
  '###########',
  '#PS.....TX#',
  '###########',
]);

// The final map. The cheapest walk dodges the first rock but goes through the rock in the treasure room's doorway
// (every way around it costs more). The portal entrance sits behind the start, so Manhattan rates it far too high and
// never tries the jump; Zero tries it and finds the cheaper route. The treasure is two steps below the portal exit, so
// the route out of the portal shows on the map.
// prettier-ignore
export const FINAL_MAP = parseMap('Final map', [
  '###F####F###F###',
  '#P..#..........#',
  '#...#.##.#.###.#',
  '#.....#..#...#.#',
  '#.#.#...R#.R.#X#',
  '#.S...R.....R..#',
  '#.#.#.R.R#.R.#T#',
  '#.....#..#...#.#',
  '#...#.#F.#.#F#.#',
  '#..............#',
  '################',
]);
