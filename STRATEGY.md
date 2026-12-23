# Norvane Idle — progression notes + autoplayer guide

Everything below was read out of the game's own code (bundle `index-CswBwv4l.js`, Dec 2026), not guessed.
If the game updates, numbers may drift.

## Install the autoplayer (Violentmonkey)

1. Remove any older copy of the autoplayer from Violentmonkey.
2. Open https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-loader.user.js and click **Install**. This loader pulls the latest autoplayer from GitHub on every reload, so updates need no copy-pasting.
3. Reload the game tab. A panel appears bottom-right. Drag its header to move it; `_` shrinks it to one status line.

## The panel (v1.4)

| Tab | What it shows |
|---|---|
| Overview | Current map and time there, party power, zeny and net zeny/h, kills/h, party exp/h. **Now** (what the script is doing, the map decision, last action). **Up next** (the next actions with countdowns, plus routine timers). **Milestones** sorted by ETA: each character's next class step, next map unlock, next gear tier, next party slot. **Objectives**: quest/trial counters with ETA. |
| Party | One card per character: Lv and Job bars with % and time to next level, exp/h and job exp/h, next milestone with ETA, set pieces worn, gear line, build, trial. |
| Maps | Every map: level, gear tier, which class lines it drops for (green = in your party), whether it's usable now and why not (locked, level too high, power too low, benched), and its gear score. Current map green, chosen map blue. |
| Plan | The 6 party slots: who fills each, and the stage path Novice → first class → second class → rebirth class with builds; current stage highlighted. Maps that drop for two of the plan's lines. |
| Upgrades | Mercenary (time left, cost/h as % of income, why she is or isn't hired), Talents (levels, essence, open pages, role counts, next buy and the top 6 of the buy order with value and cost), Codex (tiers done, exp bonus, next tier to open and how much of it is in the bag). |
| Log | Last 150 actions, newest first. |
| Settings | Map/hunt mode, manual map (by name), tuning numbers, features with descriptions, tools (run a tick, reset rates, clear benched maps, forget plan slots, reset panel position). |

How estimates work: the panel samples every character's total exp every 15 s and measures the rate over the last 20 min (setting). Time to a level = exp still needed (from the game's own exp tables, including rebirth tables) ÷ that rate. Rates need 1 minute of data and reset after a reload. Far milestones (Job 50, Lv 99) assume today's map, so they shrink as the party moves to better maps.

Console helpers (F12): `NVA.talentPlan()`, `NVA.mercWants()`, `NVA.partyWants()`, `NVA.codex()`, `NVA.forecast()` (rates, ETAs and up-next as data), `NVA.decideRoom()` (where it wants to hunt and why), `NVA.mapContext()`, `NVA.trackerLines()`, `NVA.config`, `NVA.stop()`.

## What the script does (each tick, ~4 s)

| Feature | Behaviour |
|---|---|
| popups | Clicks through NPC dialogs, promotion cinematics, tutorial "got it"; skips a tutorial lesson only if it blocks for 45 s; closes windows left open 20 s while you're away from the keyboard. |
| quests | Claims/turns in from the corner tracker; every 2 min opens Quests and presses start/claim; talks to NPC requests (they unlock forge, cards, slots…). |
| jobs | Job 10 → starts the first-class trial; Job 50 → second-class trial; 99/50 → rebirth trial. Follows the plan below. |
| builds | Picks the plan's build when a character has none, and swaps to the second-class build right after a promotion it watched (that swap is free). Never touches builds you set yourself. |
| equip | "Equip best" on every character every 90 s. |
| sell | The game's "sell gear up to configured rarity" every 3 min (uses YOUR auto-sell settings). |
| materials | Turns on the game's "sell material on drop" (Lv 10) and sells the pile already in the bag. Open Codex tiers, quests and refining keep what they need; items you locked are never sold. It padlocks champion/boss drops used for set fusion and Kitchen ingredients first (v1.6.1), because the game's switch would sell those too. |
| refine | Worn set gear to +4 (never fails), weapons of the current tier to the safe limit, armor too when cash is rich. Needs the Forge unlocked. |
| potions | A cheaper HP potion while someone heals and nobody died in the last 3 h. A potion you picked yourself is left alone. |
| cash | Hunts the best-paying map while zeny is short (see Cash). |
| collect | Storage "collect all" (boss drops), patch gifts. |
| create | Fills a free party slot with a new character (the plan decides its class at Job 10). |
| leader | When the level gap in the field is ≥ 15, makes the lowest character leader (gets 65% of exp); back to even split when the gap is < 5. In between, the lead passes to the new lowest once the leader is 3+ levels above them. |
| huntMode | Sets the hunting mode from Settings (default **Together**) once 3+ characters hunt. |
| map | Picks the map (below). Never interrupts Tower or boss fights. |

Stops driving the UI for 20 s whenever you click or type, so you can play alongside it.

## Map choice (the core rule)

* **Every map of a gear tier drops the same sets**, for the classes in your field, picked at random. (Decoded from the drop roll in the Dec 21 game build. Earlier versions of this file said each map serves only 2 class lines; the lines in the table below are the map's own label, not a limit.)
* **Set pieces get rare from Lv 30 maps up:** the drop factor falls from 0.2 (maps up to Lv 15) to 0.04 (Lv 30+). With 3 class lines in the field, one specific armor piece is about 1 in 9,000 kills of set-dropping monsters on a Lv 40-59 map.
  Lines: guardian = Swordsman/Knight/Crusader · arcane = Mage/Wizard/Sage · devout = Acolyte/Priest/Monk · ranger = Archer/Hunter/Bard/Dancer · merchant = Merchant/Blacksmith/Alchemist · shade = Thief/Assassin/Rogue.
* **Power ≈ gear tier.** Map recommended power = 100 × (tier+1) + 30: Jellopy 130, Field 230, Hollow 330, Ember 430, Shadow 530, Ruin 630, Storm 730, Zenith 830. Rarity +10, each affix +10, each refine +6 per piece.
* **Exp:** each kill gives `base × (1 + 5% × (members−1))`, split evenly (or 65% to the leader). Full exp while monsters are 0–10 levels above you; beyond +10 it drops 5%/level (floor 25%).
* Maps unlock when anyone in the party reaches the map's level.

Script logic: eligible = unlocked, ≤ party avg level + 3, and gear not more than one tier behind.
1. A trial/request/daily objective on a map → go there (rotates maps for the Acolyte/Priest "different maps" trials).
2. Zeny is short → the map with the best income near the party's level (auto mode only).
3. Someone has fewer than 8/10 slots covered for the best eligible set → the best EXP map of that tier. A slot is covered when the character wears that set (or better), or when the party owned the piece and "Equip best" kept something stronger. The hunt ends after 15,000 kills on that tier's maps (Settings: "Stop hunting a set after this many kills"); a character who joins later gets their own 15,000.
4. Otherwise → the highest EXP-tagged map.
5. Two wipes on a map within 15 min → that map is benched for 30 min.

| Tier | Maps (level · lines · EXP/LOOT) |
|---|---|
| Field | Lunatic Fields 3 devout/merchant L · Fabre Nest 6 shade/guardian E · Geffen Fields 9 shade/guardian L · Windy Hill 11 ranger/arcane E · Picky Desert 12 merchant/guardian L · **Mandragora Field 15 arcane/devout E** · Wormtail Plains 17 ranger/shade L · Prontera Sewers 19 ranger/shade L |
| Hollow | Thief Bug Nest 21 shade/ranger E · Payon Crypt 23 shade/ranger L · **Smokie Grove 26 arcane/guardian L** · Poporing Swamp 28 devout/merchant E · Ant Hell 31 guardian/ranger L · **Marin Glacier 37 arcane/devout E** · Toy Factory 39 merchant/shade L |
| Ember | Orc Fields 44 / Wolf Plains 45 ranger/merchant L · Steel Hive 48 ranger/merchant E · **Goblin Camp 48 guardian/arcane L** · Orc Dungeon 52 / Morroc Ruins 55 / Deep Pyramid 58 / Riverbank 58 devout/shade L |
| Shadow | **Drowned Grotto 61 guardian/devout E** · Dark Forest 62 ranger/shade L · Mjolnir Mountains 67 / Kunlun Cave 68 arcane/merchant L |
| Ruin | Forgotten Temple 73 devout/shade E · Juno Fields 76 / Clock Tower 78 merchant/guardian L · Osiris Chamber 79 ranger/arcane L |
| Storm | Windy Peak 81 arcane/ranger E · **Dragon's Nest 84 guardian/devout E** · Lighthalzen Scrapyard 85 merchant/shade L |
| Zenith | Turtle Island 89 / Floating Nest 90 ranger/devout L · Fortress of the Ancients 92 merchant/arcane E · Blood Garden 94 shade/guardian E · Amatsu Dungeon / Glast Heim Prison 97 shade/guardian L |

Map lines of the v1.4 party: guardian (Crusader), devout (Priest), ranger (Hunters), arcane (Wizard), merchant (Blacksmith).

## The long-term party (v1.12 plan: run through the game's own engine)

**Plan order = join order = field priority**: with N field slots, slots 1..N hunt.

| # | Joins at party Lv | Path (builds) | Job |
|---|---|---|---|
| 1 | 1 | **Swordsman → Crusader → Paladin** (`swordsman_vit` → `crusader_b` → `paladin`) | Tank. Solos Lv 1–11. |
| 2 | 12 | **Archer → Hunter → Sniper** (`archer_double` → `hunter_b` → `sniper`) | Damage on single and flying targets. |
| 3 | 20 | **Mage → Wizard → High Wizard** (`mage_firewall` → `wizard_b` → `high_wizard`) | Area damage. |
| 4 | 28 | **Acolyte → Priest → High Priest** (`acolyte_suporte` → `priest_b` → `high_priest`) | Heals and buffs. |
| 5 | 38 | **Mage → Wizard → High Wizard** (same) | Area damage. |
| 6 | 48 | **Swordsman → Knight → Lord Knight** (`swordsman_agi` → `knight_b` → `lord_knight`) | Damage: Bowling Bash. |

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

**Rules behind the order:**
* **Field slots open by themselves** when the party's highest level reaches 12 / 20 / 28 / 38 / 48 (decoded). The roster holds 3 per slot, and a benched character gets no exp.
* **Each member's exp = kills × (1 + 5% per extra hunter) ÷ hunters.** A member who adds few kills slows everyone.
* **Until Lv 28 the mercenary is the healer** (5–14k zeny/h at these levels). The script keeps her hired whenever nobody has Heal.
* **Third member at Lv 25:** Mage 3,530 kills/h, Archer 2,420. **Fifth at Lv 36:** Mage 5,060, Archer 4,080. With SP potions the third member is a tie.

Existing saves: characters are matched to slots by class, highest level first. The second Archer and the Merchant go to the bench when the new plan's characters take their seats. Nobody is deleted.

**Discord (#class-balance, Dec 2026):**
* Basic-attack builds lead.
* Sniper is rated an A/S-tier farmer. Assassin Cross is strongest for bosses and the Tower, weaker for farming.
* High Wizard is good only for map clearing.
* One posted farm party: Trapper Sniper + AoE High Wizard + Whitesmith. Paladin + Priest + damage is the standard core.
* Patch 1.1.12 (Dec 5) tried to bring every damage build close to the strongest. The measurements above are from after that patch.

**Correction to the v1.3 notes:** the "Storm Gust radius 4.5 vs 1.5 for everything else" figure only applies to card autocasts. Normal casts use each skill's splash area: Lord of Vermilion 6, Storm Gust 4, Meteor 3, Fire Ball / Thunderstorm / Heaven's Drive / Magnum Break / Grand Cross 2.

What the script does to your roster (features `lineup`, `create`, `builds`):
1. Matches characters to plan slots by class, highest level first.
2. Creates missing plan characters, one at a time. It never deletes a character.
3. Fills the field in plan order and benches characters outside the plan when a plan character needs the seat.
4. Moves plan characters to the plan build. Free up to Lv 20 and once after that, then Lv × 3,000 zeny, never below the zeny reserve.

## Skill settings for mobbing (feature `skills`, v1.4)

Decoded from the combat engine:
* Rotations run in **priority** mode: on each cast, the first entry whose conditions pass is used.
* **minTargets N** means the skill is only cast when N+ monsters stand within 2 cells of the target (or of the caster, for skills centred on the caster).
* Single-target fillers skip a monster the basic attack kills anyway, which saves SP.

What the script sets (only learned skills, in this order):
* **Mage:** Thunderstorm 2+ › Fire Ball 2+ › one Bolt (element picked automatically).
* **Wizard:** Gravitation 3+ › Storm Gust 2+ › Lord of Vermilion 3+ › Meteor 3+ › Heaven's Drive 2+ › Thunderstorm 2+ › Napalm Vulcan › Bolt › Jupitel (max 5 entries).
* **Crusader:** Grand Cross 2+ › Holy Cross › Bash.
* **Archers, Hunters and Swordsmen keep the game's own build rotation.** That's the rotation measured above.
* **Support slots kept:**
  * Fire Wall + Energy Coat (Mage)
  * Fire Wall + Quagmire + Energy Coat (Wizard)
  * Provoke + Auto Guard + Endure (tank)
  * Heal, Kyrie, Magnificat, Suffragium, Gloria, Impositio, Blessing, Increase AGI, Resurrection (Priest)
* **Fire Wall** goes up by itself when a monster walks at the caster (1–7 cells away), so it only needs to be in a slot.

The Plan tab shows each character's rotation and whether it matches.

**Correction to v1.0's claim:** I said doubling a class line makes sets finish twice as fast. The code says otherwise: each kill on a map has a fixed 3.2% chance (1.6% × the map's 2 lines) to drop a set piece, and the piece goes to a line someone in the party has. Two characters on one line *share* those drops. What matters is that the party has at least one of the map's two lines; the map picker already does this.

## Custom builds (game 1.0.14, script v1.16.0)

The game has two custom build slots per character: stats and skills in order, followed by its auto leveling. Decoded:
* Saving our active build again with the **same stats** is free (new skill order, unspent points only). Changed stats are a full build swap.
* A full swap costs **Lv x 3,000 zeny** (Lv x 1,500 for stats, the same for skills; a reset gift pays one half). Free up to Lv 20 and once after. Notes before v1.16.0 said Lv x 1,500: wrong.
* A custom build stays on through a class change; rebirth clears it.
* The "How X will grow" window after a class change is free and keeps the free swap. It has no close button. The script answers it (v1.16.1): it saves "NVA Wizard" first, then picks it there; other plan characters get the plan's preset. Outside the plan the choice is yours; after a minute without input the script keeps the build the game gave.
* It loses what the game ties to a preset's id: the full-support behaviour (`acolyte_suporte`, `priest_b`) and the weapon type "equip best" picks (sword classes). A copy of a preset otherwise plays the same.

Skill orders run through the engine (game 1.0.15, plan party, Spread):

| Class | Orders tried | Result |
|---|---|---|
| Mage, Archer (Lv 22, 30, 40) | 3 each | nothing better than the preset; two Archer orders worse at Lv 22 |
| Hunter (falcon first), Crusader (Auto Guard) (Lv 55, 63, 72) | 2 and 1 | within noise |
| **Wizard, Lv 72** | Storm Gust > Heaven's Drive > Lord of Vermilion > Meteor 10 | **+9% kills/h, +10% net zeny** (20 runs each); no difference at Lv 55-63 (5 runs) or finished at Lv 82 / Job 50 (24 runs) |

5 runs per case are not enough: a build identical to the preset once scored +20%. Use 20.

What the script does: Wizards get the custom build "NVA Wizard" (stats of `wizard_b`) instead of `wizard_b`, in an empty slot. After a promotion it takes the place of the usual free swap. A Wizard already on `wizard_b` switches only when that is free: the gain is limited to the climb around Lv 72. Everyone else stays on presets. Custom builds you made are never changed, replaced or overwritten.

## Enchants and MVP coins (decoded, script v1.17.0)

* Any costume in a slot (head, eyes, mouth, back) carries one enchant. Plain ones cost highest level² x 10 zeny (44k at Lv 66), once for the whole account. The back slot has no plain ones: 12 MVP coins.
* A roll costs highest level² x 30 zeny (131k at Lv 66) and shows 3 of 10 types. The first roll of the account is free.
* Only shorter **fixed cast** (0.1-0.5 s) on Wizards helped: about +20% kills/h with three slots, +23% with four at the maximum. Magic attack, cast %, attack speed and ignored defense stayed within noise.
* Order: one slot on every Wizard, then the second, then the third. The first may use normal savings; the rest wait until zeny is plentiful.
* Coins: raise a weak enchant (12), a back costume per Wizard (12), the other enchants (12), and only then the weapon affix (6).
* Costumes and enchants you chose yourself are never replaced. The switch is "enchant" in Settings.

## Arena (script v1.18.0)

* From Lv 60: 5 fights a day, 1 MVP coin and 20k zeny per win, a weekly ranking against other players. It needs a signed-in game account.
* The script fields Crusader + Wizard + Knight (or Hunter), redraws until a bot shows up, and otherwise takes the opponent with the fewest points. A team you picked yourself stays.
* The party waits in town during the fights. The switch is "arena" in Settings.

## Mercenary healer (decoded)

* Available once you have 2+ characters. Hire 1, 3 or 8 hours, up to 24 h banked. Time only runs while hunting (online and offline).
* Price per hour = max(5,000, 500 × party's highest level): 10k/h at Lv 20, 25k/h at Lv 50, 49.5k/h at Lv 99.
* Every 4 s she heals the most hurt character below 80% HP for 45% of a level-10 Heal (about 6.3 × level HP: ~315 HP at Lv 50). She also casts Blessing and Increase AGI level 3 on everyone, but only if nobody in the field has those skills.
* She takes no party slot. She is much weaker than a Priest (a Lv 50 Priest heals ~780 per cast, several casts per 4 s).

Script policy (feature `mercenary`):
1. **No healer in the field** (nobody has Heal): keep her hired. This covers the time while a new Acolyte levels.
2. **A wipe in the last 30 min**: hire.
3. **Otherwise** hire only when she costs under 10% of your net zeny per hour (cheap insurance).
It buys the largest block (8/3/1 h) that keeps the zeny reserve, and tops up when under 1 h is left.

## Creating and leveling the missing characters

* Creating a character is free. Roster size = 3 × field slots (max 18). Field slots open at party Lv 12 / 20 / 28 / 38 / 48: on their own and free on new saves; older saves buy them once unlocked.
* Characters on the bench get **no exp**. So plan characters always take the seats first (see the long-term party above), and new characters are only created when they can hunt.
* **How exp is shared** (decoded): every hunter gets the full monster exp × (1 + 5% per extra hunter) in even split. In leader mode the leader gets 65% × hunters, the rest share 35%. A low character also gets a big level multiplier (×4 at Lv 1, ×1.5 at Lv 15, ×0.68 at Lv 30, ×0.3 at Lv 90).
* A character far below the map is "carried": its exp drops to 80% at 15 levels under the monsters, 35% at 25, 15% from 30 on. On a map within 10 levels of it, it gets 100%.
* Monster base exp grows slowly with level (Poring 150, Lv 37 monsters ~280). So for a Lv 1 newcomer, a map near its level is worth **~3–4× more exp** than the main party's map, even though the main party earns little meanwhile.

Script catch-up (features `leader` + `map`): when a field character is 15+ levels below the top, it becomes leader (65%) and the party hunts the map that gives *that character* the most exp (map level ≈ its level + 10, using real monster exp once the Codex has been opened). When the gap drops under 15, normal map choice resumes; even split returns under 5.

## Talents (decoded) and the buy order

* Account-wide tree, unlocks at party Lv 30. Each level costs zeny + Monster Essence (drops from every monster while the game is open).
* Pages: I = 40k + 15 essence per level (max 5, stars 3) · II = 200k + 30 (max 8) · III = 750k + 50 (max 10) · IV = 1.5M + 65 (max 10) · Mastery = 2M × level (MVP card/coin chance, cosmetic aura).
* A node needs a neighbour with a level. The next page opens when 60% of the previous page's levels are bought.
* Per level: role star +0.5% damage for that role (Physical / Caster) or −0.5% damage taken and +0.5% healing (Support / Tank) · attack speed +0.3% · cast time −0.3% · weapon ATK/MATK +1 · DEF/MDEF +1 · HP +6–14 · SP +2–8.

Buy order the script uses: value per zeny, where value = what the node does for *your field* (2 hunters = Physical, wizards = Caster, priest + crusader = Support/Tank):
1. Page I Physical star, attack speed (cheapest damage for 2 hunters), then Caster star and cast time once wizards are in.
2. Path nodes that unlock those, then the rest of page I up to 60% to open page II.
3. Same order on pages II–IV. The Mastery page is skipped (MVPs are yours).

## Codex and selling (decoded)

* **Map Codex:** each map asks for its monsters' materials in 5 tiers. Amount = drop rate × (50, 150, 350, 750, 1,550) × (2 up to Lv 30 maps, 3 to 50, 4 to 70, 5 above). Tiers 2–5 must be opened with zeny: 30k × (2, 3, 4 or 5)² × (tier − 1). Example: 120k for tier 2 on an early map, 3M for tier 5 on a Lv 80 map.
* Bonus per completed tier: **+0.5%, +0.5%, +1%, +1%, +4% exp**, for the whole account. That's 7% exp per map, 41 maps.
* **Equipment Codex:** the first piece of each item at each rarity adds +0.05% to +0.4% exp **and** loot.
* **Turn in for free tier 1 first, then sell the surplus.** Up to v1.5.2 the script never sold materials, which starved the party of zeny.
* The game already protects Codex, trial, request and daily materials from "sell material on drop"; offline, materials are always sold. Its "Sell all" button does **not** protect them, so the script never uses it.

Script (features `codex`, `talents`, `sell`):
1. Every 10 min: open Codex → "turn in on all hunts" → equipment tab → "turn in to all sets". These are the game's own buttons.
2. Open paid tiers only when cash is **rich** and the price is under 2 hours of net income (setting): for the current map, or when ≥ 50% of the materials are in your bag. Ranked by exp% per zeny together with talent levels.
3. Gear duplicates are sold by the game's own sell table (it keeps Codex-requested pieces).
4. A zeny reserve (setting) is never spent.

Change the plan: edit `DEFAULT_PLAN` in the script (classes + build ids). Build ids: `swordsman_vit, swordsman_agi, crusader_b, paladin, knight_b, lord_knight, acolyte_suporte, priest_b, priest_alt, high_priest, mage_firewall, mage_elemental, wizard_b, wizard_alt, high_wizard, sage_b, professor, archer_double, hunter_b, sniper, merchant_economia, blacksmith_b, whitesmith, thief_agi, assassin_b, assassin_cross` (full list in-game).

Alternatives: swap slot 5 to **Merchant → Blacksmith** if you want more drops (Blacksmith's relic class bonus is drop chance) at the cost of a 4th line.

## Cash: when to farm zeny, when to farm exp (v1.6, decoded from game 1.0.13)

| Mode | When | What changes |
|---|---|---|
| low | zeny < line, or falling below it within 3 h at the measured rate. Ends at 2 × line. | Best-paying map, cheapest potions, no paid Codex tiers, no "just in case" mercenary; refining waits for 2 × line. |
| ok | in between | Exp/gear maps, cheaper potions, refining. |
| rich | zeny ≥ 4 × line and ≥ 3 × reserve, not losing zeny | Automatic potions, paid Codex tiers, armor to the safe limit. |

Line = (highest level)² × 25 (setting): 10k at Lv 20, 40k at Lv 40, 90k at Lv 60.

* **Map income:** Σ drop rate × sell price of materials, including the map's treasure drops, times the monster's drop rolls. Maps you hunted 10+ min in the last 24 h use the measured net zeny/h (potions included); others are scaled from it by monster HP. Toy Factory (39) pays 312 z per kill against 48 at Marin Glacier (37).
* **Refining:** 150 × 1.5^level zeny plus 1 ore per try up to +4, which never fails: about 1,220 z per piece for +24 power. Then 60/40/40% and 2 ore. Up to the safe limit (Jellopy–Hollow +7, Ember/Shadow +6, Ruin/Storm +5, Zenith +4) a failure costs only zeny and ore; the script stops there.
* **Potions, HP per zeny:** Red 1.22 · Orange 0.54 · Yellow 0.27 · White 0.15 · Concentrated red 0.11. "Automatic" wants a potion that covers 20% of the missing HP, so big characters drink the dearest.

* **SP potions (v1.6.2, measured on a real Lv 37-49 party at Marin Glacier, about 3 min each way):** 293k/h on Blue Potions against 172k/h of loot; no HP potions at all. Two archers without them: kills −34%, loot 111k/h, potions 63k/h. So −121k/h became +48k/h. When potions cost over 40% of income (setting), fighters stop buying SP potions and never sit; casters and healers keep theirs. They return once income is 5 × the old potion cost.
* **Elunium:** 250 stay in the bag for the next gear tier; only what is above that goes into armor past +4.

* **Hunting mode (v1.14.0):** Auto tries Spread, Together and Puller on each map, 4 min at a time, up to two rounds each; a mode far behind stops after 90 s. Score = kills/h minus potion cost as a share of income, weighted by the cash mode (rich 0.25, ok 0.5, low 1). Each death per hour costs 2%. The chosen mode stays measured; another one must be 5% better, and a choice stands for 10 min. A wipe drops the mode on that map; Together is the fallback. A new party, 15% more power or 2 days start it again. Potion cost comes from the game's own counter.
* **Forge (v1.15.0):** order: a clearly better weapon; fuse damage weapons (common to uncommon = +15% weapon attack, then +17%, +19%; 100 points of spare pieces); 6 MVP coins on a lasting weapon; reroll until a damage weapon carries 14%+ attack (10% when zeny is low); then armor fragments go where one fragment gives most: missing worn pieces or gear Codex sets.
* **Gear Codex (v1.15.0):** each set wants one piece per slot and rarity. A piece gives 0.05-0.4% exp and loot, a finished tier 1% damage for the whole class line, for good (Jellopy novice: everyone). A common Jellopy set costs about 90 armor + 3 weapon fragments, Field 180 + 5, Hollow 360 + 10. The forge can only make common pieces for an unfinished set; higher tiers come from drops and cost zeny to open (paid only when cash is rich and half the pieces are ready).
* **Salvaging (v1.15.0):** common 1, uncommon 2, rare 4, epic 8 fragments; weapons give weapon fragments, and one of those converts into 10 armor fragments (back costs 15). A common Hollow piece sells for 400-1,300 z, so commons are dismantled while the forge has a use for fragments and sold when cash is low. Kept: the best copy each member could wear, pieces the Codex asks for, up to 100 points per damage weapon to fuse. Never: locked pieces, legendaries, epics of the last two families.
* **Codex tiers:** an open tier takes every matching drop until it is full, so its price counts those drops too.

* **Bosses (v1.8.0):** each mini-boss or MVP is fought once, weakest first, when it should take under 8 min and one hit is at most 12% of the tank's HP. A loss costs only the cooldown and is retried at 12% more power. Beaten bosses are then collected from the queue whenever they are ready (60-90 min for minis, 2-4 h for MVPs): same loot, no exp, and the hunt goes on. Three beaten minis open the MVP rooms.

* **Cards (v1.9.0):** socketing is free, so every card with a real effect for its wearer goes into current-family gear. A card comes back only when its piece is sold or dismantled, and a piece with cards cannot be used for fusion, so weak cards go to the album instead (one of each, reversible). Once a card is in the album, spare copies recycle for 10,000-30,000 zeny each. Strong cards and padlocked cards are never recycled. Album rewards start at 10 cards; 75 give 5% exp.

* **Daily quests (v1.9.1):** a daily pays 100,000-260,000 zeny, several hours of hunting income, and the weekly for 12 dailies pays about 3 million. The map choice therefore follows an open daily first (after class trials), on the map where it finishes soonest, if that takes under 3 hours.

* **Treasure Maps (v1.10.0):** a run is 120-150 monsters and a boss, about 5 minutes. The chest holds a jewel (2,000-4,000 zeny) and 3-8 armor fragments, so runs happen when the Forge lacks fragments, a daily asks for one, or the bag nears its cap of 50 maps. Maps with the "boss" rule go first: two chests for about 30 seconds more.

## Things the script leaves to you

* **MVPs, mini-bosses, the Queue, the Tower.** The rebirth trial needs an MVP level 80+ kill; the Tower needs 3 chars at 50+. Run these yourself (the script won't interrupt them).
* **Buying hunt slots** (100k / 600k / 2.5M / 5M / 8M zeny for slots 2–6, after the matching NPC request).
* Talent Mastery page, cooking, homunculus.
* Offline map: pick an EXP map in Hunt › Offline (offline gives 90% exp/zeny, no cards/coins).

## Tested

v1.6.0 (game 1.0.13, throwaway save edited to Lv 38 with its network cut off): sell-on-drop switched on, 8 kinds of surplus sold while Codex, quest and refining amounts stayed; 25 of 25 refines, all pieces +4 and the weapon +5; potions switched down and back; map choice went loot → gear once zeny passed 2 × line. All 222 number tables of the previous game build are unchanged in 1.0.13. Not tested: a real save, long-run zeny/h, a paid Codex tier under the new rule.

v1.5.2 (map logic run against a simulated party, old and new code side by side): a Lv 38 party with 4-6 of 10 Hollow pieces and 100,000 kills stays on the gear map with v1.5.1 and moves to EXP with v1.5.2. Also checked: owned-but-unworn pieces count, a newcomer gets their own hunt, 0 = never stop. Loaded in the live game on a throwaway save. Not tested on the real save.

v1.4 (a real save, in the app's browser pane): plan v5 matched the existing Swordsman to the tank slot, the Acolyte to Priest, both Archers to the Hunter slots, the Mage 30 to Wizard and the Merchant to Blacksmith. The field stayed tank + Acolyte + 2 Archers, hunting mode went to Together, and the Mage's rotation became Fire Ball 2+ › Fire Bolt (Thunderstorm not learned yet), set through the combat window opened from the party window. Characters outside the plan stay on the bench.

v1.2 (same throwaway save, headless): on load the old plan was replaced and the 2 existing characters were matched to the Priest and Crusader slots. The script then created Brena and Corvin for the two Archer slots; both went to the field and started the Archer trial. Codex: 2,000+ materials handed in, 4 tier-1s completed (the game's own header showed "4 tiers +2% exp"), 4 tier-2s opened at 120k each, and the window closed afterwards. Talents: 10 levels bought in value order (HP → path → ATK ×5 → Physical star). Mercenary: with Heal removed from the field she was hired for 8 h (124k) and her timer ran; with a healer present she was left alone. Catch-up chose Windy Hill (archer-line EXP map) for a Lv 4 archer. Not reached in testing: talent pages II–IV, Codex tiers 3–5, equipment-Codex hand-ins (they wait 5 min after a piece drops).


Ran on a fresh throwaway save in a headless browser: build pick, Swordsman trial (moved to Lunatic Fields, turned in, promoted), auto-created a 2nd character, Acolyte "3 different maps" trial (rotated Fabre → Lunatic → Training Grounds, promoted), quest claims, cinematics, map switching. Second-class, rebirth, storage and late-game map choices are implemented from the code but were **not** reached in testing.
