# F2+F3+F17 Which boss is safe to fight
## Finding
Old rule (raw atk <= 12% of the biggest HP bar) ignored DEF and magic. Hit after DEF alone does not separate either.
The larger of (hit after DEF, boss MATK) does, on this party.
## Evidence (L2, game page, copy of the save, 3x, buffs up, one fight each; `lab/l2/boss.js`)
Tank: Lv 65, 11,363 HP, DEF 318 (formula check). "Rule" = larger of hit (script's low DEF estimate) and MATK, % of HP.

| boss | atk | matk | hit at DEF 318 | rule % | result | s | deaths | tank low % |
|---|---|---|---|---|---|---|---|---|
| mvp_maya | 1516 | 724 | 818 (7.2%) | 7.8 | won | 76 | 0 | 34 |
| mini_ancient_mummy | 1511 | 182 | 815 (7.2%) | 7.8 | won | 54 | 0 | 83 |
| mini_yao_jun | 1292 | 761 | 684 (6.0%) | 6.7 | won | 54 | 0 | 82 |
| mini_baby_hatii | 1238 | 1638 | 651 (5.7%) | 14.4 | won | 52 | 0 | 71 |
| mvp_eddga | 1886 | 970 | 1024 (9.0%) | 9.8 | not finished in 7 min (test limit) | 421 | 10 | 0 |
| mvp_amon_ra | 1505 | 1477 | 811 (7.1%) | 13.0 | not finished in 7 min (test limit) | 421 | 5 | 0 |
| mvp_orc_hero | 1954 | 1302 | 1081 (9.5%) | 11.5 | won | 160 | 4 | 0 |
| mvp_orc_lord | 1443 | 1199 | 774 (6.8%) | 10.6 | won | 119 | 1 | 0 |
| mvp_golden_thief_bug | 1923 | 1703 | 1062 (9.3%) | 15.0 | won | 162 | 1 | 24 |
| mvp_osiris | 3031 | 2301 | 1729 (15.2%) | 20.2 | won | 224 | 1 | 51 |
| mini_mutant_dragonoid | 2140 | 972 | 1099 (9.7%) | 11.2 | won | 57 | 1 | 50 |

* The first, unbuffed run (max HP far too low) is not evidence. The Priest casts the HP/VIT buff; the hired
  mercenary healed in every fight, and fights without her were not run.
## Rule (v1.18.2)
* Fight length: boss HP / measured DPS <= 480 s. Risk = larger of (hit after the tank's DEF - soft DEF) and MATK, as a share
  of the tank's max HP, doubled without a healer.
* Risk <= 8%: safe, fought first. Risk 8-21%: one try an hour when no safe boss is left. Over 21%: skipped.
* Why take the harder ones: 6 of 8 were won. One win = loot every 75 min to 3.5 h without a fight. A death costs 1% of a
  level (about 700 exp, 1 min of hunting); a lost fight about 8 min plus the cooldown. A full wipe takes 500 zeny x the
  party's levels (`mae`, about 200k now), so harder ones need five times that in hand.
* Lost boss: again at +12% gear power or +3 top levels. Unknown power (narrow window) = levels only.
* The game gives up only when a fight would take over an hour (checked after 3 min). The script leaves its own fight after 10 min.
## Script change
`bossHit`, `bossPlan`, `bossSettled`, `bossTooLong`. L2 with the script on: Maya won (93 s, 0 deaths), Orc Lord won as a
harder one (142 s, 3 deaths), Amon Ra left after the limit, party back on its map, loss noted. L3: `eng/simboss.js`.
## Rebirth trial (information only)
Room gate is boss level - 3 <= top level, so Lady Tanee (Lv 80, atk 4794, MATK 2290) needs a Lv 77. With one member
raised to 77 on the copy the fight was not won in 7 min: 10 deaths and two full wipes (2 x 200k zeny).
## Open questions
* One fight per boss (Maya, Orc Lord three times); a second Orc Lord fight had 3 deaths instead of 1, so deaths vary.
* Boss skills are not modelled.
## L1 (live party, top Lv 68)
* Hellion Revenant 145 s, Chimera 56 s, Maya 72 s: all won, 0 deaths, lowest member 23% HP. Party goes back to its map
  by itself. A harder boss was not fought live yet.
## v1.25.3 (L1, 12-23)
* Doppelganger, read as safe, was lost in 40 s and took 422k zeny (all of it): two full wipes at about 244k. Warp Portal stands the party up once after a wipe (10-40% HP, fee already paid). The script now leaves after the first one unless the boss is at 25% HP or less.
* Critical Slash and Piercing Attack skip armour and VIT in the damage formula (`ignoraDefesa`); `bossHit` reads them at full ATK. Doppelganger goes from under 8% to 12%: a harder one, one try, only with 1.2M zeny. Nearly every Lv 99 MVP has the skill.
* Same day: Garden Watcher, Arc Angeling, Maya Purple, Moonlight Flower, Golden Thief Bug won in 40-57 s.
