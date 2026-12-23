# Old simulation results: `unverified`, do not use for decisions

Offline runs of the game's engine. They disagreed with the live game (Spread on Marin Glacier: 6.3k kills/h simulated, 9.1k live).
Kept only to know what was tried. A choice that rests on them must be tested again at L1 or L2 (see AGENTS.md).

## Party, second jobs, bosses, Tower (v1.12)

**How it was measured (v1.12, game 1.0.13):** parties run through the game's own engine offline, Spread mode, SP potions on. Check against the live game: Huge Amering 103 s (live 122 s), Mastering 175 s (live 240–250 s, fought without SP potions). Runs vary by about 10%, so smaller gaps mean nothing. The rebirth jobs (Lv 99) are **not** measured yet.

Second jobs, Lv 62, Ember sets, kills/h (mean of 4 runs):

| Party (always Crusader + Priest) | Steel (wind) | Ghoul (undead) | Mjolnir (earth/poison) |
|---|---|---|---|
| 2 Hunters (`hunter_alt`), Wizard, Blacksmith = old plan | 5,052 | 7,788 | 6,864 |
| 2 Hunters (`hunter_b`), Wizard, Blacksmith | 6,924 | 8,274 | 8,202 |
| 2 Hunters (`hunter_b`), Wizard, Knight | 7,842 | 9,516 | 7,440 |
| **Hunter, 2 Wizards, Knight = new plan** | 6,636 | 9,900 | 10,596 |
| Hunter, 2 Wizards, Assassin (Katar) | 5,364 | 8,904 | 8,502 |
| Hunter, Wizard, Knight, Assassin (Katar) | 7,404 | 9,756 | 8,460 |

* **No Priest = potions for 4–11M z/h** at Lv 62. The healer stays, even though it adds little damage.
* **Bosses (MVPs at Lv 62):** the new plan is a little better than the old one. A Katar Assassin beats Orc Hero, Orc Lord and Eddga in 3–7 min, where both plans often need more than 8. It farms slower, so it is an extra for later, not a seat.
* **Tower (Lv 70+, teams of 3):** floors 5–25 fall in 4–104 s with every team tried. Early floors do not decide the party.
* **First jobs (Lv 37–49, Marin Glacier):** swapping one seat changes 0–15%. What matters now is SP potions (+75%) and Spread (+30%).

**Levelling a low character is cheap.** While it leads (65% of the exp) on a map near its level, the ×4 low-level multiplier makes the whole party earn more exp than on its own map (444k/h against 216k/h). Estimates: Mage 24 → 38 about 1 h, Swordsman 4 → 38 about 1.5 h.


## Third and fifth member

* **Third member at Lv 25:** Mage 3,530 kills/h, Archer 2,420. **Fifth at Lv 36:** Mage 5,060, Archer 4,080. With SP potions the third member is a tie.

## Skill orders (v1.16)

Skill orders run through the engine (game 1.0.15, plan party, Spread):

| Class | Orders tried | Result |
|---|---|---|
| Mage, Archer (Lv 22, 30, 40) | 3 each | nothing better than the preset; two Archer orders worse at Lv 22 |
| Hunter (falcon first), Crusader (Auto Guard) (Lv 55, 63, 72) | 2 and 1 | within noise |
| **Wizard, Lv 72** | Storm Gust > Heaven's Drive > Lord of Vermilion > Meteor 10 | **+9% kills/h, +10% net zeny** (20 runs each); no difference at Lv 55-63 (5 runs) or finished at Lv 82 / Job 50 (24 runs) |

5 runs per case are not enough: a build identical to the preset once scored +20%. Use 20.


## Enchants (v1.17)

* Only shorter **fixed cast** (0.1-0.5 s) on Wizards helped: about +20% kills/h with three slots, +23% with four at the maximum. Magic attack, cast %, attack speed and ignored defense stayed within noise.
