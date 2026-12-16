// main.js — the turn loop that ties the pass together. One keyboard turn:
// the player acts (move, strike, spend gear, feed, eat, wait), hazards
// bite the unprepared, telegraphed intents land, then new intents are
// planned and shown. Quest deeds change the pass for the walk home.

import { GEAR } from './config.js';
import { makeRng } from './random.js';
import { buildWorld, changeThePass, regionAt, tileAt, setTile } from './world.js';
import { makeQuest } from './quest.js';
import { stepCost, hazardBite, throwSalt, flareLantern, anchorRope,
  swingHammer, feedRation, eatRation } from './gear.js';
import { planIntents, resolveEnemies, playerStrike, enemyHp } from './combat.js';
import { render } from './render.js';
import { bindKeyboard } from './input.js';
import { stageShot } from './shots.js';

export function newGame(seed) {
  const world = buildWorld(seed);
  const quest = makeQuest(seed, world);
  const game = {
    seed, world, quest, turn: 0, over: false, won: false, cause: null, view: 'zoom',
    banner: null, log: [],
    player: {
      x: world.start.x, y: world.start.y, hp: 12, maxHp: 12, rations: 2,
      gear: {}, anchored: 0, kills: 0, eaten: 0, saltSpent: 0,
      visited: new Set([1]),
    },
  };
  log(game, `Seed ${seed}. ${quest.title}. The waystone clue is true — read it, then climb.`);
  log(game, 'Fetch gear before its hazard. Red tiles are next turn’s pain: choose.');
  planIntents(game);
  return game;
}

export function log(game, line) {
  game.log.push(line);
  if (game.log.length > 40) game.log.shift();
}

export function hurtPlayer(game, dmg, cause) {
  const p = game.player;
  let dealt = dmg;
  if (p.anchored > 0 && dmg > 1) dealt = Math.ceil(dmg / 2);
  p.hp -= dealt;
  log(game, `−${dealt} HP from ${cause}. (${Math.max(0, p.hp)}/${p.maxHp})`);
  if (p.hp <= 0 && !game.over) {
    game.over = true; game.won = false; game.cause = cause;
    log(game, 'The snow takes the shape of you, then the wind takes that too.');
  }
}

function deedDone(game, what) {
  const q = game.quest;
  q.phase = 'return';
  const rng = makeRng(`changed-${game.seed}-${game.turn}`);
  const here = regionAt(game.player.x, game.player.y).n;
  const result = changeThePass(game.world, rng, here, game.player);
  game.banner = {
    title: 'THE PASS HAS CHANGED',
    body: `${what} An avalanche seals ${result.sealed} gates, meltwater floods `
      + `${result.flooded} low tiles, fresh wolves drop into the hollow — and a `
      + 'scree shortcut shakes open. The way back is not the way in. Reach X.',
  };
  log(game, 'THE PASS HAS CHANGED — avalanche, floodwater, wolves. Get back to X.');
}

function checkQuestTile(game) {
  const p = game.player, q = game.quest;
  if (q.phase === 'seek' && p.x === q.x && p.y === q.y) {
    if (q.kind === 'relic') deedDone(game, `You lift the ${q.name}; the shrine bell tolls once.`);
    if (q.kind === 'beast') log(game, `The ${q.name}’s lair. Wound it three times (bump to strike).`);
    if (q.kind === 'curse') log(game, 'The curse stone hums. Ring it silent with the hammer [4].');
  }
  if (q.phase === 'return' && tileAt(game.world, p.x, p.y) === 'X') {
    game.over = true; game.won = true;
    log(game, 'You walk out under the Low Gate. The mountain calls someone else now.');
  }
}

function pickup(game) {
  const p = game.player;
  for (const item of game.world.items) {
    if (item.taken || item.x !== p.x || item.y !== p.y) continue;
    item.taken = true;
    if (item.id === 'ration') {
      p.rations += 1;
      log(game, `Ration cache. (${p.rations} rations — f feeds a beast, e eats)`);
    } else {
      const gear = GEAR[item.id];
      p.gear[item.id] = gear.charges ?? true;
      log(game, `Found: ${gear.name} — ${gear.verb}.`);
    }
  }
}

export function takeTurn(game, action) {
  if (game.over) return;
  const p = game.player;
  game.banner = null;
  if (action.type === 'move') {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const foe = game.world.enemies.find((e) => e.x === nx && e.y === ny && enemyHp(e) > 0);
    const beastHere = game.quest.kind === 'beast' && game.quest.phase === 'seek'
      && nx === game.quest.x && ny === game.quest.y;
    if (beastHere) {
      game.quest.wounds += 1;
      log(game, `You wound the ${game.quest.name} (${game.quest.wounds}/3)! `
        + (game.quest.wounds >= 3 ? 'It breaks and flees the pass!' : 'It rears, furious.'));
      if (game.quest.wounds >= 3) deedDone(game, `The ${game.quest.name} is driven out.`);
      else hurtPlayer(game, 2, `the ${game.quest.name}’s counter-swipe`);
    } else if (foe) {
      playerStrike(game, foe, (line) => log(game, line));
    } else {
      const cost = stepCost(game, nx, ny);
      if (!cost.ok) { log(game, `Blocked: ${cost.why}.`); return; }
      p.x = nx; p.y = ny;
      if (tileAt(game.world, nx, ny) === '%' && p.gear.rope) {
        setTile(game.world, nx, ny, '+');
        log(game, 'Pitons and rope: you bridge the chasm. The bridge stays.');
      }
      if (tileAt(game.world, nx, ny) === '=' && !p.gear.crampons) {
        const sx = nx + action.dx, sy = ny + action.dy;
        if (stepCost(game, sx, sy).ok && tileAt(game.world, sx, sy) !== '%') {
          p.x = sx; p.y = sy;
          log(game, 'Ice! Without crampons you slide a tile further.');
        }
      }
    }
  } else if (action.type === 'salt') log(game, throwSalt(game));
  else if (action.type === 'flare') log(game, flareLantern(game));
  else if (action.type === 'anchor') log(game, anchorRope(game));
  else if (action.type === 'hammer') {
    const q = game.quest;
    const nearStone = q.kind === 'curse' && q.phase === 'seek'
      && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) <= 1;
    if (nearStone && p.gear.hammer) deedDone(game, 'The hammer rings the curse stone silent; the fog tears.');
    else log(game, swingHammer(game));
  } else if (action.type === 'feed') log(game, feedRation(game));
  else if (action.type === 'eat') log(game, eatRation(game));
  else if (action.type === 'wait') log(game, 'You wait, watching the red tiles.');

  game.turn += 1;
  p.visited.add(regionAt(p.x, p.y).n);
  pickup(game);
  checkQuestTile(game);
  const bite = hazardBite(game);
  if (bite && !game.over) hurtPlayer(game, bite.hurt, bite.why);
  if (!game.over) {
    resolveEnemies(game,
      (dmg, cause) => hurtPlayer(game, dmg, cause),
      (line) => log(game, line));
  }
  if (p.anchored > 0) p.anchored -= 1;
  planIntents(game);
}

// Browser boot. ?seed= picks the pass; ?shot= stages a screenshot scene
// (real game state, driven by the game's own rules) for the dossier.
const params = new URLSearchParams(location.search);
let game = newGame(params.get('seed') || '4217');
if (params.get('shot')) stageShot(game, params.get('shot'), { log, planIntents, deedDone });

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function frame() { render(ctx, game); }
frame();

bindKeyboard((action) => {
  if (action.type === 'map') {
    game.view = game.view === 'pass' ? 'zoom' : 'pass';
  } else if (action.type === 'new-seed') {
    game = newGame(String(Math.floor(Math.random() * 90000) + 1000));
  } else {
    takeTurn(game, action);
  }
  frame();
  document.getElementById('status').textContent =
    `${game.quest.title}. Region ${regionAt(game.player.x, game.player.y).n}. `
    + `HP ${game.player.hp}. ${game.log[game.log.length - 1] || ''}`;
});

// Hooks for the screenshot driver and headless self-audit.
window.__game = () => game;
window.__turn = (action) => { takeTurn(game, action); frame(); return game; };
window.__shotReady = true;
