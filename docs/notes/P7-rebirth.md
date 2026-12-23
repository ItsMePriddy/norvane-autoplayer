# P7 Rebirth automation (feat/rebirth; switch `rebirth`, default off)
## Finding
* The rebirth is the trial's turn-in (`nQ` -> `oQ`). One press rebirths EVERY member with a finished trial that the
  zeny pays for (`floor(zeny / 1,285,000)`), the pressed one first.
* v1.21.0 bug: the quests task clicks every `.missao-no-canto-botao`, including the Valkyrie card's "turn in", so a
  finished rebirth trial would be turned in with the switch off (code read; tested in L3, not reproduced on L2).
* Trial (`t7`, `Gn.renascimento`): one MVP Lv 80+ kill after it starts. Fights, collects (`z0e` adds `mobKills`) and the
  queue's trial-only fight (`onLutarPelaProva`: no loot, no cooldown) all count.
* Reset: level, job, skills, stats, build; job `novice`, line stored in `linhagemDoRenascido`. Zeny, bag, gear stay;
  only job-restricted pieces come off (`Fv`, not level). Reborn members change job without trials (`t7` refuses them).
## Evidence
* L2 (`lab/l2/reb.js`, copy of the save): switch on: pressed, Lv 1, novice build, Archer again at Job 10, catch-up
  maps, own gear re-equipped. Switch off: nothing pressed. Reborn Archer at Job 50: Hunter, `sniper`, rotation kept.
* L2, all six at 99/50 (current gear, level-up points spent): script started the trial, chose Lady Tanee, won in 139 s,
  pressed, the party went on. Tank HP 24,631, about 28k DPS.
* Rule at those numbers (estimate, boss skills not modelled; hit or MATK as % of tank HP / fight s): Lady Tanee 12/99,
  Baphomet 10/296, Dark Lord 3/388, Leak 12/162, Stormy Knight 13/152, Drake 12/372 and others pass; Boitata,
  White Lady, Hydrolancer do not. At 93-98 not run.
## Decision
One rebirth at a time; next when every field member and the reborn one are within `catchUpGap` and it has its second
class. Tank and healer after all others. Trial fight: easiest first, risk up to 35% (usual 21%), only with 5x the wipe
fee in zeny, a lost one again after 4 h.
## Script change
`rebirthNext`, `taskRebirth`, `trialDone`, `climbing`; trial picks in `bossPlan`; turn-in guard in `taskQuests`; reborn
second class keeps its build's rotation; no climbing puller; set pieces of a reborn member's line are not sold.
L3: `lab/eng/simrebirth.js`.
## Open questions
* Climbing speed of a reborn member (hours to be back within 15 levels): not measured.
* Do `lord_knight` / `paladin` basic-attack builds beat the skill rotations? Not measured.
* A reload during the Valkyrie's dialog drops the finished trial without rebirth (nothing paid); it starts over.
* While climbing, the party still fights bosses with the Lv 1 member along.
