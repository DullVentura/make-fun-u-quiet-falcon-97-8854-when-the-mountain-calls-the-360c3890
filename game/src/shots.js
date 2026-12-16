// shots.js — stages the four dossier screenshots as real game states:
// the cover encounter (a choice in red), the quest and its true clue,
// the changed pass on the way home, and the run's reported outcome.
// Nothing is drawn here; render.js paints whatever state this sets up.

import { REGION_W, REGION_H } from './config.js';
import { makeEnemy, regionAt, setTile, tileAt } from './world.js';
import { makeRng } from './random.js';

function regionOrigin(n) {
  return { x: ((n - 1) % 3) * REGION_W, y: Math.floor((n - 1) / 3) * REGION_H };
}

function clearArea(game, cx, cy, ground = '.') {
  for (let y = cy - 3; y <= cy + 3; y += 1) {
    for (let x = cx - 5; x <= cx + 5; x += 1) {
      if (tileAt(game.world, x, y) !== '#' && tileAt(game.world, x, y) !== '+') {
        setTile(game.world, x, y, ground);
      }
    }
  }
}

function place(game, kind, x, y) {
  const e = makeEnemy(kind, x, y, makeRng(`shot-${kind}-${x}-${y}`));
  game.world.enemies.push(e);
  return e;
}

export function stageShot(game, shot, hooks) {
  const p = game.player;
  if (shot === 'start') {
    // Region 1: @ at the Low Gate, whole pass, quest + true clue.
    game.turn = 0; game.view = 'pass';
    return;
  }
  if (shot === 'cover') {
    // Mid-pass, region 5: a wolf about to lunge and a ram about to charge,
    // gear in hand — the ordinary encounter the whole game is about.
    const o = regionOrigin(5);
    const cx = o.x + 8, cy = o.y + 5;
    clearArea(game, cx, cy, '.');
    setTile(game.world, cx, cy, '^');
    for (let i = 1; i <= 4; i += 1) setTile(game.world, cx + i, cy, '=');
    setTile(game.world, cx - 2, cy + 2, 'O'); setTile(game.world, cx + 3, cy - 2, 'T');
    setTile(game.world, cx, cy + 2, 'O'); // rock the ram smashes into if you step aside
    setTile(game.world, cx - 4, cy - 1, '"'); setTile(game.world, cx - 3, cy - 1, '"');
    p.x = cx; p.y = cy; p.hp = 9; p.rations = 2;
    p.gear = { crampons: true, salt: 2, rope: true, lantern: 3 };
    p.visited = new Set([1, 2, 3, 4, 5]);
    game.turn = 47;
    game.world.enemies = game.world.enemies.filter(
      (e) => regionAt(e.x, e.y).n !== 5);
    for (const item of game.world.items) {
      if (regionAt(item.x, item.y).n === 5) item.taken = true; // lantern already carried
    }
    setTile(game.world, cx - 5, cy - 2, 'T'); setTile(game.world, cx + 5, cy + 2, 'T');
    setTile(game.world, cx - 4, cy + 3, '"'); setTile(game.world, cx + 4, cy - 3, '=');
    setTile(game.world, cx + 6, cy, '='); setTile(game.world, cx - 6, cy - 1, '~');
    place(game, 'wolf', cx + 3, cy);
    place(game, 'ram', cx, cy - 4);
    place(game, 'crow', cx - 4, cy + 1);
    hooks.log(game, 'Wolf crouches east, ram paws north — two red choices at once.');
    hooks.planIntents(game);
    return;
  }
  if (shot === 'return') {
    // Quest deed done in region 8: banner up, pass changed, walking home.
    const o = regionOrigin(8);
    p.gear = { crampons: true, salt: 1, rope: true, lantern: 2, hammer: true, cloak: true };
    p.hp = 7; p.rations = 1; p.visited = new Set([1, 2, 4, 5, 6, 8]);
    game.turn = 132;
    p.x = o.x + 6; p.y = o.y + 5;
    clearArea(game, p.x, p.y, '.');
    setTile(game.world, p.x + 2, p.y + 2, '&'); setTile(game.world, p.x + 3, p.y + 2, '&');
    setTile(game.world, p.x - 3, p.y - 2, '&'); setTile(game.world, p.x + 5, p.y - 3, 'T');
    hooks.deedDone(game, game.quest.kind === 'relic'
      ? `You lift the ${game.quest.name}; the shrine bell tolls once.`
      : 'The deed is done; the mountain answers.');
    game.world.enemies = game.world.enemies.filter(
      (e) => regionAt(e.x, e.y).n !== 8);
    place(game, 'wolf', p.x + 3, p.y);       // fresh wolf, LUNGE priced in panel
    place(game, 'wraith', p.x - 4, p.y - 3); // scenery: fog country is awake
    hooks.planIntents(game);
    return;
  }
  if (shot === 'end') {
    // Death ends the run, and the outcome is reported in full.
    p.gear = { crampons: true, salt: 0, rope: true, lantern: 1 };
    p.hp = 0; p.rations = 0; p.kills = 5; p.eaten = 2; p.saltSpent = 3;
    p.visited = new Set([1, 2, 3, 4, 5, 6, 7]);
    game.turn = 158;
    game.over = true; game.won = false; game.view = 'pass';
    game.cause = 'a crag ram’s charge, unanchored, above the chasm';
    game.quest.phase = 'return';
  }
}
