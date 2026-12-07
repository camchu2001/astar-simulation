// Helpers shared by the three pixel-art canvases: the map views (src/view.js), the sky behind the page
// (src/backdrop.js) and the tab icon (src/favicon.js).
import './theme.css';

const rootStyle = getComputedStyle(document.documentElement);

/** A palette colour from src/theme.css, e.g. swatch('pond-600'). Throws on a name the palette doesn't have. */
export function swatch(name) {
  const colour = rootStyle.getPropertyValue(`--${name}`).trim();
  if (!colour) throw new Error(`src/theme.css has no palette colour --${name}`);
  return colour;
}

/** A small repeatable number from three integers, so scattered details (specks, stars) stay put between redraws. */
export function hash(x, y, i) {
  return (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(i + 1, 83492791)) >>> 0;
}

/** Draw a sprite (rows of letters) with its top-left corner at art pixel (px, py). */
export function sprite(ctx, { rows, colors }, px, py) {
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(px + i, py + j, 1, 1);
    }),
  );
}
