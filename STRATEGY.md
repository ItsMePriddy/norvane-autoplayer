# Norvane Idle — progression notes + autoplayer guide

Everything below was read out of the game's own code (bundle `index-CswBwv4l.js`, Dec 2026), not guessed.
If the game updates, numbers may drift.

## Install the autoplayer (Violentmonkey)

1. Remove any older copy of the autoplayer from Violentmonkey.
2. Open https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-loader.user.js and click **Install**. This loader pulls the latest autoplayer from GitHub on every reload, so updates need no copy-pasting.
3. Reload the game tab. A panel appears bottom-right. Drag its header to move it; `_` shrinks it to one status line.

## The panel (v1.3)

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
| collect | Storage "collect all" (boss drops), patch gifts. |
| create | Fills a free party slot with a new character (the plan decides its class at Job 10). |
| leader | When the level gap in the field is ≥ 15, makes the lowest character leader (gets 65% of exp); back to even split when the gap is < 5. |
| huntMode | Sets the party to **Puller** once 3+ characters hunt. |
| map | Picks the map (below). Never interrupts Tower or boss fights. |

Stops driving the UI for 20 s whenever you click or type, so you can play alongside it.

## Map choice (the core rule)

* **Every map drops gear sets for exactly 2 class lines** (plus Training Grounds for all). Gear drops only for lines someone in the party wears, picked at random among them.
  Lines: guardian = Swordsman/Knight/Crusader · arcane = Mage/Wizard/Sage · devout = Acolyte/Priest/Monk · ranger = Archer/Hunter/Bard/Dancer · merchant = Merchant/Blacksmith/Alchemist · shade = Thief/Assassin/Rogue.
* **Power ≈ gear tier.** Map recommended power = 100 × (tier+1) + 30: Jellopy 130, Field 230, Hollow 330, Ember 430, Shadow 530, Ruin 630, Storm 730, Zenith 830. Rarity +10, each affix +10, each refine +6 per piece.
* **Exp:** each kill gives `base × (1 + 5% × (members−1))`, split evenly (or 65% to the leader). Full exp while monsters are 0–10 levels above you; beyond +10 it drops 5%/level (floor 25%).
* Maps unlock when anyone in the party reaches the map's level.

Script logic: eligible = unlocked, ≤ party avg level + 3, and gear not more than one tier behind.
1. A trial/request/daily objective on a map → go there (rotates maps for the Acolyte/Priest "different maps" trials).
2. Someone lacks 8/10 pieces of the best eligible set → the map of that tier whose 2 lines cover the most missing pieces.
3. Otherwise → the highest EXP-tagged map.
4. Two wipes on a map within 15 min → that map is benched for 30 min.

| Tier | Maps (level · lines · EXP/LOOT) |
|---|---|
| Field | Lunatic Fields 3 devout/merchant L · Fabre Nest 6 shade/guardian E · Geffen Fields 9 shade/guardian L · Windy Hill 11 ranger/arcane E · Picky Desert 12 merchant/guardian L · **Mandragora Field 15 arcane/devout E** · Wormtail Plains 17 ranger/shade L · Prontera Sewers 19 ranger/shade L |
| Hollow | Thief Bug Nest 21 shade/ranger E · Payon Crypt 23 shade/ranger L · **Smokie Grove 26 arcane/guardian L** · Poporing Swamp 28 devout/merchant E · Ant Hell 31 guardian/ranger L · **Marin Glacier 37 arcane/devout E** · Toy Factory 39 merchant/shade L |
| Ember | Orc Fields 44 / Wolf Plains 45 ranger/merchant L · Steel Hive 48 ranger/merchant E · **Goblin Camp 48 guardian/arcane L** · Orc Dungeon 52 / Morroc Ruins 55 / Deep Pyramid 58 / Riverbank 58 devout/shade L |
| Shadow | **Drowned Grotto 61 guardian/devout E** · Dark Forest 62 ranger/shade L · Mjolnir Mountains 67 / Kunlun Cave 68 arcane/merchant L |
| Ruin | Forgotten Temple 73 devout/shade E · Juno Fields 76 / Clock Tower 78 merchant/guardian L · Osiris Chamber 79 ranger/arcane L |
| Storm | Windy Peak 81 arcane/ranger E · **Dragon's Nest 84 guardian/devout E** · Lighthalzen Scrapyard 85 merchant/shade L |
| Zenith | Turtle Island 89 / Floating Nest 90 ranger/devout L · Fortress of the Ancients 92 merchant/arcane E · Blood Garden 94 shade/guardian E · Amatsu Dungeon / Glast Heim Prison 97 shade/guardian L |

Bold = maps that serve two lines of the long-term party below (guardian, devout, arcane).

## The long-term party (v1.3 plan)

Chosen from the game's numbers alone, not from whoever you have now. **Plan order = field priority**: with N field slots, slots 1..N hunt.

1. **Swordsman → Crusader → Paladin** (`swordsman_vit` → `crusader_b` → `paladin`). VIT tank: Provoke, Auto Guard, Grand Cross. Puller.
2. **Acolyte → Priest → High Priest** (`acolyte_suporte` → `priest_b` → `high_priest`). Heal, Kyrie, Magnificat, Gloria, Blessing, Increase AGI, Resurrection.
3–6. **Mage → Wizard → High Wizard** ×4 (`mage_firewall` → `wizard_b` → `high_wizard`). Storm Gust first in the rotation, then Lord of Vermilion, Jupitel, Meteor; High Wizard adds Gravitation.

Why (decoded):
* **Storm Gust covers 9× the area of any other AoE.** The game gives Storm Gust radius 4.5 and Meteor Storm 3.5. Every other area skill (Bowling Bash, Arrow Shower, Magnus Exorcismus, Lord of Vermilion, Grand Cross) uses the default radius 1.5. Storm Gust also freezes what it hits.
* **Puller mode** stacks a pack on the tank. Four Storm Gusts clear the whole pack, so kills per minute (exp, zeny, drops, Codex materials) scale with pack size.
* **Talents:** the Caster star gives +0.5% damage per caster per level. With 4 casters each level is worth 2%, the best value on every page.
* **Gear costs nothing extra.** Each kill has a fixed chance to drop a set piece, and it goes to a line present in the party. Stacking one class line doesn't lower the total drop rate. Lines: guardian, devout, arcane. Maps serving two of them: Mandragora Field 15, Smokie Grove 26, Marin Glacier 37, Goblin Camp 48, Drowned Grotto 61, **Dragon's Nest 84 (EXP)**.
* **What was dropped:** a Knight (Bowling Bash, radius 1.5) and Hunters (mostly single target). Wizards' Jupitel covers single-target fights such as map bosses.

What the script does to your roster (features `lineup`, `create`, `builds`):
1. Matches your characters to plan slots by class, highest level first. A character already on a plan class counts; leftovers are "outside the plan".
2. Creates the missing plan characters one at a time, straight into the field. If the roster is full (3 × field slots), the panel says so; it **never deletes** a character.
3. Fills the field in plan order. When a plan character needs a seat, it benches characters outside the plan first (lowest level first).
4. Puts every plan character on the plan's build. A build sets stats, skills and the skill rotation. Build changes are free up to Lv 20 and once after that, then cost Lv × 1,500 zeny (75k at Lv 50). It never spends below the zeny reserve.
5. Sets the Crusader as puller.

New characters start at Lv 1 and catch up through leader mode on maps near their level (see below). The mercenary heals until the Priest learns Heal.

**Correction to v1.0's claim:** I said doubling a class line makes sets finish twice as fast. The code says otherwise: each kill on a map has a fixed 3.2% chance (1.6% × the map's 2 lines) to drop a set piece, and the piece goes to a line someone in the party has. Two characters on one line *share* those drops. What matters is that the party has at least one of the map's two lines; the map picker already does this.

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

* Creating a character is free. Roster size = 3 × field slots (max 18). Field slots open at party Lv 12 / 20 / 28 / 38 / 48 (or through NPC requests on newer saves).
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
* Zeny from selling materials is tiny next to this (Jellopy sells for a few zeny; 70 of them complete tier 1 of the Training Grounds). **Turn in first, sell only true surplus.**
* The game already protects Codex, trial, request and daily materials from "sell material on drop"; offline, materials are always sold. Its "Sell all" button does **not** protect them, so the script never uses it.

Script (features `codex`, `talents`, `sell`):
1. Every 10 min: open Codex → "turn in on all hunts" → equipment tab → "turn in to all sets". These are the game's own buttons.
2. Open paid tiers when the materials for them are mostly in your bag (≥ 50%), ranked by exp% per zeny together with talent levels.
3. Gear duplicates are sold by the game's own sell table (it keeps Codex-requested pieces).
4. A zeny reserve (setting) is never spent.

Change the plan: edit `DEFAULT_PLAN` in the script (classes + build ids). Build ids: `swordsman_vit, swordsman_agi, crusader_b, paladin, knight_b, lord_knight, acolyte_suporte, priest_b, priest_alt, high_priest, mage_firewall, mage_elemental, wizard_b, wizard_alt, high_wizard, sage_b, professor, archer_double, hunter_b, sniper, merchant_economia, blacksmith_b, whitesmith, thief_agi, assassin_b, assassin_cross` (full list in-game).

Alternatives: swap slot 5 to **Merchant → Blacksmith** if you want more drops (Blacksmith's relic class bonus is drop chance) at the cost of a 4th line.

## Things the script leaves to you

* **MVPs, mini-bosses, the Queue, the Tower.** The rebirth trial needs an MVP level 80+ kill; the Tower needs 3 chars at 50+. Run these yourself (the script won't interrupt them).
* **Buying hunt slots** (100k / 600k / 2.5M / 5M / 8M zeny for slots 2–6, after the matching NPC request).
* Talent Mastery page, set-tier payments in the equipment Codex, refine/fusion, cards, cooking, homunculus.
* Offline map: pick an EXP map in Hunt › Offline (offline gives 90% exp/zeny, no cards/coins).

## Tested

v1.2 (same throwaway save, headless): on load the old plan was replaced and the 2 existing characters were matched to the Priest and Crusader slots. The script then created Brena and Corvin for the two Archer slots; both went to the field and started the Archer trial. Codex: 2,000+ materials handed in, 4 tier-1s completed (the game's own header showed "4 tiers +2% exp"), 4 tier-2s opened at 120k each, and the window closed afterwards. Talents: 10 levels bought in value order (HP → path → ATK ×5 → Physical star). Mercenary: with Heal removed from the field she was hired for 8 h (124k) and her timer ran; with a healer present she was left alone. Catch-up chose Windy Hill (archer-line EXP map) for a Lv 4 archer. Not reached in testing: talent pages II–IV, Codex tiers 3–5, equipment-Codex hand-ins (they wait 5 min after a piece drops).


Ran on a fresh throwaway save in a headless browser: build pick, Swordsman trial (moved to Lunatic Fields, turned in, promoted), auto-created a 2nd character, Acolyte "3 different maps" trial (rotated Fabre → Lunatic → Training Grounds, promoted), quest claims, cinematics, map switching. Second-class, rebirth, storage and late-game map choices are implemented from the code but were **not** reached in testing.
