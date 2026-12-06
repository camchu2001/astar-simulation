// Draws one map and its search result on a plain 2D canvas, in a pixel-art style.
//
// How the pixel look works: the canvas is drawn at a tiny size (16 art pixels per tile), then CSS enlarges it by a
// whole number with smoothing off (image-rendering: pixelated), so every art pixel becomes a crisp square.
import './theme.css';
import { ROCK, WALL } from './map.js';

/** Size of one map tile in art pixels. */
const TILE = 16;

const rootStyle = getComputedStyle(document.documentElement);

/** A palette colour from src/theme.css, e.g. swatch('pond-600'). Throws on a name the palette doesn't have. */
function swatch(name) {
  const colour = rootStyle.getPropertyValue(`--${name}`).trim();
  if (!colour) throw new Error(`src/theme.css has no palette colour --${name}`);
  return colour;
}

// What each part of the picture is painted with, picked from the palette.
const C = {
  floor: swatch('pond-600'),
  floorDark: swatch('pond-700'),
  floorLight: swatch('pond-500'),
  wallTop: swatch('cliff-400'),
  wallMortar: swatch('cliff-600'),
  wallFace: swatch('cliff-800'),
  wallEdge: swatch('cliff-300'),
  rockLight: swatch('clay-300'),
  rock: swatch('clay-400'),
  rockDark: swatch('clay-600'),
  rockLine: swatch('clay-900'),
  shadow: swatch('night-950'),
  start: swatch('moon-100'),
  wood: swatch('clay-600'),
  woodDark: swatch('clay-900'),
  gold: swatch('amber-300'),
  goldLight: swatch('amber-100'),
  goldGlow: swatch('amber-400'),
  portalOuter: swatch('violet-500'),
  portalInner: swatch('violet-300'),
  portalCore: swatch('violet-100'),
  portalHole: swatch('violet-900'),
  portalGlow: swatch('violet-300'),
  explored: swatch('sakura-300'),
  route: swatch('amber-100'),
  hat: swatch('clay-400'),
  skin: swatch('peach-200'),
  eye: swatch('night-950'),
  shirt: swatch('amber-300'),
  legs: swatch('sea-800'),
};

// How see-through the overlays are drawn (1 = solid): shadows, glows, and the explored-tile squares.
const ALPHA = { shadow: 0.35, glow: 0.2, explored: 0.6 };

// Small sprites, one character per art pixel ('.' = see-through). The letters map to palette colours.
const EXPLORER = {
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
const CHEST = {
  // prettier-ignore
  rows: [
    '.oooooooo.',
    'owwwwwwwwo',
    'owwwwwwwwo',
    'oggggygggo',
    'owwwwwwwwo',
    'owwwwwwwwo',
    '.oooooooo.',
  ],
  colors: { o: C.woodDark, w: C.wood, g: C.gold, y: C.goldLight },
};

/**
 * @typedef {import('./map.js').GameMap} GameMap
 * @typedef {import('./map.js').Tile} Tile
 * @typedef {import('./astar.js').RouteFound | import('./astar.js').RouteUnreachable} SearchResult
 */

/**
 * Draw `map` into `canvas`, sized to fit the canvas's parent (see `fit` below).
 * @param {HTMLCanvasElement} canvas
 * @param {GameMap} map
 * @returns {{ show(result: SearchResult | null): void }}
 */
export function createGridView(canvas, map) {
  const W = map.width * TILE,
    H = map.height * TILE;
  canvas.width = W;
  canvas.height = H;
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));

  // Whole-number scaling keeps every art pixel the same size (3.5x would make some pixels wider than others).
  // Narrower than 1x, the map shrinks to fit instead: pixels that small can't stay crisp anyway.
  const fit = () => {
    const room = canvas.parentElement.clientWidth / W;
    const scale = room >= 1 ? Math.floor(room) : room;
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
  };
  // Next frame: resizing the canvas changes the parent's height, which would re-trigger the observer in this frame.
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(canvas.parentElement);
  fit();

  /** @type {SearchResult | null} */
  let result = null;
  const draw = () => drawScene(ctx, map, result);
  draw();

  return {
    show(next) {
      result = next;
      draw();
    },
  };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {GameMap} map
 * @param {SearchResult | null} result
 */
function drawScene(ctx, map, result) {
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

  // 2. Search result: explored tiles as squares, the route as a line. They must look different.
  if (result) {
    ctx.fillStyle = C.explored;
    ctx.globalAlpha = ALPHA.explored;
    for (const t of result.explored) ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.globalAlpha = 1;
    if (result.found) drawRoute(ctx, result.route);
  }

  // 3. Start, portal ends, treasure, explorer.
  const { start, treasure, portal } = map;
  ctx.fillStyle = C.start;
  ring(ctx, start, 6, 7.5);
  drawPortal(ctx, portal.entrance, C.portalCore); // entrance: bright core
  drawPortal(ctx, portal.exit, C.portalHole); // exit: dark core
  ctx.fillStyle = C.goldGlow;
  ctx.globalAlpha = ALPHA.glow;
  ring(ctx, treasure, 0, 7.5);
  ctx.globalAlpha = 1;
  sprite(ctx, CHEST, treasure.x * TILE + 3, treasure.y * TILE + 5);
  ctx.fillStyle = C.shadow;
  ctx.globalAlpha = ALPHA.shadow;
  ctx.fillRect(start.x * TILE + 5, start.y * TILE + 13, 6, 1);
  ctx.globalAlpha = 1;
  sprite(ctx, EXPLORER, start.x * TILE + 4, start.y * TILE + 2); // stands on the start until the walk is animated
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
    ctx.fillRect(px + 1 + ((h >> 1) % 13), py + 1 + ((h >> 5) % 13), 2, 1);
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

/** Portal end: a purple ring with a glow; the core colour tells the entrance from the exit. */
function drawPortal(ctx, t, core) {
  ctx.fillStyle = C.portalGlow;
  ctx.globalAlpha = ALPHA.glow;
  ring(ctx, t, 0, 8);
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.portalOuter;
  ring(ctx, t, 4.5, 6.5);
  ctx.fillStyle = C.portalInner;
  ring(ctx, t, 2.5, 4.5);
  ctx.fillStyle = core;
  ring(ctx, t, 0, 2.5);
}

/** The route: a 2-pixel line through tile centres. A portal jump (two tiles not side by side) gets no line. */
function drawRoute(ctx, route) {
  ctx.fillStyle = C.route;
  for (let i = 0; i < route.length; i++) {
    const a = route[i],
      b = route[i + 1];
    ctx.fillRect(a.x * TILE + 7, a.y * TILE + 7, 2, 2);
    if (b && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1) {
      const x0 = Math.min(a.x, b.x) * TILE + 7,
        y0 = Math.min(a.y, b.y) * TILE + 7;
      ctx.fillRect(x0, y0, a.x === b.x ? 2 : TILE + 2, a.y === b.y ? 2 : TILE + 2);
    }
  }
}

/** Fill the pixels of tile `t` whose distance from the tile centre is in [inner, outer). Uses the current fillStyle. */
function ring(ctx, t, inner, outer) {
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const d = Math.hypot(i - 7.5, j - 7.5);
      if (d >= inner && d < outer) ctx.fillRect(t.x * TILE + i, t.y * TILE + j, 1, 1);
    }
  }
}

/** Draw a sprite (rows of letters) with its top-left corner at art pixel (px, py). */
function sprite(ctx, { rows, colors }, px, py) {
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(px + i, py + j, 1, 1);
    }),
  );
}

/** A small repeatable number from a tile position, so the floor specks stay put between redraws. */
function hash(x, y, i) {
  return (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(i + 1, 83492791)) >>> 0;
}
