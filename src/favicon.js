// The tab icon: the explorer from the maps on a small framed panel like the page's. It's drawn from the same
// sprite and palette when the page loads, so there's no image file whose colours could drift from the design system.
import { sprite, swatch } from './art.js';
import { EXPLORER } from './view.js';

const SIZE = 16; // art pixels across: the size a browser shows a tab icon at
const SCALE = 2; // drawn at 32×32, so it stays sharp on a high-density screen

/** Draw the icon and point the page's `<link rel="icon">` at it. */
export function paintFavicon(link) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE * SCALE;
  canvas.height = SIZE * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);

  // A panel: night blue inside a one-pixel frame, its corners left out (the panels' colours).
  ctx.fillStyle = swatch('cliff-600');
  ctx.fillRect(1, 0, SIZE - 2, SIZE);
  ctx.fillRect(0, 1, SIZE, SIZE - 2);
  ctx.fillStyle = swatch('night-800');
  ctx.fillRect(1, 1, SIZE - 2, SIZE - 2);

  const spriteWidth = EXPLORER.rows[0].length;
  const spriteHeight = EXPLORER.rows.length;
  sprite(ctx, EXPLORER, Math.floor((SIZE - spriteWidth) / 2), Math.floor((SIZE - spriteHeight) / 2));
  link.href = canvas.toDataURL('image/png');
}
