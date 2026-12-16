# make-fun-u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/DullVentura/make-fun-u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/DullVentura/make-fun-u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — a seeded ASCII roguelike of nine connected
regions. One `@` adventurer, keyboard turns, one quest per seed (recover a
relic, break a curse, or drive out a beast) with a true waystone clue.
Gear found in the pass gates the danger: crampons for ice, rope for chasms,
a storm lantern for curse fog, a wool cloak for blizzard, salt and a bell
hammer as verbs. Every ordinary enemy telegraphs its intent a turn early —
red tiles stamped with their damage, and a panel that prices every counter
in HP and gear charges — step aside (a dodged charge overshoots into rock),
anchor and halve it, flare, salt, feed, or take the hit. The view zooms the
region you stand in; `m` flips to the whole nine-region pass. Finish the quest
and the pass changes (avalanche, floodwater, fresh wolves, a shaken-open
shortcut) for the walk home. Death ends the run, and the run reports its
outcome.

Art: original ASCII glyphs drawn in code — no asset pack, no fork, no port.

## Run it

```sh
node serve.ts
# open http://localhost:8080  (?seed=2026 picks a pass, n rolls a new one)
```

Keys: arrows/WASD move or bump-strike · `.` wait · `1` salt · `2` lantern
flare · `3` anchor · `4` bell hammer · `f` feed a beast · `e` eat · `m` map/zoom · `n` new seed.

Source layout: `game/src/config.js` (tables), `random.js` (seeded dice),
`world.js` (nine regions + the changed pass), `quest.js` (quest + true
clue + outcome), `gear.js` (hazard gating + gear verbs), `combat.js`
(telegraphed intents + counters), `render.js` (ASCII map + panel),
`input.js` (keyboard turns), `shots.js` (dossier scenes), `main.js`
(turn loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
