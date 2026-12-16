// render.js — paints the pass as ASCII on canvas, legible at a glance.
// Default view zooms the region you stand in (big glyphs, named foes, red
// telegraph tiles with their damage); M flips to the whole nine-region
// pass. The right panel is the three-second read: seed, region, quest,
// true clue, gear, and the priced choice — every counter with its cost.

import { MAP_W, MAP_H, REGION_W, REGION_H, REGIONS, TILES, GEAR, ENEMIES, PALETTE } from './config.js';
import { regionAt } from './world.js';
import { choiceRows, enemyHp } from './combat.js';
import { questStatus, outcomeText } from './quest.js';

const MAP_X = 10, MAP_Y = 54, MAP_W_PX = 800, MAP_H_PX = 536;
const PANEL_X = 822, PANEL_W = 448;
const REGION_TINT = ['#101a2c', '#0f1d1a', '#141426', '#1a1610', '#0e1c28',
  '#161a12', '#1c130e', '#170f24', '#101826'];
const SHORT = ['LOW GATE', 'PINE', 'WOLF', 'SCREE', 'TARN', 'BELL', 'EMBER', 'FOG', 'HIGH COL'];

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

function pill(ctx, label, cx, y, color) {
  ctx.font = '700 12px ui-monospace, monospace';
  const w = ctx.measureText(label).width + 12;
  const x = Math.max(MAP_X + 2, Math.min(cx - w / 2, MAP_X + MAP_W_PX - w - 2));
  ctx.fillStyle = 'rgba(8,12,22,0.92)';
  ctx.fillRect(x, y, w, 18);
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 17);
  text(ctx, label, x + w / 2, y + 3, 12, color, true, 'center');
}

export function render(ctx, game) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, 1280, 720);
  drawHeader(ctx, game);
  if (game.view === 'pass') drawPass(ctx, game);
  else drawZoom(ctx, game);
  drawPanel(ctx, game);
  drawFooter(ctx, game);
  if (game.banner && !game.over) drawBanner(ctx, game);
  if (game.over) drawOutcome(ctx, game);
}

function drawHeader(ctx, game) {
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 12, 6, 27, PALETTE.accent, true);
  text(ctx, 'ASCII roguelike · nine regions · every ordinary encounter is a priced choice',
    12, 35, 13.5, PALETTE.dim);
  const p = game.player;
  text(ctx, `SEED ${game.seed} · TURN ${game.turn}`, 1268, 8, 16, PALETTE.ink, true, 'right');
  text(ctx, `HP ${'♥'.repeat(Math.max(0, p.hp))}${'·'.repeat(Math.max(0, p.maxHp - p.hp))} ${p.hp}/${p.maxHp}`,
    1268, 29, 16, p.hp <= 4 ? PALETTE.bad : PALETTE.good, true, 'right');
}

// Zoom: the region you stand in, glyphs big enough to read when shrunk.
function drawZoom(ctx, game) {
  const { world, player } = game;
  const region = regionAt(player.x, player.y);
  const ox = ((region.n - 1) % 3) * REGION_W;
  const oy = Math.floor((region.n - 1) / 3) * REGION_H;
  const cw = 44, ch = 44;
  const gx = MAP_X + 4, gy = MAP_Y;
  ctx.fillStyle = REGION_TINT[region.n - 1];
  ctx.fillRect(MAP_X, MAP_Y, MAP_W_PX, REGION_H * ch);
  ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X + 1, MAP_Y + 1, MAP_W_PX - 2, REGION_H * ch - 2);
  for (const e of world.enemies) {
    if (enemyHp(e) <= 0) continue;
    for (const t of e.intentTiles || []) {
      if (t.x < ox || t.x >= ox + REGION_W || t.y < oy || t.y >= oy + REGION_H) continue;
      const px = gx + (t.x - ox) * cw, py = gy + (t.y - oy) * ch;
      ctx.fillStyle = 'rgba(255,60,45,0.42)';
      ctx.fillRect(px, py, cw, ch);
      ctx.strokeStyle = PALETTE.telegraph; ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, cw - 2, ch - 2);
      text(ctx, `−${ENEMIES[e.kind].dmg}`, px + cw - 3, py + 2, 12, '#ffd9d4', true, 'right');
    }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = 0; y < REGION_H; y += 1) {
    for (let x = 0; x < REGION_W; x += 1) {
      const chTile = world.tiles[oy + y][ox + x];
      const info = TILES[chTile] || {};
      const px = gx + x * cw + cw / 2, py = gy + y * ch + ch / 2 + 1;
      if (info.hazard) {
        ctx.fillStyle = 'rgba(255,176,74,0.13)';
        ctx.fillRect(gx + x * cw + 3, gy + y * ch + 3, cw - 6, ch - 6);
      }
      const ground = '.,:~'.includes(chTile);
      ctx.font = `700 ${ground ? 20 : 30}px ui-monospace, monospace`;
      ctx.fillStyle = ground ? '#7286a3' : (info.color || PALETTE.dim);
      ctx.fillText(chTile, px, py);
    }
  }
  if (game.quest.phase === 'seek' && regionAt(game.quest.x, game.quest.y).n === region.n) {
    const px = gx + (game.quest.x - ox) * cw, py = gy + (game.quest.y - oy) * ch;
    ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, cw - 4, ch - 4);
    ctx.fillStyle = PALETTE.accent; ctx.font = '700 32px ui-monospace, monospace';
    ctx.fillText(game.quest.kind === 'beast' ? 'B' : '*', px + cw / 2, py + ch / 2 + 1);
    pill(ctx, `* ${game.quest.name.toUpperCase()}`, px + cw / 2, py - 20, PALETTE.accent);
  }
  for (const item of world.items) {
    if (item.taken || regionAt(item.x, item.y).n !== region.n) continue;
    const gear = GEAR[item.id];
    const px = gx + (item.x - ox) * cw, py = gy + (item.y - oy) * ch;
    ctx.strokeStyle = 'rgba(255,215,106,0.8)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, cw - 6, ch - 6);
    ctx.fillStyle = gear ? gear.color : '#ffb04a';
    ctx.font = '700 28px ui-monospace, monospace';
    ctx.fillText(gear ? gear.glyph : 'r', px + cw / 2, py + ch / 2 + 1);
    pill(ctx, gear ? gear.name.toUpperCase() : 'RATION', px + cw / 2, py + ch - 2, PALETTE.accent);
  }
  for (const e of world.enemies) {
    if (enemyHp(e) <= 0 || regionAt(e.x, e.y).n !== region.n) continue;
    const px = gx + (e.x - ox) * cw + cw / 2, py = gy + (e.y - oy) * ch + ch / 2;
    ctx.fillStyle = e.fed ? '#6a7a8f' : ENEMIES[e.kind].color;
    ctx.font = '700 34px ui-monospace, monospace';
    ctx.fillText(ENEMIES[e.kind].glyph, px, py + 1);
    const label = e.intent
      ? `${ENEMIES[e.kind].glyph} ${ENEMIES[e.kind].name.split(' ').pop().toUpperCase()} ${e.intent} −${ENEMIES[e.kind].dmg} HP`
      : `${ENEMIES[e.kind].glyph} ${ENEMIES[e.kind].name.toUpperCase()} ${enemyHp(e)} HP`;
    pill(ctx, label, px, py - ch / 2 - 16, e.intent ? PALETTE.bad : PALETTE.dim);
  }
  const px = gx + (player.x - ox) * cw + cw / 2;
  const py = gy + (player.y - oy) * ch + ch / 2;
  ctx.fillStyle = 'rgba(255,228,94,0.22)';
  ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.player; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.player; ctx.font = '700 36px ui-monospace, monospace';
  ctx.fillText('@', px, py + 1);
  pill(ctx, `YOU @ · HP ${player.hp}`, px, py + 22, PALETTE.player);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(8,12,22,0.9)';
  ctx.fillRect(MAP_X + 6, MAP_Y + 4, 430, 22);
  text(ctx, `REGION ${region.n}/9 · ${region.name.toUpperCase()} — zoom · [M] whole pass`,
    MAP_X + 12, MAP_Y + 8, 14, PALETTE.accent, true);
  drawRegionStrip(ctx, game, MAP_Y + REGION_H * ch + 6);
}

function drawRegionStrip(ctx, game, y) {
  const here = regionAt(game.player.x, game.player.y).n;
  const bw = MAP_W_PX / 9;
  for (const region of REGIONS) {
    const x = MAP_X + (region.n - 1) * bw;
    ctx.fillStyle = region.n === here ? 'rgba(255,215,106,0.20)' : REGION_TINT[region.n - 1];
    ctx.fillRect(x + 1, y, bw - 2, 46);
    ctx.strokeStyle = region.n === here ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = region.n === here ? 2 : 1;
    ctx.strokeRect(x + 1.5, y + 0.5, bw - 3, 45);
    text(ctx, `${region.n} ${SHORT[region.n - 1]}`, x + bw / 2, y + 4, 11.5,
      region.n === here ? PALETTE.accent : PALETTE.dim, true, 'center');
    const mark = region.n === here ? '@ YOU'
      : (game.quest.phase === 'seek' && region.n === game.quest.targetRegion) ? '* QUEST'
      : region.n === 1 ? 'X HOME'
      : game.player.visited.has(region.n) ? '✓ seen' : '·';
    text(ctx, mark, x + bw / 2, y + 24, 11.5,
      region.n === here ? PALETTE.player : PALETTE.good, true, 'center');
  }
}

function drawPass(ctx, game) {
  const { world, player } = game;
  const cw = 14, ch = 16;
  const gx = MAP_X + 22, gy = MAP_Y;
  for (const region of REGIONS) {
    const rx = gx + ((region.n - 1) % 3) * REGION_W * cw;
    const ry = gy + Math.floor((region.n - 1) / 3) * REGION_H * ch;
    ctx.fillStyle = REGION_TINT[region.n - 1];
    ctx.fillRect(rx, ry, REGION_W * cw, REGION_H * ch);
    const here = regionAt(player.x, player.y).n === region.n;
    ctx.strokeStyle = here ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = here ? 2 : 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, REGION_W * cw - 1, REGION_H * ch - 1);
  }
  for (const e of world.enemies) {
    for (const t of e.intentTiles || []) {
      ctx.fillStyle = 'rgba(255,60,45,0.45)';
      ctx.fillRect(gx + t.x * cw, gy + t.y * ch, cw, ch);
    }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const chTile = world.tiles[y][x];
      const ground = '.,:~'.includes(chTile);
      ctx.font = `700 ${ground ? 11 : 14}px ui-monospace, monospace`;
      ctx.fillStyle = ground ? '#46586e' : ((TILES[chTile] || {}).color || PALETTE.dim);
      ctx.fillText(chTile, gx + x * cw + cw / 2, gy + y * ch + ch / 2 + 1);
    }
  }
  for (const region of REGIONS) {
    const rx = gx + ((region.n - 1) % 3) * REGION_W * cw;
    const ry = gy + Math.floor((region.n - 1) / 3) * REGION_H * ch;
    const label = `${region.n} ${region.name.toUpperCase()}`;
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(8,12,22,0.9)';
    ctx.fillRect(rx + 3, ry + 2, ctx.measureText(label).width + 10, 17);
    text(ctx, label, rx + 8, ry + 4, 12,
      regionAt(player.x, player.y).n === region.n ? PALETTE.accent : PALETTE.ink, true);
  }
  if (game.quest.phase === 'seek') {
    const q = game.quest;
    ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2;
    ctx.strokeRect(gx + q.x * cw - 2, gy + q.y * ch - 2, cw + 4, ch + 4);
    ctx.fillStyle = PALETTE.accent; ctx.font = '700 17px ui-monospace, monospace';
    ctx.fillText(q.kind === 'beast' ? 'B' : '*', gx + q.x * cw + cw / 2, gy + q.y * ch + ch / 2 + 1);
  }
  for (const item of world.items) {
    if (item.taken) continue;
    const gear = GEAR[item.id];
    ctx.fillStyle = gear ? gear.color : '#ffb04a';
    ctx.font = '700 14px ui-monospace, monospace';
    ctx.fillText(gear ? gear.glyph : 'r', gx + item.x * cw + cw / 2, gy + item.y * ch + ch / 2 + 1);
    ctx.strokeStyle = 'rgba(255,215,106,0.7)';
    ctx.strokeRect(gx + item.x * cw + 0.5, gy + item.y * ch + 0.5, cw - 1, ch - 1);
  }
  for (const e of world.enemies) {
    if (enemyHp(e) <= 0) continue;
    ctx.fillStyle = e.fed ? '#6a7a8f' : ENEMIES[e.kind].color;
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText(ENEMIES[e.kind].glyph, gx + e.x * cw + cw / 2, gy + e.y * ch + ch / 2 + 1);
  }
  const px = gx + player.x * cw + cw / 2, py = gy + player.y * ch + ch / 2;
  ctx.strokeStyle = PALETTE.player; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.player; ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillText('@', px, py + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  text(ctx, 'WHOLE PASS — nine connected regions · [M] zoom region',
    MAP_X + 10, MAP_Y + MAP_H * ch + 4, 13.5, PALETTE.accent, true);
}

function drawPanel(ctx, game) {
  const p = game.player;
  const region = regionAt(p.x, p.y);
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL_X, MAP_Y, PANEL_W, MAP_H_PX);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1;
  ctx.strokeRect(PANEL_X + 0.5, MAP_Y + 0.5, PANEL_W - 1, MAP_H_PX - 1);
  let y = MAP_Y + 9;
  const x = PANEL_X + 14, w = PANEL_W - 28;
  text(ctx, `REGION ${region.n}/9 · ${region.name}`, x, y, 18, PALETTE.accent, true); y += 24;
  text(ctx, `Seed ${game.seed} · turn ${game.turn} · rations ${p.rations}`
    + `${p.anchored > 0 ? ' · ANCHORED' : ''}${game.world.changed ? ' · PASS CHANGED' : ''}`,
    x, y, 13, PALETTE.dim); y += 21;
  text(ctx, `QUEST — ${game.quest.title}`, x, y, 15.5, PALETTE.ink, true); y += 20;
  y = wrapped(ctx, questStatus(game), x, y, 13.5, PALETTE.good, w, 17); y += 3;
  y = wrapped(ctx, game.quest.clue, x, y, 12.5, PALETTE.dim, w, 16); y += 8;
  text(ctx, 'GEAR — found in the pass, gates the danger', x, y, 14, PALETTE.ink, true); y += 19;
  for (const [id, gear] of Object.entries(GEAR)) {
    const held = p.gear[id] !== undefined;
    const charges = held && gear.charges ? ` ×${p.gear[id]}` : '';
    const key = gear.key ? `[${gear.key}] ` : '    ';
    text(ctx, `${held ? '▣' : '▢'} ${key}${gear.name}${charges}`,
      x, y, 13, held ? gear.color : '#5a6a86', held);
    text(ctx, held ? gear.verb : `fetch in region ${gear.foundIn}`,
      x + 196, y + 1, 11.5, held ? PALETTE.dim : '#7a8aa8');
    y += 16;
  }
  y += 5;
  const rows = choiceRows(game);
  const intents = game.world.enemies.filter((e) => e.intent && enemyHp(e) > 0 && e.intentTiles.some((t) => t.x === p.x && t.y === p.y));
  const boxY = y - 4;
  const boxH = MAP_Y + MAP_H_PX - 70 - boxY;
  ctx.fillStyle = intents.length ? 'rgba(255,74,61,0.13)' : 'rgba(125,255,176,0.08)';
  ctx.fillRect(x - 6, boxY, w + 12, boxH);
  ctx.strokeStyle = intents.length ? PALETTE.telegraph : PALETTE.good;
  ctx.strokeRect(x - 5.5, boxY + 0.5, w + 11, boxH - 1);
  text(ctx, intents.length ? '⚠ THE CHOICE — red lands next turn, priced'
    : 'THE WAY IS QUIET — priced anyway',
    x, y, 14.5, intents.length ? PALETTE.bad : PALETTE.good, true);
  y += 19;
  for (const row of rows) {
    text(ctx, row.key, x, y, 13, row.color, true);
    y = wrapped(ctx, row.text, x + 88, y, 12.5, PALETTE.ink, w - 88, 14.5);
    y += 2;
  }
  y = MAP_Y + MAP_H_PX - 66;
  text(ctx, 'READ THE PASS', x, y, 13, PALETTE.ink, true); y += 18;
  text(ctx, '@ you · + gate · X home · * quest · ^ high (strike 3)', x, y, 12, PALETTE.dim); y += 16;
  text(ctx, '= ice · % chasm · & fog · § blizzard — gear gates each', x, y, 12, PALETTE.dim); y += 16;
  text(ctx, 'w LUNGE · R CHARGE · k SNATCH · W FREEZE · S TOLL · i IGNITE', x, y, 12, PALETTE.dim);
}

function drawFooter(ctx, game) {
  const y = MAP_Y + MAP_H_PX + 8;
  game.log.slice(-2).forEach((line, i) =>
    text(ctx, `› ${line}`, 12, y + i * 19, 14, PALETTE.ink));
  text(ctx, 'Arrows/WASD move · . wait · 1 salt · 2 flare · 3 anchor · 4 hammer · f feed · e eat · m map · n new seed',
    12, y + 42, 12.5, PALETTE.dim);
  text(ctx, 'Art: original ASCII, drawn in code — no asset pack.',
    1268, y + 42, 12.5, PALETTE.dim, false, 'right');
  text(ctx, 'Route: 1 Low Gate → 9 High Col for the quest, then back through the changed pass to X.',
    12, y + 62, 12.5, PALETTE.dim);
}

function drawBanner(ctx, game) {
  ctx.fillStyle = '#0a0e18';
  ctx.fillRect(MAP_X, MAP_Y, MAP_W_PX, 82);
  ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X + 1, MAP_Y + 1, MAP_W_PX - 2, 80);
  text(ctx, game.banner.title, MAP_X + MAP_W_PX / 2, MAP_Y + 7, 24, PALETTE.accent, true, 'center');
  ctx.font = '13.5px ui-monospace, monospace';
  const lines = wrap(ctx, game.banner.body, MAP_W_PX - 60);
  lines.slice(0, 2).forEach((line, i) =>
    text(ctx, line, MAP_X + MAP_W_PX / 2, MAP_Y + 40 + i * 18, 13.5, PALETTE.ink, false, 'center'));
}

function drawOutcome(ctx, game) {
  ctx.fillStyle = 'rgba(10,14,24,0.84)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(230, 150, 820, 390);
  ctx.strokeStyle = game.won ? PALETTE.good : PALETTE.bad; ctx.lineWidth = 3;
  ctx.strokeRect(230, 150, 820, 390);
  text(ctx, game.won ? 'YOU WALKED OUT OF THE PASS' : 'THE MOUNTAIN KEEPS YOU',
    640, 172, 34, game.won ? PALETTE.good : PALETTE.bad, true, 'center');
  text(ctx, game.won ? 'Quest complete. The pass closes behind you, changed.'
    : 'Death ends the run — and the run reports its outcome.',
    640, 218, 15, PALETTE.dim, false, 'center');
  let y = 256;
  for (const line of outcomeText(game)) {
    y = wrapped(ctx, line, 640 - 360, y, 16.5, PALETTE.ink, 720, 22);
    y += 8;
  }
  y += 10;
  text(ctx, 'Press N for a new seed — a new pass, a new quest, a new true clue.',
    640, y, 16, PALETTE.accent, true, 'center');
  text(ctx, 'Credits: design, code and ASCII art original to this entry. No asset pack, no fork, no port.',
    640, y + 38, 13, PALETTE.dim, false, 'center');
}
