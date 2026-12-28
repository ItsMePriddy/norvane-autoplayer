# P13: audit after the game update of 12-27, and the Alchemist's homunculus

**Finding.** The script needs no change for the new version. The homunculus choice hardly matters: keep the Vanilmirth.

**The update (bundle `index-mikzbxcl`, the page still says 1.2.3).** Engine compared function by function: three monsters of the Treasure Maps
(`creamy`, `savage`, `elusive_evil_druid`) reach their Codex steps with fewer kills; Super Novice loses Aqua Benedicta. All other differences
are small. The script presses the game's own "collect all", so the new steps are paid without a change.

**Checks.** 24 suites on the old and the new bundle, coverage 0 gaps, L2 with the script on the new page (4 runs of 72 to 78 s: no page errors, no deaths).
L1: v1.29.1 loaded 18:33, no page errors. Before that the script had been off since about 03:56: the app's browser pane has no userscript manager, so any
page load drops it. The loader in a normal browser does not have that problem.

**Homunculus (L2, Fortress of the Ancients, 70 s a run, own damage per second in thousands).**

| Type | Lv 48 | Lv 60 evolved | Lv 99 with a Creator |
|---|---|---|---|
| Filir | 6.3 | 8.5 7.5 7.2 (7.7) | 15.9 14.3 13.6 (14.6) |
| Vanilmirth | 5.6 | 6.8 6.2 7.6 (6.9) | 13.2 12.6 16.3 (14.0) |
| Lif | 1.2 | 1.3 | 3.2 |
| Amistr | 0.7 | 1.1 | 3.8 |

The party does about 410 a second, so even the best is 3-4% of it. The rounds of Filir and Vanilmirth overlap: a tie. Each type keeps its own level
(50 x level^2 exp a level), it evolves at Lv 50 by itself and for free. Boss fights: not tested.

**Decision.** No switching, nothing automated.

**Script change (v1.29.2).** Extra characters are not reborn by the script (note P5-route). The panel told the player that Lv 99 extras "wait for their
turn"; it now says that the rebirth is theirs to start. Checks in `simalts.js`.

**Open.** What a reborn Alchemist adds in a sixth seat: not measured.
