// Wires the controls to the search and the two views.
import './theme.css';
import './style.css';
import { FINAL_MAP } from './map.js';
import { findRoute } from './astar.js';
import { createGridView } from './view.js';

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
const portalButton = document.getElementById('portal-toggle');
const portalState = document.getElementById('portal-state');
document.getElementById('map-name').textContent = map.name;

/** Remove both results, so the comparison can run again. */
function clearResults() {
  for (const heuristic of Object.keys(views)) {
    views[heuristic].show(null);
    resultText[heuristic].textContent = 'Press Compare routes.';
  }
}

portalButton.addEventListener('click', () => {
  portalOpen = !portalOpen;
  portalButton.setAttribute('aria-pressed', String(portalOpen));
  portalState.textContent = portalOpen ? 'Open' : 'Closed';
  clearResults();
});

document.getElementById('compare').addEventListener('click', () => {
  for (const heuristic of Object.keys(views)) {
    try {
      const result = findRoute(map, { portalOpen, heuristic });
      views[heuristic].show(result);
      resultText[heuristic].textContent = result.found
        ? `Energy ${result.energy} · ${result.route.length - 1} moves`
        : 'No route to the treasure.';
    } catch (err) {
      console.error(err);
      resultText[heuristic].textContent = err.message;
    }
  }
});
