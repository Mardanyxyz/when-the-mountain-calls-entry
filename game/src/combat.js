// Combat: ordinary encounters with a telegraphed intent and a real choice.
// The enemy says what it will do next turn; the player's choice changes how it ends.
// Every choice resolves differently — damage taken, damage dealt, ground lost, an
// item spent, or a second enemy arriving — so no choice is a free move.
import { ENEMIES } from './data.js';
import { hurtPlayer, onEnemySlain, say } from './world.js';

const STRIKE_DAMAGE = 4;

/**
 * The choice menu for the current encounter. Each entry: [key, label, detail].
 * Key 3 is the enemy-specific answer to its intent; it is offered only when it can work
 * (a torch throw needs a torch left).
 */
export function encounterChoices(world) {
  const { enemy } = world.encounter;
  const choices = [
    ['1', 'Strike', `deal ${STRIKE_DAMAGE}, take the ${enemy.kind === 'goat' ? 'charge' : 'hit'} full`],
    ['2', 'Brace', 'take little, counter for 1'],
  ];
  if (enemy.kind === 'goat') {
    choices.push(['3', 'Sidestep', 'dodge the charge — it stumbles past']);
  } else {
    const torch = world.player.torches > 0 ? 'burn it back' : 'NO TORCH LEFT';
    choices.push(['3', 'Throw torch', enemy.kind === 'imp' ? `silence the howl — ${torch}` : `${torch} for 5, it flees`]);
  }
  choices.push(['4', 'Step back', 'give ground, take nothing']);
  return choices;
}

function enemyActs(world, enemy, braced) {
  if (world.over) return;
  const def = ENEMIES[enemy.kind] ?? {};
  if (enemy.kind === 'goat') {
    const damage = braced ? 1 : 4;
    say(world, `The goat charges! (-${damage} HP)`);
    hurtPlayer(world, damage, 'a stone goat’s charge');
  } else if (enemy.kind === 'imp') {
    // A howl that is not stopped brings another imp.
    const spot = freeAdjacent(world, enemy);
    if (spot) {
      world.enemies.push({ kind: 'imp', name: 'Frost Imp', glyph: 'i', hp: 4, maxHp: 4, x: spot.x, y: spot.y });
      say(world, 'The imp howls — another imp scrambles in!');
    } else {
      say(world, 'The imp howls, but nothing answers.');
    }
  } else {
    // Wight and beast strike.
    const damage = braced ? (enemy.kind === 'beast' ? 2 : 1) : (enemy.kind === 'beast' ? 4 : 3);
    say(world, `The ${enemy.name} strikes! (-${damage} HP)`);
    hurtPlayer(world, damage, `a ${enemy.name.toLowerCase()}’s blow`);
  }
  void def;
}

function freeAdjacent(world, enemy) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of dirs) {
    const x = enemy.x + dx;
    const y = enemy.y + dy;
    if (world.map[y] && world.map[y][x] !== '#' && !(x === world.player.x && y === world.player.y)
      && !world.enemies.some((e) => e.x === x && e.y === y)) return { x, y };
  }
  return null;
}

function stepAway(world, enemy, steps) {
  const dx = Math.sign(enemy.x - world.player.x) || 1;
  const dy = Math.sign(enemy.y - world.player.y) || 0;
  for (let step = 0; step < steps; step += 1) {
    const nx = enemy.x + dx;
    const ny = enemy.y + dy;
    if (world.map[ny] && world.map[ny][nx] !== '#' && !world.enemies.some((e) => e.x === nx && e.y === ny)) {
      enemy.x = nx;
      enemy.y = ny;
    } else break;
  }
}

function endEncounter(world) {
  world.encounter = null;
}

/** Resolve choice `key` ('1'..'4') for the open encounter. Returns true when handled. */
export function choose(world, key) {
  const encounter = world.encounter;
  if (!encounter || world.over) return false;
  const { enemy } = encounter;
  const player = world.player;

  if (key === '1') {
    enemy.hp -= STRIKE_DAMAGE;
    say(world, `You strike the ${enemy.name} for ${STRIKE_DAMAGE}.`);
    if (enemy.hp <= 0) {
      slay(world, enemy);
      return true;
    }
    enemyActs(world, enemy, false);
  } else if (key === '2') {
    const counter = enemy.kind === 'goat' ? 2 : 1;
    enemy.hp -= counter;
    say(world, `You brace. The blow glances off — counter ${counter}.`);
    if (enemy.hp <= 0) {
      slay(world, enemy);
      return true;
    }
    enemyActs(world, enemy, true);
  } else if (key === '3') {
    if (enemy.kind === 'goat') {
      // Sidestep the charge: no damage, the goat stumbles past and is hurt.
      enemy.hp -= 2;
      stepAway(world, enemy, 2);
      say(world, 'You sidestep — the goat thunders past and stumbles. (-2)');
      if (enemy.hp <= 0) slay(world, enemy);
      else endEncounter(world);
      return true;
    }
    if (player.torches <= 0) {
      say(world, 'No torch left! Pick another move.');
      return true;
    }
    player.torches -= 1;
    world.stats.torchesUsed += 1;
    enemy.hp -= 5;
    say(world, `You hurl a torch — it bursts against the ${enemy.name}. (-5)`);
    if (enemy.hp <= 0) {
      slay(world, enemy);
      return true;
    }
    stepAway(world, enemy, 2);
    say(world, `The burning ${enemy.name} flees.`);
    endEncounter(world);
    return true;
  } else if (key === '4') {
    // Step back: give ground, take nothing. The enemy advances one tile.
    const dx = Math.sign(player.x - enemy.x) || 1;
    const dy = Math.sign(player.y - enemy.y) || 0;
    const nx = player.x + dx;
    const ny = player.y + dy;
    if (world.map[ny] && world.map[ny][nx] !== '#' && !world.enemies.some((e) => e.x === nx && e.y === ny)) {
      player.x = nx;
      player.y = ny;
      player.turns += 1;
      say(world, 'You give ground.');
    } else {
      say(world, 'No room to step back!');
      return true;
    }
    const stepX = Math.sign(player.x - enemy.x);
    const stepY = Math.sign(player.y - enemy.y);
    const ex = enemy.x + (Math.abs(stepX) >= Math.abs(stepY) ? stepX : 0);
    const ey = enemy.y + (Math.abs(stepX) < Math.abs(stepY) ? stepY : 0);
    if (world.map[ey] && world.map[ey][ex] !== '#' && !(ex === player.x && ey === player.y)) {
      enemy.x = ex;
      enemy.y = ey;
    }
    endEncounter(world);
    return true;
  } else {
    return false;
  }

  if (world.over) return true;
  if (world.encounter) endEncounter(world);
  return true;
}

function slay(world, enemy) {
  world.enemies = world.enemies.filter((e) => e !== enemy);
  onEnemySlain(world, enemy);
  endEncounter(world);
}
