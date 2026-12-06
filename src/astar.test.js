import { describe, test, expect } from 'vitest';
import { findRoute } from './astar.js';
import { FINAL_MAP, HALLWAY } from './map.js';

// The four runs on each map. `test.todo` until findRoute is written: then change it to `test`.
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
      test.todo(`portal ${portalOpen ? 'open' : 'closed'}, ${heuristic}: energy ${energy} in ${moves} moves`, () => {
        const result = findRoute(map, { portalOpen, heuristic });
        expect(result.found).toBe(true);
        expect(result.energy).toBe(energy);
        expect(result.route.length - 1).toBe(moves);
        expect(result.route[0]).toEqual(map.start);
        expect(result.route.at(-1)).toEqual(map.treasure);
      });
    }
  });
}
