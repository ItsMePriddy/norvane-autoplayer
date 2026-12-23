# P2b: the hunting map is chosen by measured exp/h

## Finding
* The map was the highest EXP-tagged, else highest-level, one. Bestiary zeny trips ranked above it and ignored exp.

## Evidence
* L1, party Lv 68-70, base exp/h: Mjolnir 605k, Kunlun 383-419k, Riverbank 235-312k, Dark Forest 350-425k.
* Code: a kill's exp is cut by level gap. Near the party's top: -5% a level past 10, floor 25%. Carried member: 80/60/35/15% at 15/20/25/30. Character above: 95/85/60/35/10% at 10..35. Kill counters count one kill about 2.5 times at Lv 60-70.
* Estimate, scaled from Mjolnir alone (`lab/eng/simmap.js`): with the map's own kill rate Kunlun 379k, Riverbank 293k, Dark Forest 412k (within 6%, right order). By monster HP only: 579k, 588k, 717k (wrong order; a screen only). The old kills x exp also ranked rated maps right but overrated unrated ones.
* Statistics (`lab/eng/noise-map.js`, a model, 11% noise, estimate error 0.35, 24 h days):

| Rule | exp lost exploring/day | ends on a 10% / 20% worse map |
|---|---|---|
| chosen (near 80%, 2 windows, 1 visit/h) | 0.56% (8 min) | 21% / 6% |
| 1 window / 4 windows | 0.48% / 0.70% | 26/10 / 15/5 |
| near 70% / 90% | 0.74% / 0.41% | 16/3 / 24/9 |
| all results age every 12 h | 0.84% | 14% / 5% |
| never explore | 0 | 66% / 66% |

## Decision
* A map's figure: base exp/h of its chosen hunting mode, else the best measured. No second measuring system.
* Move only if another map, less 3% (2 min walk), is ahead by more than 11% x sqrt(1/n1 + 1/n2). Else stay.
* Unmeasured eligible map with estimate >= 80% of the best: visited for 2 windows (30 min at most), one visit an hour (none needed to measure the map stood on), 2 tries a day.
* Measured again: any setup change of the mode test (party, 5 levels, skills, gear...) or not hunted for 24 h.
* Bestiary trip, cash ok/rich: only to a map with a measured or kill-rate figure >= 90% of the best measured. Cash low: as before.
* Gear hunting picks among its own tier's maps by the same rule. Fixed hunting mode or under 3 fielded: old rule.

## Script change
`mapValue`, `estimate`, new `levelCut`, `killExp`, `mapRate`, `expGuess`, `expPick`; `bestiaryPick`, `decideRoom` (`bestExp` removed), `trackMode` (window counter `w`). Memory: `explore`, `exploreAt`, `mapTry`.

## Open questions
* Not tried on the real save; L2 speeds and 30-s windows are no evidence.
* Gear hunting stays inside its family, so a better exp map of another tier is never visited. Cost unknown.
* Daily quests are still chosen for zeny and ignore exp (up to 3 h on a weak map). The exp a daily pays is not measured.
* Kill-rate records are mixed over hunting modes; a setup change shifts exp/h, old figures of other maps run low.
