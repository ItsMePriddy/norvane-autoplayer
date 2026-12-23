# P0: does the isolated copy (L2) match the live save (L1)?

Setup: 22 Dec, game 1.0.15, party Lv 64-66, Dark Forest, same cycler on both (`lab/l2/cycle.js`): 3 rounds of Puller / Spread / Together, 4 min each after 20 s settling. L1 one run (9 windows), L2 two copies (18 windows). Script not loaded. No deaths, tab never hidden.

| Party exp/h | L1 mean (windows) | L2 mean | L2 against L1 |
|---|---|---|---|
| Puller | 266k (290, 272, 235) | 251k | -6% |
| Spread | 291k (333, 276, 263) | 270k | -7% |
| Together | 274k (302, 257, 263) | 314k | +15% |
| **All windows** | **277k** | **278k** | **0%** |

Spread between windows of the same mode: 9-13% (standard deviation) on both.

## Grade
- **Pass for strength**: the total is the same. L2 may screen parties, builds, gear and boss fights.
- **Not proven for the mode order.** Live, the three modes are a tie. On L2 Together leads, but the live gap is the other way round and within noise. Modes are decided on L1.

## What follows
- **4-minute windows are too short to rank modes.** With 11% noise, 3 windows per mode only show differences above roughly 25%. To see 10% takes about 20 windows per mode. Phase 2 must collect many windows over time and call small gaps a tie.
- Potions per hour, L1: Spread about 84k zeny, Together 65k, Puller 66k.
- **Income is about 1.2M zeny/h** (balance rose from 852k to 1.7M in 43 min), four times the 300k/h the audits assumed. Rebirth fees for six (7.71M) are about 6.5 hours of hunting. Zeny is not the limit now, exp is.
- **At 46k exp/h per character, Lv 99 is about 275 hours away** (12.7M to go, if the rate stayed the same). Anything that turns zeny into exp rate comes first.

## Open
- Mode order on this map; whether income stays this high on other maps.
