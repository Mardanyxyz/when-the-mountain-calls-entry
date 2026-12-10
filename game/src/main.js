// Boot and the one loop: title, play, and the run's end. The game re-renders its
// whole text grid after every turn. ?seed=TEXT fixes the seed; ?shot=cover|encounter|
// return|death (with &seed=TEXT) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { createWorld, movePlayer } from './world.js';
import { createInput } from './input.js';
import { renderScreen } from './render.js';
import { choose } from './combat.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = params.get('seed') || 'FALCON-8';

const screen = document.getElementById('screen');
const world = createWorld(seed);

function currentView() {
  if (!world.over) return 'play';
  return world.over.kind === 'won' ? 'won' : 'dead';
}

function paint(view) {
  screen.innerHTML = renderScreen(world, view);
}

if (shot) {
  const view = stageShot(shot, world);
  let painted = 0;
  const paintFrame = () => {
    paint(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintFrame);
} else {
  let view = 'title';
  paint(view);
  createInput((action) => {
    if (action.type === 'restart') {
      window.location.search = `?seed=FALCON-${1 + Math.floor(Math.random() * 90)}`;
      return;
    }
    if (view === 'title') {
      if (action.type === 'start' || action.type === 'move') view = 'play';
      paint(view);
      return;
    }
    if (world.over) {
      paint(currentView());
      return;
    }
    if (action.type === 'choice' && world.encounter) choose(world, action.key);
    else if (action.type === 'move' && !world.encounter) movePlayer(world, action.dx, action.dy);
    paint(currentView());
  });
}
