# P4: preferred target, fight back, dodge, debuffs

**Finding.** None of the switches changes anything worth a setting.

**Evidence (L2, live party of 12-23, Drowned Grotto, Spread, party exp/h in thousands, 2 rounds of 3 min, no deaths).**

| Setting (everyone but the Priest) | Rounds | Mean |
|---|---|---|
| Wizards on the puller's target | 624 620 | 622 |
| no dodge | 579 630 | 605 |
| weakest first | 658 541 | 600 |
| default (nearest, fight back, dodge) | 535 651 | 593 |
| strongest first | 583 597 | 590 |
| no fight back | 600 580 | 590 |

The gap between the best and worst mean (32k) is smaller than the gap between two rounds of one setting (up to 117k).

**Decision.** Defaults stay. Boss copies keep the player's own switches.

**Debuffs.** Read in the game code (note A4): Cure is a passive that lets every Heal clear paralysis, silence, blind, slow and
bleed. The Priest's build learns it. Gear break (-30%, 25 s) has no answer in the game. Monsters on maps from Lv 55 on inflict none.

**Script change.** None.
