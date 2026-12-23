# P4: own settings for boss fights (F11)

**Finding.** Area skills wait for 2-3 monsters, so against a lone boss the Wizards, Crusader and Knight only used fillers.
The game keeps a second set of skills, potions and rest for boss rooms (`perfilChefe`).

**Evidence (L2, party Lv 64-66, seconds / deaths).**

| Boss | hunting settings | no minimum targets |
|---|---|---|
| Maya | 80/0, 179/1 | 51/0, 46/0 |
| Orc Lord | 100/0, 153/0 | 82/0, 121/1 |
| Golden Thief Bug, set by hand | 169/7, 165/8 | 127/1, 124/4 |
| Golden Thief Bug, set by the script | 164/1, 165/3, 169/8, lost (13) | 133/6, 130/2, 127/2, 127/2 |

One Maya fight with the script's settings had 5 deaths in 49 s. On L1 the party lost its first try at Golden Thief Bug.

**Decision.** Use it. Faster in every pair, deaths not higher.

**Script change (v1.21.0).** `bossProfiles` copies the hunting settings through the game's own window right before a fight and
clears the minimum targets; refreshed when the hunting settings change. A profile the player made is never touched.

**Open.** Cure and Status Recovery for debuffs are still the build's defaults.
