// Render: the whole screen is one text grid (132 x 28) painted into a <pre>.
// Map on the left, a HUD panel on the right naming the seed, the region, the quest,
// the true clue and the gear; the encounter's intent and choices; the run's end.
import { MAP_W, MAP_H, regionAt, tileAt, inDark } from './world.js';
import { REGIONS, GEAR, CREDITS } from './data.js';
import { encounterChoices } from './combat.js';

export const COLS = 132;
export const ROWS = 28;
const MAP_X0 = 1;
const MAP_Y0 = 3;
const PANEL_X0 = 87;
const PANEL_W = COLS - PANEL_X0 - 1;

function blankGrid() {
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) {
    const row = [];
    for (let x = 0; x < COLS; x += 1) row.push({ ch: ' ', cls: '' });
    grid.push(row);
  }
  return grid;
}

function put(grid, x, y, text, cls = '') {
  if (y < 0 || y >= ROWS) return;
  for (let i = 0; i < text.length; i += 1) {
    const cx = x + i;
    if (cx < 0 || cx >= COLS) break;
    grid[y][cx] = { ch: text[i], cls };
  }
}

function hline(grid, x0, x1, y, ch = '─') {
  for (let x = x0; x <= x1; x += 1) put(grid, x, y, ch, 'dim');
}

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line.length > 0) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

function tileClass(ch) {
  switch (ch) {
    case '#': return 'wall';
    case 'D': return 'gate';
    case '~': return 'water';
    case '=': return 'ice';
    case '^': return 'scree';
    case 'T': return 'tree';
    case ',': return 'snow';
    case '+': return 'shrine';
    case '*': return 'relic';
    case 'c': case 'k': case 'l': case 'r': return 'gear';
    case 'W': case 'G': case 'i': case 'B': return 'foe';
    case '@': return 'you';
    default: return '';
  }
}

function drawMap(grid, world) {
  // Box around the map.
  put(grid, 0, 2, '┌' + '─'.repeat(84) + '┐', 'dim');
  put(grid, 0, 24, '└' + '─'.repeat(84) + '┘', 'dim');
  for (let y = 3; y <= 23; y += 1) {
    put(grid, 0, y, '│', 'dim');
    put(grid, 85, y, '│', 'dim');
  }
  const dark = inDark(world);
  const px = world.player.x;
  const py = world.player.y;
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      let ch = tileAt(world, x, y);
      let cls = tileClass(ch);
      const foe = world.enemies.find((e) => e.x === x && e.y === y);
      if (foe) { ch = foe.glyph; cls = 'foe'; }
      const item = world.items.find((i) => !i.taken && i.x === x && i.y === y);
      if (item) { ch = item.glyph; cls = 'gear'; }
      if (world.target && !world.target.taken && world.target.kind !== 'beast' && x === world.target.x && y === world.target.y) {
        ch = '*'; cls = 'relic';
      }
      if (x === px && y === py) { ch = '@'; cls = 'you'; }
      if (dark) {
        const dist = Math.abs(x - px) + Math.abs(y - py);
        if (dist > 4 && !(x === px && y === py)) { ch = ' '; cls = ''; }
      }
      put(grid, MAP_X0 + x, MAP_Y0 + y, ch, cls);
    }
  }
  // Region labels along the top of the map, one per region column; the corners stay.
  put(grid, 2, 2, ' 1 FOOTHILL GATE      2 PINEWOOD TRAIL     3 GOAT CRAGS ', 'dim');
  put(grid, 0, 2, '┌', 'dim');
  put(grid, 85, 2, '┐', 'dim');
}

function drawPanel(grid, world) {
  const x = PANEL_X0;
  const w = PANEL_W;
  let y = 2;
  const region = regionAt(world.player.x, world.player.y);
  const quest = world.quest;
  put(grid, x, y, `SEED   ${world.seedText}`, 'head'); y += 1;
  put(grid, x, y, `REGION ${region.id}/9 — ${region.name.toUpperCase()}`, 'head'); y += 1;
  hline(grid, x, x + w - 1, y); y += 1;
  put(grid, x, y, 'QUEST', 'label');
  for (const line of wrap(quest.verb, w - 7)) { put(grid, x + 7, y, line, 'quest'); y += 1; }
  put(grid, x, y, 'CLUE', 'label');
  const clueLines = wrap(quest.clue, w - 7);
  for (const line of clueLines) { put(grid, x + 7, y, line, 'clue'); y += 1; }
  put(grid, x, y, 'DECOY', 'label');
  for (const line of wrap(quest.decoy, w - 7)) { put(grid, x + 7, y, line, 'decoy'); y += 1; }
  hline(grid, x, x + w - 1, y); y += 1;
  put(grid, x, y, 'GEAR', 'label');
  for (const gear of GEAR) {
    const mark = world.player.gear.has(gear.id) ? '[x]' : '[ ]';
    put(grid, x + 7, y, `${mark} ${gear.name}`, world.player.gear.has(gear.id) ? 'have' : 'dim');
    y += 1;
  }
  put(grid, x + 7, y, `Torch x${world.player.torches}`, 'have'); y += 1;
  const hp = world.player.hp;
  put(grid, x, y, `HP     ${hp}/${world.player.maxHp}   TURNS ${world.player.turns}`, hp <= 6 ? 'hurt' : 'head'); y += 1;
  if (inDark(world)) {
    put(grid, x, y, 'DARK — you need the Lantern.', 'hurt'); y += 1;
  }
  if (world.changed) {
    hline(grid, x, x + w - 1, y); y += 1;
    put(grid, x, y, 'THE PASS HAS CHANGED', 'changed'); y += 1;
    for (const line of world.changedList) {
      for (const wrapped of wrap('· ' + line, w)) { put(grid, x, y, wrapped, 'changed'); y += 1; }
    }
  }
  if (world.encounter) {
    const enemy = world.encounter.enemy;
    hline(grid, x, x + w - 1, y); y += 1;
    put(grid, x, y, `! ENCOUNTER — ${enemy.name.toUpperCase()} ${enemy.glyph}  HP ${enemy.hp}/${enemy.maxHp}`, 'foe'); y += 1;
    for (const line of wrap(world.encounter.intentLine, w)) { put(grid, x, y, line, ''); y += 1; }
    for (const line of wrap(world.encounter.intentWarn, w)) { put(grid, x, y, line, 'hurt'); y += 1; }
    for (const [key, label, detail] of encounterChoices(world)) {
      for (const line of wrap(`[${key}] ${label} — ${detail}`, w)) {
        put(grid, x, y, line, 'choice');
        y += 1;
      }
    }
  }
  if (y <= 23) {
    put(grid, x, 23, 'All ASCII art is original.', 'dim');
  }
}

function drawLog(grid, world) {
  const lines = world.log.slice(-2);
  put(grid, 0, 25, 'LOG', 'label');
  lines.forEach((line, i) => put(grid, 5, 25 + i, line.slice(0, COLS - 6), ''));
  put(grid, 0, 27, 'Arrows/WASD move · 1-4 choose in an encounter · R new seed', 'dim');
  const credits = 'All ASCII art is original — no itch.io assets used.';
  put(grid, COLS - credits.length, 27, credits, 'dim');
  void lines;
}

function drawHeader(grid, world) {
  put(grid, 0, 0, 'WHEN THE MOUNTAIN CALLS', 'title');
  put(grid, 0, 1, '─'.repeat(COLS), 'dim');
  const right = `SEED ${world.seedText} · REGION ${regionAt(world.player.x, world.player.y).id}/9`;
  put(grid, COLS - right.length, 0, right, 'dim');
}

function drawEnd(grid, world) {
  const over = world.over;
  const title = over.kind === 'won' ? 'YOU MADE IT HOME' : 'YOU DIED';
  const cls = over.kind === 'won' ? 'changed' : 'hurt';
  put(grid, 0, 0, 'WHEN THE MOUNTAIN CALLS', 'title');
  put(grid, 0, 1, '─'.repeat(COLS), 'dim');
  const art = over.kind === 'won'
    ? ['        /\\        ', '       /  \\  ___  ', '      / /\\ \\/   \\ ', '     /_/  \\_\\___/  ']
    : ['        /\\        ', '       /  \\       ', '      / /\\ \\      ', '     /_/  \\_\\     '];
  let y = 4;
  for (const line of art) { put(grid, 56, y, line, 'dim'); y += 1; }
  put(grid, 52, y + 1, title, cls);
  y += 3;
  const cause = over.kind === 'won'
    ? 'The mountain lets you go. The quest is done.'
    : `Cause of death: ${over.cause}.`;
  put(grid, 40, y, cause, ''); y += 2;
  const outcome = over.kind === 'won'
    ? 'OUTCOME: quest complete — the relic is home, the pass is changed, the run is won.'
    : `OUTCOME: quest ${over.questDone ? 'complete — but you never made it home' : 'failed — the mountain keeps its secret'}.`;
  for (const line of wrap(outcome, 72)) { put(grid, 30, y, line, 'quest'); y += 1; }
  y += 1;
  put(grid, 30, y, `Turns ${over.turns} · Regions visited ${over.regions}/9 · Gear found ${over.gear}/4 · Foes slain ${over.fought}`, 'head'); y += 2;
  put(grid, 30, y, 'Press R to try a new seed.', 'dim'); y += 2;
  put(grid, 30, y, CREDITS, 'dim');
}

function drawTitle(grid, world) {
  put(grid, 0, 0, 'WHEN THE MOUNTAIN CALLS', 'title');
  put(grid, 0, 1, '─'.repeat(COLS), 'dim');
  const lines = [
    '                /\\                 ',
    '               /  \\    /\\          ',
    '              / /\\ \\  /  \\   /\\    ',
    '             /_/  \\_\\/ /\\ \\ /  \\   ',
    '                    \\/_/  \\/    \\  ',
    '  AN ASCII ROGUELIKE — ONE PASS, ONE QUEST, ONE WAY HOME',
    '',
    `  SEED ${world.seedText} — QUEST: ${world.quest.verb}`,
    `  ${world.quest.clue}`,
    '',
    '  Cross nine regions of the pass. Gear gates danger: cloak the cold,',
    '  crampons the ice, a lantern the dark, rope the scree. Every foe',
    '  telegraphs its next move — answer with a real choice.',
    '  Death ends the run. The pass is changed on the way back.',
    '',
    '  Press any key to begin. Arrows / WASD to move, 1-4 in encounters.',
  ];
  let y = 4;
  for (const line of lines) { put(grid, 34, y, line, line.startsWith('  AN ASCII') ? 'head' : ''); y += 1; }
  put(grid, 34, 26, CREDITS, 'dim');
}

export function renderScreen(world, screen) {
  const grid = blankGrid();
  if (screen === 'title') drawTitle(grid, world);
  else if (screen === 'dead' || screen === 'won') drawEnd(grid, world);
  else {
    drawHeader(grid, world);
    drawMap(grid, world);
    // Vertical divider between map and panel.
    for (let y = 2; y <= 24; y += 1) put(grid, 86, y, '│', 'dim');
    drawPanel(grid, world);
    drawLog(grid, world);
  }
  // Serialize: group runs of the same class into spans.
  let html = '';
  for (let y = 0; y < ROWS; y += 1) {
    let row = '';
    let run = '';
    let runCls = null;
    const flush = () => {
      if (run.length > 0) {
        const escaped = run.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        row += runCls ? `<span class="${runCls}">${escaped}</span>` : escaped;
        run = '';
      }
    };
    for (let x = 0; x < COLS; x += 1) {
      const cell = grid[y][x];
      if (cell.cls !== runCls) { flush(); runCls = cell.cls; }
      run += cell.ch;
    }
    flush();
    html += row + '\n';
  }
  return html;
}

export { REGIONS };
