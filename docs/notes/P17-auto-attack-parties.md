# P17: auto attack parties against the caster party at 99/70 (12-29, game 1.2.5, script 1.32.0)

**Finding.** With endgame gear and attack speed potions melee auto attackers do three to ten times the single-target damage of the others, but the caster party earns the same, climbs higher in the Tower and wins the Arena. Melee is only faster on bosses, and beaten bosses are collected without a fight.

**Set-up.** `lab/aaroster.js`: every reborn build in the same gear: ten Zenith pieces, all legendary +4, affixes at their maximum, relics +3 with the build's own skill set, best attack speed potion, five +5 dishes. The present six got the same upgrades. Only the game's own builds.

**Evidence: one target** (L3, the game's dummy, beside Priest and Paladin, thousands per second; without potion in brackets)
* Assassin Cross Sonic Blow 982 (712), Katar 975 (699), Champion Combo 923 (447), Monk Combo 778 (485), Lord Knight 370 (371), Hunter Blitz 270 (186), Professor 190 (190), Sniper 172 (136), Clown 139, Whitesmith 19.

**Evidence: hunting** (L2, `c-aa.js`, Floating Nest, Spread, 2 rounds of 4 min, no deaths)

| Party (Priest and Paladin unless noted) | Million zeny/h | Thousand kills/h |
|---|---|---|
| today: 2 Wizards, Knight, Professor | 64 60 | 65 66 |
| 2 Assassin Cross, 2 Champions | 53 59 | 62 66 |
| Assassin Cross, Katar, Champion, Knight | 62 63 | 61 64 |
| 2 Assassin Cross, 2 Champions, Knight, no Paladin | 58 53 | 67 60 |

**Evidence: the rest**
* Bosses (L2, two fights each, all won, no deaths), today against 2 Assassin Cross + 2 Champions: Hydrolancer 12 s and 5 s, Bangungot 19 and 12, Turtle General 19 and 11, Evil Snake Lord 11 and 10.
* Tower (L2, climbs from floor 101): Wizard with Priest and Paladin cleared 118 and still stood when the 16 min ran out. Assassin Cross for the Wizard dies on 117 (twice), Champion on 115, no Paladin 20 deaths by 114. On floors 101-108 the Assassin Cross is faster (139 and 209 s against 269 twice).
* Arena (L3, 4 opponents, one seed): Paladin + High Wizard + Professor 4 of 4; Assassin Cross + Champion with Paladin 0, Priest 1, Knight 0; Assassin Cross for the Wizard 2, for the Professor 2. No potions and relics there.

**Decision.** Keep the caster party. No Assassin or Monk is levelled for it.

**Script change.** v1.32.1: the Tower strength counts worn gear too (`gearPower`), so better weapons lead to a new climb. Tests in `simtower.js`; L2 `c-1321.js`: the climb started.

**Open.** Two rounds of hunting only exclude a big difference. The Tower strength leaves out the Codex damage.
