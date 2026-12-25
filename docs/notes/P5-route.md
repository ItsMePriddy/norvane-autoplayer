# P5: route to endgame, alts, rebirth order

**Finding.** Main six to Lv 99 and geared first, then alts one at a time. The player's theory holds.

**Exp share (game code).** Six in the field: a kill is worth 1.25 x its exp. Even split: 21% each. Leader: 81% for the leader, 9% each for
the rest. A Lv 99 member still takes its share, which is lost. So beside 99s the lowest must lead, and more carriers help only by speed.

**Route in hours.** Exp: 14.3M per character to 99, 17.3M reborn. Live on 12-23: party Lv 73-75, 1.38-1.53M/h on Forgotten Temple.

| Route | Six at 99 | Each alt |
|---|---|---|
| **six first, then alts** | about 47 h from Lv 73 at the present rate | 15 h (live rate) to 29 h (L2, gear of Lv 66) |
| alt carried along the way | stands still: 12-23k/h each instead of 100k+ | about 51 h at 250-300k/h |

**Which map for a carried alt (L2, five Lv 99 carriers, alt leads, alt's exp/h in thousands, 2 rounds, no deaths).**

| Alt | Best | Others |
|---|---|---|
| Lv 10 | Mandragora Field (15) 505 | Smokie (26) 465, Marin (37) 377 |
| Lv 35 | Marin Glacier (37) 486 | Steel Hive (48) 402, Drowned Grotto (61) 266 |
| Lv 50 | Drowned Grotto (61) 658 | Steel Hive 347, Mjolnir (67) 306 |
| Lv 75 | Forgotten Temple (73) 484 | Lv 92 map 284, Lv 85 map 166 |

Exp-tagged maps win, up to about 14 levels above the alt. The carriers' gear was that of Lv 66, so the last row is a lower bound.

**Recipe (script, v1.25.0).** Starts when all six are 99 (and reborn, if that switch is on) and their gear has stayed complete for 30 min.
One alt at a time in the last plan seat (Knight), it leads until 99, map from `carryPace`. First the furthest existing extra character,
then missing ones of `ALTS` are created. Gear comes from the shared bag as for any newcomer. Checks: `simalts.js`; L2: `l2/alts.js`.

**Rebirth (switch off, the player decides).** After 99 and full gear. One at a time: only one can lead. Order in the script: Knight first
(since v1.26.0, note P8), then Hunter's seat and Wizards, then Crusader and Priest, who keep the others alive. Per character 1.285M zeny (about 20 min of income) and 19-35 h.

**Open.** Gain of the transcendent classes: measured in P8-sage-or-rebirth.
