// world.js — builds the seeded mountain pass: nine connected regions with
// rock borders and pass gates between neighbours, terrain that gear gates
// (ice, chasm, curse fog, blizzard), gear caches, wildlife and the quest
// site. Also owns the changed pass: what the mountain does on the way back.

import { MAP_W, MAP_H, REGION_W, REGION_H, REGIONS, GEAR } from './config.js';
import { makeRng, keyOf } from './random.js';

export const regionAt = (x, y) =>
  REGIONS[Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W)];

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return world.tiles[y][x];
}

export function setTile(world, x, y, ch) {
  if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) world.tiles[y][x] = ch;
}

const ENEMY_BY_TIER = [
  [],
  ['wolf', 'crow'],
  ['wolf', 'ram', 'wraith', 'crow'],
  ['ram', 'sentinel', 'imp', 'wraith', 'wolf'],
];

// Terrain flavour per region: [tile, count]. Hazards sit on the routes a
// player wants, so the gear that opens them is worth the detour to fetch.
const FLAVOUR = {
  1: [['T', 10], ['O', 3], ['^', 2]],
  2: [['T', 22], ['O', 4], ['^', 3]],
  3: [['T', 16], ['O', 6], ['"', 6]],
  4: [['O', 10], ['%', 7], ['^', 5], [':', 14]],
  5: [['=', 34], ['~', 8], ['O', 4]],
  6: [['T', 10], ['O', 5], ['^', 4], ['"', 4]],
  7: [['"', 26], ['O', 6], ['§', 8]],
  8: [['&', 30], ['T', 8], ['O', 4]],
  9: [['§', 16], ['=', 12], ['^', 6], ['O', 6]],
};

export function buildWorld(seed) {
  const rng = makeRng(`pass-${seed}`);
  const tiles = [];
  for (let y = 0; y < MAP_H; y += 1) {
    const row = [];
    for (let x = 0; x < MAP_W; x += 1) row.push(regionAt(x, y).ground);
    tiles.push(row);
  }
  const world = { seed, tiles, gates: [], items: [], enemies: [], changed: false };

  // Rock borders between regions, with one seeded gate per shared border,
  // so all nine regions connect but every crossing is a decision point.
  for (let ry = 0; ry < 3; ry += 1) {
    for (let rx = 0; rx < 3; rx += 1) {
      const x0 = rx * REGION_W, y0 = ry * REGION_H;
      for (let x = x0; x < x0 + REGION_W; x += 1) {
        if (ry > 0) tiles[y0][x] = '#';
        if (ry < 2) tiles[y0 + REGION_H - 1][x] = '#';
      }
      for (let y = y0; y < y0 + REGION_H; y += 1) {
        if (rx > 0) tiles[y][x0] = '#';
        if (rx < 2) tiles[y][x0 + REGION_W - 1] = '#';
      }
    }
  }
  const gate = (x, y, a, b) => {
    tiles[y][x] = '+';
    world.gates.push({ x, y, a, b });
  };
  for (let ry = 0; ry < 3; ry += 1) {
    for (let rx = 0; rx < 2; rx += 1) {
      const y = ry * REGION_H + rng.int(2, REGION_H - 3);
      gate((rx + 1) * REGION_W - 1, y, ry * 3 + rx + 1, ry * 3 + rx + 2);
      gate((rx + 1) * REGION_W, y, ry * 3 + rx + 1, ry * 3 + rx + 2);
    }
  }
  for (let ry = 0; ry < 2; ry += 1) {
    for (let rx = 0; rx < 3; rx += 1) {
      const x = rx * REGION_W + rng.int(2, REGION_W - 3);
      gate(x, (ry + 1) * REGION_H - 1, ry * 3 + rx + 1, (ry + 1) * 3 + rx + 1);
      gate(x, (ry + 1) * REGION_H, ry * 3 + rx + 1, (ry + 1) * 3 + rx + 1);
    }
  }

  // Scatter terrain flavour inside each region, never on gates.
  for (const region of REGIONS) {
    const x0 = ((region.n - 1) % 3) * REGION_W, y0 = Math.floor((region.n - 1) / 3) * REGION_H;
    for (const [ch, count] of FLAVOUR[region.n]) {
      for (let i = 0; i < count; i += 1) {
        const x = x0 + rng.int(1, REGION_W - 2), y = y0 + rng.int(1, REGION_H - 2);
        if (tiles[y][x] !== '+' && tiles[y][x] !== '#') tiles[y][x] = ch;
      }
    }
  }

  // The Low Gate: where the run starts and, quest done, where it ends.
  world.start = { x: 2, y: REGION_H - 3 };
  tiles[world.start.y][world.start.x] = 'X';
  clearAround(world, world.start.x, world.start.y);

  // Gear caches: one piece per region that has one, on open ground.
  for (const [id, gear] of Object.entries(GEAR)) {
    const spot = openSpot(world, rng, gear.foundIn);
    world.items.push({ id, x: spot.x, y: spot.y, taken: false });
  }
  // Rations and a spare salt scattered as small mercies.
  for (const region of [2, 4, 6, 8]) {
    const spot = openSpot(world, rng, region);
    world.items.push({ id: 'ration', x: spot.x, y: spot.y, taken: false });
  }

  // Wildlife, thicker and meaner the higher the region.
  for (const region of REGIONS) {
    const kinds = ENEMY_BY_TIER[region.tier];
    const count = region.tier === 0 ? 0 : region.tier + 1;
    for (let i = 0; i < count; i += 1) {
      const spot = openSpot(world, rng, region.n);
      world.enemies.push(makeEnemy(rng.pick(kinds), spot.x, spot.y, rng));
    }
  }
  ensureConnected(world);
  return world;
}

export function makeEnemy(kind, x, y, rng) {
  return {
    kind, x, y, hp: null, intent: null, intentTiles: [], facing: 'west',
    fed: false, blind: 0, stunned: 0, id: Math.floor((rng ? rng.next() : Math.random()) * 1e9),
  };
}

function clearAround(world, cx, cy) {
  for (let y = cy - 1; y <= cy + 1; y += 1) {
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      const t = tileAt(world, x, y);
      if (t !== '#' && t !== '+' && t !== 'X') setTile(world, x, y, regionAt(x, y).ground);
    }
  }
}

export function openSpot(world, rng, regionN) {
  const x0 = ((regionN - 1) % 3) * REGION_W, y0 = Math.floor((regionN - 1) / 3) * REGION_H;
  for (let tries = 0; tries < 200; tries += 1) {
    const x = x0 + rng.int(1, REGION_W - 2), y = y0 + rng.int(1, REGION_H - 2);
    const t = tileAt(world, x, y);
    if ('.,:~^'.includes(t) && !world.items.some((i) => i.x === x && i.y === y)) return { x, y };
  }
  return { x: x0 + 2, y: y0 + 2 };
}

// Guarantee the whole pass is walkable gate-to-gate: flood fill from the
// start over non-solid tiles and carve through whatever blocks a region.
function ensureConnected(world) {
  const solid = (x, y) => '#TO%!'.includes(tileAt(world, x, y));
  for (let pass = 0; pass < 40; pass += 1) {
    const seen = new Set([keyOf(world.start.x, world.start.y)]);
    const queue = [world.start];
    while (queue.length) {
      const { x, y } = queue.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        if (solid(nx, ny) || seen.has(keyOf(nx, ny))) continue;
        seen.add(keyOf(nx, ny)); queue.push({ x: nx, y: ny });
      }
    }
    const blockedGate = world.gates.find((g) => !seen.has(keyOf(g.x, g.y)));
    if (!blockedGate) return;
    // Carve a straight path from the start side toward the blocked gate.
    let { x, y } = world.start;
    while (x !== blockedGate.x || y !== blockedGate.y) {
      if (x !== blockedGate.x) x += Math.sign(blockedGate.x - x);
      else y += Math.sign(blockedGate.y - y);
      if (tileAt(world, x, y) !== '+') setTile(world, x, y, regionAt(x, y).ground);
    }
  }
}

export function reachable(world, from, to) {
  const seen = new Set([keyOf(from.x, from.y)]);
  const queue = [from];
  while (queue.length) {
    const { x, y } = queue.pop();
    if (x === to.x && y === to.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if ('#TO%!'.includes(tileAt(world, nx, ny)) || seen.has(keyOf(nx, ny))) continue;
      seen.add(keyOf(nx, ny)); queue.push({ x: nx, y: ny });
    }
  }
  return false;
}

// The return journey: once the quest object is taken or the deed done, the
// mountain answers. An avalanche seals a gate you came through, meltwater
// floods the low regions, fresh wolves drop into the hollow, and a scree
// shortcut shakes open. The way back is never the way in.
export function changeThePass(world, rng, playerRegion, player) {
  world.changed = true;
  const sealable = world.gates.filter((g) => g.a !== playerRegion && g.b !== playerRegion);
  const sealed = [];
  for (const g of rng.shuffle(sealable)) {
    if (sealed.length >= 2) break;
    setTile(world, g.x, g.y, '!');
    // The mountain is cruel, not impossible: never seal the last way home.
    if (player && !reachable(world, player, world.start)) { setTile(world, g.x, g.y, '+'); continue; }
    sealed.push(g);
  }
  let flooded = 0;
  for (let y = 0; y < REGION_H * 2; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      if ('.,:'.includes(tileAt(world, x, y)) && rng.chance(0.05)) {
        setTile(world, x, y, '~'); flooded += 1;
      }
    }
  }
  for (let i = 0; i < 3; i += 1) {
    const spot = openSpot(world, rng, rng.pick([2, 3, 5]));
    world.enemies.push(makeEnemy('wolf', spot.x, spot.y, rng));
  }
  // A shaken-open shortcut through one rock border.
  const bx = REGION_W - 1, by = rng.int(2, REGION_H - 3);
  setTile(world, bx, by, '+'); setTile(world, bx + 1, by, '+');
  return { sealed: sealed.length, flooded };
}
