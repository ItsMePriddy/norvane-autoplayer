# P4: from how many monsters an area skill fires

**Finding.** Waiting for a second monster costs exp for every class measured so far; nothing gains from waiting.

**Evidence (L2, Drowned Grotto, Spread, new Wizard rotation, party exp/h in thousands, 3 min windows, no deaths).**

| Crusader, Grand Cross | First 3 rounds | 4 more rounds | Mean of 7 |
|---|---|---|---|
| from 1 monster | 771 897 782 | 836 950 886 844 | **852** |
| from 2 monsters (until v1.24) | 792 764 576 | 822 876 821 780 | 776 |
| from 3 monsters | 747 832 742 | - | (774) |
| no Grand Cross | 573 651 724 | - | (649) |

From 1 was ahead of from 2 in 6 of 7 rounds.
Wizards: +11 to +60% (P4-wizard-rotation). Knight, Bowling Bash: from 1 810, from 2 797, a tie (P5-seat), stays at 2.
Hunter: the build's own rotation already uses Arrow Shower from 1.

**Script change (v1.25.0).** `MOB_ROTATION.crusader`: Grand Cross from 1.

**Open.** Mage, Swordsman, Bard, Alchemist: not measured.
