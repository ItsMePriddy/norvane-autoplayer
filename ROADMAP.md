# Roadmap

The checklist. Rules, paths and evidence levels: `AGENTS.md`. [x] done and seen working · [~] automated in part, the row says what is left out and why · [ ] open.
Goal: Lv 99, full gear, then rebirth, as fast as possible; then alts to fill the roster per activity.

## Phase 0: Workshop
- [x] Project folder, fresh clone, test tools; `eng/all.js` runs every suite
- [x] `coverage.js` also checks the 25 Guide pages and every saved setting (58 names open)
- [x] AGENTS.md, this checklist, old simulations archived, `unverified` tags
- [x] L2: the real game on a save copy, without the picture (1.2 cores each)
- [x] L1 against L2 match test: same strength (277k and 278k exp/h), mode order not proven. `docs/notes/P0-match-test.md`

## Phase 1: Full Guide audit (read-only)
- [x] A1 Hunting: primeiros-passos, cacada, offline, configuracoes, licoes
- [x] A2 Characters: status-e-builds, skills-e-rotacao, classes, consulta-skills
- [x] A3 Gear: equipamento, armario, visual, forja, cartas, consulta-itens
- [x] A4 Party and bosses: grupo, chefes, debuffs, poder
- [x] A5 Tower: torre, reliquias
- [x] A6 Progression: codex, talentos, missoes, loja-mvp
- [x] Ranked list of findings (below), every coverage name settled or assigned

## Phase 1b: Stop the leaks (small releases, one topic each)
- [x] F1 Keep a full 10-piece set together, unless it costs a damage dealer the better weapon tier (v1.18.1, L1, note F1)
- [x] F2 + F17 Boss rule from 11 real fights: safe ones first, harder ones one try an hour, retry at +3 levels, leave after 10 min (v1.18.2, note F2)
- [>] F3 (moved to Phase 7) Lv 80+ MVP for the rebirth trial: Dark Lord first (Lv 96, opens at top Lv 93, attack 1,196 against 4,000-7,800 for most others, 11.1M HP); Lady Tanee was not won on L2 (gate Lv 77), two wipes at 200k zeny each
- [x] F6 Wizard rotation always keeps one single-target spell; same spells on both, order makes no difference (v1.18.3, note F6)
- [x] F7 Enchants: bought again; one fixed-cast slot per Wizard = +15% exp on L2 (v1.18.3, note F7-F8)
- [x] F19 Spare zeny: paid Codex exp tiers before talents III and IV (was F4), rebirth fees kept from Lv 97, rebirth trial behind its own switch (v1.18.4, note F19-F5)
- [x] F8 Claim attendance every day (v1.18.3)
- [x] F5 Mercenary only when nobody heals: a tie on L2 (v1.18.4, note F19-F5)

## Phase 2: Hunting mode that re-tests itself
- [x] Re-check the other modes on a timer per map (about 4 min per 2 h; less for one far behind). Windows of the same mode differ by 11%: add up many windows, call gaps within the noise a tie
- [x] New test after a change of levels (5+), skills, build, rotation, gear, enchants, puller, healer, power up or down 10%
- [x] Old samples expire; a shortcut from other maps is confirmed on the map
- [x] Score on exp/h (zeny/h when short), minus potions and deaths
- [x] Try other pullers than the plan's tank
- [x] Read mode and puller back after setting them
- [-] Fixed map area: checked in the code, areas and their bonus are off on every normal map
- [x] Hidden tab: with page timers slowed to one a minute the script hung with a window open (L2). It now runs on a Worker clock like the game (v1.18.5)
- [x] Narrow window: party power read from the map list (the map choice waited forever), Arena opened from town (v1.18.5, both seen on L1)
- [x] Narrow window: 5 Arena fights on L1, 12-23 18:02, two minutes after the reset: 5 won, 0 lost, +5 MVP coins, +100k zeny (v1.25.3)
- [x] Panel: result, age, reason and next test per map and mode
- [x] The best measured mode leads from the first windows on; a zeny dip that refills within 20 min no longer leaves the best map (v1.20.0, both seen on L1)
- [x] 2b: the map is chosen by measured exp/h; zeny trips only where 90% of the best exp holds (v1.20.0, notes P2-modes, P2b-map-exp)
- [x] See one timed re-test on L1: 12-23 13:46 on Forgotten Temple, 2 h of hunting after the last one: Together 1.35M exp/h against Spread 1.71M (v1.25.1)

## Phase 3: Tower and relics (before Lv 70)
- [x] Decode entry, charges, support role, leaf, coins, first relics (A5)
- [x] Automate runs (team of 3, no class twice), buy and refine relics (v1.23.0; L1: first climb to record 39 in 9 min without a wipe, then collect +69 coins in 40 s; 524 coins became 17 relic pieces)
- [x] Never interrupt a hunt test, boss fight or Arena

## Phase 4: Skills, rotations, triggers
- [x] Per plan class: minimum targets. Wizards and Crusader now fire from one monster on, Hunter's build already did, Knight 1 or 2 is a tie (notes P4-wizard-rotation, P4-min-targets, P5-seat)
- [x] Boss profile: area skills also on a lone boss. Golden Thief Bug 4 of 4 in 130 s against 3 of 4 in 166 s (v1.21.0, L2; applied on L1)
- [x] Dodge, fight back, preferred target: six variants on L2, 590k to 622k, all inside the spread between rounds. Defaults stay (note P4-switches)
- [x] Debuff answers for bosses: the Priest knows Cure, so Heal clears all five; gear break has no answer in the game (notes A4, P4-switches)
- [x] NVA Wizard: the build stays, its rotation changed: +11 to +60% party exp on L2 (v1.24.0, note P4-wizard-rotation). Fixed cast enchants: +15% on L2 (note F7-F8)

## Phase 5: Party and the road to 99
- [x] Classes screened at Lv 69 (18 variants) and 99 (12 classes, then 11 whole parties x 3 rounds): the 6-slot plan holds (notes P5-seat, P5-party99; 30, 50, 85 and reborn left out with reasons)
- [x] Best party per activity: levelling, zeny, gear, MVPs, Tower, Arena (note P5-party99)
- [x] Route in hours: main six to 99 first (about 47 h from Lv 73), then alts at 15-29 h each; along the way an alt takes about 51 h and the six stand still (note P5-route)
- [x] Alt recipe: leads, five Lv 99 carriers, exp-tagged map up to about 14 levels above, one at a time in the Knight's seat (note P5-route)
- [x] Rebirth: after 99 and full gear, one at a time, Knight first, Crusader and Priest last; the switch stays the player's (notes P5-route, P7-rebirth, P8-sage-or-rebirth)
- [x] Confirm the winner on L1: it is the party that plays live, 1.4-1.5M exp/h at Lv 75 on 12-23

## Phase 6: The rest of the ranked list
- [x] Each item done or left out with a reason (notes P6-rest, F1, F19-F5; MECHANICS): gear, cards, forge, second enchant line (`unverified` set bonus types), costume recycling, Kitchen, endless talent, Codex order, Treasure Map rerolls, offline map, quests, MVP coins, Dominion (`unverified`)

## Phase 7: Roster automation and final check
- [x] Script applies the Phase 5 plan: creates, seats, benches and levels alts (v1.25.0, L2 and `simalts.js`; live only once the six are 99). Saved parties: not needed, the script seats the party itself
- [x] Rebirth automation behind its switch, off until the player turns it on (v1.22.0, L2, note P7-rebirth). Fixed on the way: the quests task could turn in a rebirth with the switch off
- [x] Final live run on v1.25.3, 12-23 14:45 to 18:08 watched: no page errors, levels 81-82 to 84-85, Forgotten Temple 1.6-1.79M exp/h, Windy Peak up to 2.04M, 5 new bosses beaten, no full wipe, 9 deaths. Coverage 0 gaps. Not seen live: the exit after a first full wipe (suite only), alts (from Lv 99), rebirth (switch off), the 18:57 Tower charge (the pane was closed)
- [x] Game 1.0.16 and 1.0.17 (12-23, seen at 19:12): ranking and account reward changes only. All 2,024 engine exports are the same, coverage 0 gaps, 19 suites with 400 checks pass, v1.25.3 runs on the new page without errors (L2)
- [x] Game 1.1.0 to 1.2.0 (12-24): skills and potions could no longer open the combat window; fixed (v1.25.4, L2 and L1)
- [x] Sage or rebirth first, with all six at 99: a new Sage takes the Hunter's seat (+13 to +17% kills/h), rebirths come later; map for the carried one from 38 new L2 runs (v1.26.1, note P8-sage-or-rebirth)
- [x] Narrow window: finished class trials and requests are turned in from the quest window (v1.26.0)
- [x] Game 1.1.0 to 1.2.2: `coverage.js` finds the window code again, 0 gaps on 1.2.0 and 1.2.2; pets and Super Novice measured and left out (v1.26.2, note P9-pets-super-novice)
- [x] Asked for by the player: pets handed out, bonuses, tamer and challenges; Super Novice as a switch, off by default; Tower relics for the Sage's and Professor's skills; a new browser keeps the Sage in the Hunter's seat; no shield forged for a two-handed weapon (v1.27.0, note P9-pets-super-novice)
- [x] Arena menu not found in a narrow window: its tab is hidden while another bottom tab is open. Wide windows lost the menu with game 1.2.1. Both fixed (v1.26.2, L2; a fight on L1 not seen yet)
- [x] Wide windows (over 900 px): skills, boss settings and potions open the combat window again, by the shortcut bar (v1.26.3, L2 at 1400, 1000 and 863 px, `simcombat.js`)
- [x] Game 1.2.3: throw maps away, open a chosen number of set boxes, open a box onto a piece in fusion. Nothing the script uses changed; coverage 0 gaps (v1.26.3)
- [x] Reborn party measured: Wizards on the area build (+32% kills, 4 to 6 rounds), the others stay; the best exp map is no longer guessed too low to be visited; plan after 99 (v1.28.0, note P10-reborn-party)
- [x] The bag empties itself of old +4 and carded gear: 200 to 103 of 210 places on the real save; full sets stay on in wide windows (v1.29.0, note P11-bag)
- [x] Boss queue no longer blocked for hours by one boss whose win was timed while the computer slept (v1.29.1, note P12-boss-queue-and-next)
- [x] Audit on the game update of 12-27 (bundle index-mikzbxcl), homunculus choice, wrong rebirth text for extra characters (v1.29.2, note P13-audit-homunculus)
- [x] v1.29.3: menu buttons are found when the game adds a count badge. With 50 of 50 Treasure Maps the script could neither change map nor run a Treasure Map ([note](docs/notes/P14-badge-buttons.md))
- [x] Talent page V: bought by the player, only the endless node is left (Phase 8)

## Phase 8: Endgame (all six at 99/70, note P15-endgame)

- [x] Zeny maps, unbeaten bosses, Arena and Tower teams measured; no new character needed
- [x] v1.29.4 Forge: weapon types outside the ten set slots count as spare, so the best weapons can become legendary and the bag empties
- [x] v1.29.5, v1.29.6 Bosses: the game's own level gate (never above 99), and a rule that lets Hydrolancer through: four new boss pages; a quick new fight goes before collecting
- [x] v1.30.0 Map and hunting mode by net zeny once every field member is at 99 and the last job level; Codex map tiers (exp only) at most 6 min of income each
- [x] v1.30.1 Endless node: 20 points in INT. A dealer's set needed no change: the Storm Wizard moved to 10 Zenith pieces by itself once its Zenith weapon was legendary (L1, 12-28)
- [x] v1.31.0 MVP coins buy the two extra Tower charges a day; Tower coins finish the skill relics, then refine (the order was already so); Arena team Paladin + High Wizard + Professor
- [x] v1.32.0 Piece boxes fill the gear Codex; dishes and potions measured, not used (`docs/notes/P16-boxes-and-food.md`)
- [x] Auto attack parties at 99/70 with potions and endgame gear: no gain over the caster party (`docs/notes/P17-auto-attack-parties.md`)
- [x] v1.32.1 Better gear leads to a new Tower climb

## Ranked findings

Gain = expected effect on reaching 99 and rebirth. "Checked" = confirmed by the orchestrator, not only by the audit.

| # | Finding | Gain | Checked | Goes to |
|---|---|---|---|---|
| F1 | "Equip best" breaks full sets: 10 of 10 gives about +16% exp and loot per wearer | high | set state on L1; formula by audit | 1b, A3 |
| F2 | Boss rule compares raw attack with 12% of tank HP, no DEF: skips six MVPs (up to about 70 coins a day) | high | rule in script line 2427 | 1b, A4 |
| F3 | No Lv 80+ MVP passes that rule, so no rebirth trial; one win is enough, collects count | high | no | 1b, A4 |
| F4 | Talents page III (750k a level, about +0.2% damage) come before better exp buys. Rebirth fees (7.71M) are only about 6.5 h of income | medium | income on L1 | 1b (F19), A6 |
| F5 | Mercenary hired beside the Priest, 33k zeny/h, about 3% of income | low-medium | rule in script `mercWants` | 1b, A4 |
| F19 | Exp is the limit, not zeny: about 275 h to Lv 99 at the present 46k exp/h per character, with 1.2M zeny/h coming in. Paid Codex exp tiers pay back 4x sooner than A6 assumed (300k/h) | high | exp and income on L1 | 1b, P0 |
| F6 | Wizard rotation loses single-target spells from about job 35 | high | `MAX_STEPS` = 5 in script | 1b, A2 |
| F7 | No costume enchant bought although the script plans them; plan overshoots (4 slots, 2 are enough) | high | none worn on L1 | 1b, A3 |
| F8 | Attendance is never claimed by the script, about 0.8M a month | medium | no code in script | 1b, A6 |
| F9 | Tower: free coins per charge ("collect"), relic damage, exp when climbing | high | no | Phase 3, A5 |
| F10 | Rebirth button never pressed; reborn builds would get the old rotations | high later | no | Phase 7, A2 |
| F11 | Boss profile missing: area spells never fire at a lone boss | high for MVPs | no | Phase 4, A2 |
| F12 | Quest zeny rises with every 100 average party power (469 now) | medium | no | Phase 6, A4 |
| F13 | Open free Codex tiers on maps up to Lv 70: +6% Codex exp for about 7k kills | medium | no | Phase 6, A6 |
| F14 | Card scoring ignores race damage for Wizards, elements, bosses | medium | no | Phase 6, A3 |
| F15 | Wardrobe slot with a build swaps the build for free | medium | no | Phase 4, A3 |
| F16 | Mode tests score kills instead of exp; modes other than the chosen one go stale | medium | script lines 1690-1830 | Phase 2, A1 |
| F17 | Lost boss retried only at +12% power, never after level-ups | medium | script line 2425 | 1b with F2, A4 |
| F18 | Spare MVP coins can become zeny (5,500 each); unreachable dailies are not swapped | low-medium | no | Phase 6, A6 |

## State of each mechanic before this project (v1.18.0)

Numbers "in the engine" below are `unverified`.

The complete list, checked against the game's code, is in MECHANICS.md. After a game update run `node coverage.js <bundle>` first.

| | Mechanic | State and next step |
|---|---|---|
| [x] | Map choice | trial > daily quest > Bestiary trip > catch-up > loot when short > gear > exp (zeny once everybody on the field is capped) |
| [x] | Hunting mode (Together / Spread / Puller) | v1.14.0: score = kills/h minus potion cost against income (weight 0.25 rich, 0.5 ok, 1 low). A mode far behind is out after 90 s, the chosen one stays measured, swaps at most every 10 min. Two clear wins skip the test elsewhere, but not where monsters hit over 35% harder. Engine, Lv 35-49 party: Spread wins on Marin Glacier (6.3k kills/h, Together 4.4k, Puller 3.8k), Ant Hell, Payon Cave, Toy Factory; on Goblins it drinks 2.2M z/h against 0.3M, so Together. Live on Marin Glacier without SP potions: Spread 9.1k, Together 6.1k, Puller 4.0k (cut after 92 s). Puller never won clearly up to Lv 60 with 1st jobs: test again after the job change |
| [~] | Party plan | v1.12.0: Crusader, Hunter, 2 Wizards, Priest, Knight; about 38% faster than the old plan at Lv 62 in the engine (table in STRATEGY.md). Next: measure the rebirth jobs before Lv 99; a Katar Assassin as a 7th character for MVPs once the six are at Lv 60 |
| [~] | Builds, skill order | v1.16.0 (game 1.0.14 custom builds): Wizards get "NVA Wizard", +9% kills/h at Lv 72 in the engine, a tie at Lv 55-63 and 82, so never a paid upgrade. Other classes keep presets: no order beat them. Fixed: the script would have paid to move a player's own custom build back to the preset, and it budgeted half the real swap price. Tested with the game's own functions, not live yet. v1.16.1 answers the class change window, which blocked everything (seen live). Next: rebirth jobs |
| [x] | Potions | HP: cheaper with a healer. SP: +75% kills in the engine, so the bank pays: saving starts under 4x the cash line and ends at 8x (v1.11.0). v1.11.1 fixed the settings window, seen working live |
| [x] | Selling, padlocks | live: 184k from the old pile, 91 drops padlocked; v1.10.2 also sells food the healing never uses (about 100k z) |
| [x] | Refining | live: all worn pieces +4, weapons +7; keeps 250 Elunium. v1.13.0 uses enriched ore from +5 on (+15% chance, a failure costs no level); not seen live yet |
| [~] | Codex (maps, gear) | paid tiers only when rich and under 2 h of measured income |
| [x] | Talents | value per zeny |
| [x] | Bestiary | live: Ant Hell paid 315k zeny in 6 min. v1.13.0: collects reached kill milestones (they never pay by themselves) and makes short trips for the 1,500-kill one, which pays level x 5,000 zeny per species. Milestones: monsters 100 / 500 / 1,500 / 4,000 / 10,000, then zeny every 10,000; minis 2 / 8 / 20 / 40 / 60 (the last gives +1 stat for the account); MVPs 1 / 5 / 15 / 30 / 50 (+1 to 2-3 stats). They count each kill once; the big kill counter counts up to 2.4. Checked against the game's own function on random saves. Open: longer trips for MVP stats |
| [~] | Forge: craft, fuse, affixes, convert, dismantle | v1.7.0-1.13.0: crafts, fusions, rerolls, MVP coins. v1.15.1: the gear Codex drives it (was almost empty): a full common set = 1% damage for that class line plus 0.5% exp and loot. Drop rule per rarity (sell, dismantle, fusion pile), fragment converter both ways, only the best wearable copy is kept, open affix offers are settled, paid Codex tiers follow the game's order. Tested 24 h of drops with the game's own forge functions; live check pending |
| [x] | Cards: socket, album, recycle | live: 4 socketed, 7 to the album, 9 recycled for 90k z. v1.9.0: useful cards into current gear, one of each other card to the album, spares recycled (10k z up to Lv 40, 20k to Lv 80, 30k bosses). A socketed card only returns when its piece is sold or dismantled |
| [x] | Mini-bosses, MVPs, boss queue | fight once, then collect. Live: six bosses beaten without a loss; first free collections seen (Eclipse, Munak: about 1 min each while the party hunts). v1.12.2: narrow windows (about 850 px) have a plain "Queue" button instead of the boss menu; before that, no boss was collected there. At most 5 per queue. MVPs not seen live yet |
| [~] | Treasure Maps | v1.10.0: run for armor fragments, a daily, or when 45 of 50 are held. v1.13.0: a full bag of maps no longer waits for catch-up to end (48 of 50 were held). Live: three runs won, the first in 141 s, +7 armor fragments and about 50k zeny of loot. A run often drops the next map, so v1.13.2 clears the pile at one run per 15 min. v1.13.1: Codex, Talents and Bestiary also open in windows under 900 px |
| [x] | Champions | left on "hunt when met": a champion pays only 1.0-1.4x a normal monster per HP, and the party goes after them anyway once 3-10 are around. Chasing at once only adds walking |
| [-] | Map Domain (Dominion) | Checked again on game 1.0.13: not worth automating. Only a real hunt MVP conquers a map (an Echo does not), and only 7 maps have one: Orc Fields (44), Orc Dungeon (52), Sphinx (79), Metaling (85), Butterfly (94), Amatsu and Glast Heim Prison (97). It shows up by itself while hunting there. Each level: monster HP and attack +10%, loot +10% (not cards), exp per kill +3.3% (the game text says exp stays; the code raises it). Cost of level n: n x (3 map materials + 150-250 essence). Engine, Orc Dungeon: Lv 55 level 1 is within noise, level 3 and up lose exp and zeny; Lv 72 second jobs lose at every level (exp -5% at 1, -37% at 10). Talents still need about 22k essence on pages II-IV. Look again only when talents are finished |
| [~] | Kitchen and food | request opens at Lv 50 (20 Meat, 20 Carrot, 5 Honey; kept in the bag, handed in by the quest task). Buying dishes is not automated on purpose: a +5 dish costs 10k z per character per dose for about +6% of that character's damage, and recipes to +5 cost 360k z. Revisit for MVP fights |
| [~] | Costume enchants, MVP coins | v1.17.0: Wizards get plain costumes and roll for shorter fixed cast. Engine, Lv 66 party on maps Lv 62-73, 8-10 runs each: one slot about +8% kills/h, three +20%, four at the maximum +23%. The 6-coin weapon affix gave +0-4%, so coins go to enchants first. A roll costs 131k z at Lv 66 and hits fixed cast 27% of the time, so about 480k z per slot. Tested with the game's own functions, not live yet |
| [ ] | MVP rooms, boxes | the MVP request opens at Lv 50 and only counts mini-boss kills made after "talk" (the quest task clicks it). The boss planner already handles MVP rooms with the same safety rules. Unknown: whether collected mini-bosses count for the request. v1.13.0 opens boxes in the bag |
| [~] | Dailies, weeklies, presence, season pass | v1.9.1: map follows open dailies (kill in map / race / element, collect); v1.10.3: fastest map; v1.10.4: the Codex leaves the items a daily is collecting. Weekly "12 dailies" pays 2.98M z + 8 gift boxes, so finish 3 a day. A swap costs 500 z x highest level: never clicked (its button looks like a claim button!). Attendance pays itself; season pass claimed since v1.10.1. All 3 dailies of the first day done live |
| [ ] | Tower, relics | from Lv 70 |
| [x] | Arena | v1.18.0, asked for by the player: 5 fights a day, 1 MVP coin and 20k z per win. Game's simulator, Lv 66: every team of three beat bots 10 of 10; Crusader + Wizard + Knight or Hunter also won 4 of 4 against player teams. Redraws for bots up to 4 times. Opening it sends the party to town for the few minutes it takes. Tested on a mock window, not live yet |
| [-] | Homunculus | Keep the Vanilmirth; no gain from switching (note P13) |
| [x] | Offline map, hunt route | offline hunting uses the last map hunted, which the script picks; best left unset. The route only rotates maps on a timer: not needed |
| [-] | Chat, donations, account, party slots over 100k | the player's call |

## Rules learned the hard way

* Party power is hidden in a narrow window. Never treat an unreadable value as 0.
* Rates are unknown for 5 min after a reload. Unknown income means: do not spend.
* Items without a price are fusion drops. The game's own "sell on drop" does not protect them.
* The game's exp counter follows one character; compare kills, not exp. All exp carries a flat ×0.05 rate.
* Test on throwaway saves for anything destructive. On a real save, only let the script play; never edit state.
* The game keeps one side when a save runs in two places. One browser at a time.

## Reading the game bundle

Download `assets/index-*.js`. The object that holds `sellAllMaterials:` maps readable names to minified functions (about 900 of them): start there.
