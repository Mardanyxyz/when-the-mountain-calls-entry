// Static data for When the Mountain Calls: the nine regions, the three quests, the gear
// that gates danger, and the ordinary enemies with their telegraphed intents.
// Nothing here is copied from any existing roguelike; all names and text are original.

// The pass is a 3x3 grid of regions. `terrain` is the floor glyph the region is built from,
// `danger` names the hazard that needs gear, `gear` the item that answers it.
export const REGIONS = [
  { id: 1, name: 'Foothill Gate', terrain: '.', blurb: 'The trailhead. Smoke from the last inn.' },
  { id: 2, name: 'Pinewood Trail', terrain: 'T', blurb: 'Pines sigh. Something was cached here.' },
  { id: 3, name: 'Goat Crags', terrain: '^', blurb: 'Loose stone. Goats watch from above.' },
  { id: 4, name: 'Stone Bridge', terrain: '=', blurb: 'An ice-slick span over the gorge.' },
  { id: 5, name: 'The Tarn', terrain: '~', blurb: 'Still black water under a cold spring.' },
  { id: 6, name: 'Wind Caves', terrain: '#', blurb: 'Dark mouths in the rock. The wind howls.' },
  { id: 7, name: 'Scree Slope', terrain: '^', blurb: 'A steep slide of broken rock.' },
  { id: 8, name: 'The Shrine', terrain: '+', blurb: 'A weathered shrine, candles long dead.' },
  { id: 9, name: 'The Summit', terrain: '.', blurb: 'The peak. The whole pass below you.' },
];

// One quest per seed. `target` is the region the true clue points to.
export const QUESTS = [
  {
    kind: 'relic',
    verb: 'RECOVER THE SUN RELIC',
    target: 5,
    targetName: 'The Tarn',
    clue: 'TRUE CLUE: the relic sleeps where the cold spring sings — beneath the Tarn’s still water.',
    decoy: 'A tattered note claims the relic waits on the Summit. The old guide’s mark says otherwise.',
    done: 'THE SUN RELIC IS YOURS — its warmth breaks the mountain’s curse. Now walk home.',
  },
  {
    kind: 'curse',
    verb: 'BREAK THE FROST CURSE',
    target: 8,
    targetName: 'The Shrine',
    clue: 'TRUE CLUE: the curse was sworn at the old shrine — break the ice-bound candle there.',
    decoy: 'A shepherd swears the curse lives in the Wind Caves. The shrine-keeper’s mark says otherwise.',
    done: 'THE CURSE BREAKS — the ice lets go of the mountain. Now walk home.',
  },
  {
    kind: 'beast',
    verb: 'DRIVE OUT THE STONE BEAST',
    target: 9,
    targetName: 'The Summit',
    clue: 'TRUE CLUE: the beast dens on the Summit, where the wind has carved its throne.',
    decoy: 'Hunters claim the beast dens in the Goat Crags. The tracker’s mark says otherwise.',
    done: 'THE BEAST IS DRIVEN OUT — it flees down the far side. Now walk home.',
  },
];

// Gear: `glyph` on the map, `answers` the danger it gates, `found` the region it waits in.
export const GEAR = [
  { id: 'cloak', name: 'Warm Cloak', glyph: 'c', answers: 'freezing water', found: 2, hint: 'The freezing Tarn bites without it.' },
  { id: 'crampons', name: 'Crampons', glyph: 'k', answers: 'ice bridge', found: 4, hint: 'The ice bridge is a skating rink without them.' },
  { id: 'lantern', name: 'Lantern', glyph: 'l', answers: 'cave dark', found: 6, hint: 'The Wind Caves are pitch dark without it.' },
  { id: 'rope', name: 'Rope', glyph: 'r', answers: 'scree climb', found: 7, hint: 'The Scree Slope cuts your hands without it.' },
];

// Ordinary enemies. `intent` is what the enemy telegraphs; the choice menu answers it.
export const ENEMIES = {
  wight: {
    name: 'Cave Wight', glyph: 'W', hp: 8,
    intent: 'STRIKE', intentLine: 'The wight raises its rusted blade.',
    intentWarn: 'It will STRIKE next turn.',
    region: 6,
  },
  goat: {
    name: 'Stone Goat', glyph: 'G', hp: 6,
    intent: 'CHARGE', intentLine: 'The goat lowers its horns and paws the stone.',
    intentWarn: 'It will CHARGE next turn.',
    region: 3,
  },
  imp: {
    name: 'Frost Imp', glyph: 'i', hp: 4,
    intent: 'HOWL', intentLine: 'The imp draws breath to howl.',
    intentWarn: 'It will HOWL next turn — and another imp will come.',
    region: 7,
  },
};

// The mountain's dangers: what hurts you when you enter unprepared, and what the gear saves.
export const DANGERS = {
  water: { glyph: '~', name: 'freezing water', damage: 2, gear: 'cloak', msg: 'The freezing water bites! (-2 HP)' },
  ice: { glyph: '=', name: 'ice bridge', damage: 1, gear: 'crampons', msg: 'You slip on the ice bridge! (-1 HP)' },
  scree: { glyph: '^', name: 'scree', damage: 1, gear: 'rope', msg: 'Loose stones cut your hands! (-1 HP)' },
};

export const CREDITS = 'All ASCII art is original, drawn for this game. No itch.io assets used. A game by Mardany for make.fun.';
