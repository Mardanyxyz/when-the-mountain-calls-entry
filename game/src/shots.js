// Screenshot scenes: each one plays the real rules forward from a fresh seeded world
// with a scripted autopilot — real moves through the real turn engine, never a
// hand-drawn frame — so the shot is what a short game really looks like, and the
// same seed always gives the same frame.
import { MAP_W, MAP_H, tileAt, enemyAt, movePlayer } from './world.js';
import { choose } from './combat.js';

/** Step cost of entering a tile: the autopilot avoids unprepared danger. */
function stepCost(world, x, y) {
  const tile = tileAt(world, x, y);
  if (tile === '#') return Infinity;
  if (tile === '~' && !world.player.gear.has('cloak')) return 12;
  if (tile === '=' && !world.player.gear.has('crampons')) return 6;
  if (tile === '^' && !world.player.gear.has('rope')) return 6;
  return 1;
}

/** Dijkstra from the player to the nearest tile matching `isTarget`; returns the steps. */
function findPath(world, isTarget) {
  const key = (x, y) => y * MAP_W + x;
  const dist = new Array(MAP_W * MAP_H).fill(Infinity);
  const prev = new Array(MAP_W * MAP_H).fill(-1);
  const done = new Array(MAP_W * MAP_H).fill(false);
  const start = key(world.player.x, world.player.y);
  dist[start] = 0;
  for (let iter = 0; iter < MAP_W * MAP_H; iter += 1) {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < dist.length; i += 1) {
      if (!done[i] && dist[i] < bestDist) { bestDist = dist[i]; best = i; }
    }
    if (best === -1) break;
    done[best] = true;
    const bx = best % MAP_W;
    const by = Math.floor(best / MAP_W);
    if (isTarget(bx, by) && best !== start) {
      const steps = [];
      let cur = best;
      while (cur !== start && cur !== -1) {
        steps.unshift({ x: cur % MAP_W, y: Math.floor(cur / MAP_W) });
        cur = prev[cur];
      }
      return steps;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = bx + dx;
      const ny = by + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (enemyAt(world, nx, ny)) continue;
      const cost = stepCost(world, nx, ny);
      if (cost === Infinity) continue;
      const nk = key(nx, ny);
      if (!done[nk] && dist[best] + cost < dist[nk]) {
        dist[nk] = dist[best] + cost;
        prev[nk] = best;
      }
    }
  }
  return null;
}

/** Resolve an open encounter the simple way: strike until it ends or the run ends. */
function resolveEncounter(world) {
  let guard = 0;
  while (world.encounter && !world.over && guard < 12) {
    guard += 1;
    choose(world, '1');
  }
}

/** Walk the autopilot toward the nearest tile matching `isTarget`, re-planning each step. */
function walkTo(world, isTarget, maxSteps = 400) {
  for (let step = 0; step < maxSteps && !world.over; step += 1) {
    if (isTarget(world.player.x, world.player.y)) return true;
    if (world.encounter) { resolveEncounter(world); continue; }
    const path = findPath(world, isTarget);
    if (!path || path.length === 0) return false;
    const next = path[0];
    movePlayer(world, Math.sign(next.x - world.player.x), Math.sign(next.y - world.player.y));
  }
  return isTarget(world.player.x, world.player.y);
}

function adjacentTo(world, kinds) {
  return (x, y) => world.enemies.some(
    (e) => kinds.includes(e.kind) && Math.abs(e.x - x) + Math.abs(e.y - y) === 1,
  );
}

function pickUp(world, gearId) {
  const item = world.items.find((i) => i.id === gearId && !i.taken);
  if (!item) return true;
  return walkTo(world, (x, y) => x === item.x && y === item.y);
}

function engage(world, kinds) {
  // Walk next to a living foe of one of the kinds, then step into it: the encounter opens.
  const ok = walkTo(world, adjacentTo(world, kinds));
  if (!ok || world.over) return false;
  const foe = world.enemies.find((e) => kinds.includes(e.kind)
    && Math.abs(e.x - world.player.x) + Math.abs(e.y - world.player.y) === 1);
  if (!foe) return false;
  movePlayer(world, Math.sign(foe.x - world.player.x), Math.sign(foe.y - world.player.y));
  return !!world.encounter;
}

function sceneCover(world) {
  pickUp(world, 'cloak');
  engage(world, ['goat']);
  return 'play';
}

function sceneEncounter(world) {
  pickUp(world, 'cloak');
  pickUp(world, 'lantern');
  // A wight in the Wind Caves, lantern lit: prefer the wight, fall back to any foe.
  if (!engage(world, ['wight'])) engage(world, ['goat', 'imp']);
  return 'play';
}

function sceneReturn(world) {
  pickUp(world, 'cloak');
  const target = world.target;
  if (target && target.kind !== 'beast') {
    walkTo(world, (x, y) => x === target.x && y === target.y);
  }
  // Walk home; stop on the Stone Bridge, mid-way, with the changed pass behind.
  walkTo(world, (x, y) => x < 28 && y >= 7 && y < 14, 200);
  return 'play';
}

function sceneDeath(world) {
  // No cloak: walk to the Tarn's edge and keep stepping into the freezing water.
  const pool = { x: 42, y: 10 };
  walkTo(world, (x, y) => Math.abs(x - pool.x) + Math.abs(y - pool.y) <= 1, 300);
  let guard = 0;
  while (!world.over && guard < 60) {
    guard += 1;
    if (world.encounter) { resolveEncounter(world); continue; }
    // Step into the water, then back out, until the cold takes the run.
    const water = tileAt(world, world.player.x, world.player.y) === '~';
    if (water) {
      // Step back to the nearest non-water tile.
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const out = dirs.find(([dx, dy]) => tileAt(world, world.player.x + dx, world.player.y + dy) !== '~'
        && tileAt(world, world.player.x + dx, world.player.y + dy) !== '#');
      if (!out) break;
      movePlayer(world, out[0], out[1]);
    } else {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const into = dirs.find(([dx, dy]) => tileAt(world, world.player.x + dx, world.player.y + dy) === '~');
      if (!into) break;
      movePlayer(world, into[0], into[1]);
    }
  }
  return world.over ? 'dead' : 'play';
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  if (name === 'encounter') return sceneEncounter(world);
  if (name === 'return') return sceneReturn(world);
  if (name === 'death') return sceneDeath(world);
  return sceneCover(world);
}
