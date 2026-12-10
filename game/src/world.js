// World: the seeded nine-region mountain pass, the turn engine, terrain danger,
// gear pickups, the quest target, and the pass changing on the way back.
// The map is one grid, 3 regions wide by 3 tall, divided by walls with gated doors.
import { createRng, hashSeed } from './rng.js';
import { REGIONS, QUESTS, GEAR, ENEMIES, DANGERS } from './data.js';

export const MAP_W = 84;
export const MAP_H = 21;
const REGION_W = 28;
const REGION_H = 7;
const WALL = '#';
const FLOOR = '.';
const GATE = 'D';

export function regionAt(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor(x / REGION_W)));
  const row = Math.min(2, Math.max(0, Math.floor(y / REGION_H)));
  return REGIONS[row * 3 + col];
}

function regionRect(regionId) {
  const index = regionId - 1;
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x0: col * REGION_W, y0: row * REGION_H, x1: col * REGION_W + REGION_W - 1, y1: row * REGION_H + REGION_H - 1 };
}

export function createWorld(seedText) {
  const rng = createRng(hashSeed(seedText));
  const quest = QUESTS[rng.int(QUESTS.length)];
  const map = [];
  for (let y = 0; y < MAP_H; y += 1) map.push(new Array(MAP_W).fill(FLOOR));

  // Outer border.
  for (let x = 0; x < MAP_W; x += 1) { map[0][x] = WALL; map[MAP_H - 1][x] = WALL; }
  for (let y = 0; y < MAP_H; y += 1) { map[y][0] = WALL; map[y][MAP_W - 1] = WALL; }

  // Divider walls between regions, with ONE gate per wall segment — every pair of
  // neighbouring regions gets its own door, so no region can ever be sealed off.
  // (One gate per whole wall could strand a region behind walls whose only gates
  // sat in other rows; with a gate in each segment the pass is always connected.)
  const gates = [];
  for (const wallX of [REGION_W, REGION_W * 2]) {
    for (let y = 1; y < MAP_H - 1; y += 1) map[y][wallX] = WALL;
  }
  for (const wallY of [REGION_H, REGION_H * 2]) {
    for (let x = 1; x < MAP_W - 1; x += 1) map[wallY][x] = WALL;
  }
  for (const wallX of [REGION_W, REGION_W * 2]) {
    for (let row = 0; row < 3; row += 1) {
      const gy = row * REGION_H + 1 + rng.int(5);
      map[gy][wallX] = GATE;
      gates.push({ x: wallX, y: gy });
    }
  }
  for (const wallY of [REGION_H, REGION_H * 2]) {
    for (let col = 0; col < 3; col += 1) {
      const gx = col * REGION_W + 1 + rng.int(REGION_W - 2);
      map[wallY][gx] = GATE;
      gates.push({ x: gx, y: wallY });
    }
  }

  // Region terrain: scatter each region's flavour across its floor.
  const scatter = (regionId, glyph, count) => {
    const rect = regionRect(regionId);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 400) {
      guard += 1;
      const x = rect.x0 + 1 + rng.int(REGION_W - 2);
      const y = rect.y0 + 1 + rng.int(REGION_H - 2);
      if (map[y][x] === FLOOR) { map[y][x] = glyph; placed += 1; }
    }
  };
  scatter(2, 'T', 26); // Pinewood trees
  scatter(3, '^', 16); // Goat Crags scree
  scatter(7, '^', 22); // Scree Slope
  scatter(6, WALL, 10); // Wind Caves rock pillars (obstacles)
  scatter(1, ',', 14); // Foothill snow
  scatter(9, ',', 10); // Summit snow

  // The Tarn: a still pool of freezing water in the middle of region 5.
  const tarn = regionRect(5);
  for (let y = tarn.y0 + 2; y <= tarn.y0 + 4; y += 1) {
    for (let x = tarn.x0 + 8; x <= tarn.x0 + 19; x += 1) map[y][x] = '~';
  }
  // The Stone Bridge: an ice-slick span across region 4.
  const bridge = regionRect(4);
  for (let x = bridge.x0 + 4; x <= bridge.x0 + 23; x += 1) map[bridge.y0 + 3][x] = '=';

  const world = {
    seedText,
    rng,
    quest,
    map,
    player: { x: 2, y: 3, hp: 20, maxHp: 20, torches: 2, gear: new Set(), turns: 0, regionsVisited: new Set([1]) },
    enemies: [],
    items: [],
    target: null,
    encounter: null,
    over: null,
    changed: false,
    changedList: [],
    log: [],
    stats: { fought: 0, fled: 0, torchesUsed: 0 },
  };

  // Gear waits in its region, on a free floor tile.
  const freeTile = (regionId) => {
    const rect = regionRect(regionId);
    for (let guard = 0; guard < 400; guard += 1) {
      const x = rect.x0 + 1 + rng.int(REGION_W - 2);
      const y = rect.y0 + 1 + rng.int(REGION_H - 2);
      if (map[y][x] === FLOOR) return { x, y };
    }
    return { x: rect.x0 + 2, y: rect.y0 + 2 };
  };
  for (const gear of GEAR) {
    const spot = freeTile(gear.found);
    world.items.push({ ...gear, x: spot.x, y: spot.y, taken: false });
    map[spot.y][spot.x] = gear.glyph;
  }

  // Ordinary enemies in their home regions (two each).
  const spawnEnemy = (kind, regionId) => {
    const spot = freeTile(regionId);
    const def = ENEMIES[kind];
    world.enemies.push({ kind, name: def.name, glyph: def.glyph, hp: def.hp, maxHp: def.hp, x: spot.x, y: spot.y });
  };
  spawnEnemy('goat', 3);
  spawnEnemy('goat', 3);
  spawnEnemy('wight', 6);
  spawnEnemy('wight', 6);
  spawnEnemy('imp', 7);
  spawnEnemy('imp', 7);

  // The seed's one quest target.
  if (quest.kind === 'relic') {
    const spot = { x: tarn.x0 + 13, y: tarn.y0 + 3 };
    world.target = { kind: 'relic', name: 'Sun Relic', glyph: '*', x: spot.x, y: spot.y, taken: false };
  } else if (quest.kind === 'curse') {
    const shrine = regionRect(8);
    world.target = { kind: 'curse', name: 'Ice-bound Candle', glyph: '*', x: shrine.x0 + 14, y: shrine.y0 + 3, taken: false };
  } else {
    const summit = regionRect(9);
    world.target = { kind: 'beast', name: 'Stone Beast', glyph: 'B', x: summit.x0 + 14, y: summit.y0 + 3, taken: false };
    world.enemies.push({ kind: 'beast', name: 'Stone Beast', glyph: 'B', hp: 12, maxHp: 12, x: summit.x0 + 14, y: summit.y0 + 3 });
  }
  if (world.target && world.target.kind !== 'beast') map[world.target.y][world.target.x] = '*';

  world.log.push(`Seed ${seedText}. Quest: ${quest.verb}.`);
  world.log.push(`Clue: ${quest.clue}`);
  return world;
}

// ---- queries ----

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return WALL;
  return world.map[y][x];
}

export function isWalkable(world, x, y) {
  const tile = tileAt(world, x, y);
  if (tile === WALL) return false;
  return !world.enemies.some((e) => e.x === x && e.y === y);
}

export function enemyAt(world, x, y) {
  return world.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

export function itemAt(world, x, y) {
  return world.items.find((i) => !i.taken && i.x === x && i.y === y) ?? null;
}

export function hasGear(world, id) {
  return world.player.gear.has(id);
}

export function inDark(world) {
  const region = regionAt(world.player.x, world.player.y);
  return region.id === 6 && !hasGear(world, 'lantern');
}

function say(world, message) {
  world.log.push(message);
  if (world.log.length > 40) world.log.shift();
}

// ---- the pass changes on the way back ----

function changePass(world) {
  if (world.changed) return;
  world.changed = true;
  const changes = [];
  // The relic's warmth (or the broken curse, or the driven beast) thaws the mountain.
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      if (world.map[y][x] === '~') world.map[y][x] = FLOOR;
      else if (world.map[y][x] === ',') world.map[y][x] = FLOOR;
    }
  }
  changes.push('The Tarn thaws — its black water runs clear and warm.');
  changes.push('Snow melts off the trail; the pass is open ground now.');
  // The wights crumble to dust.
  const wights = world.enemies.filter((e) => e.kind === 'wight').length;
  world.enemies = world.enemies.filter((e) => e.kind !== 'wight');
  if (wights > 0) changes.push(`${wights} wight${wights > 1 ? 's' : ''} crumble to dust.`);
  // A new shortcut opens: cut a second door in the wall between the Stone Bridge (4)
  // and the Tarn (5), at a cell that is still solid rock.
  let shortcut = false;
  for (let y = REGION_H + 1; y < REGION_H * 2 - 1 && !shortcut; y += 1) {
    if (world.map[y][REGION_W] === WALL) {
      world.map[y][REGION_W] = GATE;
      shortcut = true;
    }
  }
  if (shortcut) changes.push('A new shortcut opens to the Tarn.');
  world.changedList = changes;
  for (const change of changes) say(world, change);
}

// ---- turns ----

function hurtPlayer(world, damage, cause) {
  world.player.hp -= damage;
  if (world.player.hp <= 0) {
    world.player.hp = 0;
    endRun(world, 'dead', cause);
  }
}

function endRun(world, kind, cause) {
  const visited = [...world.player.gear].length;
  world.over = {
    kind,
    cause,
    turns: world.player.turns,
    regions: world.player.regionsVisited.size,
    gear: visited,
    questDone: world.target ? world.target.taken : false,
    fought: world.stats.fought,
  };
  if (kind === 'dead') say(world, `YOU DIED — ${cause}`);
  else say(world, 'YOU MADE IT HOME — the mountain lets you go.');
}

function terrainDanger(world, tile) {
  if (tile === DANGERS.water.glyph) return DANGERS.water;
  if (tile === DANGERS.ice.glyph) return DANGERS.ice;
  if (tile === DANGERS.scree.glyph) return DANGERS.scree;
  return null;
}

function enemyTurn(world) {
  // Each enemy takes one step toward the player when close; adjacent ones open an encounter.
  for (const enemy of [...world.enemies]) {
    if (world.over || world.encounter) return;
    const dx = world.player.x - enemy.x;
    const dy = world.player.y - enemy.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    if (dist > 8 || dist === 0) continue;
    if (dist === 1) {
      startEncounter(world, enemy);
      return;
    }
    const stepX = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = stepX === 0 ? Math.sign(dy) : 0;
    const nx = enemy.x + stepX;
    const ny = enemy.y + stepY;
    if (isWalkable(world, nx, ny) && !(nx === world.player.x && ny === world.player.y)) {
      enemy.x = nx;
      enemy.y = ny;
    }
    if (Math.abs(world.player.x - enemy.x) + Math.abs(world.player.y - enemy.y) === 1) {
      startEncounter(world, enemy);
      return;
    }
  }
}

function startEncounter(world, enemy) {
  const def = ENEMIES[enemy.kind] ?? { intent: 'STRIKE', intentLine: 'It bares its teeth.', intentWarn: 'It will attack next turn.' };
  world.encounter = { enemy, intent: def.intent, intentLine: def.intentLine, intentWarn: def.intentWarn };
  say(world, `A ${enemy.name} blocks your way! ${def.intentLine}`);
}

export function movePlayer(world, dx, dy) {
  if (world.over || world.encounter) return false;
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  const tile = tileAt(world, nx, ny);
  if (tile === WALL) {
    say(world, 'Solid rock. No way through.');
    return false;
  }
  const foe = enemyAt(world, nx, ny);
  if (foe) {
    startEncounter(world, foe);
    return true;
  }
  world.player.x = nx;
  world.player.y = ny;
  world.player.turns += 1;
  const region = regionAt(nx, ny);
  if (!world.player.regionsVisited.has(region.id)) {
    world.player.regionsVisited.add(region.id);
    say(world, `Region ${region.id}/9 — ${region.name}. ${region.blurb}`);
  }

  // Terrain danger, unless the right gear answers it.
  const danger = terrainDanger(world, tile);
  if (danger && !hasGear(world, danger.gear)) {
    say(world, danger.msg);
    hurtPlayer(world, danger.damage, `the ${danger.name} of the pass`);
    if (world.over) return true;
  }

  // Pick up gear lying on the tile.
  const item = itemAt(world, nx, ny);
  if (item) {
    item.taken = true;
    world.player.gear.add(item.id);
    world.map[ny][nx] = FLOOR;
    say(world, `Found: ${item.name}! ${item.hint}`);
  }

  // The quest target.
  if (world.target && !world.target.taken && nx === world.target.x && ny === world.target.y) {
    if (world.target.kind === 'beast') {
      const beast = enemyAt(world, nx, ny);
      if (beast) startEncounter(world, beast);
    } else {
      world.target.taken = true;
      world.map[ny][nx] = FLOOR;
      say(world, world.quest.done);
      changePass(world);
    }
  }

  // Walking home with the quest done wins the run.
  if (world.target && world.target.taken && region.id === 1 && world.player.x <= 4) {
    endRun(world, 'won', 'home');
    return true;
  }

  enemyTurn(world);
  return true;
}

// The beast is driven out by beating it in an encounter; its death completes the quest.
export function onEnemySlain(world, enemy) {
  world.stats.fought += 1;
  if (enemy.kind === 'beast' && world.target) {
    world.target.taken = true;
    say(world, world.quest.done);
    changePass(world);
  } else {
    say(world, `The ${enemy.name} is slain.`);
  }
}

export { hurtPlayer, endRun, say };
