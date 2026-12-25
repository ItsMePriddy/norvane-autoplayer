# P8: a new Sage or a rebirth first? (12-25, all six Lv 99/50)

**Finding.** A new Sage in the Hunter's seat first, then rebirths, the Knight before all others.

**Evidence (L2, game 1.2.0, the player's own gear, Blood Garden, Spread, 2.5 min a round, thousand kills/h).**

| Party | Batch A (2 rounds) | Batch B (3 rounds) |
|---|---|---|
| today | 34.6 | 33.0 |
| Hunter -> Sage Lv 99 | 40.5 (+17%) | 37.4 (+13%) |
| Hunter -> Sage Lv 70 | | 37.3 (+13%) |
| Knight or a Wizard -> Sage | | 38.4, 38.2 |
| Knight reborn, Lord Knight | 38.3 (+11%) | 41.5 (+26%) |
| Hunter reborn (Sniper); High Wizard, High Priest, Paladin | 35.6 (+3%); 34.5, 34.4, 32.1 | |
| Hunter -> Wizard / Crusader / Bard / Knight / Alchemist | 35.5 / 33.1 / 31.7 / 30.6 / 29.6 | |
| seat empty: Hunter / Knight / Wizard | 26.2 / 25.9 / 19.1 | |

A new Sage leads, five Lv 99 carry it (one 2 min round each, its own exp/h in thousands):

| Lv | Best map | Others |
|---|---|---|
| 8 | Drowned Grotto 1,048 | `roda` 875, Windy Hill 803 (345 with a puller) |
| 15 | Marin Glacier 1,289 | Blood Garden 1,073, `goblin` 360 |
| 32 | Steel Hive 1,299 | Orc Fields 1,046, Marin 1,040, `goblin` 800, Poporing Swamp 769, Drowned Grotto 749 |
| 40 | Drowned Grotto 1,503 | Steel Hive 1,372, Marin 961 |
| 48 | Drowned Grotto 1,767 | `mummy` 1,174, `margem_rio` 920 |
| 64 | Forgotten Temple 2,368 | `mjolnir` 1,359, `campos_juno` 1,088 |
| 76 | Dragon's Nest 2,600 | Forgotten Temple 2,061, `solider` 2,008 (one death), Windy Peak 1,968, `novus` 1,458, `metaling` 963 |
| 88 | `solider` 2,899 | Dragon's Nest 2,364, Windy Peak 2,156, Blood Garden 2,115 (one death), Forgotten Temple 1,509, `novus` 1,313 |

**Decision.** The two gains are of the same size, the Sage's is safer: it takes 14.3M exp against 17.3M, pays from Lv 70 on, costs no
1.285M fee, and going back to the Hunter is one click. A rebirth cannot be undone, empties a strong seat for the whole climb and
gives every boss +30% HP and +6% attack. With the Sage in, the Knight's later climb is faster too. The switch `rebirth` stays the player's.

**Script change (v1.26.0).** `sageSwap`: once the whole plan is Lv 99, the Hunter's plan seat becomes the Sage's (once; a player who puts
the Hunter back keeps it). Extra characters wait for the Sage. `rebirthNext`: Knight first. Found on the way: windows up to 900 px wide
have no objective cards, so a finished class trial was never turned in there and the newcomer stayed a Novice; it is now done in the quest
window. v1.26.1: `carryPace` uses the table above. The season pass tab was never opened while it had a badge. Suites: `simsage.js`, `simrebirth.js`; L2: `l2/c-reb99.js`, `c-climb.js`, `alts.js six`.

**Open questions.** Reborn Knight below Lv 99: not measured.
