import { describe, test, expect } from 'vitest';
import { findRoute } from './astar.js';
import { FINAL_MAP, HALLWAY, parseMap } from './map.js';

// The four runs on each map.
const MAPS = [
  {
    map: HALLWAY,
    runs: [
      { portalOpen: false, heuristic: 'zero', energy: 6, moves: 6 },
      { portalOpen: false, heuristic: 'manhattan', energy: 6, moves: 6 },
      { portalOpen: true, heuristic: 'zero', energy: 3, moves: 3 },
      { portalOpen: true, heuristic: 'manhattan', energy: 6, moves: 6 },
    ],
  },
  {
    map: FINAL_MAP,
    runs: [
      { portalOpen: false, heuristic: 'zero', energy: 17, moves: 14 },
      { portalOpen: false, heuristic: 'manhattan', energy: 17, moves: 14 },
      { portalOpen: true, heuristic: 'zero', energy: 7, moves: 7 },
      { portalOpen: true, heuristic: 'manhattan', energy: 17, moves: 14 },
    ],
  },
];

for (const { map, runs } of MAPS) {
  describe(map.name, () => {
    for (const { portalOpen, heuristic, energy, moves } of runs) {
      test(`portal ${portalOpen ? 'open' : 'closed'}, ${heuristic}: energy ${energy} in ${moves} moves`, () => {
        const result = findRoute(map, { portalOpen, heuristic });
        expect(result.found).toBe(true);
        expect(result.energy).toBe(energy);
        expect(result.route.length - 1).toBe(moves);
        expect(result.route[0]).toEqual(map.start);
        expect(result.route.at(-1)).toEqual(map.treasure);
        expect(result.explored.at(-1)).toEqual(map.treasure); // stops when the treasure is taken off the queue
      });
    }
  });
}

// With the portal open, Manhattan walks to the portal exit first (5 energy), then finds it again through the portal
// (3): the search must take the cheaper route and expand the exit again, or it reports 10 instead of 8.
// prettier-ignore
const CHEAPER_LATER = parseMap('Cheaper route found later', [
  '#########',
  '#TRXRS.P#',
  '#########',
]);

test('a cheaper route found later replaces the first one', () => {
  const result = findRoute(CHEAPER_LATER, { portalOpen: true, heuristic: 'manhattan' });
  expect(result.energy).toBe(8);
  expect(result.route.length - 1).toBe(5);
});
