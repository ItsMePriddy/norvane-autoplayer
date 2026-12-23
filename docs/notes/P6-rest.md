# P6-rest: F12, F13, F14, F18 and the small Phase 6 items (script branch feat/ranked-rest)

## Findings
| Finding | Evidence | Decision |
|---|---|---|
| F14 cards: race damage works for magic; element, boss, recharge and race exp/drop effects sit in game code, not in the item table | L3 `EFEITOS_DE_CARTA` | scored, weighted by the current map plus maps measured in 24 h |
| F18 coins to zeny never fires at today's income | `zenyShort` needs 2 x line - zeny >= net/3; line at Lv 70 = 122k, so only under 735k/h net; live 1.2-3.5M/h. 100 coins = 550k = 9 min at 3.5M/h | leave, no code |
| F18 a daily no map can finish is never done | swap = max(2500, 500 x top level) = 34k at Lv 68 (L3 matches), pay about 360k plus weekly share | swap |
| F13 open tiers that cost only drops | tier 1 = 50 x k kills per species, minutes; +0.5 to 4% exp for good | taken within 10% of the best measured map |
| F12 pay AND kill target follow the hunting group's power live | L3 code `TD`/`Jw`, scale 1+floor(avg/100) | the old catch-up had no guard |
| F12 size | a member with no gear among six at 469 gives about 391: x5 to x4, -20% of about 1.1M a day | hold until it is back, never past 20:00 |
| Recycle spare costumes | 25k z at Lv 70, about 25 s of income; only box duplicates | leave |
| Treasure Map rerolls | 10 armor fragments each (a chest holds 3-8) | leave |
| Offline map | only the player's "Hunt offline" sets `offlineRoomId`; none set | leave |
| Endless talent | needs all mastery nodes, about 276M z (A6) | leave |
| Kitchen for MVPs | 10k a dose, +5 stat 30 min; collects take no fight, so only a lost first fight would gain | leave |
| Season pass | claimed by the script; the game pays unclaimed steps itself at season change (L3 `d0e`) | nothing to do |

## Script change
`cardValue` + `huntShare` + `CARD_HUNT`; `freeTier` in `expPick`; `questHold`, `dailySwap`, `dailyShare` in `taskQuests` / `dailyPick`.
Checks: `lab/eng/simcards.js`, `simmap.js` (additions), `simrest.js` (new).

## Open questions
- Nothing run on L1 or L2: the swap button handler (`onTrocar`) and the hold are unproven on the real page.
- Card weights (boss 0.25, exp x2, drop x0.5, recharge x0.5) are judgement, `unverified`.
