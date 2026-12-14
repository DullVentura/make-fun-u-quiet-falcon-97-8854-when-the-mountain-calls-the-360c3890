// quest.js — the one quest each seed sets, its true clue, and how the run
// is won or lost. The clue is carved on the waystone at the Low Gate and
// repeated in the panel; it never lies, but it speaks in regions, so the
// player still has to read the pass to follow it.

import { REGIONS, QUESTS } from './config.js';
import { makeRng } from './random.js';
import { openSpot, regionAt, setTile } from './world.js';

const RELICS = ['Sun Relic', 'First Bell', 'Widow’s Compass', 'Ember Heart'];
const BEASTS = ['col beast', 'white hart-eater', 'old bell-wolf', 'stone lynx'];

export function makeQuest(seed, world) {
  const rng = makeRng(`quest-${seed}`);
  const kind = rng.pick(['relic', 'curse', 'beast']);
  const targetRegion = kind === 'beast' ? 9 : rng.pick([8, 9, 6]);
  const spot = openSpot(world, rng, targetRegion);
  const quest = {
    kind, targetRegion, x: spot.x, y: spot.y,
    name: kind === 'relic' ? rng.pick(RELICS)
      : kind === 'beast' ? rng.pick(BEASTS) : 'curse stone',
    phase: 'seek',           // seek -> return -> done
    wounds: 0,               // beast quest: three wounds drive it out
  };
  if (kind === 'relic') setTile(world, spot.x, spot.y, '^');
  if (kind === 'curse') setTile(world, spot.x, spot.y, '&');
  quest.clue = clueText(quest);
  quest.title = QUESTS[kind].title;
  quest.goal = QUESTS[kind].goal;
  return quest;
}

// A true clue, in regions: from the Low Gate (region 1) to the target.
export function clueText(quest) {
  const from = REGIONS[0], to = REGIONS[quest.targetRegion - 1];
  const dx = ((quest.targetRegion - 1) % 3) - 0;
  const dy = Math.floor((quest.targetRegion - 1) / 3) - 0;
  const parts = [];
  if (dy > 0) parts.push(`${dy} region${dy > 1 ? 's' : ''} south`);
  if (dx > 0) parts.push(`${dx} region${dx > 1 ? 's' : ''} east`);
  const where = parts.length ? parts.join(', ') : 'here, under your feet';
  const sign = quest.kind === 'relic' ? 'bell-metal glints where it sleeps'
    : quest.kind === 'curse' ? 'the fog thickens toward its stone'
    : 'its tracks cross every gate that way';
  return `Waystone (true): “${quest.name} — ${where} of ${from.name}, in ${to.name}. ${sign}.”`;
}

// What the panel says the next step is, so the quest reads at a glance.
export function questStatus(game) {
  const q = game.quest;
  if (game.over) return game.won ? 'You walked out. The mountain keeps the rest.'
    : 'The run ended in the pass.';
  if (q.phase === 'return') {
    return q.kind === 'relic'
      ? `Carrying the ${q.name}. The pass has changed — get back to the Low Gate (X).`
      : 'It is done. The pass has changed — get back to the Low Gate (X).';
  }
  const here = regionAt(game.player.x, game.player.y).n;
  if (q.kind === 'beast') {
    return `Wound the ${q.name} ${3 - q.wounds} more time${3 - q.wounds === 1 ? '' : 's'} `
      + `(bump to strike; high ground ^ hits harder). It lairs in region ${q.targetRegion}.`;
  }
  if (q.kind === 'curse') {
    return here === q.targetRegion
      ? 'The curse stone is here. Stand beside it and ring the bell hammer [4].'
      : `Reach the curse stone in region ${q.targetRegion} (${REGIONS[q.targetRegion - 1].name}). `
        + 'You will want the storm lantern and the bell hammer.';
  }
  return here === q.targetRegion
    ? `The ${q.name} is here, marked *. Step onto it to take it.`
    : `Reach region ${q.targetRegion} (${REGIONS[q.targetRegion - 1].name}) and take the ${q.name}.`;
}

// The outcome report: death ends the run, and the run says how it went.
export function outcomeText(game) {
  const p = game.player;
  const lines = [
    `Seed ${game.seed} · ${game.turn} turns · regions visited ${p.visited.size}/9`,
    `Quest: ${game.quest.title} — ${game.won ? 'complete' : game.quest.phase === 'return' ? 'deed done, road home lost' : 'unfinished'}`,
    `Gear carried: ${Object.keys(p.gear).length ? Object.keys(p.gear).join(', ') : 'none'}`,
    `Foes felled ${p.kills} · rations eaten ${p.eaten} · salt spent ${p.saltSpent}`,
  ];
  if (!game.won) lines.unshift(`Cause: ${game.cause || 'the mountain'}.`);
  return lines;
}
