// Input: keyboard turns. Arrows/WASD/hjkl move one tile per keypress; 1-4 answer an
// encounter's choice; R starts a new seed. One keypress is one turn, roguelike-style.
export function createInput(onAction) {
  const moves = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  };
  function handler(event) {
    if (event.key === 'r' || event.key === 'R') {
      onAction({ type: 'restart' });
      event.preventDefault();
      return;
    }
    if (event.key >= '1' && event.key <= '4') {
      onAction({ type: 'choice', key: event.key });
      event.preventDefault();
      return;
    }
    const move = moves[event.key];
    if (move) {
      onAction({ type: 'move', dx: move[0], dy: move[1] });
      event.preventDefault();
    } else if (event.key === ' ' || event.key === 'Enter') {
      onAction({ type: 'start' });
      event.preventDefault();
    }
  }
  document.addEventListener('keydown', handler);
  return { destroy() { document.removeEventListener('keydown', handler); } };
}
