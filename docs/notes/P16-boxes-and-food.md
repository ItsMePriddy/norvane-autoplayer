# P16: piece boxes, dishes, attack speed and element potions (12-29, game 1.2.5)

**Finding.** 540 piece boxes lay unused. A box opens into exactly the piece asked for (always uncommon), so it fills the gear Codex: one box per uncommon slot, four per rare slot.
Attack speed and element potions bring today's six nothing; dishes bring a tie.

**Evidence: boxes**
* Code: `abrirCaixaDaMochila(party, setId, items, itemId)` gives that piece; rarity table `{uncommon: 1}`. Asked for a martial piece (classes not released) it gives a random one.
* Code: three equal uncommon pieces fill the fusion bar of a fourth (34 points each); uncommon to rare takes no champion item.
* Code: a finished tier gives 1% damage to its class line; only the Jellopy novice set gives it to everybody. The script counted every novice set as such: fixed.
* L3, save copy, the game's own functions: 523 boxes = 123 uncommon and 100 rare pieces, 22 tiers opened, 14.3M zeny. Loot and exp bonus 60.4% to 76.5%; damage casters +5%, swordsmen +3%, everybody +2% more.
* 680 more boxes (5 MVP coins each) would add 10 points of loot, no damage for the six, for about 50M zeny in fusions.

**Evidence: food** (L3, the game's own dummy, 3-6 seeds)
* Attack speed potions add 2 / 3 / 4 x AGI / 200. Knight without a Priest beside him: 170k to 250k per second. With the Priest's Increase Agility he is at the cap already: 265k with or without. Paladin and casters: no change.
* Fewer AGI points plus the potion is worse for the Knight: AGI 70 at best a tie, AGI 50 159k against 266k. His stat points stay.
* Other classes beside Priest and Paladin, without and with potion: Assassin Cross 459k, 635k; Champion 314k, 441k; Sniper 71k, 88k; Clown, Creator, Gypsy, Whitesmith no change.
* Element potions: the hit takes the best element on hand. Floating Nest is Neutral, Turtle Island Dark and Neutral, Amatsu Dark, Neutral, Earth. The Priest's Aspersio (Holy) already covers Dark. Water only beats Fire, Dark only beats Holy.
* Dishes, +5: INT +0.5% on casters, STR +0.3% and DEX +3% on the Knight without a Priest, else within noise. Price 10k for 30 min.
* Code: the game's auto-buy (`comidaAutomatica`) only checks zeny >= price, so it ignores the script's reserve. The player's present choice costs about 0.1M/h of 49M/h.

**Evidence: the Knight's seat** (L2, `c-1320s.js`, Floating Nest, Spread, 3 rounds of 5 min, potions on)
* Million zeny per hour, today's six 46 50 58, Assassin Cross for the Knight 53 51 49; thousand kills per hour 62 64 63 against 61 62 58. A tie: hunting waits for monsters, not for damage.

**Decision.** The six and their stat points stay. Boxes into the Codex, most value per box first. No food by the script; the player's own auto-buy is left alone.

**Script change.** v1.32.0: `boxPlan` spreads the boxes over the open sets. `taskCodex` opens uncommon pieces and hands them in, and opens up to five paid tiers a run when boxes cover half; `taskForge` makes the rare ones, 20 a run. Test `simbox.js`; L2 `c-1320.js`.

**Open.** Whether MVP coins should buy more boxes is the player's choice.
