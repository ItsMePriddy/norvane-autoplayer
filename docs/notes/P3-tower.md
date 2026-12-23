# P3: Tower and relics (script, L2, game 1.0.15)

## Finding
The Tower pays coins, not exp. Climb rarely, collect every charge. Lv 70 team reaches record 29 to 39.

## Evidence (L2: copy of the save, three members set to Lv 70, one run each)
| run | team | start | record | live s | coins | exp/h (3) | deaths | zeny |
|---|---|---|---|---|---|---|---|---|
| A, never leaves | Wizard, Hunter, Priest | 1 | 29 | 726 | 71 | 255k | 11 | 2 wipe penalties, -213k from the peak |
| B, leaves at 2 down | Crusader, Wizard, Priest | 1 | 34 | 962 | 103 | 278k | 5 | none |
| S, the script | Crusader, Wizard, Priest | 21 (record 34) | 39 | 786 | - | - | - | one penalty of 109k near floor 35 |
* Collect: 58 coins in 34 s (record 34), 67 in 43 s (record 39). Hunting is 0.6 to 1.0M exp/h for the party (L1), and the bench earns nothing during a climb.
* 8 to 90 s per floor, mostly 10 to 30. Boss floors (every 5th) from 30 are where the team falls.
* S: climb started, two relic orders, collect, map task back on Drowned Grotto with zeny rising (`lab/raw/towers-S.log`).
* `party.abertos` never lists `torre` or `reliquias`: both open by level (`mt`, `Ab`). The script tests the highest level >= 70.
* at 900x600 the probe found no `onAbrir`; the script uses the town tab there, and opens the bag for the relic buttons (run N).

## Decision
* Climb (Subir): first time, then only when levels + relics/2 of the climbers rose by 6. Otherwise Collect.
* Team: healer, tank, damage (priest, crusader, wizard, knight, hunter); three needed; zeny must cover a wipe above the reserve.
* Leave: one climber standing, or any down once the 3 Leaves are used. Record and paid floors are kept.
* Never during a hunting-mode test, boss fight, Treasure Map or Arena. No other task runs during a run or a calculation.
* Relics: damage lines, class pieces (record 50) to +3, two skill pieces (80), healer lines, then refine. 9 coins kept for Leaves.

## Script change
`tower` and `relics` features (on), `towerPlan`, `towerWatch` (1 s timer), `taskTower`, `taskRelics`; rate window restarts after a run. Suite `lab/eng/simtower.js`.

## Open questions
* One run per team, so record 29 against 34 is one sample. Lv 70 was set by hand, without the extra stat points.
* A blow that drops all three at once still costs the penalty (seen once with the watcher running).
* Climbing by itself after a reload (paused run, `onRetomar`) was not run live. Relic effect on exp/h is not measured.
