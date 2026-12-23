# P2: hunting modes that re-test themselves

## Finding
* Only the chosen mode stayed measured (others up to 48 h old); new skills, gear, levels or puller started nothing; a hidden power number and two wins elsewhere could skip tests; kills/h was the score; a switch was logged unchecked.

## Evidence
* L1 (earlier): one 4-min window of the same mode swings about 11%.
* Statistics (`lab/eng/noise-mode.js`, 3000 days of 24 h on one map, third mode 35% worse; a model of the rule, not the game):

| Rule, noise 11% | wrong pick at 1 h / 4 h, 10% gap | 20% gap | min/day in worse modes (10% / 20%) | switches/day, equal modes |
|---|---|---|---|---|
| best figure wins | 9% / 2% | 0% / 0% | 97 / 77 | 7.9 |
| shipped (margin, early second look) | 13% / 4% | 1% / 0% | 114 / 78 | 1.2 |

* At 20% noise, shipped: 26% / 14% (10% gap), 8% / 3% (20%); 3% of days still wrong at 24 h (10%).
* About 76 min/day of the "worse" time is the re-testing itself. Keeping only the last 4 windows: 14% still wrong after a day at 20% noise, so 12.
* L3 (`lab/eng/simmode2.js`, fake clock, real functions): every rule below. All 13 suites pass.
* L2 (`lab/l2/c-mode.js`, script copy with short timers from `lab/l2/mode-copy.js`, 30-s windows): initial test then pick; 90-s timer re-tests of Spread and Puller, then back to the pick; a rotation skill switched off in the page: `rotation changed`, all three measured again; every mode and puller line appears only after the game's state showed it. One run found a re-test cutting off another's window (fixed: most overdue first; re-run clean). Its speeds are not evidence.

## Decision
* Score: fielded base exp/h; zeny short (or all maxed): net zeny/h. Minus potion cost and 0.3% per death/h (v1.25.1; was 2%).
* A window with a quest hand-in (game counters, or a tracker button the script clicked) is thrown away.
* Windows add up per map, last 12 or so. Switch only if ahead by more than 11% x sqrt(1/n1 + 1/n2); else tie. 10 min hold.
* Each other mode: one window per 2 h of hunting on that map; over 25% behind: 6 h; its last window beat the choice: 30 min.
* New setup: other party or job, any member 5 levels, 5 skill points, rotation or support slots, weapon, 3 worn pieces, refine total 5 (weapon 2), weapon % affixes 5, fixed cast 0.2 s, puller, healer, SP potion rule. Not: 4 levels, one refine, two pieces, a few points. At most one per 30 min per map (party: at once).
* No test starts during Tower, boss queue or collection, or a daily with under 15 min left. A new map starts with the mode chosen on two others, and is still measured. The other melee member gets one Puller window per setup, if Puller is not far behind.

## Script change
`setupNow`, `setupDiff`, `modeRec`, `modeScores`, `nextTest`, `modeSettle`, `armTarget`/`modeTarget`, `pullerWant`, `trackMode`, `modeWiped`, `accepted` (read back, one retry, refusal pauses that choice 15 min), `partyWants`, `taskParty`, `vModes` (Maps tab). Memory: `modesV` 3; older mode records are dropped. Unused `roomAtk` removed.

## Open questions
* Not seen on the real save: whether 2 h / 6 h fit how fast this party drifts, and the zeny noise when short (likely over 11%).
* A player turning in a trial or NPC request by hand is not counted by the game counters used; that lump would inflate one window.
* Enchants other than fixed cast, and cards, are not in the setup fingerprint.
* Whether the other puller is ever better is untested in the real game.

## v1.25.1, from 90 min on L1
* Three gear changes in 90 min each restarted the 2 h timer of the skipped modes too: a timed re-test could never come. Skipped modes now keep their timer. Party, puller, healer changes still restart everything.
* A death costs 1% of a level (`dae`), about 0.1% of an hour's exp here, already inside the measured exp. At 2% per death/h one death in a 4-min window looked like -30%, so Puller (1.19-1.25M) counted as close to Spread (1.53-1.82M) and was measured again after each gear change: about a third of the time.
* After a gear change only modes within 15% are measured again (skills, rotation, weapon: 20%). `simmode2.js`: 5 h with new gear every 35 min = 2 timed Puller windows, 14 min; old script 0.
