# P11: the bag fills with padlocked gear (v1.29.0)

**Finding.** The game padlocks every piece that comes off a character with +4 or a card on it (code: unequip sets `locked` from refine 4 or any card;
refining to +4 does too). The script knew only the locks of pieces it had refined itself, in this browser, once. All others counted as the player's.

**Evidence.** L1, 2026-12-26: 192 of 210 places taken, 100 of them padlocked, every one +4 or carded; 11 of them known to the script.
* Room (decoded): 135 + 15 per two levels of the Merchant's `mc_inccarry` (level 10: 210). Pieces in the fusion pile (`praFusao`) do not count,
  can still be worn, and give their cards back on the way in. A full bag sells by the drop rules, then sends the overflow to the storage (300).
* Epics default to "keep": 34 had no way out. Nothing was dismantled any more, because no fragments were wanted (1,899 in hand).
* Set pieces were kept for reborn characters below 99 even when they already wore better ones.
* L3, the same bag, the game's own functions: 198 -> 96 places, 101 -> 32 padlocks, no card, legendary, needed or worn piece lost. v1.28.0: 198 -> 194.
* L2, a copy of the save, 863 and 1200 px, 110-230 s: 197 -> 82-104 places, 100 -> 16-38 padlocks, legendaries 18 -> 18 or more, 9 cards back in use, no errors.
* L1, v1.29.0, 22:09: 200 -> 103 places in the first sale, 88 padlocks opened, 18 legendaries before and after, 10-piece sets all on, no page errors.

**Decision.**
1. A padlock on a +4 or carded piece is the game's. It is opened when nobody needs the piece (`gearKept`), then the sale sorts it.
   A padlock on a plain piece is the player's. So is one closed again after the script opened it (`mem.freed`).
2. Epics go to the fusion pile, unless the player chose a rule for them. Legendaries never move.
3. Without demand for fragments, only pieces two tiers behind are dismantled; everything spare from 300 pieces on.
4. Rare and better pieces that a character below 99 grows into stay, one per kind and tier (`gearLater`): the extra characters need them.

**Also found.** At 1200 px the first component with `onAutoEquip` has no `onEquip`, so `taskEquip` could not put a set piece back after "Equip best":
five characters wore 9 + 1 instead of 10 of a set (L2, v1.28.0 and new alike), and each swap put one more padlocked piece in the bag. Now it asks for `onEquip`.

**Script change.** `gameLock`, `freeLocks`, `gearLater`, `setFates`, `setKeep`, `codexPicks`, scrap rule in `forgePlan`; `mem.refined` is gone.
Panel, Upgrades tab: a "bag" line. New suite `simbag.js`.

**Open questions.** About 45 places hold pieces for paid gear Codex tiers that are still closed; they go when the tier opens.
