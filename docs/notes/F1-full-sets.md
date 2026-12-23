# F1: "Equip best" no longer breaks full sets (released in v1.18.1)

## Finding
"Equip best" picks by power (no exp, loot, cast, attack speed), so a few stronger pieces broke a 10-piece set.
The game's set function is not reachable from the page (only with `?dev`), so the script scores sets from item data
(`setId`, `setContaComo`, `setEscala`); `simset.js` checks the result with the game's own functions.

## Rule
* Score: 1 / 2 / 3 at 3 / 5 / 7 pieces, 13 at 10, times set scale. A tie keeps the game's pick.
* The 10-piece exp bonus counts for its wearer only (about 2.5% of party exp), so damage comes first: a damage dealer
  only completes the set of the weapon "Equip best" chose. The others may also use one tier lower, or any higher one.
* Why: the first version put a Wizard in ten Hollow pieces from the real bag: +14% exp for one, magic attack 774 -> 402.

## Evidence
* L1 (real party, gear feature only, 23:54 on 22 Dec): Priest 8 Ember + 2 Shadow -> 10 Ember; Knight 9 Ember + 1 Hollow
  -> 7 Ember + 3 Shadow (the game's own pick); the other four unchanged; zeny and bag untouched. Run 2 let Crusader and
  Knight trade the pieces run 1 freed; runs 4 to 6 changed nothing. The copy settles the same way after run 2.
* L1 also showed a log line for a change that never lasted: the script waited a fixed 60 ms per click. It now waits
  for the result (up to 1 s, two tries). New test with clicks landing 150 ms late: old code fails, new code passes.
* L2 with a copy of the real bag (210 pieces): same result, no page errors.
* L2 sale: 12 of 210 pieces sold or dismantled, none padlocked, every padlock as before. The kept pieces were spared.
* L3 (`eng/simset.js`, 14 checks): also a complete Shadow 10 replaces Ember 10, and ten Hollow never replace an Ember
  weapon on a Wizard. Cost for the Priest: total magic attack 489 -> 483, armor DEF 307 -> 265.

## Script change
`setTarget`, `setKeep`, `taskEquip` (field first, "Equip best" then restore with `onEquip`); `taskSell` padlocks kept
pieces during the sale; `gearKept` includes `setKeep`.

## Open questions
* A worn piece padlocked at +4 or higher counts as the game's own lock and may be swapped.
* The game's "sell on drop" (if the player turns it on) can still sell a common piece the moment it drops.
