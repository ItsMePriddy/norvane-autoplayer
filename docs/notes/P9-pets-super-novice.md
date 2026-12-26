# P9: pets and the Super Novice (12-25, game 1.2.2 code, party Lv 98-99)

**Finding.** Neither makes the party faster. Both are in the script since v1.27.0 because the player asked: pets on, Super Novice off.

**Evidence (L2, the player's own gear, Blood Garden, Spread, 2.5 min a round, thousand kills/h).**

| Party | Rounds | Mean | Median |
|---|---|---|---|
| no pets | 31.5 33.9 35.8 13.8 32.8 36.3 33.6 33.5 31.4 | 31.4 | 33.5 |
| six pets, all bonuses at the top level | 32.2 35.4 32.6 32.8 35.6 33.0 31.9 32.3 33.6 | 33.3 | 32.8 |

A tie. The 13.8 round had no death and no page error; its cause is unknown (without it: mean 33.6).

| Hunter's seat goes to | Rounds | Mean |
|---|---|---|
| Hunter (today) | 33.7 33.6 | 33.7 |
| Sage | 37.8 36.6 | 37.2 |
| Super Novice Magic / Support / Strike, Lv 99, job 99, same gear as a novice set | 30.3 29.3 / 30.1 29.1 / 30.9 27.6 | 29.8 / 29.6 / 29.3 |
| Priest's seat: Super Novice Support | 16.0 31.8 (one death) | 23.9 |

The Super Novices had no relics, the Hunter and the Sage did. Two rounds a seat: enough for "not better", not for the exact gap.

**Pets in the code.** One pet per character, 0.7 / 1.3 / 2% of one bonus at level 1 / 2 / 3 (10k and 100k party kills with it worn: about
3 h). Exp and drop count once for the party and add to the other bonuses, so 2% exp is about +0.8% at the party's +155%. Eggs come
from nest guardians on the hunt (about one in 12 h), hatch alone after 40k kills, one at a time. An order at the tamer (20k kills of
a race) and the two challenges (100k Brutes, Tower 50) must be claimed by hand.

**Decision.** Pets (`taskPets`): one window visit when there is something to do. Stored pets go to hunting characters, exp and drop
once each, else damage / magic / HP by role, orders for kinds whose bonus is still locked, both challenges. A bonus the player picks
stays; no pet is ever released; no map is chosen for pets. Super Novice (switch `superNovice`, off): the first extra character once
the plan is Lv 99 and geared; stays a Novice to Lv 45, then the trial (100 kills on Wolf Plains) and the Magic build. Suite `simpets.js`; L2 `l2/pets-probe.js`.

**Script change (v1.26.2), found on the way.** The "menu was not found" line had two causes, both reproduced on L2:
* Narrow: the town tabs are hidden while the bar at the bottom shows party, inventory or earnings; the script only took visible ones.
* Wide, since game 1.2.1: the menu lost its MVP shop entry, by which the script knew it. Arena and Tower were both affected.
Storage has no "collect all" since 1.2.2 (drops go straight to the bag): the script no longer opens it.
L2: `l2/arena-probe.js`, `c-pets.js`; suites `simarena.js`, `simtower.js`.

**Open questions.** Fights themselves need an account, so L2 only shows the Arena opening.
Wide windows, fixed in v1.26.3: the shortcut bar's `onOpenConfig('ataque')` opens the combat window for the selected character.
