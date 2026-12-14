// gear.js — what found gear does. Passive pieces open hazard tiles (ice,
// chasm, curse fog, blizzard); active pieces are verbs on keys 1-4 that
// turn an ordinary encounter: scatter, blind, anchor, crack. Every verb
// costs the turn, so spending gear is itself the tactical choice.

import { GEAR, TILES } from './config.js';
import { tileAt, setTile, regionAt } from './world.js';
import { dist } from './random.js';

export function hasGear(player, id) { return Boolean(player.gear[id]); }

// Can the player step here, and what does it cost if the gear is missing?
export function stepCost(game, x, y) {
  const tile = tileAt(game.world, x, y);
  const info = TILES[tile] || {};
  if (info.solid) return { ok: false, why: `${info.name} blocks the way` };
  if (tile === '%' && !hasGear(game.player, 'rope')) {
    return { ok: false, why: 'a chasm — rope & pitons (region 4) would bridge it' };
  }
  if (info.hazard && !hasGear(game.player, info.hazard)) {
    const gearName = GEAR[info.hazard].name.toLowerCase();
    return { ok: true, hurt: 1, why: `${info.name} bites without ${gearName}` };
  }
  return { ok: true };
}

// Standing on a hazard without its gear keeps biting, once a turn.
export function hazardBite(game) {
  const { player } = game;
  const tile = tileAt(game.world, player.x, player.y);
  const info = TILES[tile] || {};
  if (info.hazard && tile !== '%' && !hasGear(player, info.hazard)) {
    return { hurt: 1, why: `${info.name} — find the ${GEAR[info.hazard].name.toLowerCase()} `
      + `(region ${GEAR[info.hazard].foundIn})` };
  }
  return null;
}

// [1] Salt pouch: wolves and crows scatter, ice melts to meltwater.
export function throwSalt(game) {
  const p = game.player;
  if (!hasGear(p, 'salt')) return 'No salt pouch. Wolf Hollow (region 3) keeps one.';
  if (p.gear.salt <= 0) return 'The salt pouch is empty.';
  p.gear.salt -= 1; p.saltSpent += 1;
  let scattered = 0, melted = 0;
  for (const e of game.world.enemies) {
    if ((e.kind === 'wolf' || e.kind === 'crow') && dist(e, p) <= 3) {
      e.fed = true; e.intent = null; e.intentTiles = []; scattered += 1;
    }
  }
  for (let y = p.y - 1; y <= p.y + 1; y += 1) {
    for (let x = p.x - 1; x <= p.x + 1; x += 1) {
      if (tileAt(game.world, x, y) === '=') { setTile(game.world, x, y, '~'); melted += 1; }
    }
  }
  return `Salt arcs white — ${scattered} beast${scattered === 1 ? '' : 's'} scatter`
    + `${melted ? `, ${melted} ice tiles melt` : ''}. (${p.gear.salt} left)`;
}

// [2] Storm lantern flare: blinds everything that hunts by sight nearby,
// and burns dry brush away to open a path (or a firebreak).
export function flareLantern(game) {
  const p = game.player;
  if (!hasGear(p, 'lantern')) return 'No storm lantern. The Frozen Tarn (region 5) keeps one.';
  if (p.gear.lantern <= 0) return 'The lantern oil is spent.';
  p.gear.lantern -= 1;
  let blinded = 0, burned = 0;
  for (const e of game.world.enemies) {
    if (dist(e, p) <= 4) { e.blind = 3; e.intent = null; e.intentTiles = []; blinded += 1; }
  }
  for (let y = p.y - 2; y <= p.y + 2; y += 1) {
    for (let x = p.x - 2; x <= p.x + 2; x += 1) {
      if (tileAt(game.world, x, y) === '"') {
        setTile(game.world, x, y, regionAt(x, y).ground); burned += 1;
      }
    }
  }
  return `The lantern flares — ${blinded} foe${blinded === 1 ? '' : 's'} blinded`
    + `${burned ? `, brush burns clear (${burned})` : ''}. (${p.gear.lantern} oil left)`;
}

// [3] Rope & pitons: anchor. Knockback cannot move you and the next hit
// is halved — the brace you choose instead of stepping aside.
export function anchorRope(game) {
  const p = game.player;
  if (!hasGear(p, 'rope')) return 'No rope. The Scree Shelf (region 4) keeps rope & pitons.';
  p.anchored = 2;
  return 'Pitons bite rock. Anchored: no knockback, next hit halved.';
}

// [4] Bell hammer: cracks a sentinel's armour (or rings the curse stone).
export function swingHammer(game) {
  const p = game.player;
  if (!hasGear(p, 'hammer')) return 'No bell hammer. The Bell Shrine (region 6) keeps one.';
  const near = game.world.enemies.find((e) => dist(e, p) === 1);
  if (near) {
    near.hp -= near.kind === 'sentinel' ? 4 : 2;
    near.stunned = 2; near.intent = null; near.intentTiles = [];
    return near.kind === 'sentinel'
      ? 'The hammer cracks the sentinel’s bell-armour — it staggers, stunned.'
      : `The hammer rings off the ${near.kind} — stunned.`;
  }
  return 'The hammer tolls at empty air. Stand beside your target.';
}

// [f] Feed a ration: a wolf or crow that eats is a fight that never happens.
export function feedRation(game) {
  const p = game.player;
  if (p.rations <= 0) return 'No rations left to offer.';
  const beast = game.world.enemies.find(
    (e) => (e.kind === 'wolf' || e.kind === 'crow') && dist(e, p) <= 2 && !e.fed);
  if (!beast) return 'Nothing hungry within reach. Wolves and crows take food.';
  p.rations -= 1; beast.fed = true; beast.intent = null; beast.intentTiles = [];
  return `You toss a ration. The ${beast.kind} eats, and forgets you. (${p.rations} left)`;
}

// [e] Eat: mend 4 HP, but the turn still passes and intents still land.
export function eatRation(game) {
  const p = game.player;
  if (p.rations <= 0) return 'No rations. Caches hide in regions 2, 4, 6 and 8.';
  if (p.hp >= p.maxHp) return 'You are unhurt; save the ration.';
  p.rations -= 1; p.eaten += 1;
  p.hp = Math.min(p.maxHp, p.hp + 4);
  return `Hot, salty, enough. +4 HP (${p.rations} rations left).`;
}
