// config.js — every constant of the pass in one place: map size, the nine
// regions, tile glyphs, gear, enemy kinds and the palette. No logic lives
// here; world.js builds from these tables and render.js paints with them.

export const MAP_W = 54;            // tiles across the whole pass
export const MAP_H = 33;            // tiles down the whole pass
export const REGION_W = 18;         // each of the nine regions is 18x11
export const REGION_H = 11;
export const VIEW_W = 1280;         // desktop canvas, fixed design size
export const VIEW_H = 720;

// The nine regions, numbered left-to-right, top-to-bottom. `tier` drives how
// dangerous the wildlife is; `ground` is the region's base tile.
export const REGIONS = [
  { n: 1, name: 'Low Gate',     tier: 0, ground: '.' },
  { n: 2, name: 'Pine Steps',   tier: 1, ground: ',' },
  { n: 3, name: 'Wolf Hollow',  tier: 1, ground: ',' },
  { n: 4, name: 'Scree Shelf',  tier: 2, ground: ':' },
  { n: 5, name: 'Frozen Tarn',  tier: 2, ground: '.' },
  { n: 6, name: 'Bell Shrine',  tier: 2, ground: ',' },
  { n: 7, name: 'Ember Brush',  tier: 3, ground: ':' },
  { n: 8, name: 'Curse Fog',    tier: 3, ground: '.' },
  { n: 9, name: 'The High Col', tier: 3, ground: '.' },
];

// Tiles. `solid` blocks movement for everyone; `hazard` names the gear that
// makes the tile safe, which is how found gear gates danger in the pass.
export const TILES = {
  '.': { name: 'snow path',   color: '#8fa3bf' },
  ',': { name: 'pine needle', color: '#5d7a5e' },
  ':': { name: 'scree',       color: '#9a8a72' },
  '#': { name: 'rock wall',   color: '#c8d2e0', solid: true },
  'T': { name: 'pine',        color: '#3f9e63', solid: true, cover: true },
  'O': { name: 'boulder',     color: '#aab6c6', solid: true, cover: true },
  '~': { name: 'meltwater',   color: '#3f8fd2' },
  '=': { name: 'ice',         color: '#bfe8ff', hazard: 'crampons' },
  '%': { name: 'chasm',       color: '#2a2438', hazard: 'rope' },
  '"': { name: 'dry brush',   color: '#d8a24a' },
  '^': { name: 'high ground', color: '#e8d9a0', high: true },
  '&': { name: 'curse fog',   color: '#b07fe8', hazard: 'lantern' },
  '§': { name: 'blizzard',    color: '#eef6ff', hazard: 'cloak' },
  '+': { name: 'pass gate',   color: '#ffd76a' },
  'X': { name: 'the Low Gate', color: '#7dffb0' },
  '!': { name: 'avalanche',   color: '#ffffff', solid: true },
};

// Gear found in the pass. Each piece opens a hazard and adds a verb (a key),
// so carrying it changes what a sensible turn looks like.
export const GEAR = {
  crampons: { glyph: 'c', name: 'Crampons',      key: null, verb: 'cross ice, no sliding',
              foundIn: 2, color: '#bfe8ff' },
  salt:     { glyph: 's', name: 'Salt pouch',    key: '1',  verb: 'scatter beasts, melt ice',
              foundIn: 3, color: '#ffffff', charges: 3 },
  rope:     { glyph: 'r', name: 'Rope & pitons', key: '3',  verb: 'bridge chasm, anchor',
              foundIn: 4, color: '#d8b06a' },
  lantern:  { glyph: 'l', name: 'Storm lantern', key: '2',  verb: 'pierce fog, flare blinds',
              foundIn: 5, color: '#ffd76a', charges: 3 },
  hammer:   { glyph: 'h', name: 'Bell hammer',   key: '4',  verb: 'crack armour, ring bells',
              foundIn: 6, color: '#e8e8f0' },
  cloak:    { glyph: 'w', name: 'Wool cloak',    key: null, verb: 'blizzard cannot bite you',
              foundIn: 7, color: '#c96a4a' },
};

// Ordinary enemies. Each has a telegraphed intent (see combat.js): the turn
// before it strikes, the tiles it will hit light up and the panel names the
// choice — step aside, brace, feed it, lure it, or spend gear on it.
export const ENEMIES = {
  wolf:     { glyph: 'w', name: 'pass wolf',   hp: 3, dmg: 2, color: '#c0c8d8',
              intent: 'LUNGE',  tell: 'crouches, eyes on your throat' },
  ram:      { glyph: 'R', name: 'crag ram',    hp: 5, dmg: 2, color: '#e0c9a0',
              intent: 'CHARGE', tell: 'paws the scree, head down' },
  crow:     { glyph: 'k', name: 'thief crow',  hp: 2, dmg: 1, color: '#7a86ff',
              intent: 'SNATCH', tell: 'circles your ration pouch' },
  wraith:   { glyph: 'W', name: 'ice wraith',  hp: 4, dmg: 2, color: '#9fe8ff',
              intent: 'FREEZE', tell: 'frost creeps from its hem' },
  sentinel: { glyph: 'S', name: 'bell sentinel', hp: 7, dmg: 3, color: '#ffd76a',
              intent: 'TOLL',   tell: 'the bell in its chest swings' },
  imp:      { glyph: 'i', name: 'ember imp',   hp: 3, dmg: 2, color: '#ff9a4a',
              intent: 'IGNITE', tell: 'sparks drip from its fingers' },
};

export const QUESTS = {
  relic: { title: 'RECOVER THE RELIC',
           goal: 'Take the Sun Relic from the high shrine, then walk back out.' },
  curse: { title: 'BREAK THE CURSE',
           goal: 'Ring the curse stone silent with the bell hammer, then return.' },
  beast: { title: 'DRIVE OUT THE BEAST',
           goal: 'Wound the col beast three times and drive it from the pass.' },
};

export const PALETTE = {
  bg: '#0d1220', panel: '#131b2e', panelEdge: '#2c3d5f',
  ink: '#e8eef8', dim: '#93a5c4', accent: '#ffd76a', good: '#7dffb0',
  bad: '#ff7a6a', warn: '#ffb04a', player: '#ffe45e', telegraph: '#ff4a3d',
};
