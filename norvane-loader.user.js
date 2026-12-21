// ==UserScript==
// @name         Norvane Idle Autoplayer (auto-update loader)
// @namespace    norvane-autoplayer-loader
// @version      1.0.0
// @description  Loads the latest Norvane Idle Autoplayer from GitHub on every page load. Install this instead of the full script.
// @match        https://ro-idle.pages.dev/*
// @grant        none
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-loader.user.js
// @downloadURL  https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-loader.user.js
// ==/UserScript==

/*
 * Every reload: download norvane-autoplayer.user.js from GitHub (bypassing the browser cache)
 * and run it. A copy is kept in localStorage, so the bot still starts if GitHub is unreachable.
 * GitHub's raw server can serve a copy up to ~5 minutes old right after a push.
 */
(async () => {
  'use strict';
  const SRC = 'https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-autoplayer.user.js';
  const CACHE = 'nva.loader.cache';
  let code = null;
  let from = 'GitHub';
  try {
    const r = await fetch(SRC + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    code = await r.text();
    if (!code.includes('==UserScript==')) throw new Error('unexpected content');
    localStorage.setItem(CACHE, code);
  } catch (e) {
    code = localStorage.getItem(CACHE);
    from = 'cached copy (GitHub: ' + e.message + ')';
  }
  if (!code) { console.warn('[NVA loader] could not load the autoplayer and no cached copy exists'); return; }
  const version = (code.match(/@version\s+(\S+)/) || [])[1] || '?';
  window.NVA_LOADER = { from, version, at: new Date().toISOString() };
  const s = document.createElement('script');
  s.textContent = code + '\n//# sourceURL=norvane-autoplayer.user.js';
  (document.head || document.documentElement).appendChild(s);
  s.remove();
  console.log(`[NVA loader] autoplayer ${version} from ${from}`);
})();
