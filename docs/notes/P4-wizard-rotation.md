# P4: Wizard build and rotation

**Finding.** The build "NVA Wizard" is fine, its rotation was not. Waiting for 2-3 monsters, with Thunderstorm in the list, wasted casts.

**Evidence (L2, both Wizards changed, party exp/h in thousands, Spread, 3 min windows, no deaths).**

| Build, rotation | Job 20, Drowned Grotto | Job 30, Drowned Grotto | Job 50, Mjolnir |
|---|---|---|---|
| NVA, area spells from 1 monster, one bolt | 559 656 684 = **633** | 676 664 729 = 690 | 782 728 = **755** |
| preset, preset rotation | 580 576 556 = 570 | 747 679 854 = **760** | 687 579 = 633 |
| NVA, script rotation until v1.23 | 614 538 538 = 563 | 513 673 683 = 623 | 383 563 = 473 |
| preset, script rotation until v1.23 | 562 540 632 = 578 | 686 526 582 = 598 | 447 457 = 452 |
| NVA, area spells + Jupitel instead of the bolt | 544 523 612 = 560 | - | - |
| preset + Fire Bolt | 488 545 562 = 532 | - | - |

**Decision.** Keep the build (a swap costs zeny and wins at one level only), change the rotation: Storm Gust, Lord of Vermilion,
Meteor Storm, Heaven's Drive from one monster on, then one bolt. Thunderstorm only while a Wizard has a single area spell.
Better than the old rotation at all three levels (+12%, +11%, +60%).

**Script change (v1.24.0).** `MOB_ROTATION.wizard`, `wantedRotation`; checks in `simrot.js`.

**Open.** Mage rotation not measured. Reborn Wizards keep their build's rotation (not measured).
