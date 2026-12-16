// combat.js — ordinary encounters with a real choice. Every enemy shows
// its intent a turn early: the tiles it will hit glow red and the panel
// names the counters (step aside, anchor, feed, lure it onto rock, spend
// salt or lantern oil). The choice, not the dice, decides how it ends.

import { ENEMIES, TILES } from './config.js';
import { tileAt, setTile, regionAt } from './world.js';
import { dist, DIRS } from './random.js';

export function enemyHp(e) {
  if (e.hp === null) e.hp = ENEMIES[e.kind].hp;
  return e.hp;
}

const occupied = (game, x, y, self) =>
  game.world.enemies.some((e) => e !== self && e.x === x && e.y === y && enemyHp(e) > 0);

function passable(game, x, y, self) {
  const t = tileAt(game.world, x, y);
  if ((TILES[t] || {}).solid || t === '%') return false;
  return !occupied(game, x, y, self);
}

// Decide and display what each enemy will do next turn. Called after every
// player action, so the red tiles on screen are always the coming truth.
export function planIntents(game) {
  const p = game.player;
  for (const e of game.world.enemies) {
    e.intent = null; e.intentTiles = [];
    if (enemyHp(e) <= 0 || e.fed || e.blind > 0 || e.stunned > 0) continue;
    const d = dist(e, p);
    if (d > 8) continue;
    const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
    const aligned = (e.x === p.x || e.y === p.y);
    if (e.kind === 'wolf' && aligned && d >= 2 && d <= 4) {
      e.intent = 'LUNGE';
      e.intentTiles = lineTiles(e, dx, dy, d);
    } else if (e.kind === 'ram' && aligned && d >= 2 && d <= 5) {
      e.intent = 'CHARGE';
      e.intentTiles = lineTiles(e, dx, dy, d + 1);
    } else if (e.kind === 'crow' && d <= 3 && p.rations > 0) {
      e.intent = 'SNATCH'; e.intentTiles = [{ x: p.x, y: p.y }];
    } else if (e.kind === 'wraith' && d <= 3) {
      e.intent = 'FREEZE';
      e.intentTiles = ringTiles(e);
    } else if (e.kind === 'sentinel' && d <= 2) {
      e.intent = 'TOLL'; e.intentTiles = ringTiles(e);
    } else if (e.kind === 'imp' && d <= 4) {
      e.intent = 'IGNITE';
      e.intentTiles = brushTiles(game, e);
    } else if (d === 1) {
      e.intent = 'BITE'; e.intentTiles = [{ x: p.x, y: p.y }];
    }
    e.intentDir = { dx, dy };
    if (dx) e.facing = dx > 0 ? 'east' : 'west';
  }
}

function lineTiles(e, dx, dy, len) {
  const tiles = [];
  for (let i = 1; i <= len; i += 1) tiles.push({ x: e.x + dx * i, y: e.y + dy * i });
  return tiles;
}

function ringTiles(e) {
  const tiles = [];
  for (const { dx, dy } of DIRS) tiles.push({ x: e.x + dx, y: e.y + dy });
  return tiles;
}

function brushTiles(game, e) {
  const tiles = [];
  for (let y = e.y - 2; y <= e.y + 2; y += 1) {
    for (let x = e.x - 2; x <= e.x + 2; x += 1) {
      if (tileAt(game.world, x, y) === '"') tiles.push({ x, y });
    }
  }
  return tiles.length ? tiles : [{ x: game.player.x, y: game.player.y }];
}

// The panel's choice line for one telegraphed intent: what happens, and
// the counters the player actually holds right now.
// The priced choice table for the panel: every counter the player holds,
// costed in HP, gear charges and position, computed from live state.
export function choiceRows(game) {
  const p = game.player;
  const intents = game.world.enemies
    .filter((e) => e.intent && enemyHp(e) > 0
      && e.intentTiles.some((t) => t.x === p.x && t.y === p.y))
    .sort((a, b) => dist(a, p) - dist(b, p));
  const rows = [];
  if (!intents.length) {
    rows.push({ key: 'MOVE', color: '#7dffb0',
      text: '0 HP if geared. A hazard without its gear bites −1 HP a turn.' });
    rows.push({ key: '^ HIGH', color: '#ffd76a',
      text: 'Strike from high ground: 3 dmg instead of 2 — position is damage.' });
    rows.push({ key: '[e] EAT', color: '#ffd76a',
      text: `+4 HP for 1 ration (${p.rations} held), but the turn still passes.` });
    rows.push({ key: '[M] MAP', color: '#93a5c4',
      text: 'Whole nine-region pass: quest *, gear caches, gates +, home X.' });
    return rows;
  }
  const dmgOf = (e) => (e.intent === 'SNATCH' ? 0 : ENEMIES[e.kind].dmg);
  const total = intents.reduce((sum, e) => sum + dmgOf(e), 0);
  const charger = intents.find((e) => e.intent === 'CHARGE' || e.intent === 'LUNGE');
  let smash = '';
  for (const c of intents.filter((e) => e.intent === 'CHARGE' || e.intent === 'LUNGE')) {
    const dx = Math.sign(p.x - c.x), dy = Math.sign(p.y - c.y);
    const end = c.intentTiles[c.intentTiles.length - 1];
    const beyond = end && tileAt(game.world, end.x + dx, end.y + dy);
    if (beyond && (TILES[beyond] || {}).solid) {
      smash = ` ${ENEMIES[c.kind].name} smashes rock: −2 HP, stunned.`;
      break;
    }
  }
  rows.push({ key: 'STEP →', color: '#7dffb0',
    text: `Off the red: 0 HP.${smash}${tileAt(game.world, p.x, p.y) === '^'
      ? ' You give up ^ (strike 3 → 2).' : ''}` });
  if (p.gear.rope) {
    const halved = intents.reduce((sum, e) => sum + Math.ceil(dmgOf(e) / 2), 0);
    rows.push({ key: '[3] ANCHOR', color: '#d8b06a',
      text: `Brace: −${halved} HP instead of −${total}, no knockback, keep your tile.` });
  }
  if (p.gear.lantern > 0) {
    rows.push({ key: '[2] FLARE', color: '#ffd76a',
      text: `−1 oil (${p.gear.lantern} → ${p.gear.lantern - 1}): every foe within 4 blind 3 turns, 0 HP.` });
  }
  const beast = intents.find((e) => e.kind === 'wolf' || e.kind === 'crow');
  const others = intents.filter((e) => e !== beast)
    .reduce((sum, e) => sum + dmgOf(e), 0);
  if (beast && p.gear.salt > 0) {
    rows.push({ key: '[1] SALT', color: '#ffffff',
      text: `−1 salt (${p.gear.salt} → ${p.gear.salt - 1}): ${ENEMIES[beast.kind].name} scatters`
        + `${others ? `, but the rest still lands −${others} HP` : ', 0 HP'}.` });
  } else if (beast && p.rations > 0) {
    rows.push({ key: '[f] FEED', color: '#ffb04a',
      text: `−1 ration (${p.rations} → ${p.rations - 1}): ${ENEMIES[beast.kind].name} eats and leaves`
        + `${others ? `, but the rest still lands −${others} HP` : ', 0 HP'}.` });
  }
  const snatch = intents.some((e) => e.intent === 'SNATCH');
  rows.push({ key: '[.] STAY', color: '#ff7a6a',
    text: `Take it: −${total} HP (HP ${p.hp} → ${Math.max(0, p.hp - total)})`
      + `${charger ? ' + knockback' : ''}${snatch ? ' + lose 1 ration' : ''}.` });
  return rows.slice(0, 5);
}

export function intentAdvice(game, e) {
  const p = game.player;
  const counters = ['step off the red'];
  if (p.gear.rope) counters.push('anchor [3]');
  if ((e.kind === 'wolf' || e.kind === 'crow') && p.rations > 0) counters.push('feed it [f]');
  if ((e.kind === 'wolf' || e.kind === 'crow') && p.gear.salt > 0) counters.push('salt [1]');
  if (p.gear.lantern > 0) counters.push('flare [2]');
  if (e.kind === 'ram') counters.push('lure it into rock');
  if (e.kind === 'sentinel' && p.gear.hammer) counters.push('hammer [4]');
  if (e.kind === 'sentinel') counters.push('strike from behind');
  return `${ENEMIES[e.kind].glyph} ${ENEMIES[e.kind].name} will ${e.intent} — `
    + `${ENEMIES[e.kind].tell}. Counter: ${counters.join(' · ')}.`;
}

// Resolve every planned intent, then let unplanned enemies move. Returns
// log lines; damage to the player goes through hurtPlayer in main.js.
export function resolveEnemies(game, hurtPlayer, log) {
  const p = game.player;
  const startX = p.x, startY = p.y; // red tiles were aimed here: all land
  game._knocked = false;
  for (const e of game.world.enemies) {
    if (enemyHp(e) <= 0) continue;
    if (e.blind > 0) e.blind -= 1;
    if (e.stunned > 0) { e.stunned -= 1; continue; }
    if (e.fed) { flee(game, e); continue; }
    const hitsPlayer = e.intentTiles.some((t) => t.x === startX && t.y === startY);
    if (e.intent && hitsPlayer) strike(game, e, hurtPlayer, log);
    else if (e.intent === 'CHARGE' || e.intent === 'LUNGE') overshoot(game, e, log);
    else if (e.intent === 'FREEZE' || e.intent === 'IGNITE') spread(game, e, log);
    else if (!e.intent) moveToward(game, e);
    e.intent = null; e.intentTiles = [];
  }
  game.world.enemies = game.world.enemies.filter((e) => enemyHp(e) > 0);
}

function strike(game, e, hurtPlayer, log) {
  const p = game.player;
  const dmg = ENEMIES[e.kind].dmg;
  if (e.intent === 'SNATCH') {
    if (p.rations > 0) { p.rations -= 1; e.fed = true; log('The crow snatches a ration and is gone!'); }
    return;
  }
  if (e.intent === 'LUNGE' || e.intent === 'CHARGE') {
    const { dx, dy } = e.intentDir || { dx: Math.sign(p.x - e.x), dy: Math.sign(p.y - e.y) };
    // Lured into rock, a charging ram stuns itself: terrain as a weapon.
    const beyond = tileAt(game.world, p.x + dx, p.y + dy);
    hurtPlayer(dmg, `the ${ENEMIES[e.kind].name}’s ${e.intent.toLowerCase()}`);
    if (p.anchored > 0) log('Anchored — the hit lands but you do not move.');
    else if (!game._knocked) { game._knocked = true; knockback(game, dx, dy, hurtPlayer, log); }
    if (e.kind === 'ram' && (TILES[beyond] || {}).solid) {
      e.stunned = 2; e.hp -= 2; log('The ram’s charge carries it into rock — stunned!');
    }
    // The charger ends on the red tile just short of where you stood.
    const short = e.intentTiles[e.intentTiles.length - 2];
    if (short && !occupied(game, short.x, short.y, e)) { e.x = short.x; e.y = short.y; }
    return;
  }
  hurtPlayer(dmg, `the ${ENEMIES[e.kind].name}`);
  if (e.intent === 'TOLL') log('The sentinel tolls; the sound goes through your teeth.');
}

// A dodged charge does not stop: the beast overshoots along its red line,
// and rock at the end of the line stuns it. Stepping aside is a weapon.
function overshoot(game, e, log) {
  const p = game.player;
  const { dx, dy } = e.intentDir || { dx: Math.sign(p.x - e.x), dy: Math.sign(p.y - e.y) };
  let tx = e.x, ty = e.y;
  for (const t of e.intentTiles) {
    if ((TILES[tileAt(game.world, t.x, t.y)] || {}).solid) break;
    if (t.x === p.x && t.y === p.y) break;
    tx = t.x; ty = t.y;
  }
  e.x = tx; e.y = ty;
  const beyond = tileAt(game.world, tx + dx, ty + dy);
  if ((TILES[beyond] || {}).solid) {
    e.stunned = 2; enemyHp(e); e.hp -= 2;
    log(`The ${ENEMIES[e.kind].name} overshoots into rock — −2 HP, stunned!`);
    if (e.hp <= 0) { p.kills += 1; log(`The ${ENEMIES[e.kind].name} falls.`); }
  } else {
    log(`The ${ENEMIES[e.kind].name} lunges past you into empty snow.`);
  }
}

function knockback(game, dx, dy, hurtPlayer, log) {
  const p = game.player;
  const nx = p.x + dx, ny = p.y + dy;
  const t = tileAt(game.world, nx, ny);
  if ((TILES[t] || {}).solid) { hurtPlayer(1, 'being slammed into rock'); log('Slammed into rock!'); return; }
  if (t === '%') { hurtPlayer(3, 'a fall into the chasm'); log('Knocked toward the chasm — you catch the edge, bleeding.'); return; }
  p.x = nx; p.y = ny;
  log(`Knocked ${dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north'}!`);
}

function spread(game, e, log) {
  if (e.intent === 'FREEZE') {
    for (const t of e.intentTiles) {
      if ('.,:~'.includes(tileAt(game.world, t.x, t.y))) setTile(game.world, t.x, t.y, '=');
    }
    log('The wraith freezes the ground around it — ice now gates that path.');
  } else {
    let burned = 0;
    for (const t of e.intentTiles) {
      if (tileAt(game.world, t.x, t.y) === '"') {
        setTile(game.world, t.x, t.y, regionAt(t.x, t.y).ground); burned += 1;
      }
    }
    if (burned) log(`The imp ignites the brush (${burned} tiles burn away).`);
  }
}

function flee(game, e) {
  const p = game.player;
  const dx = Math.sign(e.x - p.x), dy = Math.sign(e.y - p.y);
  if (passable(game, e.x + dx, e.y, e)) e.x += dx;
  else if (passable(game, e.x, e.y + dy, e)) e.y += dy;
}

function moveToward(game, e) {
  const p = game.player;
  if (dist(e, p) > 8 || dist(e, p) === 1) return;
  const steps = [
    { x: e.x + Math.sign(p.x - e.x), y: e.y },
    { x: e.x, y: e.y + Math.sign(p.y - e.y) },
  ].sort((a, b) => dist(a, p) - dist(b, p));
  for (const s of steps) {
    if (passable(game, s.x, s.y, e) && !(s.x === p.x && s.y === p.y)) {
      e.x = s.x; e.y = s.y; return;
    }
  }
}

// Bump attack. High ground hits harder; a sentinel's armour turns frontal
// blows, so position — or the bell hammer — is the answer, not patience.
export function playerStrike(game, e, log) {
  const p = game.player;
  const high = tileAt(game.world, p.x, p.y) === '^';
  let dmg = high ? 3 : 2;
  if (e.kind === 'sentinel') {
    const fromBehind = (e.facing === 'east' && p.x < e.x) || (e.facing === 'west' && p.x > e.x);
    if (!fromBehind && !p.gear.hammer) {
      log('Your blow rings off the sentinel’s bell-armour. Behind it, or the hammer [4].');
      return;
    }
    if (!fromBehind) dmg = 3;
  }
  enemyHp(e); e.hp -= dmg;
  log(`You strike the ${ENEMIES[e.kind].name} for ${dmg}${high ? ' from high ground' : ''}. `
    + (e.hp <= 0 ? 'It falls.' : `(${e.hp} HP left)`));
  if (e.hp <= 0) p.kills += 1;
}
