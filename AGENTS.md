# Norvane Idle Autoplayer: working rules

Userscript that plays https://ro-idle.pages.dev/ ("Norvane Idle"). **Resume here:** read this file and `ROADMAP.md`, then continue at the first open box.

## Files

| Path | What |
|---|---|
| `norvane-autoplayer.user.js` | The script, about 3,000 lines. Search and read ranges, never the whole file |
| `norvane-loader.user.js` | Loads the script from `main` on each page reload (GitHub may serve the old copy for 5 min) |
| `ROADMAP.md` | The checklist: phase, task, status, link to note |
| `MECHANICS.md` | Every mechanic with its decision and reason. `coverage.js` checks it against the game |
| `STRATEGY.md` | Decoded rules, player guide |
| `docs/notes/` | One note per task, 40 lines at most |
| `docs/archive/` | Old simulation tables, not evidence |
| `../lab/` | Game bundles, test tools, save copies, raw results. Holds the player's save: **never commit or upload it** |

## Evidence levels

| Level | Source | May decide |
|---|---|---|
| **L1** | The player's real save in the app's browser pane | Everything, final word |
| **L2** | `lab/l2/run.js`: the real game page, signed out, on a copy of the save | Screens parties, builds, gear, bosses (matched L1: 277k and 278k exp/h). **Not** hunting modes. `docs/notes/P0-match-test.md` |
| **L3** | `lab/eng/`: the engine in Node | Formulas, legality, crashes. **Never** speed, party or skill choices |

* Code and live behaviour outrank the in-game Guide (it says Tower Lv 50; the code says 70).
* Compare exp/h, net zeny/h, deaths. The kill counter counts double at times: only against itself.
* Tests alternate A-B-A-B, 3 rounds of 4 min or more; windows differ by about 11%, so a 10% gap needs about 20 windows a side. A difference smaller than the spread between rounds is a tie; a tie changes nothing.
* A choice that rests on old simulations is tagged `unverified`.

## Commands (run in `lab/`)

```
node eng/all.js                              all suites in parallel, 25 s
node --check ../repo/norvane-autoplayer.user.js
node ../repo/coverage.js bundles/<index-*.js> [--open]   gaps and undecided names
node l2/run.js <cases.js> <minutes> <parallel> <warmup s>   real game on a save copy
```

`l2/cycle.js` runs unchanged on L1 and L2: it cycles the hunting modes and samples every 5 s.

## Safety

* One place at a time: the player's own game tab stays closed while the pane plays.
* On the real save only the script and the game's own buttons act. Never edit saved data there. Try-outs go to L2.
* Never delete characters, never touch the player's own custom builds, never go under the zeny reserve.
* Rebirth cannot be undone: name the character and timing to the player before it is switched on for the first time.
* Never put save data, names or account details in this repo.

## Release

1. One topic per release. New test for the new behaviour, all suites, `--check`, coverage.
2. Review the diff; load the build on L2, then L1; compare state before and after; check the Log tab.
3. Bump `@version`, commit, `git fetch`, push to `main` (the player's standing wish). Confirm the live panel shows it. Tick `ROADMAP.md`.

After a game update: download the new bundle, run coverage, re-test what the patch touched.

## Subagents

At most 3 at once, at most 2 running tests, **only one editing the script**. Note format: Finding / Evidence (level, numbers, code position) / Decision / Script change / Open questions. Reply in 15 lines or fewer.
Working files are CRLF: normalise before text edits, write CRLF back.
