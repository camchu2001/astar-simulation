// Wires the portal toggle and each map's Play and Reset buttons to the search and the two views.
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-700.css';
import './theme.css';
import './style.css';
import { FINAL_MAP } from './map.js';
import { findRoute } from './astar.js';
import { createGridView, paintTileIcon } from './view.js';
import { paintBackdrop } from './backdrop.js';
import { paintFavicon } from './favicon.js';

const map = FINAL_MAP;
let portalOpen = false;

const views = {
  zero: createGridView(document.getElementById('view-zero'), map),
  manhattan: createGridView(document.getElementById('view-manhattan'), map),
};
const resultText = {
  zero: document.getElementById('result-zero'),
  manhattan: document.getElementById('result-manhattan'),
};
const playPrompt = /** @type {HTMLTemplateElement} */ (document.getElementById('press-play'));
const portalButton = document.getElementById('portal-toggle');
const portalState = document.getElementById('portal-state');

/** Clear one map's result, so it can be played again. */
function reset(heuristic) {
  views[heuristic].show(null);
  resultText[heuristic].replaceChildren(playPrompt.content.cloneNode(true));
}

/**
 * The line under a map while its search replays: tiles explored while searching, energy spent while walking, and the
 * totals once the explorer reaches the treasure.
 * @param {import('./astar.js').RouteFound | import('./astar.js').RouteUnreachable} result
 * @param {import('./view.js').Progress} progress
 */
function describe(result, progress) {
  const tiles = (n) => `${n} tile${n === 1 ? '' : 's'} explored`;
  switch (progress.phase) {
    case 'exploring':
      return `Searching… ${tiles(progress.explored)}`;
    case 'found':
      return `Treasure found! · ${tiles(progress.explored)}`;
    case 'tracing':
      return `Route found · ${tiles(progress.explored)}`;
    case 'walking':
      return `Walking… energy ${progress.energy}`;
    default:
      return result.found
        ? `Energy ${result.energy} · ${result.route.length - 1} moves · ${tiles(result.explored.length)}`
        : `No route to the treasure · ${tiles(result.explored.length)}`;
  }
}

/** Search one map with the current portal setting, then replay the search, the route and the walk. */
function play(heuristic) {
  try {
    const result = findRoute(map, { portalOpen, heuristic });
    views[heuristic].show(result, (progress) => {
      resultText[heuristic].textContent = describe(result, progress);
    });
  } catch (err) {
    console.error(err);
    resultText[heuristic].textContent = err.message;
  }
}

for (const heuristic of Object.keys(views)) {
  reset(heuristic); // every map starts empty, saying "Press ▶"
  document.getElementById(`play-${heuristic}`).addEventListener('click', () => play(heuristic));
  document.getElementById(`reset-${heuristic}`).addEventListener('click', () => reset(heuristic));
}

// Changing the portal opens or closes it on both maps and clears them, so neither shows a result from the other
// setting.
portalButton.addEventListener('click', () => {
  portalOpen = !portalOpen;
  portalButton.setAttribute('aria-pressed', String(portalOpen));
  portalState.textContent = portalOpen ? 'Open' : 'Closed';
  for (const heuristic of Object.keys(views)) {
    reset(heuristic);
    views[heuristic].setPortal(portalOpen);
  }
});

// Drawn after the buttons are wired, so an error while drawing the tab icon, the legend or the night scene can't stop
// the demo.
paintFavicon(document.getElementById('favicon'));
for (const canvas of document.querySelectorAll('canvas.tile-icon')) paintTileIcon(canvas, canvas.dataset.kind);
paintBackdrop(document.getElementById('backdrop'), document.querySelector('.views'));
