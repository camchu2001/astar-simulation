// Helpers shared by the two pixel-art canvases: the map views (src/view.js) and the sky behind the page
// (src/backdrop.js).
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
