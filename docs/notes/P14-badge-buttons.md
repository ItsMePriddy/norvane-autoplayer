# P14: buttons with a count badge (v1.29.3, 12-28)

**Finding.** At 50 of 50 Treasure Maps the game puts a badge inside two buttons of the wide window: `Hunt` becomes "Hunt1", `Treasures` becomes "Treasures!". The script looked for the exact words, so it could neither open the map list nor run a Treasure Map. It could not clear the pile that caused the badge, so nothing ended the state.

**Evidence.**
* L1: v1.29.2, 50 maps, "could not open ... from the map list" every 20 to 30 s, on two different maps.
* L2 (`l2/c-badge.js`, 50 maps, 1500 px): v1.29.2 fails 3 of 3 tries, v1.29.3 switches at the first.
* L3 (`eng/simbadge.js`): map list and Treasure Maps, with and without badge; v1.29.2 fails both with it.
* Game code: badge is a `span.skill-dot` inside the button; the Hunt one shows only while the maps are at the limit.

**Decision.** `label(b)`: the button's text without its `.skill-dot`. Used for the menus, the buttons beside the map, the catalog and the town tabs.

**Also seen.** The browser pane's storage was empty after a restart, so the script's settings and memory were gone (the game save comes back from the cloud). They were put back by hand from a live reading: switches, plan, Sage seat, plan seats. Lost: hunting mode measurements, which are measured again.

**Open.** The script could keep a copy of its settings outside the page. Not built.
