# P10: the reborn party on its way back to 99, and the plan after it (12-26)

**Finding.** Reborn Wizards belong on the area build (`wizard_b`), not on Gravitation: +32% kills, +33% exp. Nobody else gains from another build.
The best exp map was never visited, because the script guessed it far too low.

**Evidence (L2, game 1.2.3, save copy of 12-26, six reborn at Lv 88-91, Fortress of the Ancients, Spread, 2.5 min a round).**

| Setup | Thousand kills/h by round | Mean | Exp/h |
|---|---|---|---|
| **both Wizards `wizard_b`, our spell order, Magic Power** | 76.9 71.4 64.3 77.6 | **72.5** | 7.33M |
| same without Magic Power | 71.7 69.3 68.1 73.2 64.5 57.4 | 67.4 | 6.73M |
| area spells and Gravitation mixed | 64.3 63.5 64.0 55.0 | 61.7 | 6.15M |
| today (all transcendent builds) | 62.2 51.8 50.0 54.0 59.3 56.1 | 55.6 | 5.57M |
| Paladin `crusader_b` / Professor `sage_alt`, `sage_b` | 2 rounds each | 59.4 / 55.0, 52.5 | tie |
| Lord Knight `knight_b` / High Priest `priest_b` | 2 rounds each | 51.3 / 51.3 | tie |
| Gravitation from 1 monster / Storm Gust first | 2 rounds each | 49.2 / 57.6 | no gain |
| Together / Puller | 2 rounds each | 43.8 / 44.6 | 4.5M |

Maps, today's builds, Spread, 2 rounds each, exp/h: Fortress (92) 5.5M, Butterfly (94) 4.0M with 3 deaths, Dragon's Nest 3.7M, Windy Peak 3.5M,
`novus` (90) 2.4M, `amatsu` (97) 2.1M. Net zeny/h: `novus` 47M, all others 2 to 10M.
L1, Windy Peak, by the script's own mode test: Spread 3.60M, Puller 2.58M, Together 2.45M.
L1 after the change (v1.28.0), same map and mode, 3 windows of 4 min: 4.29M (+19%), one death, two free build changes, no page errors.

**Why the map was missed.** The guess for an unvisited map took kills as 1 / monster HP. This party's kills hardly fall with HP: Fortress made
1.58x Windy Peak, the guess said 0.74x, below the 0.8x needed for a visit. With 1 / root of HP the guess is 1.05x (Dragon's Nest 1.01x, real 1.07x).

**Decision.** `wizard_b` for reborn Wizards. Map guess by the root of HP; the visit then measures the real figure, as before.

**After Lv 99 / Job 70 (proposal; nothing of it buys or rebirths by itself).**
1. Extra characters start by themselves once the six are 99 and geared (P5-route). The benched Hunter can be reborn, the player's call.
2. Talent page V, open since the tree is full: 276M zeny for its three nodes, then +1 to a chosen stat for all, up to 20 times, 100 x n essence
   (21,000 in all). The way to pay: `novus`, about 6 h at the L2 rate against 35 h on Windy Peak. The MVP card and coin nodes only help bosses.
3. Tower on to floor 100 and its relics, Zenith gear and refines: already done by the script.

**Script change (v1.28.0).** `WIZARD.bT`, a one-time change of the build name in saved plans, `wantedRotation` for a reborn Wizard on that build,
`expGuess`. Suites `simrebirth.js`, `simmap.js`; L2 at 863 and 1200 px: both Wizards change for free, no errors. Cases: `l2/c-reborn.js`.

**L1, 2026-12-26 evening.** Fortress of the Ancients 5.71M exp/h (best), Blood Garden 4.6-5.4M, Windy Peak 4.2M.
**Open questions.** `novus` zeny on L1. Stat points of the area build on a reborn Wizard: the game's own. Level 95-99: not run.
