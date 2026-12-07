// Paints the night landscape behind the page, in the same pixel-art style as the maps: a dithered sky, stars, a
// lantern-coloured moon, a snowy mountain range, hills and a pine forest with fireflies. A few stars and fireflies
// twinkle. The mountain peaks rise just above the map panels, so the range shows between the title and the maps
// instead of hiding behind them.
//
// Like the maps, the canvas is drawn small (one art pixel per ART_PX page pixels) and enlarged by CSS with smoothing
// off. It's redrawn when the window's width or tallest height changes, or the maps move, so the scene always fills
// the screen and the mountains stay just above the maps.
import { hash, swatch } from './art.js';

/** Page pixels per art pixel. */
const ART_PX = 4;

/** How often a few stars and fireflies change, in milliseconds. */
const TWINKLE_MS = 300;

/** Below this width in art pixels (720 page pixels) the centred title reaches the top-right corner. */
const NARROW_W = 180;

/** How far the mountain peaks rise above the top of the map panels, in art pixels. */
const PEAK_RISE = { min: 6, max: 28 };

// What each part of the scene is painted with, picked from the palette.
const C = {
  sky: ['night-950', 'night-900', 'violet-900', 'night-800', 'night-700'].map(swatch), // top to horizon
  starFaint: swatch('night-700'),
  star: swatch('storm-300'),
  starBright: swatch('moon-100'),
  moon: swatch('amber-100'),
  moonShade: swatch('peach-200'),
  moonHalo: [swatch('night-900'), swatch('night-800')], // outer ring, inner ring
  mountain: swatch('cliff-800'),
  mountainLit: swatch('cliff-600'), // slopes facing the moon
  snow: swatch('storm-300'),
  hills: swatch('night-900'),
  forest: swatch('night-950'),
  firefly: swatch('amber-300'),
  fireflyGlow: swatch('amber-400'),
};

// How see-through the firefly glow is drawn (1 = solid).
const ALPHA = { fireflyGlow: 0.35 };

/** Where each sky colour ends, as a fraction of the screen height. The last colour runs to the bottom. */
const SKY_STOPS = [0.24, 0.42, 0.56, 0.68];

/** 4×4 ordered-dither thresholds: blends two sky colours into a checker pattern instead of a hard line. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Fill `canvas` (fixed behind the page) with the night scene and keep it sized to the window.
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} panels  the map panels; the mountain peaks rise just above them
 */
export function paintBackdrop(canvas, panels) {
  // willReadFrequently: each twinkler saves the pixels under it (getImageData), which is quicker on this setting.
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
  /** @type {Twinkler[]} */
  let twinklers = [];
  let drawnW = 0,
    drawnH = 0,
    drawnPanelsTop = 0;

  const draw = () => {
    // Sized to the window's tallest height (src/style.css sets it as the canvas's min-height): on a phone that's with
    // the address bar hidden, so the bar sliding in and out while scrolling doesn't redraw the scene.
    const tallest = Math.max(innerHeight, parseFloat(getComputedStyle(canvas).minHeight) || 0);
    const w = Math.ceil(innerWidth / ART_PX),
      h = Math.ceil(tallest / ART_PX);
    // Where the panels start, measured from the top of the page (the backdrop doesn't scroll with it).
    const panelsTop = Math.round((panels.getBoundingClientRect().top + scrollY) / ART_PX);
    if (w === drawnW && h === drawnH && panelsTop === drawnPanelsTop) return;
    [drawnW, drawnH, drawnPanelsTop] = [w, h, panelsTop];
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * ART_PX}px`;
    canvas.style.height = `${h * ART_PX}px`;
    twinklers = drawScene(ctx, w, h, panelsTop);
  };
  let pending = false;
  addEventListener('resize', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      draw();
    });
  });
  draw();
  document.fonts.ready.then(draw); // the pixel fonts can change the title's height, and so where the panels start

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(() => {
    for (let k = 0; k < 2 && twinklers.length; k++) {
      twinklers[Math.floor(Math.random() * twinklers.length)].toggle();
    }
  }, TWINKLE_MS);
}

/**
 * @typedef {{ x: number, y: number }} ArtPoint  a position on the backdrop canvas, in art pixels
 * @typedef {{ toggle(): void }} Twinkler  a star or firefly that switches between two looks
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w  width in art pixels
 * @param {number} h  height in art pixels
 * @param {number} panelsTop  the art row where the map panels start
 * @returns {Twinkler[]}
 */
function drawScene(ctx, w, h, panelsTop) {
  const stops = SKY_STOPS.map((f) => Math.round(f * h));
  // The moon sits in the top-right corner, beside the centred title and above the panels. On a narrow screen the
  // title reaches the corner, so the moon shrinks into the space above it.
  const isNarrow = w < NARROW_W;
  const r = isNarrow ? 4 : 9;
  const moon = { x: w - Math.max(r + 3, Math.round(w * 0.08)), y: isNarrow ? r + 1 : r + 5, r, hasCraters: !isNarrow };

  drawSky(ctx, w, h, stops);
  drawMoon(ctx, moon);
  const twinklingStars = drawStars(ctx, w, stops[3], moon);
  const ridge = drawMountains(ctx, w, h, panelsTop);
  drawHills(ctx, w, h);
  const ground = drawForest(ctx, w, h);

  // Fireflies hover just above the trees.
  /** @type {ArtPoint[]} */
  const fireflies = [];
  for (let i = 0; i < Math.floor(w / 14); i++) {
    const x = 2 + (hash(i, 11, 0) % Math.max(1, w - 4));
    const y = ground(x) - 2 - (hash(i, 12, 0) % 12);
    if (y > 1 && y < h - 1) fireflies.push({ x, y });
  }

  // Twinkling stars are drawn after the mountains, so leave out any whose rays would reach a mountain top.
  const starsInSky = twinklingStars.filter(({ x, y }) => y + 1 < Math.min(ridge[x - 1], ridge[x], ridge[x + 1]));

  return [
    ...starsInSky.map((s) => makeTwinkler(ctx, s, drawSparkle, drawDimStar)),
    ...fireflies.map((f) => makeTwinkler(ctx, f, drawFirefly, null)),
  ];
}

/**
 * Something at art pixel (x, y) that switches between two looks. It saves the 3×3 pixels under it first, so each
 * switch can paint the scene back before drawing the new look.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ArtPoint} position
 * @param {(ctx: CanvasRenderingContext2D, x: number, y: number) => void} drawOn
 * @param {((ctx: CanvasRenderingContext2D, x: number, y: number) => void) | null} drawOff  null: nothing is drawn
 * @returns {Twinkler}
 */
function makeTwinkler(ctx, { x, y }, drawOn, drawOff) {
  const under = ctx.getImageData(x - 1, y - 1, 3, 3);
  let on = Math.random() < 0.5;
  const paint = () => {
    ctx.putImageData(under, x - 1, y - 1);
    const look = on ? drawOn : drawOff;
    if (look) look(ctx, x, y);
  };
  paint();
  return {
    toggle() {
      on = !on;
      paint();
    },
  };
}

/** Sky: bands of night blue, lighter toward the horizon, dithered where two bands meet. */
function drawSky(ctx, w, h, stops) {
  for (let y = 0; y < h; y++) {
    const band = stops.filter((b) => b <= y).length;
    // The 4 rows around a band edge (2 above, 2 below) blend the two colours, more of the lower one each row.
    const edge = stops.findIndex((b) => y >= b - 2 && y < b + 2);
    if (edge === -1) {
      ctx.fillStyle = C.sky[band];
      ctx.fillRect(0, y, w, 1);
      continue;
    }
    const level = (y - (stops[edge] - 2) + 1) * 4; // 4, 8, 12, 16 out of 16
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = BAYER[y % 4][x % 4] < level ? C.sky[edge + 1] : C.sky[edge];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Moon: two rings of lighter sky round it, a disc, a shaded lower-left edge and, at full size, three craters. */
function drawMoon(ctx, { x, y, r, hasCraters }) {
  C.moonHalo.forEach((colour, i) => {
    ctx.fillStyle = colour;
    disc(ctx, x, y, r + 6 - i * 3);
  });
  ctx.fillStyle = C.moonShade;
  disc(ctx, x, y, r);
  ctx.fillStyle = C.moon;
  disc(ctx, x + 1, y - 1, r - 1);
  if (!hasCraters) return;
  ctx.fillStyle = C.moonShade;
  disc(ctx, x - 3, y - 2, 2);
  ctx.fillRect(x + 3, y + 3, 2, 2);
  ctx.fillRect(x + 2, y - 5, 2, 1);
}

/**
 * Stars: fewer near the horizon, none on the moon. Most are fixed dots; about one in ten twinkles.
 * @returns {ArtPoint[]} the twinkling stars
 */
function drawStars(ctx, w, bottom, moon) {
  const twinkling = [];
  const count = Math.floor((w * bottom) / 60);
  for (let i = 0; i < count; i++) {
    const x = 1 + (hash(i, 1, 0) % Math.max(1, w - 2));
    const y = 1 + (hash(i, 2, 0) % Math.max(1, bottom - 2));
    if (Math.hypot(x - moon.x, y - moon.y) < moon.r + 8) continue;
    if (y > bottom * 0.6 && hash(i, 3, 0) % 2) continue; // thinner near the horizon
    const kind = hash(i, 4, 0) % 20;
    if (kind < 2) twinkling.push({ x, y });
    else {
      ctx.fillStyle = kind < 4 ? C.starBright : kind < 9 ? C.star : C.starFaint;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return twinkling;
}

/** A star lit up: a bright centre with four short rays. */
function drawSparkle(ctx, x, y) {
  ctx.fillStyle = C.star;
  ctx.fillRect(x - 1, y, 3, 1);
  ctx.fillRect(x, y - 1, 1, 3);
  ctx.fillStyle = C.starBright;
  ctx.fillRect(x, y, 1, 1);
}

/** A star between sparkles: one dim pixel. */
function drawDimStar(ctx, x, y) {
  ctx.fillStyle = C.star;
  ctx.fillRect(x, y, 1, 1);
}

/** A firefly: one lantern-amber pixel with a faint glow around it. */
function drawFirefly(ctx, x, y) {
  ctx.fillStyle = C.fireflyGlow;
  ctx.globalAlpha = ALPHA.fireflyGlow;
  ctx.fillRect(x - 1, y, 3, 1);
  ctx.fillRect(x, y - 1, 1, 3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.firefly;
  ctx.fillRect(x, y, 1, 1);
}

/**
 * Mountains: sharp peaks with snow caps, lit on the side facing the moon (the right). The peaks rise a little above
 * `panelsTop`, the art row where the map panels start, so the range shows above the maps.
 * Each column takes the highest of the nearby peaks, so neighbouring peaks overlap into one range.
 * @returns {number[]} the top row of the mountains in each column
 */
function drawMountains(ctx, w, h, panelsTop) {
  const SPACING = 44;
  const peaks = [];
  for (let k = -2; k <= Math.ceil(w / SPACING) + 2; k++) {
    peaks.push({
      x: k * SPACING + (hash(k, 5, 0) % SPACING),
      top: panelsTop - PEAK_RISE.min - (hash(k, 6, 0) % (PEAK_RISE.max - PEAK_RISE.min)),
      slope: 0.7 + (hash(k, 7, 0) % 4) * 0.15,
    });
  }
  const ridge = [];
  for (let x = 0; x < w; x++) {
    let best = peaks[0],
      surface = h;
    for (const p of peaks) {
      const y = Math.round(p.top + Math.abs(x - p.x) * p.slope);
      if (y < surface) [best, surface] = [p, y];
    }
    ctx.fillStyle = C.mountain;
    ctx.fillRect(x, surface, 1, h - surface);
    if (x > best.x) {
      ctx.fillStyle = C.mountainLit;
      ctx.fillRect(x, surface, 1, 2);
    }
    const snowLine = best.top + 3 + (hash(x, 8, 0) % 2);
    if (surface < snowLine) {
      ctx.fillStyle = C.snow;
      ctx.fillRect(x, surface, 1, snowLine - surface);
    }
    ridge.push(surface);
  }
  return ridge;
}

/** Hills: a low rolling line in front of the mountains. */
function drawHills(ctx, w, h) {
  ctx.fillStyle = C.hills;
  for (let x = 0; x < w; x++) {
    const y = Math.round(h * 0.82 + Math.sin(x * 0.045 + 1.3) * 3 + Math.sin(x * 0.11 + 0.4) * 2);
    ctx.fillRect(x, y, 1, h - y);
  }
}

/**
 * Forest: a row of pines along a gently curving ground line, everything below it dark.
 * @returns {(x: number) => number} the ground line, so fireflies can sit above it
 */
function drawForest(ctx, w, h) {
  const ground = (x) => Math.round(h * 0.93 + Math.sin(x * 0.06) * 2);
  ctx.fillStyle = C.forest;
  for (let x = 0; x < w; x++) ctx.fillRect(x, ground(x), 1, h - ground(x));
  for (let x = -4, i = 0; x < w + 4; x += 3 + (hash(i, 9, 0) % 4), i++) {
    const height = 8 + (hash(i, 10, 0) % 12),
      base = ground(x) + 1;
    for (let r = 0; r < height; r++) {
      const half = Math.floor(r * 0.35) + (r % 3 === 2 ? 1 : 0); // jagged edge: a branch every third row
      ctx.fillRect(x - half, base - height + r, half * 2 + 1, 1);
    }
  }
  return ground;
}

/** Fill a pixel circle of radius r centred on (cx, cy), one row at a time. Uses the current fillStyle. */
function disc(ctx, cx, cy, r) {
  for (let j = -r; j <= r; j++) {
    const half = Math.floor(Math.sqrt(r * r - j * j + r * 0.8));
    ctx.fillRect(cx - half, cy + j, half * 2 + 1, 1);
  }
}
