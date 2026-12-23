# Norvane Idle Autoplayer

A Violentmonkey userscript that plays [Norvane Idle](https://ro-idle.pages.dev/): map choice, class trials, builds, gear, quests, party composition, the mercenary healer, talents and the Codex. It acts only through the game's own buttons and handlers.

Strategy notes and the mechanics behind every decision: [STRATEGY.md](STRATEGY.md).

## Install (auto-updating)

1. Remove any older copy of "Norvane Idle Autoplayer" from Violentmonkey (two copies would fight).
2. Open [norvane-loader.user.js (raw)](https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-loader.user.js). Violentmonkey shows an install page. Click **Install**.
3. Reload the game tab. The panel appears bottom-right.

The loader downloads the latest `norvane-autoplayer.user.js` from this repo on **every page reload** and keeps a copy in case GitHub is unreachable. After a push, GitHub can serve the old copy for up to ~5 minutes.

Settings → bottom line shows which version was loaded and from where. In the browser console: `NVA_LOADER`.

## Files

| File | What it is |
|---|---|
| `norvane-loader.user.js` | Tiny loader to install in Violentmonkey. Rarely changes. |
| `norvane-autoplayer.user.js` | The autoplayer itself. Edit this; push; reload the game. |
| `AGENTS.md`, `ROADMAP.md`, `MECHANICS.md` | Working rules, checklist, list of every game mechanic. |
| `STRATEGY.md` | Decoded game mechanics, recommended party, panel guide. |

Alternative: install `norvane-autoplayer.user.js` directly. Violentmonkey then updates it from this repo on its own schedule (about once a day, or Violentmonkey → "Check for updates"), and only when `@version` goes up.
