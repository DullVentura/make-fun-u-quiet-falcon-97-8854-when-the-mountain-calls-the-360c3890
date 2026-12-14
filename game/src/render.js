// render.js — paints the pass as ASCII on canvas: the whole nine-region
// map at a glance on the left, and on the right the panel a player (and a
// judge) reads in three seconds — seed, region, quest, true clue, gear,
// and the telegraphed choice in the current encounter.

import { MAP_W, MAP_H, REGION_W, REGION_H, REGIONS, TILES, GEAR, ENEMIES, PALETTE } from './config.js';
import { regionAt } from './world.js';
import { intentAdvice, enemyHp } from './combat.js';
import { questStatus, outcomeText } from './quest.js';

const CELL_W = 15, CELL_H = 18, MAP_X = 10, MAP_Y = 54;
const PANEL_X = 832, PANEL_W = 438;
const REGION_TINT = ['#101a2c', '#0f1d1a', '#141426', '#1a1610', '#0e1c28',
  '#161a12', '#1c130e', '#170f24', '#101826'];

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function text(ctx, str, x, y, size, color, bold = false, align = 'left') {
  ctx.font = `${bold ? '700 ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

function wrapped(ctx, str, x, y, size, color, maxWidth, lineH, bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  for (const line of wrap(ctx, str, maxWidth)) {
    text(ctx, line, x, y, size, color, bold);
    y += lineH;
  }
  return y;
}

export function render(ctx, game) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, 1280, 720);
  drawHeader(ctx, game);
  drawMap(ctx, game);
  drawPanel(ctx, game);
  drawFooter(ctx, game);
  if (game.banner) drawBanner(ctx, game);
  if (game.over) drawOutcome(ctx, game);
}

function drawHeader(ctx, game) {
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 12, 8, 26, PALETTE.accent, true);
  text(ctx, 'an ASCII roguelike of nine regions — every ordinary encounter is a choice',
    12, 36, 13, PALETTE.dim);
  const p = game.player;
  text(ctx, `SEED ${game.seed} · TURN ${game.turn}`, 1268, 10, 15, PALETTE.ink, true, 'right');
  text(ctx, `HP ${'♥'.repeat(Math.max(0, p.hp))}${'·'.repeat(Math.max(0, p.maxHp - p.hp))} ${p.hp}/${p.maxHp}`,
    1268, 30, 15, p.hp <= 4 ? PALETTE.bad : PALETTE.good, true, 'right');
}

function drawMap(ctx, game) {
  const { world, player } = game;
  // Region tints + name plates, so the nine regions read at a glance.
  for (const region of REGIONS) {
    const rx = MAP_X + ((region.n - 1) % 3) * REGION_W * CELL_W;
    const ry = MAP_Y + Math.floor((region.n - 1) / 3) * REGION_H * CELL_H;
    ctx.fillStyle = REGION_TINT[region.n - 1];
    ctx.fillRect(rx, ry, REGION_W * CELL_W, REGION_H * CELL_H);
    ctx.strokeStyle = regionAt(player.x, player.y).n === region.n
      ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = regionAt(player.x, player.y).n === region.n ? 2 : 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, REGION_W * CELL_W - 1, REGION_H * CELL_H - 1);
  }
  // Telegraph: red tiles are where death lands next turn unless you choose.
  for (const e of world.enemies) {
    for (const t of e.intentTiles || []) {
      ctx.fillStyle = 'rgba(255,74,61,0.34)';
      ctx.fillRect(MAP_X + t.x * CELL_W, MAP_Y + t.y * CELL_H, CELL_W, CELL_H);
      ctx.strokeStyle = PALETTE.telegraph; ctx.lineWidth = 1;
      ctx.strokeRect(MAP_X + t.x * CELL_W + 0.5, MAP_Y + t.y * CELL_H + 0.5, CELL_W - 1, CELL_H - 1);
    }
  }
  // Tiles.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const ch = world.tiles[y][x];
      ctx.fillStyle = (TILES[ch] || {}).color || PALETTE.dim;
      ctx.fillText(ch, MAP_X + x * CELL_W + CELL_W / 2, MAP_Y + y * CELL_H + CELL_H / 2 + 1);
    }
  }
  // Region name plates, over the border rocks so they always read.
  for (const region of REGIONS) {
    const rx = MAP_X + ((region.n - 1) % 3) * REGION_W * CELL_W;
    const ry = MAP_Y + Math.floor((region.n - 1) / 3) * REGION_H * CELL_H;
    const label = `${region.n} ${region.name.toUpperCase()}`;
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(10,14,24,0.88)';
    ctx.fillRect(rx + 3, ry + 1, ctx.measureText(label).width + 8, 15);
    text(ctx, label, rx + 7, ry + 3, 11,
      regionAt(player.x, player.y).n === region.n ? PALETTE.accent : PALETTE.dim, true);
  }
  // Quest site marker.
  if (game.quest.phase === 'seek') {
    const q = game.quest;
    ctx.fillStyle = 'rgba(255,215,106,0.25)';
    ctx.fillRect(MAP_X + q.x * CELL_W - 2, MAP_Y + q.y * CELL_H - 2, CELL_W + 4, CELL_H + 4);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 17px ui-monospace, monospace';
    ctx.fillText(q.kind === 'beast' ? 'B' : '*',
      MAP_X + q.x * CELL_W + CELL_W / 2, MAP_Y + q.y * CELL_H + CELL_H / 2 + 1);
  }
  // Gear caches and rations.
  for (const item of world.items) {
    if (item.taken) continue;
    const gear = GEAR[item.id];
    ctx.fillStyle = gear ? gear.color : '#ffb04a';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText(gear ? gear.glyph : 'r',
      MAP_X + item.x * CELL_W + CELL_W / 2, MAP_Y + item.y * CELL_H + CELL_H / 2 + 1);
    ctx.strokeStyle = 'rgba(255,215,106,0.55)';
    ctx.strokeRect(MAP_X + item.x * CELL_W + 0.5, MAP_Y + item.y * CELL_H + 0.5, CELL_W - 1, CELL_H - 1);
  }
  // Enemies, with their intent initial floating above the glyph.
  for (const e of world.enemies) {
    if (enemyHp(e) <= 0) continue;
    const ex = MAP_X + e.x * CELL_W + CELL_W / 2, ey = MAP_Y + e.y * CELL_H + CELL_H / 2 + 1;
    ctx.fillStyle = e.fed ? '#6a7a8f' : ENEMIES[e.kind].color;
    ctx.font = '700 16px ui-monospace, monospace';
    ctx.fillText(ENEMIES[e.kind].glyph, ex, ey);
    if (e.intent) {
      ctx.fillStyle = PALETTE.telegraph;
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText('!', ex + 7, ey - 8);
    }
    if (e.blind > 0 || e.stunned > 0) {
      ctx.fillStyle = PALETTE.warn;
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText('z', ex + 7, ey - 8);
    }
  }
  // The one adventurer.
  const px = MAP_X + player.x * CELL_W + CELL_W / 2;
  const py = MAP_Y + player.y * CELL_H + CELL_H / 2 + 1;
  ctx.strokeStyle = PALETTE.player; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py - 1, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.player;
  ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillText('@', px, py);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
}

function drawPanel(ctx, game) {
  const p = game.player;
  const region = regionAt(p.x, p.y);
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL_X, MAP_Y, PANEL_W, MAP_H * CELL_H);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1;
  ctx.strokeRect(PANEL_X + 0.5, MAP_Y + 0.5, PANEL_W - 1, MAP_H * CELL_H - 1);
  let y = MAP_Y + 10;
  const x = PANEL_X + 14, w = PANEL_W - 28;
  text(ctx, `REGION ${region.n}/9 · ${region.name}`, x, y, 17, PALETTE.accent, true); y += 24;
  text(ctx, `Seed ${game.seed} · turn ${game.turn} · rations ${p.rations}`
    + `${p.anchored > 0 ? ' · ANCHORED' : ''}${game.world.changed ? ' · PASS CHANGED' : ''}`,
    x, y, 13, PALETTE.dim); y += 22;
  text(ctx, `QUEST — ${game.quest.title}`, x, y, 15, PALETTE.ink, true); y += 20;
  y = wrapped(ctx, questStatus(game), x, y, 13.5, PALETTE.good, w, 17); y += 4;
  y = wrapped(ctx, game.quest.clue, x, y, 12.5, PALETTE.dim, w, 16); y += 8;

  text(ctx, 'GEAR — found in the pass, gates the danger', x, y, 14, PALETTE.ink, true); y += 19;
  for (const [id, gear] of Object.entries(GEAR)) {
    const held = p.gear[id] !== undefined;
    const charges = held && gear.charges ? ` ×${p.gear[id]}` : '';
    const key = gear.key ? `[${gear.key}] ` : '    ';
    text(ctx, `${held ? '▣' : '▢'} ${key}${gear.name}${charges}`,
      x, y, 13, held ? gear.color : '#5a6a86', held);
    text(ctx, held ? gear.verb : `region ${gear.foundIn}`,
      x + 196, y + 1, 11.5, held ? PALETTE.dim : '#46536e');
    y += 17;
  }
  y += 6;

  // The choice box: the heart of the game, in words, every turn.
  const intents = game.world.enemies.filter((e) => e.intent && enemyHp(e) > 0)
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y))
      - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
  ctx.fillStyle = intents.length ? 'rgba(255,74,61,0.13)' : 'rgba(125,255,176,0.08)';
  const boxH = 132;
  ctx.fillRect(x - 6, y - 4, w + 12, boxH);
  ctx.strokeStyle = intents.length ? PALETTE.telegraph : PALETTE.good;
  ctx.strokeRect(x - 5.5, y - 3.5, w + 11, boxH - 1);
  text(ctx, intents.length ? '⚠ THE CHOICE — red tiles land next turn' : 'THE WAY IS QUIET — for now',
    x, y, 14, intents.length ? PALETTE.bad : PALETTE.good, true);
  y += 20;
  if (intents.length) {
    for (const e of intents.slice(0, 2)) {
      y = wrapped(ctx, intentAdvice(game, e), x, y, 12.5, PALETTE.ink, w, 16);
      y += 3;
    }
  } else {
    y = wrapped(ctx, 'Move with arrows / WASD. Bump a foe to strike; high ground ^ '
      + 'hits for 3. Fetch gear before its hazard: ice, chasm, fog and blizzard '
      + 'all bite the unprepared.', x, y, 12.5, PALETTE.dim, w, 16);
  }
  y = MAP_Y + MAP_H * CELL_H - 86;
  text(ctx, 'READ THE PASS', x, y, 13, PALETTE.ink, true); y += 18;
  text(ctx, '@ you · + gate · X home · * quest · ^ high (hit 3)', x, y, 12, PALETTE.dim); y += 16;
  text(ctx, '= ice/crampons · % chasm/rope · & fog/lantern', x, y, 12, PALETTE.dim); y += 16;
  text(ctx, '§ blizzard/cloak · w wolf LUNGE · R ram CHARGE', x, y, 12, PALETTE.dim); y += 16;
  text(ctx, 'k crow SNATCH · W wraith FREEZE · S sentinel TOLL', x, y, 12, PALETTE.dim);
}

function drawFooter(ctx, game) {
  const y = MAP_Y + MAP_H * CELL_H + 8;
  const lines = game.log.slice(-2);
  lines.forEach((line, i) => text(ctx, `› ${line}`, 12, y + i * 18, 13.5, PALETTE.ink));
  text(ctx, 'Arrows/WASD move · . wait · 1 salt · 2 flare · 3 anchor · 4 hammer · f feed · e eat · n new seed',
    12, y + 38, 12.5, PALETTE.dim);
  text(ctx, 'Art: original ASCII, drawn in code — no asset pack.',
    1268, y + 38, 12.5, PALETTE.dim, false, 'right');
}

function drawBanner(ctx, game) {
  ctx.fillStyle = 'rgba(13,18,32,0.88)';
  ctx.fillRect(120, 300, 700, 92);
  ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2;
  ctx.strokeRect(120, 300, 700, 92);
  text(ctx, game.banner.title, 470, 314, 26, PALETTE.accent, true, 'center');
  wrapped(ctx, game.banner.body, 150, 350, 14, PALETTE.ink, 640, 18);
}

function drawOutcome(ctx, game) {
  ctx.fillStyle = 'rgba(10,14,24,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(290, 150, 700, 420);
  ctx.strokeStyle = game.won ? PALETTE.good : PALETTE.bad; ctx.lineWidth = 3;
  ctx.strokeRect(290, 150, 700, 420);
  text(ctx, game.won ? 'YOU WALKED OUT OF THE PASS' : 'THE MOUNTAIN KEEPS YOU',
    640, 182, 32, game.won ? PALETTE.good : PALETTE.bad, true, 'center');
  text(ctx, game.won ? 'Quest complete. The pass closes behind you, changed.'
    : 'Death ends the run — and the run reports its outcome.',
    640, 226, 15, PALETTE.dim, false, 'center');
  let y = 268;
  for (const line of outcomeText(game)) {
    text(ctx, line, 640, y, 16, PALETTE.ink, false, 'center');
    y += 26;
  }
  y += 12;
  text(ctx, 'Press N for a new seed — a new pass, a new quest, a new true clue.',
    640, y, 15, PALETTE.accent, true, 'center');
  text(ctx, 'Credits: design, code and ASCII art original to this entry. No asset pack, no fork, no port.',
    640, y + 34, 12.5, PALETTE.dim, false, 'center');
}
