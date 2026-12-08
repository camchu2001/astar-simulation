// Draws one map and its search result on a plain 2D canvas, in a pixel-art style.
//
// How the pixel look works: the canvas is drawn at a tiny size (16 art pixels per tile), then CSS enlarges it to fill
// its column with smoothing off (image-rendering: pixelated), so every art pixel becomes a crisp square.
import { isPortalJump, moveCost, ROCK, WALL } from './map.js';
import { hash, sprite, swatch } from './art.js';

/** Size of one map tile in art pixels. */
const TILE = 16;

// The portal's and the torches' animation. Pixel art steps rather than glides, so it's redrawn only every FRAME_MS.
const PORTAL_MS = 600; // how long the portal takes to open or close
const FRAME_MS = 80; // one animation step
const SPIN_MS = 1600; // one full turn of the sparks round an open portal
const PULSE_MS = 200; // one step of the portal's light growing and shrinking
const FLICKER_MS = 160; // how long a torch's flame keeps one shape

// The search replay, played after Play: the explored tiles appear one at a time in the order A* expanded them, then the
// treasure blinks on its own (A* stops when it takes the treasure), then keeps blinking while the route draws in from
// the start, then the explorer walks it as soon as the line is drawn. If it jumps through the portal, it stands a while
// on each end: a ring pulses out of the entrance before it jumps, then out of the exit once it comes out. A yellow
// circle marks its arrival at the treasure. Every tile takes the same time on both maps, so a search that explores
// more tiles visibly takes longer.
const EXPLORE_MS = 80; // one explored tile appears: one per animation step, slow enough to follow the search
const FOUND_MS = 1920; // the treasure blinks on its own for this long once the search takes it (4 flashes)
const BLINK_MS = 240; // the treasure's flash stays on, then off, this long
const ROUTE_MS = 40; // one more tile of the route line, drawn in while the treasure keeps blinking
const WALK_MS = 200; // the explorer makes one move
const PORTAL_WAIT_MS = 500; // how much longer it stands on each portal end, so the jump is easy to follow

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// What each part of the picture is painted with, picked from the palette.
const C = {
  floor: swatch('pond-600'),
  floorDark: swatch('pond-700'),
  floorLight: swatch('pond-500'),
  wallTop: swatch('cliff-400'),
  wallMortar: swatch('cliff-600'),
  wallFace: swatch('cliff-800'),
  wallEdge: swatch('cliff-300'),
  rockLight: swatch('stone-300'),
  rock: swatch('stone-400'),
  rockDark: swatch('stone-600'),
  rockLine: swatch('stone-900'),
  shadow: swatch('night-950'),
  start: swatch('moon-100'),
  wood: swatch('clay-600'),
  woodDark: swatch('clay-900'),
  gold: swatch('amber-300'),
  goldLight: swatch('amber-100'),
  goldDark: swatch('amber-400'),
  goldGlow: swatch('amber-400'),
  torchIron: swatch('stone-400'),
  flameOuter: swatch('ember-400'),
  flame: swatch('amber-400'),
  flameInner: swatch('amber-300'),
  flameCore: swatch('amber-100'),
  torchLight: swatch('amber-400'),
  portalStone: swatch('cliff-600'),
  portalStoneLight: swatch('cliff-400'),
  portalStoneEdge: swatch('cliff-800'),
  portalSealed: swatch('violet-900'),
  portalSealedCore: swatch('violet-500'),
  portalOuter: swatch('violet-500'),
  portalInner: swatch('violet-300'),
  portalCore: swatch('violet-100'),
  portalHole: swatch('violet-900'),
  portalGlow: swatch('violet-300'),
  portalSpark: swatch('violet-100'),
  explored: swatch('sakura-300'),
  newest: swatch('moon-100'),
  treasureFlash: swatch('amber-100'),
  route: swatch('amber-100'),
  arrivalRing: swatch('amber-300'),
  jumpPulse: swatch('violet-100'),
  hat: swatch('clay-400'),
  skin: swatch('peach-200'),
  eye: swatch('night-950'),
  shirt: swatch('ember-600'),
  legs: swatch('sea-800'),
};

// How see-through the overlays are drawn (1 = solid): shadows, glows, the open portal's and the torches' light (bright
// near it, faint further out), and the explored-tile squares.
const ALPHA = {
  shadow: 0.35,
  glow: 0.2,
  portalLight: 0.3,
  portalLightFar: 0.15,
  torchLight: 0.18,
  torchLightFar: 0.08,
  explored: 0.6,
};

// Small sprites, one character per art pixel ('.' = see-through). The letters map to palette colours. The explorer is
// also the page's tab icon (src/favicon.js).
export const EXPLORER = {
  // prettier-ignore
  rows: [
    '...hh...',
    '..hhhh..',
    '.hhhhhh.',
    '..ffff..',
    '..fkfk..',
    '..ffff..',
    '.ssssss.',
    '.fssssf.',
    '..ssss..',
    '..l..l..',
    '..l..l..',
  ],
  colors: { h: C.hat, f: C.skin, k: C.eye, s: C.shirt, l: C.legs },
};
// The treasure: an open chest, lid tipped back, heaped with gold.
const CHEST = {
  // prettier-ignore
  rows: [
    '..oooooooo..',
    '.owwwwwwwwo.',
    '.oooooyoooo.',
    '.ooyggaggoo.',
    'oaggyggaggyo',
    'oooooooooooo',
    'owwwwwwwwwwo',
    'oggggyyggggo',
    'owwwwaawwwwo',
    'owwwwwwwwwwo',
    '.oooooooooo.',
  ],
  colors: { o: C.woodDark, w: C.wood, g: C.gold, y: C.goldLight, a: C.goldDark },
};

// A torch on a wall: one of three flame shapes, picked afresh every FLICKER_MS, over a wooden handle in an iron cup.
const TORCH_COLORS = { r: C.flameOuter, a: C.flame, g: C.flameInner, y: C.flameCore, w: C.wood, k: C.torchIron };
// prettier-ignore
const TORCH_FLAMES = [
  ['...r...', '..rar..', '..rgr..', '.ragar.', '.rgygr.', '.rgygr.', '..ryr..'],
  ['..r....', '..ra...', '..rgr..', '.ragar.', '.rgygr.', '.rgygr.', '..ryr..'],
  ['.......', '...rr..', '..rar..', '.ragar.', '.rgygr.', '.rgygr.', '..ryr..'],
].map((flame) => ({ rows: flame, colors: TORCH_COLORS }));
const TORCH_HANDLE = {
  // prettier-ignore
  rows: [
    '.kkkkk.',
    '..kwk..',
    '...w...',
    '..kkk..',
    '...k...',
  ],
  colors: TORCH_COLORS,
};

/**
 * @typedef {import('./map.js').GameMap} GameMap
 * @typedef {import('./map.js').Tile} Tile
 * @typedef {import('./astar.js').RouteFound | import('./astar.js').RouteUnreachable} SearchResult
 * @typedef {'exploring' | 'found' | 'tracing' | 'walking' | 'done'} Phase
 * @typedef {{ phase: Phase, explored: number, step: number, energy: number }} Progress
 *   How far the replay has got: explored tiles shown so far, the explorer's move number along the route and the energy
 *   it has spent getting there.
 * @typedef {{ at: Tile, progress: number }} JumpPulse
 *   A portal end pulsing while the explorer jumps: which end, and how far its ring has spread (0 to 1).
 * @typedef {{ openness: number, spin: number, pulse: number }} PortalLook
 *   openness: 0 closed, 1 open, in between while it opens or closes. spin: the sparks' angle in radians. pulse: 0, 1
 *   or 2, how far the open portal's light reaches this frame.
 */

/**
 * Draw `map` into `canvas`. CSS stretches the canvas to its column's width (src/style.css).
 * @param {HTMLCanvasElement} canvas
 * @param {GameMap} map
 * @returns {{
 *   show(result: SearchResult | null, onProgress?: (progress: Progress) => void): void,
 *   setPortal(open: boolean): void,
 * }}
 */
export function createGridView(canvas, map) {
  canvas.width = map.width * TILE;
  canvas.height = map.height * TILE;
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  // The terrain never changes, so it's drawn once onto this hidden canvas; each animation frame copies it and draws the
  // search replay, the portals and the pieces on top.
  const ground = document.createElement('canvas');
  ground.width = canvas.width;
  ground.height = canvas.height;
  const groundCtx = /** @type {CanvasRenderingContext2D} */ (ground.getContext('2d'));

  /** @type {SearchResult | null} */
  let result = null;
  // The portal opens and closes over PORTAL_MS, starting from however open it was when the toggle was pressed.
  let portalOpen = false;
  let openedFrom = 0;
  let changedAt = 0;
  let animating = false;
  let lastFrame = -1;
  // The search replay: when it started, the energy spent after each move of the route, and who to tell as it goes.
  let playedAt = 0;
  /** @type {number[]} */
  let energyAfter = [0];
  // Where on the route the explorer jumps through the portal: the entrance's index, or -1 if the route doesn't jump.
  let jumpFrom = -1;
  // When the explorer reaches each tile of the route, in ms after it starts walking.
  /** @type {number[]} */
  let arriveAt = [0];
  /** @type {((progress: Progress) => void) | null} */
  let onProgress = null;
  let lastReport = '';

  /**
   * How far the replay has got at time `now`, or null with no result to replay. With reduced motion on, it's already
   * finished.
   * @returns {Progress | null}
   */
  const replayAt = (now) => {
    if (!result) return null;
    const total = result.explored.length;
    const moves = result.found ? result.route.length - 1 : 0;
    let t = reducedMotion.matches ? Infinity : Math.max(0, now - playedAt);
    const explored = Math.min(total, Math.floor(t / EXPLORE_MS) + 1);
    t -= total * EXPLORE_MS;
    if (!result.found) return { phase: t < 0 ? 'exploring' : 'done', explored, step: 0, energy: 0 };
    if (t < 0) return { phase: 'exploring', explored, step: 0, energy: 0 };
    t -= FOUND_MS;
    if (t < 0) return { phase: 'found', explored, step: 0, energy: 0 };
    const walk = walkAt(now);
    if (!walk) return { phase: 'tracing', explored, step: 0, energy: 0 };
    return {
      phase: walk.step === moves ? 'done' : 'walking',
      explored,
      step: walk.step,
      energy: energyAfter[walk.step],
    };
  };

  /**
   * Where the explorer is along the route at time `now`: its move number and how long it has stood on that tile, or
   * null before it starts walking (or with no route). With reduced motion on, it has already arrived.
   * @returns {{ step: number, onTileFor: number } | null}
   */
  const walkAt = (now) => {
    if (!result || !result.found) return null;
    const moves = result.route.length - 1;
    if (reducedMotion.matches) return { step: moves, onTileFor: Infinity };
    const searched = result.explored.length * EXPLORE_MS;
    const t = now - playedAt - searched - FOUND_MS - result.route.length * ROUTE_MS;
    if (t < 0) return null;
    let step = 0;
    while (step < moves && arriveAt[step + 1] <= t) step++;
    return { step, onTileFor: t - arriveAt[step] };
  };

  /** How long the explorer stands on route tile `i` before its next move: longer on either end of the portal jump. */
  const timeOnTile = (i) => WALK_MS + (jumpFrom >= 0 && (i === jumpFrom || i === jumpFrom + 1) ? PORTAL_WAIT_MS : 0);

  /**
   * The portal end pulsing at time `now`: the entrance while the explorer stands on it before jumping, then the exit
   * while it stands there after coming out. Null at any other time.
   * @returns {JumpPulse | null}
   */
  const jumpPulseAt = (now) => {
    const walk = walkAt(now);
    if (!walk || jumpFrom < 0 || (walk.step !== jumpFrom && walk.step !== jumpFrom + 1)) return null;
    if (walk.onTileFor >= timeOnTile(walk.step)) return null;
    return { at: result.route[walk.step], progress: walk.onTileFor / timeOnTile(walk.step) };
  };

  /** How open the portal is at time `now`: 0 closed, 1 open. */
  const opennessAt = (now) => {
    const target = portalOpen ? 1 : 0;
    const progress = Math.max(0, (now - changedAt) / PORTAL_MS); // a frame's time can be a moment before the click
    if (reducedMotion.matches || progress >= 1) return target;
    return openedFrom + (target - openedFrom) * (1 - (1 - progress) ** 2); // fast at first, slowing as it settles
  };

  const drawFrame = (now) => {
    const frame = Math.floor(now / FRAME_MS);
    const still = reducedMotion.matches;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(ground, 0, 0);
    const progress = replayAt(now);
    if (result && progress) drawReplay(ctx, result, progress, now - playedAt);
    drawPieces(
      ctx,
      map,
      {
        openness: opennessAt(now),
        spin: still ? 0 : ((frame * FRAME_MS) / SPIN_MS) * 2 * Math.PI,
        pulse: still ? 0 : [0, 1, 2, 1][Math.floor(now / PULSE_MS) % 4],
      },
      still ? 0 : Math.floor(now / FLICKER_MS),
      result && result.found && progress ? result.route[progress.step] : map.start,
      jumpPulseAt(now),
    );
    // Tell the page only when something it shows has changed.
    const report = progress ? `${progress.phase} ${progress.explored} ${progress.energy}` : '';
    if (progress && onProgress && report !== lastReport) {
      lastReport = report;
      onProgress(progress);
    }
  };

  // Runs while the portal is opening or closing, while it's open (its sparks turn), while the map has torches (their
  // flames flicker) and while a search replay is playing. With reduced motion on, it draws once and stops.
  const tick = (now) => {
    const frame = Math.floor(now / FRAME_MS);
    if (frame !== lastFrame) {
      lastFrame = frame;
      drawFrame(now);
    }
    const settling = opennessAt(now) !== (portalOpen ? 1 : 0);
    const flickering = !reducedMotion.matches && (portalOpen || map.torches.length > 0);
    const replaying = result !== null && replayAt(now)?.phase !== 'done';
    if (settling || flickering || replaying) {
      requestAnimationFrame(tick);
    } else {
      animating = false;
      drawFrame(now); // the settled look, in case it settled between two steps
    }
  };

  /** Start the animation loop, unless it's already running. */
  const animate = () => {
    if (animating) return;
    animating = true;
    lastFrame = -1;
    requestAnimationFrame(tick);
  };

  drawGround(groundCtx, map);
  drawFrame(performance.now());
  animate();

  return {
    show(next, progressListener) {
      result = next;
      onProgress = progressListener ?? null;
      lastReport = '';
      playedAt = performance.now();
      energyAfter = [0];
      jumpFrom = -1;
      arriveAt = [0];
      if (result && result.found) {
        for (let i = 1; i < result.route.length; i++) {
          energyAfter.push(energyAfter[i - 1] + moveCost(map, result.route[i - 1], result.route[i]));
          if (isPortalJump(result.route[i - 1], result.route[i])) jumpFrom = i - 1;
        }
        for (let i = 1; i < result.route.length; i++) arriveAt.push(arriveAt[i - 1] + timeOnTile(i - 1));
      }
      drawFrame(playedAt);
      animate();
    },
    setPortal(open) {
      if (open === portalOpen) return;
      const now = performance.now();
      openedFrom = opennessAt(now);
      portalOpen = open;
      changedAt = now;
      animate();
    },
  };
}

/**
 * Draw one floor, rock or open portal tile into `canvas`, for the energy legend. CSS sets its size on the page.
 * @param {HTMLCanvasElement} canvas
 * @param {string} kind  FLOOR or ROCK from src/map.js, or 'portal' for an open portal entrance
 */
export function paintTileIcon(canvas, kind) {
  canvas.width = TILE;
  canvas.height = TILE;
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const here = { x: 0, y: 0 };
  drawFloor(ctx, here.x, here.y);
  if (kind === ROCK) drawRock(ctx, here.x, here.y);
  if (kind === 'portal') {
    const openLook = { openness: 1, spin: 0, pulse: 0 };
    drawPortal(ctx, here, openLook, { core: C.portalCore, sealedCore: C.portalSealedCore, turn: 1 });
  }
}

/**
 * The terrain: the part of the picture that never changes.
 * @param {CanvasRenderingContext2D} ctx
 * @param {GameMap} map
 */
function drawGround(ctx, map) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // 1. Terrain.
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const kind = map.kinds[y][x];
      if (kind === WALL) {
        drawWall(ctx, x, y, y + 1 < map.height && map.kinds[y + 1][x] !== WALL);
      } else {
        drawFloor(ctx, x, y);
        if (kind === ROCK) drawRock(ctx, x, y);
      }
    }
  }
}

/**
 * The search result as far as the replay has got: explored tiles as squares, the newest one outlined while the search
 * is still going, then the treasure's tile flashing on and off, then the route growing as a line from the start while
 * it still flashes, then a yellow circle round the treasure once the explorer reaches it. Squares and line must look
 * different.
 * @param {CanvasRenderingContext2D} ctx
 * @param {SearchResult} result
 * @param {Progress} progress
 * @param {number} elapsed  ms since the replay started
 */
function drawReplay(ctx, result, progress, elapsed) {
  ctx.fillStyle = C.explored;
  ctx.globalAlpha = ALPHA.explored;
  for (let i = 0; i < progress.explored; i++) {
    const t = result.explored[i];
    ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
  }
  ctx.globalAlpha = 1;
  if (progress.phase === 'exploring') {
    const t = result.explored[progress.explored - 1];
    ctx.fillStyle = C.newest;
    ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, 1);
    ctx.fillRect(t.x * TILE + 1, t.y * TILE + TILE - 2, TILE - 2, 1);
    ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, 1, TILE - 2);
    ctx.fillRect(t.x * TILE + TILE - 2, t.y * TILE + 1, 1, TILE - 2);
  }
  if (!result.found || progress.phase === 'exploring') return;
  const treasure = result.route[result.route.length - 1];
  const sinceFound = elapsed - result.explored.length * EXPLORE_MS;
  const blinking = progress.phase === 'found' || progress.phase === 'tracing';
  if (blinking && Math.floor(sinceFound / BLINK_MS) % 2 === 0) {
    ctx.fillStyle = C.treasureFlash;
    ctx.fillRect(treasure.x * TILE, treasure.y * TILE, TILE, TILE);
  }
  if (progress.phase === 'done') {
    ctx.fillStyle = C.arrivalRing;
    ring(ctx, treasure, 7.5, 9.5);
  }
  if (progress.phase === 'found') return;
  const shown = progress.phase === 'tracing' ? Math.floor((sinceFound - FOUND_MS) / ROUTE_MS) + 1 : result.route.length;
  drawRoute(ctx, result.route.slice(0, Math.max(1, shown)));
}

/**
 * The torches, the start, the two portal ends, the treasure and the explorer, drawn over the ground every frame.
 * @param {CanvasRenderingContext2D} ctx
 * @param {GameMap} map
 * @param {PortalLook} portalLook
 * @param {number} flicker  counts up every FLICKER_MS; each torch picks its flame shape from it.
 * @param {Tile} explorer  the tile the explorer stands on: the start, or how far it has walked along the route.
 * @param {JumpPulse | null} jumpPulse  the portal end pulsing while the explorer jumps, if any.
 */
function drawPieces(ctx, map, portalLook, flicker, explorer, jumpPulse) {
  const { start, treasure, portal } = map;
  for (const t of map.torches) drawTorch(ctx, t, flicker);
  ctx.fillStyle = C.start;
  ring(ctx, start, 6, 7.5);
  // The entrance has a bright core (a faint dot while sealed); the exit a dark one, and its sparks turn the other way.
  drawPortal(ctx, portal.entrance, portalLook, { core: C.portalCore, sealedCore: C.portalSealedCore, turn: 1 });
  drawPortal(ctx, portal.exit, portalLook, { core: C.portalHole, sealedCore: C.portalSealed, turn: -1 });
  if (jumpPulse) {
    // A bright ring spreading out from the portal end, and a bright dot in its middle.
    const radius = 6 + 6 * jumpPulse.progress;
    ctx.fillStyle = C.jumpPulse;
    ring(ctx, jumpPulse.at, radius, radius + 1.5);
    ring(ctx, jumpPulse.at, 0, 3.5);
  }
  ctx.fillStyle = C.goldGlow;
  ctx.globalAlpha = ALPHA.glow;
  ring(ctx, treasure, 0, 7.5);
  ctx.globalAlpha = 1;
  sprite(ctx, CHEST, treasure.x * TILE + 2, treasure.y * TILE + 3);
  ctx.fillStyle = C.shadow;
  ctx.globalAlpha = ALPHA.shadow;
  ctx.fillRect(explorer.x * TILE + 5, explorer.y * TILE + 13, 6, 1);
  ctx.globalAlpha = 1;
  sprite(ctx, EXPLORER, explorer.x * TILE + 4, explorer.y * TILE + 2);
}

/** Floor: a base colour with a few darker and lighter specks, placed the same way every time. */
function drawFloor(ctx, x, y) {
  const px = x * TILE,
    py = y * TILE;
  ctx.fillStyle = C.floor;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = C.floorDark;
  ctx.fillRect(px, py + TILE - 1, TILE, 1); // grout lines show the tile edges, so moves can be counted
  ctx.fillRect(px + TILE - 1, py, 1, TILE);
  for (let i = 0; i < 6; i++) {
    const h = hash(x, y, i);
    ctx.fillStyle = h & 1 ? C.floorDark : C.floorLight;
    ctx.fillRect(px + 1 + ((h >>> 1) % 13), py + 1 + ((h >>> 5) % 13), 2, 1);
  }
}

/** Wall: a brick top, plus a dark front face when the tile below is open. */
function drawWall(ctx, x, y, showFace) {
  const px = x * TILE,
    py = y * TILE,
    topH = showFace ? 12 : TILE;
  ctx.fillStyle = C.wallTop;
  ctx.fillRect(px, py, TILE, topH);
  ctx.fillStyle = C.wallMortar;
  for (let row = 0; row * 4 < topH; row++) {
    const ry = py + row * 4;
    ctx.fillRect(px, ry + 3, TILE, 1);
    const offset = (row + x) % 2 ? 0 : 4;
    for (let bx = offset; bx < TILE; bx += 8) ctx.fillRect(px + bx, ry, 1, 3);
  }
  if (showFace) {
    ctx.fillStyle = C.wallEdge;
    ctx.fillRect(px, py + topH - 1, TILE, 1);
    ctx.fillStyle = C.wallFace;
    ctx.fillRect(px, py + topH, TILE, TILE - topH);
  }
}

/** Rock: a shaded boulder (light top-left, dark bottom-right) with an outline and a shadow. */
function drawRock(ctx, x, y) {
  const px = x * TILE,
    py = y * TILE,
    cx = 7.5,
    cy = 7.5;
  ctx.fillStyle = C.shadow;
  ctx.globalAlpha = ALPHA.shadow;
  ctx.fillRect(px + 3, py + 13, 11, 2);
  ctx.globalAlpha = 1;
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const dx = (i - cx) / 6.5,
        dy = (j - cy) / 5.5,
        d = dx * dx + dy * dy;
      if (d > 1) continue;
      ctx.fillStyle = d > 0.75 ? C.rockLine : dx + dy < -0.5 ? C.rockLight : dx + dy > 0.6 ? C.rockDark : C.rock;
      ctx.fillRect(px + i, py + j, 1, 1);
    }
  }
}

/**
 * Torch: hung on the front face of wall tile `t`. Its light brightens the bricks round it and the floor in front of it
 * (the tile below, which parseMap checks is open). Every `flicker` step each torch picks a flame shape and a light size
 * of its own, so they don't flicker in time.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Tile} t
 * @param {number} flicker
 */
function drawTorch(ctx, t, flicker) {
  const h = hash(t.x, t.y, flicker);
  const cx = t.x * TILE + 7.5,
    cy = (t.y + 1) * TILE - 4.5; // where the torch meets the wall's front face
  const reach = 7 + (h & 1);
  ctx.globalCompositeOperation = 'lighter'; // light adds to what's under it, so the tiles brighten instead of tinting
  ctx.fillStyle = C.torchLight;
  ctx.globalAlpha = ALPHA.torchLight;
  ringAround(ctx, cx, cy, 0, reach);
  ctx.globalAlpha = ALPHA.torchLightFar;
  ringAround(ctx, cx, cy, reach, reach + 5);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const px = t.x * TILE + 4,
    py = t.y * TILE + 2;
  sprite(ctx, TORCH_FLAMES[(h >>> 1) % TORCH_FLAMES.length], px, py);
  sprite(ctx, TORCH_HANDLE, px, py + 7); // the iron bracket lands on the wall's dark front face
}

/**
 * Portal end: a stone ring. Closed, its middle is dark and sealed. Open, a violet swirl fills it, sparks circle it
 * and its light spills onto the tiles round it. While it opens the swirl grows out from the middle; while it closes
 * it shrinks back.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Tile} t
 * @param {PortalLook} look
 * @param {{ core: string, sealedCore: string, turn: 1 | -1 }} end  core: the swirl's centre colour; sealedCore: the
 *   centre's colour while closed. Together they tell the entrance from the exit. turn: which way the sparks go round.
 */
function drawPortal(ctx, t, { openness, spin, pulse }, { core, sealedCore, turn }) {
  if (openness > 0) {
    const reach = 9 + pulse / 2;
    ctx.fillStyle = C.portalGlow;
    ctx.globalAlpha = ALPHA.portalLight * openness;
    ring(ctx, t, 0, reach);
    ctx.globalAlpha = ALPHA.portalLightFar * openness;
    ring(ctx, t, reach, reach + 3);
    ctx.globalAlpha = 1;
  }

  // The stone ring, lit from the top-left like the rocks, with a dark outer edge.
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const dx = i - 7.5,
        dy = j - 7.5,
        d = Math.hypot(dx, dy);
      if (d < 5.5 || d >= 7) continue;
      ctx.fillStyle = d >= 6.5 ? C.portalStoneEdge : dx + dy < 0 ? C.portalStoneLight : C.portalStone;
      ctx.fillRect(t.x * TILE + i, t.y * TILE + j, 1, 1);
    }
  }
  ctx.fillStyle = C.portalSealed;
  ring(ctx, t, 0, 5.5);
  ctx.fillStyle = sealedCore;
  ring(ctx, t, 0, 1.5);

  // The swirl, grown out to `openness` of the ring's middle.
  const swirlRadius = 5.5 * openness;
  for (const [inner, outer, colour] of [
    [3.5, 5.5, C.portalOuter],
    [1.5, 3.5, C.portalInner],
    [0, 1.5, core],
  ]) {
    if (inner >= swirlRadius) continue;
    ctx.fillStyle = colour;
    ring(ctx, t, inner, Math.min(outer, swirlRadius));
  }

  // Three sparks going round, each with a dimmer pixel trailing behind it.
  if (openness < 1) return;
  for (let k = 0; k < 3; k++) {
    const angle = turn * spin + (k * 2 * Math.PI) / 3;
    ctx.fillStyle = C.portalInner;
    dot(ctx, t, angle - turn * 0.5, 4.5);
    ctx.fillStyle = C.portalSpark;
    dot(ctx, t, angle, 4.5);
  }
}

/** Fill the one art pixel at `angle` and `distance` from the centre of tile `t`. Uses the current fillStyle. */
function dot(ctx, t, angle, distance) {
  const i = Math.round(7.5 + distance * Math.cos(angle)),
    j = Math.round(7.5 + distance * Math.sin(angle));
  ctx.fillRect(t.x * TILE + i, t.y * TILE + j, 1, 1);
}

/** The route: a 2-pixel line through tile centres. A portal jump gets no line. */
function drawRoute(ctx, route) {
  ctx.fillStyle = C.route;
  for (let i = 0; i < route.length; i++) {
    const a = route[i],
      b = route[i + 1];
    ctx.fillRect(a.x * TILE + 7, a.y * TILE + 7, 2, 2);
    if (b && !isPortalJump(a, b)) {
      const x0 = Math.min(a.x, b.x) * TILE + 7,
        y0 = Math.min(a.y, b.y) * TILE + 7;
      ctx.fillRect(x0, y0, a.x === b.x ? 2 : TILE + 2, a.y === b.y ? 2 : TILE + 2);
    }
  }
}

/**
 * Fill the pixels whose distance from the centre of tile `t` is in [inner, outer); an `outer` over 8 reaches into the
 * tiles round it. Uses the current fillStyle.
 */
function ring(ctx, t, inner, outer) {
  ringAround(ctx, t.x * TILE + 7.5, t.y * TILE + 7.5, inner, outer);
}

/** Fill the pixels whose distance from art pixel (cx, cy) is in [inner, outer). Uses the current fillStyle. */
function ringAround(ctx, cx, cy, inner, outer) {
  for (let y = Math.floor(cy - outer); y <= Math.ceil(cy + outer); y++) {
    for (let x = Math.floor(cx - outer); x <= Math.ceil(cx + outer); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= inner && d < outer) ctx.fillRect(x, y, 1, 1);
    }
  }
}
