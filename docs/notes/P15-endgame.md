# P15: endgame for the capped party, and a party per mechanic (12-28, game 1.2.5)

**Finding.** With all six field members at 99/70 exp is worth nothing, but the script still picks maps, Codex tiers and tests by exp. The same six already win everything
that was untested. No new character is needed for bosses, Arena or Tower; what is left is spending the stock and removing four rules written for the climb.

**Evidence: the field**
* Zeny per hour, L2, 3 rounds of 2.5 min, Spread, no deaths: `novus` 66 68 66M, `ilha_tartaruga` 65 53 69M (a tie), `metaling` 26 25 28M, `solider` 10 11 11M. L1, one 4 min window each: novus and ilha_tartaruga about 55M.
* Single-target damage (L3, the game's own dummy, `unverified` as hunting speed): legendary instead of epic weapon +16% Knight, +15% Professor. Storm Wizard: Zenith set from the bag with a
  legendary weapon +16%, with an epic one a tie. Refine +9 or all affixes at the maximum 0-4%. Endless points: INT +1-2% on casters, every other stat 0-2%.
* Script: `noteSetPieces` skips weapon types outside `SET_SLOTS` before it notes when a piece arrived, so `forgePlan` never counts maces, spears, lances, claymores or books as spare: 167 of 287 bag pieces on the live save, never fused or dismantled.
* Script: dealers build their set around the weapon with the most power, so a +5 Storm legendary keeps a Wizard out of a complete +4 Zenith set.
* Code: the endless node stops at 20 points in total, point n costs 100 x n essence (21,000), no zeny, moving them is free.

**Evidence: the other mechanics**

| Mechanic | Best party | Numbers |
|---|---|---|
| MVP, mini | the field six | the four bosses never fought, L2: 29 of 29 won, no deaths. Hydrolancer 14 of 14 in 12 s (someone down to 2% HP), Turtle General 5 of 5 in 20 s, Evil Snake Lord 5 of 5, Bangungot 5 of 5. 20 points in VIT changed nothing (6 of these 14) |
| Arena | Paladin + High Wizard + Professor | game's simulator: 12 of 12; the present team with the Lord Knight 8 of 12. The opponents were built from the player's own characters |
| Tower | Priest + Paladin + High Wizard (as now) | L2, one climb each from floor 101, record 114: 115 (Storm Wizard), 114 (Zenith Wizard); with Knight for Wizard 105; without the Priest dead on 101 |
| Zeny | the field six on `novus` or `ilha_tartaruga` | above |

* Reborn classes on one target, L3 at the Knight's gear, thousands per second: Assassin Cross 459, Champion 314, Lord Knight 267, Asura Champion 151, Clown 90, Creator 88, Sniper 71, Gypsy 65. Not needed: fights already take 11-20 s, and
  only half of the last win's time is waited when collecting.
* `bossPlan` shuts those four out: `b.level - 3 > top` can never pass at 99 for Lv 105-115, and Hydrolancer's magic is 0.32 of the tank's HP against the limit of 0.21.
* Bosses pay permanent stats: 34 of 98 pages full, 36 stat points. The other beaten ones are full after about 6 days of collecting; the four new ones need 4 to 8 days each.
* Tower charges for MVP coins (`onComprarCarga`, 10 then 20 a day): the calculated floors 1-100 alone pay about 340 Tower coins a charge. 3,300 MVP coins lie idle.

**Decision.** Keep the six, add no character. Spend in this order: weapons, bosses, endless points in INT, Tower charges into relics.

**Script change.**
* v1.29.4: `noteSetPieces` notes the arrival of every set piece. L2, 5 min: two damage weapons became legendary, 34 pieces dismantled, bag 328 to 235. Test `simspare.js` (the old bag test set the arrival times by hand and hid the bug).
* v1.29.5: the game opens a boss room at min(99, level - 3); the script lacked the 99. A capped party that needs a minute or less may take a hit of up to 35%. L2, script on: all four won on the first try, 12-20 s, no deaths (Bangungot: someone down to 5% HP). Test `simbosscap.js`.
* v1.29.6: on L1 the four never got a turn: with 93 beaten bosses one was ready at every check for 14 min, and new fights waited until nothing was. A fight of a minute or less now goes before collecting. Tests in `simqueue.js`.
* v1.30.0: everybody on the field at 99 and the last job level = maps, hunting modes and Bestiary trips go by net zeny, from the 4 min windows the script already keeps. L1 windows, 12-28, Spread: `novus` 55.6M, `ilha_tartaruga` 54.8M, `rideword` 37.2M, `campos_juno` 33.5M; the exp pick `butterfly` 2.3M. Two traps: `lootPick` guesses unvisited maps 3-4x too high (not used here), and the stored mode was the best for exp (`novus` Together 35M). Dailies stay: about 3M z, coins and pass points for about 7 min. Codex map tiers give exp only, so at most 6 min of income each. L2, one 6 min run side by side from `butterfly`: 49.1M zeny/h, old script 5.4M. Test `simzeny.js`.
* v1.30.1: with page V full and more casters than physical dealers the script buys the endless points in INT; points the player placed stay. Tests `simendless.js` and L2 (20/20, 21,000 essence). L2 also showed that game 1.2.5 moved the Talents button from the catalogue menu to the side bar: the script could not buy any talent since then; fixed. The set rule for dealers was left alone: with the Zenith weapon legendary, L1 went to 10 Zenith pieces by itself.
* v1.31.0: with no charge left the script buys one (10, then 20 coins, the player's own calendar day) while Tower coins still have a relic to go into; 100 coins stay. A collect at record 114 takes 114 s and pays 407-440 Tower coins (L3, 3 runs). Arena: 12 of 12 for Paladin + High Wizard + Professor, 7 of 12 with the Lord Knight (L3, 4 opponents, 3 seeds). Tests `simtower.js`, `simarena.js`.

**Open.** Tower teams ran once each: the gap between the two Wizards is a tie. Whether legendary weapons raise kills per hour is not measured (hunting on Fortress is not limited by damage, P12). Relic refining past +3 is not measured.
