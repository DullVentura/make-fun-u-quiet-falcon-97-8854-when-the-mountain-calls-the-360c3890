// input.js — keyboard turns. One key, one turn: arrows/WASD/vi-keys move
// or bump-strike, digits spend gear, f feeds, e eats, . waits, n reseeds.
// Nothing here knows the rules; it only names the player's intention.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: null, // n is new seed, below
};

export function readKey(event) {
  const key = event.key;
  if (key === 'n' || key === 'N') return { type: 'new-seed' };
  if (key === 'm' || key === 'M') return { type: 'map' };
  if (MOVES[key]) return { type: 'move', dx: MOVES[key][0], dy: MOVES[key][1] };
  if (key === '.' || key === ' ') return { type: 'wait' };
  if (key === '1') return { type: 'salt' };
  if (key === '2') return { type: 'flare' };
  if (key === '3') return { type: 'anchor' };
  if (key === '4') return { type: 'hammer' };
  if (key === 'f' || key === 'F') return { type: 'feed' };
  if (key === 'e' || key === 'E') return { type: 'eat' };
  return null;
}

export function bindKeyboard(onAction) {
  window.addEventListener('keydown', (event) => {
    const action = readKey(event);
    if (!action) return;
    event.preventDefault();
    onAction(action);
  });
}
