// ==UserScript==
// @name         Norvane Idle Autoplayer
// @namespace    norvane-autoplayer
// @version      1.32.1
// @description  Autoplayer for Norvane Idle (ro-idle.pages.dev): map progression, jobs, builds, gear, quests, party.
// @match        https://ro-idle.pages.dev/*
// @grant        none
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-autoplayer.user.js
// @downloadURL  https://raw.githubusercontent.com/ItsMePriddy/norvane-autoplayer/main/norvane-autoplayer.user.js
// ==/UserScript==

/*
 * How it works
 *  - Reads the live game state straight from React (the game keeps it in a ref).
 *  - Acts through the game's OWN handlers (the same functions its buttons call),
 *    found on mounted React components by prop name. When a handler only exists
 *    inside a window, the script opens that window, calls it, and closes it.
 *  - Nothing is written to the save directly; every change goes through the game.
 *
 * Panel: bottom-right (drag the header to move). Tabs: Overview (now / up next / milestones),
 *  Party (levels, exp/h, ETAs, gear), Maps (every map's status), Plan, Log, Settings.
 * Console: window.NVA exposes state(), decideRoom(), forecast(), config, log.
 */
(function () {
  'use strict';
  const VERSION = '1.32.1';
  const LS_KEY = 'nva.config.v1';
  const LS_MEM = 'nva.memory.v1';

  // ---------------------------------------------------------------- data ---
  // [roomId, recommendedLevel, setFamily, classLinesThatGetGear, isExpMap]
  // Fallback only: live data from the game replaces it when the Hunt window is opened.
  const ROOMS_STATIC = [
    ['room_poring', 1, 'jellopy', 'novice,guardian,arcane,ranger,devout,merchant,shade', 1],
    ['room_lunatic', 3, 'field', 'devout,merchant', 0],
    ['room_fabre', 6, 'field', 'shade,guardian', 1],
    ['room_campos_geffen', 9, 'field', 'shade,guardian', 0],
    ['room_hornet', 11, 'field', 'ranger,arcane', 1],
    ['room_picky', 12, 'field', 'merchant,guardian', 0],
    ['room_roda', 15, 'field', 'arcane,devout', 1],
    ['room_wormtail', 17, 'field', 'ranger,shade', 0],
    ['room_esgoto', 19, 'field', 'ranger,shade', 0],
    ['room_thiefbug', 21, 'hollow', 'shade,ranger', 1],
    ['room_cripta_payon', 23, 'hollow', 'shade,ranger', 0],
    ['room_smokie', 26, 'hollow', 'arcane,guardian', 0],
    ['room_poporing', 28, 'hollow', 'devout,merchant', 1],
    ['room_formigueiro', 31, 'hollow', 'guardian,ranger', 0],
    ['room_marin', 37, 'hollow', 'arcane,devout', 1],
    ['room_brinquedos', 39, 'hollow', 'merchant,shade', 0],
    ['room_campos_orcs', 44, 'ember', 'ranger,merchant', 0],
    ['room_planicie_lobos', 45, 'ember', 'ranger,merchant', 0],
    ['room_steel', 48, 'ember', 'ranger,merchant', 1],
    ['room_goblin', 48, 'ember', 'guardian,arcane', 0],
    ['room_masmorra_orcs', 52, 'ember', 'devout,shade', 0],
    ['room_mummy', 55, 'ember', 'devout,shade', 0],
    ['room_piramide_funda', 58, 'ember', 'devout,shade', 0],
    ['room_margem_rio', 58, 'ember', 'devout,shade', 0],
    ['room_ghoul', 61, 'shadow', 'guardian,devout', 1],
    ['room_dustiness', 62, 'shadow', 'ranger,shade', 0],
    ['room_mjolnir', 67, 'shadow', 'arcane,merchant', 0],
    ['room_dokebi', 68, 'shadow', 'arcane,merchant', 0],
    ['room_requiem', 73, 'ruin', 'devout,shade', 1],
    ['room_campos_juno', 76, 'ruin', 'merchant,guardian', 0],
    ['room_rideword', 78, 'ruin', 'merchant,guardian', 0],
    ['room_esfinge', 79, 'ruin', 'ranger,arcane', 0],
    ['room_harpy', 81, 'storm', 'arcane,ranger', 1],
    ['room_dragon', 84, 'storm', 'guardian,devout', 1],
    ['room_metaling', 85, 'storm', 'merchant,shade', 0],
    ['room_ilha_tartaruga', 89, 'zenith', 'ranger,devout', 0],
    ['room_novus', 90, 'zenith', 'ranger,devout', 0],
    ['room_solider', 92, 'zenith', 'merchant,arcane', 1],
    ['room_butterfly', 94, 'zenith', 'shade,guardian', 1],
    ['room_amatsu', 97, 'zenith', 'shade,guardian', 0],
    ['room_prisao_gh', 97, 'zenith', 'shade,guardian', 0],
  ];
  // Gear families in tier order. Recommended power of a map = 100 * (tier + 1) + 30.
  const FAMILIES = ['jellopy', 'field', 'hollow', 'ember', 'shadow', 'ruin', 'storm', 'zenith'];
  const SET_SLOTS = ['weapon', 'armor', 'shield', 'head_top', 'head_mid', 'head_low', 'garment', 'shoes', 'accessory1', 'accessory2'];
  const recPower = (fam) => 100 * (FAMILIES.indexOf(fam) + 1) + 30;

  // Which gear line each job wears (map sets drop per line).
  const LINE_OF = {
    novice: 'novice', super_novice: 'novice',
    swordsman: 'guardian', knight: 'guardian', crusader: 'guardian',
    mage: 'arcane', wizard: 'arcane', sage: 'arcane',
    archer: 'ranger', hunter: 'ranger', bard: 'ranger', dancer: 'ranger',
    acolyte: 'devout', priest: 'devout', monk: 'devout',
    merchant: 'merchant', blacksmith: 'merchant', alchemist: 'merchant',
    thief: 'shade', assassin: 'shade', rogue: 'shade',
  };
  const FIRST_JOBS = ['swordsman', 'mage', 'archer', 'acolyte', 'merchant', 'thief'];

  // English map names (the game's own translation).
  const ROOM_NAMES = {
    room_poring: 'Training Grounds', room_lunatic: 'Lunatic Fields', room_fabre: 'Fabre Nest', room_campos_geffen: 'Geffen Fields',
    room_hornet: 'Windy Hill', room_picky: 'Picky Desert', room_roda: 'Mandragora Field', room_wormtail: 'Wormtail Plains',
    room_esgoto: 'Prontera Sewers', room_thiefbug: 'Thief Bug Nest', room_cripta_payon: 'Payon Crypt', room_smokie: 'Smokie Grove',
    room_poporing: 'Poporing Swamp', room_formigueiro: 'Ant Hell', room_marin: 'Marin Glacier', room_brinquedos: 'Toy Factory',
    room_campos_orcs: 'Orc Fields', room_planicie_lobos: 'Wolf Plains', room_steel: 'Steel Hive', room_goblin: 'Goblin Camp',
    room_masmorra_orcs: 'Orc Dungeon', room_mummy: 'Morroc Ruins', room_piramide_funda: 'Deep Pyramid', room_margem_rio: 'Riverbank',
    room_ghoul: 'Drowned Grotto', room_dustiness: 'Dark Forest', room_mjolnir: 'Mjolnir Mountains', room_dokebi: 'Kunlun Cave',
    room_requiem: 'Forgotten Temple', room_campos_juno: 'Juno Fields', room_rideword: 'Clock Tower', room_esfinge: 'Osiris Chamber',
    room_harpy: 'Windy Peak', room_dragon: "Dragon's Nest", room_metaling: 'Lighthalzen Scrapyard', room_ilha_tartaruga: 'Turtle Island',
    room_novus: 'Floating Nest', room_solider: 'Fortress of the Ancients', room_butterfly: 'Blood Garden', room_amatsu: 'Amatsu Dungeon',
    room_prisao_gh: 'Glast Heim Prison',
  };
  const roomName = (id) => ROOM_NAMES[id] || (id ? String(id).replace(/^room_/, '') : 'town');
  const LINE_LABEL = { guardian: 'Swordsman', arcane: 'Mage', ranger: 'Archer', devout: 'Acolyte', merchant: 'Merchant', shade: 'Thief', novice: 'Novice' };
  const title = (s) => (s ? String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '');

  // Exp needed per level (index = level - 1), copied from the game's tables. Last entry = max level.
  const EXP_BASE = [548,894,1486,2173,3152,3732,4112,4441,4866,5337,5804,5883,6106,6424,7026,7624,7981,8336,8689,9134,9670,10296,11012,12095,12986,13872,14753,15628,16498,17362,18221,19074,19923,20947,21604,23334,24606,25871,26682,27932,29175,29969,31636,32856,33194,34836,36468,38523,40565,42165,43754,45334,46903,48463,50013,51976,53084,54605,56116,57618,58277,60593,63721,66005,69097,72171,74407,77445,89404,103722,113105,124848,130898,136110,143684,149620,154725,158216,175461,194586,215795,239316,265401,294329,326410,361988,401444,445201,493727,547543,607225,673412,746813,828215,918490,1018605,1129632,1252761,9999999];
  const EXP_TRANS = [658,1073,1783,2608,3782,4478,4935,5330,5839,6404,6965,7060,7328,7708,8431,9149,9578,10004,10427,11874,12571,13385,14315,15724,17124,18034,19179,20316,21447,22571,23687,24797,25900,27231,28085,30334,31988,33632,34687,39106,40845,41956,44291,45998,46472,48771,51056,53933,56792,59031,61256,63467,65665,67848,70018,72766,74317,76447,78562,86427,87416,90889,95582,99008,103646,108256,111611,116167,134106,155583,169658,187272,196347,204165,215526,224430,232088,237325,257972,280415,304811,331329,360154,391487,425546,462568,502811,546555,594105,645792,701975,763046,829431,901591,980029,1065291,1157971,1258714,9999999];
  const JOB_EXP = {
    novice: [10,18,28,40,91,151,205,268,340,999],
    first: [60,130,260,460,780,1060,1300,1560,1910,2290,2680,2990,3340,3740,4360,4970,5530,6120,6700,8090,8920,9970,11080,12690,14440,15850,17400,19220,21060,22870,24910,26840,29080,31320,33300,37110,40500,43570,46180,53510,57200,60310,65690,70090,72130,77540,83320,90120,97180,99999],
    second: [2500,4200,7000,10300,15900,18900,20900,22600,24900,28800,31500,32000,33300,35100,40500,44100,46300,48500,50700,56000,59400,63500,68100,75000,85700,90500,96600,102600,108600,119700,126000,132300,138600,146100,157500,170600,180400,190300,196800,214900,225200,232000,245700,255900,279300,294000,308700,327000,345400,999999],
    super_novice: null, // filled in below: 1-48 as a first class, then its own
    novice_high: [11,20,31,44,100,166,226,295,374,999],
    first_high: [100,200,350,550,800,1100,1450,1850,2300,2800,3350,3950,4600,5300,6050,6850,7700,8600,9550,10550,11600,12700,13850,15050,16300,17600,18950,20350,21800,23300,24850,26450,28100,29800,31550,33350,35200,37100,39050,41050,43100,45200,47350,49550,51800,54100,56450,58850,61300,99999],
    trans: [1354,1624,1949,2339,2807,3368,4042,4850,5820,6984,8381,10057,12069,14483,17379,20855,25026,30031,36037,43245,51894,55163,58638,62333,66260,70434,74871,79588,84602,89932,95598,101620,108023,114828,122062,129752,137926,146616,155853,165671,176109,187203,198997,211534,224861,239027,254086,270093,287109,305197,324424,344863,366589,389684,414234,440331,468072,497561,528907,562228,597649,635300,675324,717870,763096,811171,862274,916598,974343,999999],
  };
  JOB_EXP.super_novice = JOB_EXP.first.slice(0, 48).concat([99132,109045,119950,131945,145139,159653,175618,193180,212498,233748,257123,282835,311119,342231,376454,414099,455509,501060,551166,606282,617195,628305,639614,651127,662848,674779,686925,699290,711877,724691,737735,751014,764533,778294,792303,806565,821083,835863,850908,866224,881817,897689,913848,930297,947042,964089,981443,999109,1017092,1035400,9999999]);
  const MAX_BASE = 99;
  // Rebirth class of each job (the game switches to these exp tables after rebirth).
  const REBIRTH = { novice: 'novice_high', swordsman: 'swordsman_high', mage: 'mage_high', archer: 'archer_high', acolyte: 'acolyte_high', merchant: 'merchant_high', thief: 'thief_high', knight: 'lord_knight', wizard: 'high_wizard', hunter: 'sniper', priest: 'high_priest', blacksmith: 'whitesmith', assassin: 'assassin_cross', crusader: 'paladin', sage: 'professor', bard: 'clown', dancer: 'gypsy', monk: 'champion', alchemist: 'creator', rogue: 'stalker' };
  // Party slot prices (slot number -> zeny). Some saves open slots through NPC requests instead.
  const SLOT_COST = { 2: 1e5, 3: 6e5, 4: 25e5, 5: 5e6, 6: 8e6 };

  // Long-term party, in FIELD PRIORITY order: with N field slots, the first N hunt.
  // Measured on a real save (Thief Bug Nest, 4 slots, ~2.3 min each):
  //   Swordsman + Mage 30 + Mage 24 + Acolyte, Together ......  76 kills/min (mages 5-8k dmg/min)
  //   Swordsman + Archer 33 + Archer 27 + Acolyte, Together ... 123 kills/min (archers 21-23k dmg/min)
  //   same archers, Puller mode ............................... 105 kills/min
  // Discord (Dec 2026): basic-attack builds lead; Sniper rated A/S-tier farmer; a top farm party is
  // Trapper Sniper + AoE High Wizard + Whitesmith; Paladin + Priest + damage is the standard core.
  // Total gear drops per kill are fixed per map, so stacking one class line costs no gear.
  // Characters are matched by class (highest level first); missing ones are created; the rest
  // go to the bench when a plan character needs the seat.
  //
  // Plan order is also the ORDER CHARACTERS JOIN, one per field slot. Slots open by themselves
  // when the party's highest level reaches 12 / 20 / 28 / 38 / 48 (decoded), so a new save goes:
  //   Lv 1-11  Swordsman alone (tank build survives without heals; leads, opens maps)
  //   Lv 12    + Archer            mercenary heals (5-6k zeny/h this early)
  //   Lv 20    + Mage              3 characters at Lv 25: 3,530 kills/h, against 2,420 with a second Archer
  //   Lv 28    + Acolyte           Hollow maps start to hurt; without a Priest later, potions cost millions/h
  //   Lv 38    + Mage              Lv 36: 5,060 kills/h, against 4,080 with a second Archer
  //   Lv 48    + Swordsman         becomes the Knight (Bowling Bash), a third of the damage at Lv 62
  // Measured by running parties through the game's own engine (STRATEGY.md, "The long-term party").
  // Every newcomer starts at Lv 1 (bench gets no exp); the catch-up rule levels it fast.
  const PLAN_VERSION = 7;
  const SLOT_LEVEL = { 1: 1, 2: 12, 3: 20, 4: 28, 5: 38, 6: 48 };
  const WIZARD = { first: 'mage', second: 'wizard', b1: 'mage_firewall', b2: 'wizard_b', bT: 'wizard_b', role: 'AoE' }; // reborn too: more kills than the Gravitation build (P10-reborn-party.md)
  const DEFAULT_PLAN = [
    { first: 'swordsman', second: 'crusader', b1: 'swordsman_vit', b2: 'crusader_b', bT: 'paladin', role: 'tank', tank: true },
    { first: 'archer', second: 'hunter', b1: 'archer_double', b2: 'hunter_b', bT: 'sniper', role: 'damage on single and flying targets' },
    { ...WIZARD },
    { first: 'acolyte', second: 'priest', b1: 'acolyte_suporte', b2: 'priest_b', bT: 'high_priest', role: 'healer / buffs (mercenary heals until then)' },
    { ...WIZARD },
    { first: 'swordsman', second: 'knight', b1: 'swordsman_agi', b2: 'knight_b', bT: 'lord_knight', role: 'damage: Bowling Bash' },
  ];

  // Once the plan above is Lv 99 and geared, these are levelled one at a time in the last plan seat (docs/notes/P5-route.md).
  // Characters outside the plan that fit a line are used first; the others are created.
  const ALTS = [
    { first: 'archer', second: 'bard', b1: 'archer_double', b2: 'bard_b', bT: 'clown', role: 'extra: songs' },
    { first: 'merchant', second: 'alchemist', b1: 'merchant_economia', b2: 'alchemist_alt', bT: 'creator', role: 'extra: area damage' },
    { first: 'swordsman', second: 'crusader', b1: 'swordsman_vit', b2: 'crusader_b', bT: 'paladin', role: 'extra: second tank' },
  ];

  // Switch "superNovice", off by default: a Novice that stays one until Lv 45 and then becomes a Super Novice (trial: 100 kills on Wolf Plains; no rebirth,
  // Job 99). Measured weaker than every seat it could take (docs/notes/P9-pets-super-novice.md), so it is only ever an extra. Last in the
  // list: the seats the script remembers are positions in it.
  const SUPER_LV = 45;
  const SUPER = { first: 'novice', second: 'super_novice', b1: 'novice_inicio', b2: 'super_novice_magia', bT: null, role: 'extra: stays a Novice, +15% damage per other class line in the field' };

  // Once the whole plan is Lv 99 a new Sage takes the Hunter's seat for good; the Hunter waits on the bench. Measured with the
  // player's own party (docs/notes/P8-sage-or-rebirth.md): +13 to +17% kills/h, already from Lv 70 on, against +3% for a reborn Hunter.
  const SAGE = { first: 'mage', second: 'sage', b1: 'mage_firewall', b2: 'sage_alt', bT: 'professor', role: 'bolts, and elements for the fighters\' weapons' };

  const DEFAULTS = {
    enabled: true,
    tickMs: 4000,
    features: {
      popups: true,      // NPC dialogs, tutorial "got it", summaries
      quests: true,      // start/claim quests, turn in trials, dailies, requests
      jobs: true,        // job change at Job 10, second class at Job 50
      rebirth: false,    // start the rebirth trial at 99/50: rebirth cannot be undone, so the player turns this on
      builds: true,      // pick builds per plan (the build then spends stat/skill points)
      skills: true,      // mobbing rotations: AoE first with min-target thresholds, priority mode, support slots
      equip: true,       // "equip best" for each character
      sell: true,        // sell surplus gear up to your auto-sell rarity
      materials: true,   // sell materials the Codex and quests do not need
      refine: true,      // refine worn set gear while it is cheap
      bosses: true,      // fight each safe boss once, then collect the beaten ones off cooldown
      enchant: true,     // costumes and fixed-cast enchants on Wizards; MVP coins go there first
      arena: true,       // the 5 daily Arena fights (1 MVP coin and 20k zeny per win)
      cards: true,       // socket useful cards, one of each to the album, recycle spares
      treasure: true,    // run Treasure Maps for armor fragments, or before the bag is full
      forge: true,       // craft missing set pieces, fuse, reroll weapon affixes, dismantle for fragments
      potions: true,     // cheaper HP potions while someone heals and nobody dies
      cash: true,        // loot maps while zeny is short, exp maps otherwise
      collect: true,     // patch gifts, and boxes in the bag
      map: true,         // pick and switch hunting maps
      create: true,      // create the plan's missing characters
      superNovice: false, // level a Super Novice as the first extra character
      pets: true,        // hand out pets, choose their bonuses, tamer orders and challenges
      alts: true,        // once the plan is Lv 99 and geared: level extra characters one at a time
      lineup: true,      // field = plan characters by priority; others go to the bench when a plan character needs the seat
      leader: true,      // a character far behind leads (65% exp) and the party hunts its best leveling map
      huntMode: true,    // set party hunting mode
      mercenary: true,   // hire the mercenary healer when the party needs her
      talents: true,     // buy talent levels (best value per zeny first)
      codex: true,       // turn in Codex materials/gear and open paid Codex tiers
      bestiary: true,    // collect kill milestones, and finish the well-paid ones that are close
      tower: true,       // climb the Tower when a record can rise, otherwise collect it
      relics: true,      // buy relics with Tower coins
    },
    plan: DEFAULT_PLAN,
    planVersion: PLAN_VERSION,
    cashLine: 25,           // zeny is short below (highest level)^2 x this: Lv 20 = 10k, Lv 40 = 40k, Lv 60 = 90k
    potionMaxShare: 0.4,    // fighters stop buying SP potions when potions cost over this share of income
    codexMaxHours: 2,       // a paid gear Codex set may cost at most this many hours of income
    zenyReserve: 50000,     // talents, Codex tiers and the mercenary never spend below this
    huntMode: 'auto',       // 'auto' (measured per map) | 'espalhado' (spread) | 'junto' (together) | 'puxar' (puller)
    mapMode: 'auto',        // 'auto' | 'exp' | 'gear' | 'manual'
    manualRoom: '',
    levelAbove: 3,          // allow maps up to this many levels above the party average
    minStayMin: 4,          // minutes before switching to another (non-urgent) map
    fullSetPieces: 8,       // a character counts as geared when this many slots (of 10) are filled or were already offered
    gearKills: 15000,       // stop hunting a gear set after this many kills on its maps (0 = never stop)
    catchUpGap: 15,         // level gap that triggers leader (65% exp) catch-up
    rateWindowMin: 20,      // rates (exp/h, zeny/h) are measured over this many recent minutes
    ui: { tab: 'overview', min: false, x: null, y: null },
  };

  // ------------------------------------------------------------- storage ---
  const loadJSON = (k, d) => { try { return Object.assign(structuredClone(d), JSON.parse(localStorage.getItem(k) || '{}')); } catch { return structuredClone(d); } };
  const cfg = loadJSON(LS_KEY, DEFAULTS);
  cfg.features = Object.assign({}, DEFAULTS.features, cfg.features);
  cfg.ui = Object.assign({}, DEFAULTS.ui, cfg.ui);
  const saveCfg = () => localStorage.setItem(LS_KEY, JSON.stringify(cfg));
  const mem = loadJSON(LS_MEM, { planOf: {}, banned: {}, buildTried: {} });
  const saveMem = () => localStorage.setItem(LS_MEM, JSON.stringify(mem));
  // A saved plan from an older version is replaced by the new default, and slot assignments are redone.
  const storedPlanVersion = (() => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}').planVersion; } catch { return undefined; } })();
  if (storedPlanVersion !== PLAN_VERSION) { cfg.plan = structuredClone(DEFAULT_PLAN); cfg.planVersion = PLAN_VERSION; delete cfg.sageSeat; cfg.huntMode = DEFAULTS.huntMode; mem.planOf = {}; saveCfg(); saveMem(); }
  if (!cfg.modeAutoSeen) { cfg.modeAutoSeen = true; cfg.huntMode = 'auto'; saveCfg(); } // v1.7: measured switching replaces the fixed mode once

  // v1.28: reborn Wizards play the area build. Only the build name in a saved plan changes, once: a later choice stays.
  if (!cfg.wizardReborn) { for (const pl of cfg.plan) if (pl.second === 'wizard' && pl.bT === 'high_wizard') pl.bT = 'wizard_b'; cfg.wizardReborn = true; saveCfg(); }

  // ----------------------------------------------------------------- log ---
  const logLines = [];
  const log = (...a) => {
    const text = a.join(' ');
    const line = new Date().toLocaleTimeString() + ' ' + text;
    logLines.unshift(line); logLines.length = Math.min(logLines.length, 150);
    lastAction = { t: Date.now(), text };
    console.log('[NVA]', ...a);
    ui.render();
  };
  let status = 'starting';
  let lastAction = null;          // last thing the script did (shown as "Last action")
  let doing = 'starting';         // what the current tick is working on

  // ------------------------------------------------------------ react io ---
  // Browsers slow the timers of a hidden tab down to one a minute, and a task has dozens of short waits. Timers in a
  // Worker keep their pace; the game runs its own clock the same way. Without Workers: normal timers.
  const clock = (() => {
    const plain = (r, ms) => { setTimeout(r, ms); };
    try {
      const url = URL.createObjectURL(new Blob(['onmessage = (e) => setTimeout(() => postMessage(e.data[0]), e.data[1])'], { type: 'text/javascript' }));
      const w = new Worker(url), wait = new Map(); let n = 0, ok = true; URL.revokeObjectURL(url);
      w.onmessage = (e) => { const r = wait.get(e.data); wait.delete(e.data); if (r) r(); };
      w.onerror = () => { ok = false; const all = [...wait.values()]; wait.clear(); all.forEach((r) => r()); };
      return (r, ms) => { if (!ok) { plain(r, ms); return; } wait.set(++n, r); w.postMessage([n, ms]); };
    } catch (e) { return plain; }
  })();
  const sleep = (ms) => new Promise((r) => clock(r, ms));
  function every(fn, ms) { // like setInterval, on the clock above; returns its off switch
    let on = true;
    (async () => { for (;;) { await sleep(ms); if (!on) return; try { fn(); } catch (e) { console.error(e); } } })();
    return () => { on = false; };
  }
  function fibers() {
    const root = document.getElementById('root');
    if (!root) return [];
    const key = Object.keys(root).find((k) => k.startsWith('__reactContainer'));
    if (!key) return [];
    // The container keeps the first HostRoot fiber; its stateNode.current is the live tree.
    const host = root[key];
    const cur = (host && host.stateNode && host.stateNode.current) || host;
    const out = []; const stack = [cur];
    while (stack.length) {
      const f = stack.pop(); if (!f) continue; out.push(f);
      if (f.sibling) stack.push(f.sibling);
      if (f.child) stack.push(f.child);
    }
    return out;
  }
  let mainFiber = null, stateRef = null;
  function findMain() {
    for (const f of fibers()) {
      let h = f.memoizedState, i = 0;
      while (h && typeof h === 'object' && 'next' in h && i < 800) {
        const s = h.memoizedState;
        if (s && typeof s === 'object' && s.current && s.current.party && s.current.progress) { mainFiber = f; stateRef = s; return true; }
        h = h.next; i++;
      }
    }
    return false;
  }
  function S() { if (!stateRef || !stateRef.current) findMain(); return stateRef && stateRef.current; }
  // The game's top-level phase: 'town' | 'playing' | ... (first useState of the main component)
  function phase() {
    findMain(); // re-find each call so we read the committed (current) fiber
    const h = mainFiber && mainFiber.memoizedState;
    return h && typeof h.memoizedState === 'string' ? h.memoizedState : null;
  }
  // All mounted component props that expose a function called `name`.
  function propsWith(name, pred) {
    const res = [];
    for (const f of fibers()) {
      const p = f.memoizedProps;
      if (p && typeof p === 'object' && typeof f.type !== 'string' && typeof p[name] === 'function' && (!pred || pred(p))) res.push(p);
    }
    return res;
  }
  const firstProps = (name, pred) => propsWith(name, pred)[0];
  function harvest(key) {
    for (const f of fibers()) { const p = f.memoizedProps; if (p && typeof p === 'object' && p[key] && typeof p[key] === 'object') return p[key]; }
    return null;
  }

  // ------------------------------------------------------------- dom io ----
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const visible = (el) => !!el && el.offsetParent !== null;
  const click = (el) => { if (el && !el.disabled) { el.click(); return true; } return false; };
  const anyModalOpen = () => !!$('.modal-backdrop');
  const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  // Escape closes most windows; the Codex needs its ✕ button, talents a click on the backdrop.
  async function closeModals(max = 5) {
    for (let i = 0; i < max && anyModalOpen(); i++) {
      const bds = $$('.modal-backdrop'); const bd = bds[bds.length - 1];
      const x = bd && $$('button', bd).find((b) => /^[✕×x]$/i.test(b.textContent.trim()) || /close|fechar/i.test(b.getAttribute('aria-label') || ''));
      if (i === 0) escape();
      else if (x && i % 2 === 1) x.click();
      else if (bd) bd.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await sleep(250);
    }
  }
  async function waitFor(fn, ms = 2500) { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(120); } return null; }
  // A button's own words. The game appends a count or "!" badge inside the button ("Hunt1", "Treasures!"), which hid it from exact matches.
  const label = (b) => [...b.childNodes].filter((n) => !(n.classList && n.classList.contains('skill-dot'))).map((n) => n.textContent).join('').trim();
  const btnByText = (re, root = document) => $$('button', root).find((b) => visible(b) && re.test(label(b)));

  // Pause UI-driving tasks while the player is clicking around.
  let lastUserInput = 0;
  ['mousedown', 'keydown', 'wheel', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, (e) => { if (e.isTrusted && !(e.target && e.target.closest && e.target.closest('#nva-panel'))) lastUserInput = Date.now(); }, true));
  const userBusy = () => Date.now() - lastUserInput < 20000;

  // ------------------------------------------------------- game helpers ----
  const party = () => S().party;
  const fieldMembers = () => {
    const p = party();
    const list = p.huntIds ? p.members.filter((m) => p.huntIds.includes(m.id)) : p.members;
    return list.slice(0, Math.max(1, p.slots));
  };
  const lineOf = (m) => LINE_OF[m.jobId] || 'novice';
  // A narrow window hides the number: use the last one seen, never 0 (0 sent a Lv 42 party to a Lv 15 map).
  // The map list has it too: each card's tooltip says "Recommended power 480. Your party's: 512. ..."
  const powerSeen = () => {
    const el = $('.jg-poder'), card = el ? null : $('.room-poder');
    const n = parseInt(el ? el.textContent.replace(/\D/g, '') : card ? ((card.title || '').match(/\d+/g) || [])[1] : '', 10); return Number.isFinite(n) ? n : null;
  };
  const partyPower = () => { const n = powerSeen(); if (n !== null) { if (n !== mem.power) { mem.power = n; saveMem(); } return n; } return mem.power || 0; };
  let roomsLive = null; // harvested from the Hunt window
  function roomTable() {
    if (roomsLive) {
      return Object.values(roomsLive).filter((r) => r && r.setTematico && r.mobIds).map((r) => ({
        id: r.id, lv: r.recommendedLevel || 1, fam: r.setTematico.familia,
        lines: Object.keys(r.setTematico.porLinhagem || {}).filter((k) => r.setTematico.porLinhagem[k]),
        exp: !!r.expMultiplier, name: r.name,
      }));
    }
    return ROOMS_STATIC.map(([id, lv, fam, lines, exp]) => ({ id, lv, fam, lines: lines.split(','), exp: !!exp, name: id }));
  }
  // "Equip best" keeps an upgraded older piece when it scores higher, so a set piece the party owns may
  // never be worn. A set piece still in the bag after equipping has been offered to its class line: that
  // slot counts as covered. Remembered, because the bag gets sold and handed in to the Codex.
  const bagSince = new Map();
  function noteSetPieces() {
    mem.setSeen = mem.setSeen || {};
    const now = Date.now(); let changed = false;
    const bag = party().equipmentInventory || [];
    const here = new Set(bag.map((e) => e.instanceId));
    for (const id of bagSince.keys()) if (!here.has(id)) bagSince.delete(id);
    for (const id of Object.keys(mem.freed || {})) if (!here.has(id)) { delete mem.freed[id]; changed = true; }
    for (const e of bag) {
      const mm = /^set_([a-z]+)_([a-z]+)_([a-z_0-9]+)$/.exec(e.itemId || '');
      if (!mm) continue;
      if (!bagSince.has(e.instanceId)) bagSince.set(e.instanceId, now); // every set piece: the forge only takes what has lain here for 3 min
      if (!SET_SLOTS.includes(mm[3])) continue; // extra weapon types (mace, spear...) do not fill the slot
      const k = mm[1] + ':' + mm[2];
      if (now - bagSince.get(e.instanceId) < 2 * 60000 || (mem.setSeen[k] || []).includes(mm[3])) continue;
      (mem.setSeen[k] = mem.setSeen[k] || []).push(mm[3]); changed = true;
    }
    if (changed) saveMem();
  }
  // Slots (of 10) where a member wears the set, a better one, or passed on an owned piece of it.
  function coveredSlots(m, idx) {
    const got = new Set();
    const inv = m.equipmentInventory || [];
    for (const [slot, id] of Object.entries(m.equipped || {})) {
      const inst = id && inv.find((x) => x.instanceId === id);
      const mm = inst && /^set_([a-z]+)_/.exec(inst.itemId || '');
      if (mm && FAMILIES.indexOf(mm[1]) >= idx) got.add(slot);
    }
    for (const slot of (mem.setSeen || {})[FAMILIES[idx] + ':' + lineOf(m)] || []) got.add(slot);
    return got.size;
  }
  // Kills on all maps of a gear family (every map of a family drops the same sets), null until the maps are read.
  function familyKills(idx) {
    if (!roomsLive) return null;
    const mk = party().mobKills || {}; const ids = new Set();
    for (const x of Object.values(roomsLive)) if (x && x.mobIds && x.setTematico && x.setTematico.familia === FAMILIES[idx]) x.mobIds.forEach((id) => ids.add(id));
    return [...ids].reduce((a, id) => a + (mk[id] || 0), 0);
  }
  // Kills a member has had for finding a set. Characters present at the first run count all past kills;
  // later ones start counting when they first hunt that family.
  function gearHuntKills(m, idx) {
    const k = familyKills(idx); if (k === null) return 0;
    if (!mem.gearBase) { mem.gearBase = {}; mem.gearOld = party().members.map((x) => String(x.id)); saveMem(); }
    if (mem.gearOld.includes(String(m.id))) return k;
    const key = m.id + ':' + FAMILIES[idx];
    if (mem.gearBase[key] === undefined) { mem.gearBase[key] = k; saveMem(); }
    return k - mem.gearBase[key];
  }
  const gearDone = (m, idx) => coveredSlots(m, idx) >= cfg.fullSetPieces || (cfg.gearKills > 0 && gearHuntKills(m, idx) >= cfg.gearKills);
  // Match characters to plan slots (sticky once set). Per free slot, best candidate first:
  // already that second class > still that first class > anyone of that class line;
  // ties go to the highest level. Novices then take the remaining slots in plan order.
  // Characters left over are "outside the plan" and kept as the player set them up.
  // The six of the plan first: the alts only join the list once all of them are Lv 99 (reborn too, when that is on) and
  // their gear has stayed complete for 30 min. A rebirth or a new gear tier before that starts the wait again.
  const altsOn = () => cfg.features.alts && cfg.features.lineup && !!mem.altsFrom && Date.now() >= mem.altsFrom;
  const planList = () => (altsOn() ? cfg.plan.concat(ALTS, cfg.features.superNovice || party().members.some((m) => m.jobId === 'super_novice') ? [SUPER] : []) : cfg.plan);
  const isAlt = (m) => mem.planOf[m.id] === undefined || mem.planOf[m.id] >= cfg.plan.length;
  function sageSwap() {
    const i = cfg.plan.findIndex((pl) => pl.second === 'hunter'), p = party();
    if (cfg.sageSeat || i < 0 || !cfg.features.lineup || p.slots < cfg.plan.length) return;
    // Settings live in the browser. In a new one the plan still names the Hunter while a finished Sage is already there: the seat stays the Sage's.
    const there = p.members.some((m) => (m.jobId === 'sage' || (m.linhagemDoRenascido || {}).segunda === 'sage') && (m.renascido || m.level >= MAX_BASE));
    if (!there && !cfg.features.create) return;
    if (!there && !cfg.plan.every((_, k) => p.members.some((m) => mem.planOf[m.id] === k && m.level >= MAX_BASE))) return;
    cfg.plan[i] = structuredClone(SAGE); cfg.sageSeat = true; saveCfg(); delete mem.altsFrom;
    for (const id of Object.keys(mem.planOf)) if (mem.planOf[id] === i || mem.planOf[id] >= cfg.plan.length) delete mem.planOf[id];
    assignPlan(); saveMem(); log(there ? 'party: the Sage keeps the Hunter\'s seat' : 'party: the whole plan is Lv 99: a Sage now takes the Hunter\'s seat (more kills than a reborn Hunter)');
  }
  function altsWatch() {
    sageSwap();
    const p = party(), core = cfg.plan.map((_, i) => p.members.find((m) => mem.planOf[m.id] === i));
    const was = mem.altsFrom, full = p.slots >= cfg.plan.length && core.every((m) => m && m.level >= MAX_BASE && (!cfg.features.rebirth || m.renascido));
    if (!full) delete mem.altsFrom;
    else if (!was || Date.now() < was) {
      if (!was || (core.every((m) => fieldMembers().some((f) => f.id === m.id)) && mapContext().needy.length)) mem.altsFrom = Date.now() + 30 * 60000;
    }
    if (mem.altsFrom !== was) saveMem();
  }
  // The next one to level: whoever is furthest along, then the first one still to be created. null: nobody.
  function altNext(slots, canCreate) {
    if (!altsOn()) return null;
    const sn = cfg.features.superNovice ? slots.find((s) => s.pl === SUPER) : null; // switched on: it goes first
    if (sn && !sn.m && canCreate) return 'new';
    if (sn && sn.m && sn.m.level < MAX_BASE) return sn.m;
    const m = party().members.filter((x) => isAlt(x) && x.level < MAX_BASE).sort((a, b) => b.level - a.level || b.exp - a.exp)[0];
    return m || (canCreate && slots.some((s) => !s.m) ? 'new' : null);
  }
  function assignPlan() {
    const p = party();
    const ids = new Set(p.members.map((m) => String(m.id)));
    for (const id of Object.keys(mem.planOf)) if (!ids.has(id)) delete mem.planOf[id];
    const used = new Set(Object.values(mem.planOf));
    const free = () => p.members.filter((m) => mem.planOf[m.id] === undefined);
    const byLevel = (a, b) => b.level - a.level || b.jobLevel - a.jobLevel;
    let changed = false;
    const fill = (test) => planList().forEach((pl, i) => {
      if (used.has(i)) return;
      const c = free().filter((m) => test(m, pl)).sort(byLevel)[0];
      if (c) { mem.planOf[c.id] = i; used.add(i); changed = true; }
    });
    fill((m, pl) => m.jobId === pl.second || (m.renascido && (m.linhagemDoRenascido || {}).segunda === pl.second));
    fill((m, pl) => pl !== SUPER && m.jobId === pl.first);
    fill((m, pl) => m.jobId !== 'novice' && firstJobOf(m.jobId) === pl.first);
    if (cfg.features.superNovice) fill((m, pl) => pl === SUPER && m.jobId === 'novice'); // the one just created for it
    fill((m, pl) => pl !== SUPER && m.jobId === 'novice');
    if (changed) saveMem();
  }
  function planFor(m) {
    if (mem.planOf[m.id] === undefined) assignPlan();
    const i = mem.planOf[m.id];
    return i === undefined ? null : planList()[i] || null;
  }
  const SECOND_TO_FIRST = { knight: 'swordsman', crusader: 'swordsman', wizard: 'mage', sage: 'mage', hunter: 'archer', bard: 'archer', dancer: 'archer', priest: 'acolyte', monk: 'acolyte', blacksmith: 'merchant', alchemist: 'merchant', assassin: 'thief', rogue: 'thief' };
  const firstJobOf = (j) => SECOND_TO_FIRST[j] || j;
  const isSecond = (j) => !!SECOND_TO_FIRST[j];

  // Open a character's class window through its party card (same as clicking the hat/star/phoenix).
  async function openClassWindow(m) {
    // Party panel passes the handler that takes a member id; per-character cards pass a bound one.
    const byParty = firstProps('onAbrirClasse', (pp) => pp.party && !pp.membro && !pp.character);
    const byCard = firstProps('onAbrirClasse', (pp) => (pp.character || pp.membro || {}).id === m.id);
    if (byParty) byParty.onAbrirClasse(m.id);
    else if (byCard) byCard.onAbrirClasse();
    else return false;
    return !!(await waitFor(() => anyModalOpen(), 1500));
  }
  async function selectMember(id) {
    const p = firstProps('onSelecionarMembro') || firstProps('onSelectCharacter');
    if (!p) return false;
    (p.onSelecionarMembro || p.onSelectCharacter)(id);
    await sleep(150);
    return party().activeId === id;
  }

  // ----------------------------------------------------------- tasks -------
  const lastRun = {};
  const due = (name, ms) => { const t = Date.now(); if (t - (lastRun[name] || 0) < ms) return false; lastRun[name] = t; return true; };

  // 1. Popups: NPC dialogs, tutorial "got it", stuck lessons that pause the hunt.
  let tutorialSeen = 0, modalSeen = 0;
  async function taskPopups() {
    for (let i = 0; i < 12; i++) { const b = $('.npc-botao'); if (!b) break; click(b); await sleep(120); }
    // Promotion / rebirth cinematics: first click skips the animation, second closes it.
    for (let i = 0; i < 4; i++) { const c = $('.cena-transformacao'); if (!c) break; c.click(); await sleep(450); }
    // Hunt summary and any window left open while nobody is at the keyboard.
    if ($('[data-guia=resumo-da-cacada]')) { await closeModals(2); }
    if (anyModalOpen() && Date.now() - lastUserInput > 60000) {
      if (!modalSeen) modalSeen = Date.now();
      if (Date.now() - modalSeen > 20000) { await closeModals(); modalSeen = 0; }
    } else modalSeen = 0;
    const got = $('.guia-botao'); if (got && visible(got)) { click(got); await sleep(150); }
    const skip = $('.guia-pular');
    if (skip && visible(skip)) {
      if (!tutorialSeen) tutorialSeen = Date.now();
      if (Date.now() - tutorialSeen > 45000) { click(skip); tutorialSeen = 0; log('tutorial: skipped a lesson that was blocking'); }
    } else tutorialSeen = 0;
  }

  let lastTurnIn = 0, questLines = []; // questLines: the objectives as the quest window last showed them
  // 2. Quests: tracker buttons (turn in trial / request / daily, claim), then the quest list.
  async function taskQuests() {
    for (const b of $$('.missao-no-canto-botao')) {
      if (!visible(b)) continue;
      // "Turn in" on the Valkyrie's card IS the rebirth: only taskRebirth may press it (and only with the switch on).
      const card = b.closest && b.closest('.prova-no-canto'); if (card && card.querySelector('img[src*="4_f_valkyrie"]')) continue;
      click(b); lastTurnIn = Date.now(); log('quests: ' + b.textContent.trim());
      // A trial turn-in promotes the character only when its NPC dialog is closed: click through it now.
      await sleep(400); await taskPopups(); await sleep(300);
    }
    if (!due('questWindow', 120000) || anyModalOpen() || userBusy()) return;
    const open = $('[data-guia=botao-missoes]'); if (!open) return;
    click(open);
    if (!(await waitFor(() => anyModalOpen(), 1500))) return;
    await sleep(300);
    let n = 0;
    // The window remembers its tab, and the paid "swap" of a daily is a .missao-botao too: only primary buttons claim.
    const tab = async (re) => { const bd = $$('.modal-backdrop').pop(), t = bd && $$('button', bd).find((b) => re.test(b.textContent.trim())); if (t && !/\bativo\b/.test(t.className)) { click(t); await sleep(300); } return !!t; };
    const claim = async () => { for (const b of $$('.primary-button.missao-botao, .passe-tudo')) if (visible(b) && !b.disabled) { click(b); n++; await sleep(200); } };
    if (await tab(/^(dailies|di[áa]rias)/i)) {
      if (!questHold()) await claim(); else if (due('questHold', 3600000)) log(`quests: dailies wait, pay is x${party().diarias.escala} with a weak member in the field (x${mem.questScale} without)`);
      const w = dailySwap(), h = w && firstProps('onTrocar', (p) => typeof p.onIrPara === 'function' && p.party);
      if (h) {
        const z0 = party().zeny; h.onTrocar(w.o.id); await sleep(300);
        if (party().zeny < z0) { spent += z0 - party().zeny; log(`quests: swapped a daily no map can finish in 3 h (${fmtN(z0 - party().zeny)} z against ${fmtN(w.pay)} z pay)`); }
      }
    }
    if (await tab(/^passe?\d*$/i)) await claim(); // the badge count is part of the text: "Pass4"
    // Attendance: today's cell is a button only until it is claimed, so once a day; it costs nothing.
    if (await tab(/^(attendance|presen[çc]a)/i) && click($('button.presenca-casa.hoje'))) { await sleep(300); if (!$('button.presenca-casa.hoje')) log('quests: attendance claimed'); }
    await tab(/^(quests|miss[õo]es)/i); await claim();
    questLines = objectives();
    // Windows up to 900 px wide have no tracker cards: finished class trials and requests are turned in here. Never the Valkyrie's (see above).
    for (let i = 0; i < 6; i++) {
      const b = $$('.provas .prova.pronta .prova-botao').find((q) => visible(q) && !q.closest('.prova').querySelector('img[src*="4_f_valkyrie"]')); if (!b) break;
      click(b); lastTurnIn = Date.now(); n++; log('quests: ' + b.textContent.trim()); await sleep(400); await taskPopups(); await sleep(300);
    }
    // NPC requests (unlock forge/tower/slots...): talk to start them when offered
    for (const b of $$('button')) { const t = b.textContent.trim().toLowerCase(); if (visible(b) && (t === 'falar' || t === 'talk')) { click(b); n++; await sleep(300); await taskPopups(); } }
    if (n) log('quests: ' + n + ' started/claimed');
    await closeModals();
  }

  const key = (m) => m.jobId + (m.renascido ? '+T' : '');
  // Build change price (decoded): free up to Lv 20 and once after that; then Lv x 1,500 zeny for the stats
  // and the same again for the skills. Each "reset" gift pays one of the two.
  const buildSwapCost = (m) => (m.level <= 20 || !m.trocaGratisUsada ? 0 : Math.max(0, 2 - ((party().presentes || {}).resets || 0)) * m.level * 1500);
  // Custom builds (game 1.0.14: two slots per character, stats and skills in order). Only where one beat the
  // game's preset in the engine; every other order tried was within noise (STRATEGY.md, "Custom builds").
  // Key = the preset it replaces: stats are copied from that preset, only the skill order is ours.
  // Not for Acolyte / Priest: the game ties their full-support behaviour to the preset's id.
  // Not for sword classes: "equip best" picks the weapon type from the preset.
  const CUSTOM_BUILDS = {
    wizard_b: { name: 'NVA Wizard', skills: [
      // first 49 points: same as the preset (they hold what the big spells require)
      ['mg_firebolt', 4], ['mg_coldbolt', 5], ['mg_lightningbolt', 4], ['mg_fireball', 10], ['mg_sight', 1], ['mg_firewall', 10], ['mg_thunderstorm', 10],
      ['mg_srecovery', 2], ['mg_napalmbeat', 1], ['mg_frostdiver', 1], ['mg_stonecurse', 1],
      // Wizard points: Heaven's Drive before Lord of Vermilion, and Meteor to 10 instead of Jupitel Thunder
      ['wz_jupitel', 3], ['wz_stormgust', 10], ['wz_earthspike', 3], ['wz_heavendrive', 5], ['wz_vermilion', 10], ['wz_sightrasher', 2], ['wz_meteor', 10],
      ['wz_quagmire', 3], ['wz_jupitel', 10]] },
  };
  // Shown in the panel: a custom build by its name.
  const buildLabel = (m, id, w) => (w && w.custom && w.id === id ? w.custom.name : (ownBuilds(m).find((b) => b.id === id) || {}).name || id);
  const isCustom = (id) => /^propria_/.test(id || '');
  const ownBuilds = (m) => m.buildsProprias || [];
  const isOurs = (m, id) => ownBuilds(m).some((b) => b.id === id && Object.values(CUSTOM_BUILDS).some((c) => c.name === b.name));
  // Slot for our build: the one it already has, else an empty one. Slots the player filled are never overwritten.
  function customSlot(m, c) {
    const mine = ownBuilds(m).find((b) => b.name === c.name);
    if (mine) return +mine.id.replace('propria_', '');
    return [1, 2].find((n) => !ownBuilds(m).some((b) => b.id === 'propria_' + n)) || 0;
  }
  // Build a plan character should be on now: { id, preset, custom, slot }, or null (not the plan's class).
  function planBuild(m, pl) {
    const preset = pl && (m.jobId === pl.first ? pl.b1 : m.jobId === pl.second ? ((m.renascido && pl.bT) || pl.b2) : null);
    if (!preset) return null;
    if (isCustom(m.buildId) && !isOurs(m, m.buildId)) return { id: m.buildId, preset }; // the player's own build: hands off
    const c = !m.renascido && !m.escolhaDeBuildPendente && CUSTOM_BUILDS[preset];
    const slot = c ? customSlot(m, c) : 0;
    if (!slot) return { id: preset, preset };
    const id = 'propria_' + slot;
    if (m.buildId !== id) {
      if ((mem.buildTried || {})[m.id + ':' + key(m)] === id) return { id: preset, preset }; // refused, or the player switched away
      if (m.buildId === preset && buildSwapCost(m) > 0) return { id: preset, preset }; // the gain is only mid-climb: not worth a paid swap
    }
    return { id, preset, custom: c, slot };
  }
  // Skill order of our active build changed in an update: saving it again with the same stats is free.
  const skillSig = (list) => list.map((x) => x.skillId + ':' + x.ate).join(' ');
  const customSkills = (c) => c.skills.map(([skillId, ate]) => ({ skillId, ate }));
  function customStale(m, w) {
    if (!w || !w.custom || m.buildId !== w.id) return false;
    const want = skillSig(customSkills(w.custom)), have = ownBuilds(m).find((b) => b.id === w.id);
    return !!have && skillSig(have.skills || []) !== want && (mem.customSaved || {})[m.id] !== want;
  }
  // The Stats window (it holds the build panel) for the selected character.
  async function openBuildPanel() {
    // "stats" lives inside the "character" drawer at the top of the screen: open the drawer first.
    if (!visible($('[data-guia=botao-status]'))) { const d = $('[data-guia=personagem]'); click(d && (d.querySelector('button') || d)); await waitFor(() => visible($('[data-guia=botao-status]')), 1200); }
    const st = $('[data-guia=botao-status]');
    click(st && (st.tagName === 'BUTTON' ? st : st.querySelector('button') || st));
    await waitFor(() => firstProps('onSelectBuild'), 1500);
    return firstProps('onSelectBuild');
  }
  // "How X will grow": opens after a class change or rebirth, has no close button and blocks every other task.
  // A choice made here is free and keeps the free swap. It also takes a custom build, once that is saved.
  const buildPopup = () => firstProps('onEscolher', (pp) => pp.builds && pp.character && pp.job);
  async function taskBuildPopup() {
    const pop = buildPopup(); if (!pop || userBusy()) return;
    const m = party().members.find((x) => x.id === pop.character.id); if (!m) return;
    const all = pop.builds, fits = (id) => !!all[id] && all[id].jobId === m.jobId && (!all[id].soRenascido || m.renascido);
    const w = planBuild(m, planFor(m)); let pick = null, name = '';
    if (w && w.custom) {
      const prev = party().activeId, base = all[w.preset];
      // Saving without switching is free; it acts on the selected character.
      if (base && await selectMember(m.id) && await openBuildPanel()) {
        const g = firstProps('onGuardarPropria');
        if (g && g.onGuardarPropria(w.slot, { name: w.custom.name, alvos: structuredClone(base.alvos), skills: customSkills(w.custom) }, false)) { pick = w.id; name = w.custom.name; }
      }
      if (prev && prev !== m.id) await selectMember(prev);
    } else if (w && isCustom(w.id)) pick = w.id; // the player's own build goes on
    if (!pick && w && fits(w.preset)) pick = w.preset;
    if (!pick && m.jobId === 'novice' && fits('novice_inicio')) pick = 'novice_inicio';
    if (!pick) {
      // Outside the plan: the player's choice. Nobody there for a minute: keep the build the game gave.
      if (Date.now() - lastUserInput < 60000) return;
      pick = m.buildId || (Object.values(all).find((b) => fits(b.id)) || {}).id;
      if (!pick) return;
    }
    (buildPopup() || pop).onEscolher(pick, true);
    mem.buildTried[m.id + ':' + key(m)] = pick; saveMem();
    await sleep(300);
    log(`build: ${m.name} (${m.jobId}) chose ${name || pick} in the class change window (free)`);
    await closeModals();
  }

  // 3. Builds: a character with no build picked gets the plan's build (points then spend themselves).
  async function taskBuilds() {
    const p = party();
    mem.jobSeen = mem.jobSeen || {}; mem.promotedAt = mem.promotedAt || {};
    for (const m of p.members) {
      const key = m.jobId + (m.renascido ? '+T' : '');
      if (mem.jobSeen[m.id] && mem.jobSeen[m.id] !== key) mem.promotedAt[m.id] = Date.now(); // we watched it promote
      if (mem.jobSeen[m.id] !== key) { mem.jobSeen[m.id] = key; saveMem(); }
    }
    for (const m of p.members) {
      const pl = planFor(m);
      let want = null; let align = false; let cost = 0;
      const w = planBuild(m, pl); const target = w && w.id; const stale = customStale(m, w);
      if (m.escolhaDeBuildPendente) want = m.jobId === 'novice' ? 'novice_inicio' : target || (pl && (isSecond(m.jobId) ? (m.renascido && pl.bT) || pl.b2 : pl.b1));
      else if (target && m.buildId !== target && mem.buildTried[m.id + ':' + key(m)] !== target) {
        // A plan character on another build is moved to the plan's build: that also resets its skill
        // rotation and support skills to the build's. Free up to Lv 20 and once after; then Lv x 1,500 zeny.
        cost = buildSwapCost(m);
        if (cost === 0 || party().zeny - cost >= zenyKeep()) { want = target; align = true; }
      } else if (stale) want = target;
      if (!want || anyModalOpen() || userBusy()) continue;
      if (Date.now() - (mem.promotedAt[m.id] || 0) < 20000) continue; // the class change window is about to offer it for free
      mem.buildTried[m.id + ':' + key(m)] = want; saveMem();
      const prevActive = p.activeId;
      await selectMember(m.id);
      const sb = await openBuildPanel();
      let ok = false;
      if (sb && w && w.custom && want === w.id) {
        const g = firstProps('onGuardarPropria'), base = (sb.builds || {})[w.preset], mine = ownBuilds(m).find((b) => b.id === w.id);
        // Refreshing keeps the saved stats: changed stats would be a paid reset.
        const alvos = stale ? mine.alvos : base && base.alvos;
        if (g && alvos) ok = g.onGuardarPropria(w.slot, { name: w.custom.name, alvos: structuredClone(alvos), skills: customSkills(w.custom) }, !stale);
        if (stale) { mem.customSaved = mem.customSaved || {}; mem.customSaved[m.id] = skillSig(customSkills(w.custom)); saveMem(); }
        if (ok && align) spent += cost;
      } else if (sb) {
        const all = sb.builds || {};
        const bad = !all[want] || (all[want].jobId && all[want].jobId !== m.jobId);
        if (bad && !align) { const alt = Object.values(all).find((b) => b.jobId === m.jobId && (!b.soRenascido || m.renascido)); want = alt ? alt.id : want; }
        if (!(bad && align)) ok = sb.onSelectBuild(want);
        if (ok && align) spent += cost;
      }
      log(`build: ${m.name} (${m.jobId}) ${m.buildId || '-'} -> ${w && w.custom && want === w.id ? w.custom.name + (stale ? ' (new skill order, free)' : '') : want}${align ? ` (plan build${cost ? ', ' + fmtN(cost) + ' z' : ', free'})` : ''} ${ok ? 'ok' : 'refused (cost or not available)'}`);
      await closeModals();
      if (prevActive) await selectMember(prevActive);
      return; // one per tick
    }
  }

  // 3b. Skill settings for mobbing (decoded from the combat engine):
  //  * Rotation runs in "priority" mode: each cast, the first entry whose conditions pass is used.
  //  * minTargets N = only cast when N+ monsters stand within 2 cells of the target (self-centred
  //    skills: of the caster). Puller mode brings packs of up to 4, so big AoEs wait for 2-3.
  //  * Real AoE radius = the skill's splash: Lord of Vermilion 6, Storm Gust 4, Meteor 3, Fire Ball /
  //    Thunderstorm / Heaven's Drive / Magnum Break / Grand Cross 2.
  //  * Damage per SP per target (Lv 10): Storm Gust 0.24 (+freeze, stops the pack hitting the tank),
  //    Fire Bolt 0.35 (single), Lord of Vermilion 0.15 (but radius 6), Thunderstorm 0.14, Meteor 0.14.
  //  * Single-target fillers skip a monster the basic attack kills anyway (saves SP).
  //  * Fire Wall / Quagmire / Energy Coat / Provoke / Kyrie ... are support slots: Fire Wall goes up by
  //    itself when a monster walks at a caster (between 1 and 7 cells), so it only needs to be slotted.
  // Entries: [skillId, minTargets]; 0 = single-target filler. Only learned skills are used, in order.
  const BOLTS = ['mg_firebolt', 'mg_coldbolt', 'mg_lightningbolt'];
  const MOB_ROTATION = {
    mage: [['mg_thunderstorm', 2], ['mg_fireball', 2], ['BOLT', 0]],
    // Measured on the real page (docs/notes/P4-wizard-rotation.md): area spells from one monster on and no Thunderstorm beside
    // them gave +12% party exp at Job 20, +11% at Job 30 and +60% at Job 50 over waiting for 2-3 monsters.
    wizard: [['wz_stormgust', 1], ['wz_vermilion', 1], ['wz_meteor', 1], ['wz_heavendrive', 1], ['mg_thunderstorm', 2], ['BOLT', 0]],
    // Grand Cross from one monster on: +10% party exp over from two (7 rounds, docs/notes/P4-min-targets.md).
    crusader: [['cr_grandcross', 1], ['cr_holycross', 0], ['sw_bash', 0]],
    knight: [['kn_bowlingbash', 2], ['kn_brandishspear', 2], ['sw_bash', 0]],
    priest: [['pr_magnus', 3]],
  };
  const MOB_SUPPORT = {
    mage: ['mg_firewall', 'mg_mana_shield'],
    wizard: ['mg_firewall', 'wz_quagmire', 'mg_mana_shield'],
    swordsman: ['sw_provoke', 'sw_endure'],
    crusader: ['sw_provoke', 'cr_autoguard', 'sw_endure'],
    acolyte: ['al_heal', 'al_blessing', 'al_incagi', 'al_angelus'],
    priest: ['al_heal', 'pr_kyrie', 'pr_magnificat', 'pr_suffragium', 'pr_gloria', 'pr_impositio', 'al_blessing', 'al_incagi', 'all_resurrection'],
  };
  const MAX_STEPS = 5; // 6 rotation entries, one is kept by the game for the basic attack
  const knows = (m, id) => ((m.skillLevels || {})[id] || 0) > 0;
  function wantedRotation(m) {
    // A reborn second class keeps the rotation its transcendent build ships (Lord Knight and Paladin: basic attack). A Wizard on the area build gets ours.
    const prof = MOB_ROTATION[m.jobId]; if (!prof || (m.renascido && isSecond(m.jobId) && m.buildId !== 'wizard_b')) return null;
    const out = [];
    for (const [id0, min] of prof) {
      const id = id0 === 'BOLT' ? BOLTS.concat('wz_jupitel').find((b) => knows(m, b)) : id0;
      if (!id || !knows(m, id) || out.some((e) => e.id === id)) continue;
      if (id === 'mg_thunderstorm' && out.length > 1) continue; // two better area spells are there: it only costs casting time
      out.push({ id, min });
    }
    // Area spells wait for 2-3 monsters, so against a lone one (or a boss) a full list of them would leave only the basic
    // attack: the last step is always the best single-target skill.
    const one = out.find((e) => !e.min), cut = out.slice(0, MAX_STEPS);
    if (one && !cut.includes(one)) cut[MAX_STEPS - 1] = one;
    return cut.length ? cut : null;
  }
  // The game keeps the basic attack as the last rotation entry; window indexes skip it (blanks count).
  const basicOf = (m) => (mem.basicSkill || {})[m.jobId];
  const slotsOf = (m) => ((m.loadout || {}).rotation || []).filter((e) => e.noSlot || e.skillId !== basicOf(m));
  function skillsDiff(m) {
    const want = wantedRotation(m); const lo = m.loadout || {};
    const why = [];
    if (want) {
      const steps = slotsOf(m).filter((e) => e.skillId);
      const good = steps.length === want.length && want.every((w, i) => {
        const e = steps[i]; if (!e || e.skillId !== w.id || e.enabled === false) return false;
        return (w.min > 1 ? e.minTargets === w.min : (e.minTargets || 1) <= 1) && (w.min === 0 ? e.skipIfBasicKills === true : !e.skipIfBasicKills);
      });
      if (!good) why.push('rotation');
      if (lo.rotationMode === 'cycle') why.push('mode');
    }
    const sup = (MOB_SUPPORT[m.jobId] || []).filter((id) => knows(m, id));
    const slots = lo.supportSlots || lo.selectedSkillIds || [];
    const disabled = lo.disabledSkillIds || [];
    if (sup.some((id) => !slots.includes(id) || disabled.includes(id))) why.push('support');
    return { want, sup, why };
  }
  // The combat window of any member, benched too: the party bar of the main screen opens it on the named tab.
  // (Game 1.1 took this handler out of the party window.)
  // Windows over 900 px have no such bar: there the shortcut bar opens it for the selected character. It stays mounted while hidden.
  async function openCombat(id) {
    const bar = firstProps('onOpenRotacao', (p) => p.onAlternarPasso);
    if (bar) { bar.onOpenRotacao(id, 'ataque'); return true; }
    const prev = party().activeId;
    const own = await selectMember(id) && await waitFor(() => firstProps('onOpenConfig', (p) => p.character && p.character.id === id), 1500);
    if (own) own.onOpenConfig('ataque');
    else if (prev && prev !== id) await selectMember(prev);
    return !!own;
  }
  async function taskSkills() {
    if (!due('skills', 60000) || anyModalOpen() || userBusy()) return;
    const p = party();
    for (const m of p.members) {
      const d = skillsDiff(m);
      if (!d.why.length) continue;
      const tryKey = m.id + ':' + JSON.stringify(d.want) + d.sup.join(',');
      mem.skillsTried = mem.skillsTried || {};
      if ((mem.skillsTried[tryKey] || 0) > Date.now() - 30 * 60000) continue;
      mem.skillsTried[tryKey] = Date.now(); saveMem();
      const prevActive = p.activeId;
      const pw = await openCombat(m.id);
      const w = pw && await waitFor(() => firstProps('onSetSupportSlot') || firstProps('onSetStep'), 1500);
      if (!w) { log('skills: combat window did not open'); await closeModals(); return; }
      if (w.aba && w.aba !== 'cacada' && w.onAbaChange) { w.onAbaChange('cacada'); await sleep(250); }
      const jb = w.job || {}; const basic = (jb.skills || []).find((k) => (k.kind === 'damage' || k.kind === 'damage_aoe') && k.maxLevel === undefined && !(k.spCost > 0));
      mem.basicSkill = mem.basicSkill || {}; if (basic && mem.basicSkill[m.jobId] !== basic.id) { mem.basicSkill[m.jobId] = basic.id; saveMem(); }
      const me = () => party().members.find((x) => x.id === m.id) || m;
      const W = () => firstProps('onSetSupportSlot') || firstProps('onSetStep') || w;
      const done = [];
      if (d.want && d.why.some((x) => x === 'rotation' || x === 'mode')) {
        if (me().loadout.rotationMode === 'cycle') { W().onSetMode('priority'); await sleep(150); }
        for (let i = 0; i < d.want.length; i++) {
          const st = slotsOf(me());
          if (!st[i] || st[i].skillId !== d.want[i].id) { W().onSetStep(i, d.want[i].id); await sleep(150); }
          const mt = d.want[i].min > 1 ? d.want[i].min : undefined;
          W().onPatch(i, { enabled: true, minTargets: mt, skipIfBasicKills: d.want[i].min === 0 }); await sleep(120);
        }
        const st = slotsOf(me());
        for (let i = st.length - 1; i >= d.want.length; i--) if (st[i].skillId) { W().onRemove(i); await sleep(150); }
        done.push(d.want.map((x) => x.id.replace(/^[a-z]+_/, '') + (x.min > 1 ? ' ' + x.min + '+' : '')).join(' > '));
      }
      if (d.why.includes('support')) {
        const lo = me().loadout; const dis = lo.disabledSkillIds || [];
        for (const id of d.sup) {
          if (dis.includes(id) && W().onToggleSupport) { W().onToggleSupport(id); await sleep(120); }
          const slots = me().loadout.supportSlots || [];
          if (slots.includes(id)) continue;
          const free = slots.indexOf('');
          if (free >= 0) W().onSetSupportSlot(free, id);
          else if (W().onNovoSupportSlot) { W().onNovoSupportSlot(); await sleep(150); W().onSetSupportSlot((me().loadout.supportSlots || []).length - 1, id); }
          await sleep(150);
        }
        done.push('support: ' + d.sup.map((x) => x.replace(/^[a-z]+_/, '')).join(', '));
      }
      const after = skillsDiff(me());
      log(`skills: ${m.name} (${m.jobId}) ${done.join(' | ')}${after.why.length ? ' — still differs: ' + after.why.join(', ') : ' ok'}`);
      if (!after.why.length) delete mem.skillsTried[tryKey];
      await closeModals();
      if (prevActive) await selectMember(prevActive);
      return; // one character per run
    }
  }

  // Boss rooms can have settings of their own. Hunting keeps area spells for 2-3 monsters, so a lone boss never sees them;
  // the boss copy is the hunting set-up without minimum targets (L2: Maya 49 s instead of 80-179, Golden Thief Bug 127 s and
  // 1 death instead of 169 s and 7). Copied afresh before a fight when the hunting set-up has changed since.
  const bossKey = (o) => JSON.stringify([((o.loadout || {}).rotation || []).map((r) => [r.skillId, r.enabled !== false, r.element || '']), (o.loadout || {}).supportSlots || [], (o.loadout || {}).disabledSkillIds || [], o.autoPotion || {}, o.rest || {}]);
  const waits = (o) => ((o.loadout || {}).rotation || []).some((r) => r.skillId && ((r.minTargets || 1) > 1 || r.skipIfBasicKills));
  function bossProfileDiff(m) {
    const q = m.perfilChefe, mine = (mem.bossProf || {})[m.id];
    if (q && !mine) return false; // made by the player
    return q ? waits(q) || bossKey(q) !== bossKey(m) : waits(m);
  }
  async function bossProfiles(ms) {
    const prev = party().activeId; let n = 0;
    for (const m0 of ms) {
      const now = () => party().members.find((x) => x.id === m0.id) || m0; if (!bossProfileDiff(now())) continue;
      if (!n) await closeModals();
      const pw = await openCombat(m0.id);
      const W = () => firstProps('onPerfilChefeChange', (p) => p.character && p.character.id === m0.id);
      if (!pw || !(await waitFor(W, 2500))) { log('boss: combat window did not open for the boss settings'); break; }
      W().onAbaChange('chefe'); await waitFor(() => W() && W().aba === 'chefe', 1500);
      if (W() && W().aba === 'chefe') {
        if (now().perfilChefe) { W().onPerfilChefeChange(false); await sleep(150); }
        W().onPerfilChefeChange(true); await sleep(200);
        if (now().perfilChefe) {
          mem.bossProf = mem.bossProf || {}; mem.bossProf[m0.id] = 1; saveMem();
          const st = slotsOf({ ...now(), loadout: now().perfilChefe.loadout });
          for (let i = 0; i < st.length; i++) if (st[i].skillId && ((st[i].minTargets || 1) > 1 || st[i].skipIfBasicKills)) { W().onPatch(i, { minTargets: undefined, skipIfBasicKills: undefined }); await sleep(120); }
        }
        W().onAbaChange('cacada'); await waitFor(() => W() && W().aba === 'cacada', 1500);
      }
      log(`boss: ${m0.name} (${m0.jobId}) ${bossProfileDiff(now()) ? 'boss settings refused' : 'uses area skills on a lone boss too'}`); n++;
      await closeModals();
    }
    if (n) { await closeModals(); if (prev) await selectMember(prev); }
  }

  // 4. Jobs: Job 10 novice -> first job trial; Job 50 first class -> second class trial; 99/50 -> rebirth trial.
  async function taskJobs() {
    if (anyModalOpen() || userBusy() || $('.npc-fundo') || Date.now() - lastTurnIn < 15000) return;
    for (const m of party().members) {
      if (m.prova) continue; // trial running: map picker + turn-in handle it
      const pl = planFor(m);
      const novReady = m.jobId === 'novice' && m.jobLevel >= 10 && !(pl === SUPER && m.level < SUPER_LV);
      const secReady = FIRST_JOBS.includes(m.jobId) && m.jobLevel >= 50;
      const rebirthReady = cfg.features.rebirth && (rebirthNext() || {}).id === m.id;
      if (!novReady && !secReady && !rebirthReady) continue;
      if ((novReady || secReady) && !pl) continue; // character outside the plan: the player decides
      if (!due('job:' + m.id, 60000)) continue;
      if (!(await openClassWindow(m))) { log('job: could not open class window for ' + m.name); continue; }
      await sleep(400);
      if (novReady) {
        const line = m.linhagemDoRenascido; // reborn: the same line again, and the game asks for no trial
        const stays = pl === SUPER, job = (line && line.primeira) || (stays ? pl.second : pl && pl.first) || 'swordsman';
        const build = pl && (stays ? pl.b2 : pl.b1);
        const e = firstProps('onEscolher', (pp) => pp.character && pp.character.id === m.id) || firstProps('onChangeJob');
        if (e) { (e.onEscolher || e.onChangeJob)(job, build, true); log(`job: ${m.name} ${line ? 'becomes ' + job + ' again (reborn, no trial)' : 'starts the ' + title(job) + ' trial'}`); lastRun.questWindow = 0; }
        else log('job: job list not ready for ' + m.name + ' (skill points unspent?)');
      } else if (secReady) {
        const line = m.linhagemDoRenascido, job = (line && line.segunda) || (pl && pl.second) || null;
        const a = firstProps('onAdvance');
        if (a && job) { a.onAdvance(job); log(`job: ${m.name} ${line ? 'becomes ' + job + ' again (reborn, no trial)' : 'starts the ' + job + ' trial'}`); lastRun.questWindow = 0; }
      } else if (rebirthReady) {
        const r = firstProps('onComecarProva', (pp) => pp.character && pp.character.id === m.id); // it acts on the character shown
        if (r) { r.onComecarProva(); log(`rebirth: ${m.name} (${m.jobId} ${m.level}/${m.jobLevel}) starts the trial: one MVP of level ${TRIAL_LV}+ to kill`); }
        else log(`rebirth: the trial button did not show for ${m.name}`);
      }
      await sleep(400); await taskPopups(); await closeModals();
      return;
    }
  }

  // 5. Equip best + sell surplus.
  // "Equip best" picks by power, which has no exp, loot, cast or attack speed, so it breaks sets. After it, each field
  // character gets the best-scoring arrangement: a set is worth 1 / 2 / 3 at 3 / 5 / 7 pieces and 13 at 10 (the exp
  // and loot rung), times its set scale. Damage outweighs one wearer's exp (a set two tiers down cost a
  // Wizard 48% magic attack), so sets are built around the weapon "Equip best" picked: damage dealers keep that weapon and
  // its tier, the others may also use one tier lower or any higher one.
  const rungValue = (n) => (n >= 10 ? 13 : n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0);
  const pieceRank = (e) => gearRank(e) * 100 + (e.refineLevel || 0);
  const wornMap = (m) => Object.fromEntries(Object.keys(m.equipped || {}).map((slot) => [slot, wornIn(m, slot)]).filter((x) => x[1]));
  // before = worn ahead of "Equip best" (slot -> piece), m = the character after it. Returns slot -> piece to wear.
  function setTarget(m, before) {
    const { items } = data(), base = wornMap(m), type = (e) => (items[e.itemId] || {}).weaponType;
    const held = Object.entries(before).filter(([, e]) => e.locked && (e.refineLevel || 0) < 4); // the player's padlock (the game padlocks every +4 itself)
    const want = base.weapon && type(base.weapon);
    const pool = Object.values(base).concat(party().equipmentInventory || [], (m.equipmentInventory || []).filter((e) => !Object.values(m.equipped || {}).includes(e.instanceId)))
      .filter((e) => { const x = setOf(e.itemId), it = items[e.itemId]; return x && x.fam >= 0 && it && x.line === lineOf(m) && (it.requiredLevel || 1) <= m.level && (it.slot !== 'weapon' || !want || it.weaponType === want) && !held.some(([, h]) => h.instanceId === e.instanceId); });
    const finish = (t) => { for (const [slot, e] of held) t[slot] = e; if (t.weapon && (items[t.weapon.itemId] || {}).twoHanded) delete t.shield; return t; };
    const score = (t) => {
      const n = {};
      for (const e of Object.values(t)) { const it = items[e.itemId] || {}; if (it.setId) { const c = n[it.setId] = n[it.setId] || { n: 0, scale: it.setEscala || 1 }; c.n += it.setContaComo || 1; } }
      return Object.values(n).reduce((a, c) => a + rungValue(c.n) * c.scale, 0);
    };
    const famOf = (e) => (e && setOf(e.itemId) || { fam: -1 }).fam, wf = famOf(base.weapon), dealer = isDealer(m);
    let best = finish({ ...base }), top = score(best);
    for (const fam of new Set(pool.map(famOf))) {
      if (dealer ? fam !== wf : fam < wf - 1) continue;
      const t = { ...base };
      for (const e of pool.filter((q) => famOf(q) === fam).sort((a, b) => pieceRank(a) - pieceRank(b))) { const slot = items[e.itemId].slot; if (famOf(base[slot]) !== fam) t[slot] = e; } // the best copy lands last; the game's own pick of this tier stays
      const v = score(finish(t)); if (v > top + 1e-6) { best = t; top = v; } // a tie keeps the game's pick
    }
    return best;
  }
  // Bag pieces of a set a field character wears (3+) or is collecting (its newest, or newer): one copy per missing slot.
  function setKeep() {
    const D = data(), keep = new Set(); if (!D) return keep;
    const bag = (party().equipmentInventory || []).filter((e) => setOf(e.itemId) && D.items[e.itemId]).sort((a, b) => pieceRank(b) - pieceRank(a));
    for (const m of fieldMembers().filter((q) => q.jobId !== 'novice')) {
      const n = {}, got = new Set(), weapon = wornIn(m, 'weapon'), want = weapon && (D.items[weapon.itemId] || {}).weaponType;
      for (const [slot, e] of Object.entries(wornMap(m))) { const x = setOf(e.itemId); if (!x || x.line !== lineOf(m)) continue; n[x.fam] = (n[x.fam] || 0) + ((D.items[e.itemId] || {}).setContaComo || 1); got.add(x.fam + slot); }
      const newest = Math.max(-1, ...Object.keys(n).map(Number));
      for (const e of bag) {
        const x = setOf(e.itemId), it = D.items[e.itemId], key = x.fam + it.slot;
        if (keep.has(e.instanceId) || got.has(key) || x.line !== lineOf(m) || (it.requiredLevel || 1) > m.level + 15 || !(n[x.fam] >= 3 || x.fam >= newest) || (it.slot === 'weapon' && want && it.weaponType !== want)) continue;
        got.add(key); keep.add(e.instanceId);
      }
    }
    // A reborn character climbs back into its old pieces: one of each kind stays, of its two best tiers, until it wears as good a one.
    for (const m of party().members.filter((q) => q.renascido && q.level < MAX_BASE)) {
      const line = LINE_OF[(m.linhagemDoRenascido || {}).segunda || m.jobId], mine = bag.filter((e) => setOf(e.itemId).line === line);
      const best = Math.max(-1, ...mine.map((e) => setOf(e.itemId).fam)), got = new Set();
      for (const e of mine) {
        const x = setOf(e.itemId), it = D.items[e.itemId], k = x.fam + it.slot + (it.weaponType || '');
        const w = wornIn(m, it.slot);
        if (x.fam < best - 1 || got.has(k) || (w && setOf(w.itemId) && gearRank(w) >= gearRank(e))) continue;
        got.add(k); keep.add(e.instanceId);
      }
    }
    return keep;
  }
  async function taskEquip() {
    if (!due('equip', 90000) || anyModalOpen() || userBusy()) return;
    const ae = firstProps('onAutoEquip'); if (!ae) return;
    const p = party(); const prev = p.activeId;
    const field = fieldMembers().map((m) => m.id), member = (id) => party().members.find((m) => m.id === id);
    // Field first: it takes its set pieces out of the shared bag before anyone else looks.
    for (const id of field.concat(p.members.map((m) => m.id).filter((x) => !field.includes(x)))) {
      if (!await selectMember(id)) continue;
      const before = wornMap(member(id));
      firstProps('onAutoEquip').onAutoEquip(); await sleep(200);
      if (!field.includes(id) || member(id).jobId === 'novice' || !data()) continue;
      const target = setTarget(member(id), before);
      const off = () => Object.entries(target).filter(([slot, e]) => (member(id).equipped || {})[slot] !== e.instanceId);
      for (let pass = 0; pass < 2 && off().length; pass++) { // a busy computer applies clicks late: wait for the result, then try once more
        for (const [, e] of off().sort((a, b) => (b[0] === 'weapon') - (a[0] === 'weapon'))) { // a two-handed weapon first: it frees the shield
          const h = firstProps('onEquip', (q) => typeof q.onAutoEquip === 'function'); if (!h || party().activeId !== id) break; // the equip window in wide layouts has only the button
          h.onEquip(e.instanceId); await sleep(60);
        }
        await waitFor(() => !off().length, 1000);
      }
      const after = wornMap(member(id));
      if (Object.keys({ ...before, ...after }).some((k) => (before[k] || {}).instanceId !== (after[k] || {}).instanceId)) {
        const n = {}; for (const e of Object.values(after)) { const x = setOf(e.itemId); if (x) n[FAMILIES[x.fam]] = (n[FAMILIES[x.fam]] || 0) + (data().items[e.itemId].setContaComo || 1); }
        log(`equip: ${member(id).name} changed gear, now ${Object.entries(n).map(([f, c]) => `${c} ${f}`).join(' + ') || 'no set'}`);
      }
    }
    if (prev) await selectMember(prev);
  }
  // The game sorts drops by rarity: sell, dismantle, fusion pile or keep. Its default sells every common piece.
  // The forge plan decides instead: pieces a damage weapon can still be fused with go to the pile, common ones
  // are dismantled while fragments are wanted and sold when zeny is low. Epics go to the fusion pile: it takes no bag
  // room, and what lies there can still be worn. A choice the player made stays.
  const startedAt = Date.now(), FATE = { common: 'vender', uncommon: 'desmontar', rare: 'fusao', epic: 'guardar', legendary: 'guardar' }; // the game's defaults
  function setFates(h) {
    if (!cfg.features.forge || !forgeOpen() || !roomsLive || !data() || !h.onDestino) return;
    const F = forgePlan(), cur = (party().autoSell || {}).destinos || {}; mem.fate = mem.fate || {};
    const want = { common: F.hold.common ? 'fusao' : cash().mode !== 'low' && F.demand ? 'desmontar' : 'vender', uncommon: F.hold.uncommon ? 'fusao' : 'desmontar', epic: 'fusao' };
    const text = { fusao: 'kept for fusion', desmontar: 'dismantled for fragments', vender: 'sold' };
    for (const [r, v] of Object.entries(want)) {
      if (cur[r] !== undefined && cur[r] !== mem.fate[r]) continue; // set by the player
      if ((cur[r] || FATE[r]) === v) continue;
      if (cur[r] === 'fusao' && Date.now() - ((mem.fateAt || {})[r] || 0) < 3600e3) continue; // the next weapon to fuse often follows soon
      h.onDestino(r, v); mem.fate[r] = v; mem.fateAt = Object.assign({}, mem.fateAt, { [r]: Date.now() }); saveMem(); log(`forge: ${r} drops are now ${text[v]}`);
    }
  }
  // The game padlocks every piece that comes off with +4 or a card, and such pieces filled half the bag. What nobody needs is
  // unlocked, so the sale sorts it like any drop (its cards come back). Legendaries stay locked, and so does a piece
  // the player locks again.
  const bagRoom = () => 135 + 15 * Math.floor(Math.max(0, ...party().members.map((m) => (m.skillLevels || {}).mc_inccarry || 0)) / 2); // decoded
  const gameLock = (e) => !!e.locked && ((e.refineLevel || 0) >= 4 || (e.cards || []).length > 0) && !(mem.freed || {})[e.instanceId];
  async function freeLocks() {
    const kept = gearKept(), fates = (party().autoSell || {}).destinos || {}, wanted = new Set(codexPicks(gearCodex(), kept, true).map((q) => q.e.instanceId)); let n = 0;
    for (const e of (party().equipmentInventory || []).slice()) {
      if (!gameLock(e) || kept.has(e.instanceId) || !setOf(e.itemId) || ((fates[e.rarity] || FATE[e.rarity]) === 'guardar' && !wanted.has(e.instanceId))) continue;
      const h = firstProps('onToggleEquipmentLock'); if (!h) break;
      h.onToggleEquipmentLock(e.instanceId); (mem.freed = mem.freed || {})[e.instanceId] = 1; n++; await sleep(30);
    }
    if (n) saveMem();
    return n;
  }
  async function taskSell() {
    if (!due('sell', 180000)) return;
    const s = firstProps('onSellAteOTeto'); if (!s) return;
    // The map data loads a few seconds after a reload; selling before that would use the old drop rule.
    if (cfg.features.forge && forgeOpen() && !roomsLive && Date.now() - startedAt < 60000) { lastRun.sell = 0; return; }
    setFates(s);
    // Fresh set pieces wait in the bag for their +4 before anyone wears them.
    if (cfg.features.refine && data() && (party().equipmentInventory || []).length < 100) { const x = nextRefine(); if (x && freshPieces().some((e) => e.instanceId === x.id)) { lastRun.sell = Date.now() - 120000; return; } }
    const freed = await freeLocks(); if (freed) log(`sell: opened the padlock of ${freed} old pieces nobody needs (+4 and carded pieces are locked by the game itself)`);
    // The game's sell button spares only padlocked pieces: lock what somebody still needs for the length of the sale.
    const keep = gearKept(), hold = (party().equipmentInventory || []).filter((e) => keep.has(e.instanceId) && !e.locked).map((e) => e.instanceId);
    const lock = firstProps('onToggleEquipmentLock'); if (hold.length && !lock) return;
    const toggle = async () => { for (const id of hold) { (firstProps('onToggleEquipmentLock') || lock).onToggleEquipmentLock(id); await sleep(30); } };
    await toggle();
    try { (firstProps('onSellAteOTeto') || s).onSellAteOTeto(); await sleep(80); } finally { await toggle(); }
  }

  // ---- economy ----
  // The game's item and monster tables, taken once from any mounted component that receives them.
  let gameData = null;
  function data() {
    if (gameData) return gameData;
    let items = null, monsters = null;
    for (const f of fibers()) {
      const p = f.memoizedProps; if (!p || typeof p !== 'object') continue;
      for (const v of [p.items, p.monsters]) {
        if (!v || typeof v !== 'object') continue;
        if (!items && v.red_potion && v.red_potion.sellPrice) items = v;
        if (!monsters && v.lunatic && v.lunatic.drops) monsters = v;
      }
      if (items && monsters) return (gameData = { items, monsters });
    }
    return null;
  }
  // Cash mode. low: zeny under the line, or heading under it within 3 h. It ends at twice the line.
  // rich: four times the line and three reserves. Income leaves out what this script spends or sells off.
  const cashLine = () => { const p = party(); const l = p.nivelMaisAlto || Math.max(...p.members.map((m) => m.level)); return Math.round(l * l * cfg.cashLine); };
  function cash() {
    const z = party().zeny; const line = cashLine(); const R = rates();
    const net = R.span >= 5 * 60000 ? R.zeny : null;
    const was = mem.cashMode || 'ok'; let mode;
    if (z < line || (net !== null && net < 0 && z + 3 * net < line)) mode = 'low';
    else if (was === 'low' && z < 2 * line) mode = 'low';
    else if (z >= 4 * line && z >= 3 * cfg.zenyReserve && (net === null ? was === 'rich' : net >= 0)) mode = 'rich'; // income unknown: do not start spending
    else mode = 'ok';
    mem.lowSoon = mode === 'low' && net > 0 && (2 * line - z) / net < 1 / 3;
    if (mode !== was) { mem.cashMode = mode; saveMem(); log(`cash: ${was} -> ${mode} (${fmtN(z)} z, line ${fmtN(line)}${net !== null ? `, ${fmtN(net)}/h` : ''})`); }
    return { mode, z, line, net };
  }
  // Short enough on zeny to hunt for it. Not while the present income ends 'low' within 20 min (a purchase just emptied
  // the purse): then spending waits, but map and hunting mode stay with exp.
  const zenyShort = () => mem.cashMode === 'low' && !mem.lowSoon;
  // Rebirth reserve: the fee stays in hand for every planned character from this level on. Lv 97 -> 99 is still
  // 2.4M exp (about 50 h at 48k/h); six fees (7.71M) are 6.4 h of income at 1.2M/h, so it fills in time.
  const REBIRTH_FEE = 1285000, REBIRTH_SAVE_LV = 97;
  const rebirthHold = () => REBIRTH_FEE * party().members.filter((m) => !m.renascido && m.level >= REBIRTH_SAVE_LV && planOfPeek(m) && !isAlt(m)).length;
  const zenyKeep = () => cfg.zenyReserve + rebirthHold(); // no optional spending goes below this
  // ---- rebirth (decoded) ----
  // The trial: one MVP of Lv 80+ killed after it starts (a collected one counts, so does the queue's trial-only
  // fight). Rebirth resets level, job, skills and stats; zeny, bag and gear stay (what the job may not wear comes off).
  // The game's one press rebirths EVERY character with a finished trial that the zeny pays for, so only one is started.
  const TRIAL_ID = 'renascimento', TRIAL_LV = 80, TRIAL_RISK = 0.35, TRIAL_AGAIN = 4 * 3600e3;
  const onTrial = (m) => !!m.prova && m.prova.classe === TRIAL_ID;
  function trialDone(m) {
    const D = data(), k = party().mobKills || {}, base = m.prova.base || {};
    return !!D && Object.entries(D.monsters).some(([id, x]) => x.isMvp && (x.level || 0) >= TRIAL_LV && (k[id] || 0) > (base[id] || 0));
  }
  // A reborn character still on the way back: the others carry it.
  const climbing = (m) => !!m.renascido && (Math.max(...party().members.map((x) => x.level)) - m.level >= cfg.catchUpGap || !isSecond(m.jobId));
  const isCore = (pl) => !!pl.tank || pl.second === 'priest';
  // Who starts a rebirth now: one at a time, five strong ones carry it, tank and healer last. null: nobody.
  function rebirthNext() {
    const p = party(), field = fieldMembers(), top = Math.max(...p.members.map((m) => m.level));
    const planned = p.members.filter((m) => planOfPeek(m) && !isAlt(m));
    if (p.members.some(onTrial) || planned.some(climbing) || field.some((m) => top - m.level >= cfg.catchUpGap)) return null;
    const rank = (m) => (m.jobId === 'knight' ? -1 : mem.planOf[m.id]); // the Knight gains by far the most (P8-sage-or-rebirth.md)
    const waiting = planned.filter((m) => !m.renascido), others = waiting.some((m) => !isCore(planOfPeek(m)));
    return waiting.filter((m) => m.jobId === planOfPeek(m).second && m.level >= MAX_BASE && m.jobLevel >= 50 && field.some((f) => f.id === m.id) && !(others && isCore(planOfPeek(m))))
      .sort((a, b) => rank(a) - rank(b))[0] || null;
  }
  async function taskRebirth() {
    if (!cfg.features.rebirth || anyModalOpen() || userBusy() || $('.npc-fundo')) return;
    const p = party(), ready = p.members.filter((m) => onTrial(m) && !m.renascido && planOfPeek(m) && m.level >= MAX_BASE && m.jobLevel >= 50 && trialDone(m));
    if (!ready.length || !due('rebirth', 60000)) return;
    const m = ready[0], wait = (why) => { if (due('rebirthWait', 3600e3)) log(`rebirth: ${m.name} has finished the trial, waiting: ${why}`); };
    // Counted over everyone, also characters outside the plan with a trial the player started.
    if (p.members.filter((q) => onTrial(q) && !q.renascido && trialDone(q)).length > 1 && p.zeny >= 2 * REBIRTH_FEE) return wait('several have finished it and one press would rebirth them all. Yours to press');
    if (p.members.some(climbing)) return wait('the last reborn character is not back yet');
    if (p.zeny < REBIRTH_FEE + cfg.zenyReserve) return wait(`the fee and the reserve need ${fmtN(REBIRTH_FEE + cfg.zenyReserve)} zeny`);
    // The tracker's card carries the turn-in; without it, the quest window has the same button.
    let h = firstProps('onEntregar', (pp) => pp.party && pp.onFalarPedido);
    if (!h) { click($('[data-guia=botao-missoes]')); h = await waitFor(() => firstProps('onEntregar', (pp) => pp.party && pp.onFalar), 1500); }
    if (!h) { await closeModals(); return wait('the turn-in button was not found'); }
    log(`rebirth: pressing it for ${m.name} (${m.jobId} ${m.level}/${m.jobLevel}), fee ${fmtN(REBIRTH_FEE)} z of ${fmtN(p.zeny)}`);
    h.onEntregar(m.id); lastTurnIn = Date.now();
    const now = () => party().members.find((x) => x.id === m.id) || m;
    for (let i = 0; i < 15 && !now().renascido; i++) { await sleep(300); await taskPopups(); } // it happens when the Valkyrie's dialog closes
    if (now().renascido) { spent += REBIRTH_FEE; log(`rebirth: ${m.name} is reborn (Lv ${now().level}). The next one starts when this one is within ${cfg.catchUpGap} levels again`); }
    else log(`rebirth: ${m.name} was not reborn yet (dialog still open, or the game said no)`);
    await closeModals();
  }
  const bagCount = (id) => ((party().inventory || []).find((i) => i.itemId === id) || {}).quantity || 0;

  // Most any NPC trial or request asks for (decoded). Twice that stays in the bag.
  const QUEST_ITEMS = { jellopy: 10, sticky_mucus: 5, wing_of_fly: 3, feather: 10, clover: 10, green_herb: 10, carrot: 20, horn: 20, worm_peelings: 10, garlet: 20, spawn: 5, sticky_webfoot: 5, candy: 10, piece_of_cake: 5, iron: 3, shell: 10, poison_spore: 10, scell: 10, fluff: 10, iron_ore: 5, phracon: 10, meat: 20, honey: 5 };
  // Total each material costs across the Kitchen's 60 recipe levels (decoded; opens at Lv 50). That much stays.
  const COOK_ITEMS = { grasshopper_s_leg: 10, sticky_webfoot: 35, green_herb: 140, shining_scales: 80, wooden_block: 30, wild_boar_s_mane: 55, pumpkin_head: 100, leaflet_of_aloe: 75, chinese_ink: 30, thin_n_long_tongue: 50, aloebera: 20, spawn: 8, mushroom_spore: 210, bat_wing: 15, nipper: 25, pumpkin: 10, fatty_chubby_earthworm: 10, tentacle: 15, animal_blood: 13, fish_tail: 50, dragon_train: 50, mementos: 70, raccoon_leaf: 25, coconut_fruit: 10, clover: 205, scales_shell: 30, fin: 15, honey_jar: 10, izidor: 3 };
  // Food (meat, candy, grape...): automatic healing only takes items named potion or herb, so it just piles up.
  // SP food sells for more than the blue potion that gives the same SP. The game locks all of it by default.
  const isFood = (it) => it.type === 'consumable' && /^heal_(hp|sp)$/.test((it.effect || {}).kind || '') && !/potion|herb|dish|jelly|mastela|leaflet|_p$/.test(it.id);
  const ORES = ['phracon', 'emveretarcon', 'oridecon', 'elunium'];
  // How many of each material must stay: open Codex tiers, dailies, NPC quests.
  function materialKeep() {
    const D = data(); const keep = {};
    for (const [id, n] of Object.entries(QUEST_ITEMS)) keep[id] = 2 * n;
    for (const [id, n] of Object.entries(COOK_ITEMS)) keep[id] = Math.max(keep[id] || 0, n);
    for (const o of ((party().diarias || {}).lista) || []) if (o.tipo === 'coleta' && o.chave && !o.entregue) keep[o.chave] = (keep[o.chave] || 0) + (o.alvo || 0);
    for (const r of Object.values(roomsLive || {})) {
      if (!r || !r.mobIds) continue;
      const t = codexTiers(party(), r, D.monsters, D.items).find((x) => !x.done);
      if (t && t.open) for (const it of t.itens) keep[it.itemId] = (keep[it.itemId] || 0) + Math.max(0, it.pede - it.entregue);
    }
    return keep;
  }
  // "Sell on drop" would also sell champion/boss drops used for set fusion (they have no price, so ~5 z)
  // and Kitchen ingredients. The game's own padlock stops that; ingredients unlock once there are enough.
  async function lockKeepers(bag) {
    const { items } = data(); const isLocked = (id) => ((party().autoSell || {}).excludedItemIds || []).includes(id);
    const flip = async (id, sellable) => { const h = bag(); if (!h || !h.onToggleItemAutoSell) return false; h.onToggleItemAutoSell(id, sellable); await sleep(30); return isLocked(id) !== sellable; };
    mem.cookLock = mem.cookLock || {}; let n = 0;
    for (const it of Object.values(items)) {
      if (it.type !== 'material') continue;
      const enough = COOK_ITEMS[it.id] ? bagCount(it.id) >= COOK_ITEMS[it.id] : null;
      if (enough === true && mem.cookLock[it.id] && isLocked(it.id)) { await flip(it.id, true); delete mem.cookLock[it.id]; saveMem(); continue; }
      if (isLocked(it.id) || (it.sellPrice && enough !== false)) continue;
      if (!await flip(it.id, false)) return false;
      if (enough === false) mem.cookLock[it.id] = 1;
      n++;
    }
    if (n) { saveMem(); log(`sell: padlocked ${n} fusion drops and Kitchen ingredients so they are never sold`); }
    return true;
  }
  // Materials only pile up in the bag unless "sell on drop" is on; that switch already spares what open
  // Codex tiers and active quests need. The pile from before is sold here, surplus refining ore too.
  async function taskMaterials() {
    if (anyModalOpen() || userBusy() || !roomsLive || !data()) return;
    if (!lastRun.codex && cfg.features.codex) return; // the Codex takes its share first
    if (!due('materials', 2 * 60000)) return;
    const bag = () => firstProps('onSellOne', (p) => typeof p.onSellAteOTeto === 'function') || firstProps('onSellOne');
    if (!bag()) return;
    const conf = party().autoSell || {};
    if (!await lockKeepers(bag)) return; // never switch selling on with fusion drops unprotected
    if (!conf.enabledOnline) {
      if (!bag().onAutoSellOnlineToggle) return; // unlocks at Lv 10
      bag().onAutoSellOnlineToggle(true); await sleep(200);
      log((party().autoSell || {}).enabledOnline ? 'sell: materials are now sold as they drop (open Codex tiers and quests keep theirs)' : 'sell: the game refused "sell on drop"');
    }
    const { items } = data(); const keep = materialKeep(); const oreNeed = refineOreNeed();
    const before = party().zeny; let kinds = 0;
    for (const e of (party().inventory || []).slice()) {
      const it = items[e.itemId];
      const food = !!it && isFood(it); if (!it || (it.type !== 'material' && !food) || e.itemId === 'traco_de_talento' || !it.sellPrice) continue; // no price = champion and boss drops for fusion
      const ore = ORES.includes(e.itemId);
      const locked = ((party().autoSell || {}).excludedItemIds || []).includes(e.itemId);
      if (locked && !ore && !food) continue; // locked by the player (or by the game): never sold
      const n = e.quantity - (keep[e.itemId] || 0) - (ore ? Math.max(oreNeed[e.itemId], e.itemId === 'elunium' ? ARMOR_ORE : 0) + 40 : 0) - (food ? 10 : 0);
      if (n <= 0 || (food && n * it.sellPrice < 1000)) continue;
      const h = bag(); if (!h) break;
      if (locked) { if (!h.onToggleItemAutoSell) continue; h.onToggleItemAutoSell(e.itemId, true); await sleep(80); }
      const z0 = party().zeny;
      try { bag().onSellOne({ itemId: e.itemId, quantity: n }); await sleep(80); }
      finally { if (locked) { bag().onToggleItemAutoSell(e.itemId, false); await sleep(80); } } // lock it again
      if (party().zeny > z0) kinds++;
    }
    const got = party().zeny - before;
    if (kinds && got > 0) { spent -= got; soldOff += got; log(`sell: ${kinds} kinds of surplus material for ${fmtN(got)} zeny`); }
  }

  // Refining (decoded): zeny 150 x 1.5^level; ore 1 / 2 / 3 per try below +4 / +7 / +10.
  // Never fails up to +4, then 60 / 40 / 40 / 20 / 20 / 10 %. A failed try only costs a level above the safe limit.
  const REFINE_CHANCE = [1, 1, 1, 1, 0.6, 0.4, 0.4, 0.2, 0.2, 0.1];
  const REFINE_SAFE = { jellopy: 7, field: 7, hollow: 7, ember: 6, shadow: 6, ruin: 5, storm: 5, zenith: 4 };
  const refineZeny = (l) => Math.round(150 * 1.5 ** l);
  const refineOre = (l) => (l < 4 ? 1 : l < 7 ? 2 : 3);
  function oreOf(it) { if (it.weaponAtk === undefined) return 'elunium'; const w = it.weaponLevel || 1; return w <= 1 ? 'phracon' : w === 2 ? 'emveretarcon' : 'oridecon'; }
  // Worn set pieces still under their target, best value first. Weapons of the damage dealers lead.
  function refinePlan(mode) {
    const D = data(); if (!D) return [];
    const top = mapContext().topFam; const out = [];
    for (const m of fieldMembers()) {
      const dealer = isDealer(m);
      for (const id of Object.values(m.equipped || {})) {
        const e = id && (m.equipmentInventory || []).find((x) => x.instanceId === id);
        const mm = e && /^set_([a-z]+)_/.exec(e.itemId || ''); const it = e && D.items[e.itemId];
        if (!mm || !it) continue;
        const idx = FAMILIES.indexOf(mm[1]); if (idx < 1 || idx < top - 1) continue; // about to be replaced
        if (it.weaponAtk === undefined && it.armorDef === undefined && it.setStatPontos === undefined) continue;
        const weapon = it.weaponAtk !== undefined; const l = e.refineLevel || 0;
        const target = idx >= top && (weapon || mode === 'rich') ? REFINE_SAFE[mm[1]] : 4;
        if (l >= target) continue;
        const z = refineZeny(l); const ore = oreOf(it);
        out.push({ id, m, name: it.name || e.itemId, l, target, z, ore, n: refineOre(l), score: (weapon ? (dealer ? 6 : 3) : 1) * REFINE_CHANCE[l] / z });
      }
    }
    for (const e of freshPieces()) {
      const it = D.items[e.itemId], l = e.refineLevel || 0;
      if (l < 4) out.push({ id: e.instanceId, m: e.wearer, name: it.name || e.itemId, l, target: 4, z: refineZeny(l), ore: oreOf(it), n: refineOre(l), score: 5 / refineZeny(l) });
    }
    return out.sort((a, b) => b.score - a.score);
  }
  // Current-tier pieces in the bag for a slot where a hunter still wears an older family.
  function freshPieces() {
    const top = mapContext().topFam, D = data(), seen = new Set(), out = []; if (!D || top < 1) return out;
    for (const e of party().equipmentInventory || []) {
      const x = setOf(e.itemId), it = D.items[e.itemId]; if (!x || !it || x.fam !== top || x.slot === 'weapon' || seen.has(e.itemId)) continue;
      const wearer = fieldMembers().find((m) => { const w = setOf((wornIn(m, x.slot) || {}).itemId); return lineOf(m) === x.line && (it.requiredLevel || 1) <= m.level && w && w.fam < top; });
      if (wearer) { seen.add(e.itemId); out.push(Object.assign({}, e, { wearer })); }
    }
    return out;
  }
  function refineOreNeed() {
    const need = Object.fromEntries(ORES.map((o) => [o, 0]));
    for (const x of refinePlan('rich')) for (let l = x.l; l < x.target; l++) need[x.ore] += Math.ceil(refineOre(l) / REFINE_CHANCE[l]);
    return need;
  }
  // The Forge button only exists once unlocked: Lv 25, and on newer saves an NPC request.
  const forgeOpen = () => { const b = $('[data-guia=botao-forja]'); return b && !b.disabled ? b : null; };
  const ARMOR_ORE = 250; // Elunium kept for the next tier: 6 characters x 9-10 pieces x 4 ores to +4
  const nextRefine = () => {
    if (!forgeOpen()) return null;
    const c = cash(); const floor = (c.mode === 'low' ? 2 * c.line : c.line) + rebirthHold(); // short on zeny: nothing until it recovers
    return refinePlan(c.mode).find((x) => party().zeny - x.z >= floor && bagCount(x.ore) - (x.l >= 4 && x.ore === 'elunium' ? ARMOR_ORE : 0) >= x.n) || null;
  };
  async function taskRefine() {
    if (anyModalOpen() || userBusy() || !data()) return;
    const b = forgeOpen(); if (!b) return;
    if (!due('refine', 3 * 60000) || !nextRefine()) return;
    click(b.querySelector('button') || b);
    await waitFor(() => $('.modal-forja .visual-abas'), 1500);
    const w = await forgeTab(0, 'onRefine');
    if (!w) { log('refine: the Forge did not open on its Refine tab'); await closeModals(); return; }
    let tries = 0, ups = 0, zeny = 0; const last = {};
    for (; tries < 25;) {
      const x = nextRefine(); if (!x) break;
      const h = firstProps('onRefine'); if (!h) break;
      const rich = x.l >= 5 && bagCount(x.ore === 'elunium' ? 'elunium_enriquecido' : 'oridecon_enriquecido') > 0; // +15% chance, no level lost
      const z0 = party().zeny; const res = h.onRefine(x.id, rich) || {}; await sleep(120);
      if (res.reason && res.reason !== 'failed') { log(`refine: ${x.name} refused (${res.reason})`); break; }
      const paid = Math.min(x.z, Math.max(0, z0 - party().zeny) || x.z); tries++; zeny += paid; spent += paid;
      if (res.success) { ups++; last[`${x.m.name}: ${x.name}`] = x.l + 1; }
    }
    if (tries) log(`refine: ${ups}/${tries} succeeded for ${fmtN(zeny)} zeny (${Object.entries(last).slice(0, 4).map(([k, v]) => `${k} +${v}`).join(', ')}${Object.keys(last).length > 4 ? ', ...' : ''})`);
    await closeModals();
  }

  // ---- Forge: craft, fuse, affixes, dismantle (decoded) ----
  // Craft: always works; needs any piece of that family + class line, or a champion kill on one of its maps.
  // Fuse: 100 points of spare pieces, same family and rarity (same piece / same family); zeny max(2000, lv² x 40) x step.
  // Affix reroll: 3 random offers, take one or none. A weapon offer is attack % (5-20) 35% of the time.
  const CRAFT_ARMOR = [10, 20, 40, 70, 100, 140, 180, 240], CRAFT_WEAPON = [3, 5, 10, 15, 20, 30, 40, 50];
  const FUSE_POINTS = { common: [50, 15], uncommon: [34, 10], rare: [25, 6], epic: [20, 5] };
  const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const RARITY_MULT = { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 2 };
  const SHARDS = { common: 1, uncommon: 2, rare: 4, epic: 8, legendary: 16 };
  const REROLL_COST = { uncommon: 4, rare: 8, epic: 16, legendary: 32 };
  const setOf = (id) => { const m = /^set_([a-z]+)_([a-z]+)_(.+)$/.exec(id || ''); return m && { fam: FAMILIES.indexOf(m[1]), line: m[2], slot: m[3] }; };
  // Swordsmen count too: with SP potions the tank deals 20% of the damage at Lv 38, and Crusader + Knight 60% at Lv 62.
  const isDealer = (m) => !['acolyte', 'priest', 'high_priest', 'novice'].includes(m.jobId);
  const isCaster = (m) => ['arcane', 'devout'].includes(lineOf(m)) || /^super_novice_(magia|suporte)$/.test(m.buildId || '');
  const shards = (weapon) => { const b = party().bancada || {}; return (weapon ? b.fragmentosDeArma : b.fragmentos) || 0; };
  const wornIn = (m, slot) => { const id = (m.equipped || {})[slot]; return id ? (m.equipmentInventory || []).find((e) => e.instanceId === id) : null; };
  const PCT = (caster) => (caster ? 'weapon_matk_percent' : 'weapon_atk_percent');
  function weaponValue(m, e) {
    const it = e && data().items[e.itemId]; if (!it) return 0; const c = isCaster(m);
    const pct = (e.affixes || []).filter((a) => a.kind === PCT(c)).reduce((x, a) => x + a.value, 0);
    return ((c ? it.weaponMatk : it.weaponAtk) || 0) * (RARITY_MULT[e.rarity] || 1) * (1 + pct / 100);
  }
  // Rare and epic fusions also take 1 / 3 champion items from any map of that family (decoded).
  const CHAMP_ITEM = { room_poring: 'poring_doll', room_lunatic: 'leather_rabbit', room_fabre: 'acorn', room_hornet: 'morning_dew', room_picky: 'bill_of_birds', room_roda: 'singing_plant', room_wormtail: 'tree_root', room_campos_geffen: 'illusion_flower', room_esgoto: 'empty_test_tube', room_thiefbug: 'glass_bead', room_smokie: 'fur', room_poporing: 'orange_gooey_mushroom', room_marin: 'small_snow_flower', room_formigueiro: 'hard_skin', room_brinquedos: 'stuffed_doll', room_cripta_payon: 'immortal_heart', room_caverna_payon: 'nine_tails', room_steel: 'weird_part', room_mummy: 'osiris_doll', room_goblin: 'peaked_hat', room_campos_orcs: 'heroic_emblem', room_planicie_lobos: 'wolf_flute', room_masmorra_orcs: 'zenorc_s_fang', room_piramide_funda: 'ancient_lips', room_margem_rio: 'conch', room_ghoul: 'heart_of_mermaid', room_dustiness: 'baphomet_doll', room_dokebi: 'little_evil_horn', room_mjolnir: 'reptile_tongue', room_rideword: 'lantern', room_esfinge: 'scorpion_tail', room_requiem: 'evil_horn', room_campos_juno: 'mole_claw', room_metaling: 'monkey_wrench', room_harpy: 'bijofnil_feather', room_dragon: 'dragon_s_mane', room_novus: 'draco_s_egg', room_solider: 'ancient_tooth', room_butterfly: 'withered_flower', room_ilha_tartaruga: 'clam_shell', room_amatsu: 'flavored_alcohol', room_prisao_gh: 'ashes_of_darkness' };
  const champItems = (fam) => Object.values(roomsLive || {}).reduce((a, r) => a + (r && r.setTematico && r.setTematico.familia === FAMILIES[fam] && CHAMP_ITEM[r.id] ? bagCount(CHAMP_ITEM[r.id]) : 0), 0);

  // Gear Codex (decoded): every set asks for one piece per slot (any weapon of the line) in each rarity, in
  // order. A piece gives +0.05/0.05/0.1/0.1/0.4% exp and loot. A finished tier adds 1% damage to the whole
  // class line, for good; the Jellopy novice set does so for everyone, the other novice sets only for novices. Tiers past the first cost zeny to open.
  let codexSets = null;
  function gearCodex() {
    const D = data(), p = party(); if (!D) return [];
    if (!codexSets) {
      const by = {};
      for (const it of Object.values(D.items)) {
        const x = setOf(it.id); if (!x || x.fam < 0) continue;
        const line = x.fam === 0 && x.line !== 'novice' ? '__armas__' : x.line, slot = it.slot === 'weapon' ? 'weapon:' + x.line : it.slot;
        const g = by[x.fam + line] = by[x.fam + line] || { id: FAMILIES[x.fam] + ':' + line, fam: x.fam, line, lv: 1, slots: {} };
        (g.slots[slot] = g.slots[slot] || []).push(it.id); g.lv = Math.max(g.lv, it.requiredLevel || 1);
      }
      codexSets = Object.values(by);
    }
    const lines = new Set(p.members.map(lineOf).concat('novice', '__armas__')), ent = p.codexEntregas || {}, paid = p.codexDegrausPagos || {};
    const dealers = fieldMembers().filter(isDealer), out = [];
    for (const g of codexSets) {
      if (!lines.has(g.line)) continue; // the game does not list sets of classes you do not have
      const missing = (r) => Object.entries(g.slots).filter(([, ids]) => !ids.some((id) => ent[id + '#' + RARITIES[r]])).map(([slot, ids]) => ({ slot, ids }));
      let r = 0; while (r < 5 && !missing(r).length) r++;
      if (r > 4) continue;
      const k = g.lv <= 30 ? 2 : g.lv <= 50 ? 3 : g.lv <= 70 ? 4 : 5, price = 30000 * k * k * r;
      const isPaid = (id) => !!paid[`set:${id}#${r + 1}`];
      const open = !r || isPaid(g.id) || (g.line === '__armas__' && codexSets.some((q) => q.fam === g.fam && q.line !== 'novice' && isPaid(q.id)));
      out.push(Object.assign({}, g, { r, rarity: RARITIES[r], need: missing(r), price, open, dmg: g.line === 'novice' && !g.fam ? 1 : g.line === '__armas__' ? 0 : dealers.filter((m) => lineOf(m) === g.line).length / Math.max(1, dealers.length) }));
    }
    return out;
  }
  // The bag piece each missing slot would take: least refined, no padlock, no cards (they would be lost).
  function codexPicks(sets, keep = gearKept(), gameLocked = false) { // gameLocked: count pieces under the game's own padlock too
    const out = [], used = new Set();
    for (const g of sets) for (const q of g.need) {
      const e = (party().equipmentInventory || []).filter((x) => q.ids.includes(x.itemId) && x.rarity === g.rarity && (!x.locked || (gameLocked && gameLock(x))) && !(x.cards || []).length && !used.has(x.instanceId)).sort((a, b) => keep.has(a.instanceId) - keep.has(b.instanceId) || (a.refineLevel || 0) - (b.refineLevel || 0))[0];
      if (e) { used.add(e.instanceId); out.push({ e, g, slot: q.slot }); }
    }
    return out;
  }
  // Piece boxes (decoded): one opens into exactly the piece asked for, always uncommon. So one box fills an uncommon
  // Codex slot, and four of the same piece fuse into a rare one (3 x 34 points). Drops already feed what the party wears.
  // Martial pieces belong to classes the game has not released: asking for one gives a random piece of the set.
  const BOX = 'caixa_de_conjunto', boxMade = new Set();
  const boxProps = () => firstProps('onAbrirCaixaDeConjunto');
  function boxPlan() { // the sets the boxes in the bag go to, most value per box first
    let n = data() ? bagCount(BOX) : 0; if (!n || !cfg.features.codex) return [];
    const kept = gearKept(), sets = gearCodex().filter((g) => g.r === 1 || g.r === 2), out = [];
    const have = new Set(codexPicks(sets, kept, true).filter((q) => q.g.r === 2 || !kept.has(q.e.instanceId)).map((q) => q.g.id + q.slot));
    for (const g of sets) {
      const ids = g.need.filter((q) => !have.has(g.id + q.slot)).map((q) => q.ids.find((id) => SET_SLOTS.includes(setOf(id).slot) && setOf(id).line !== 'martial')).filter((id) => id && !((mem.forgeNo || {})['box' + id] > Date.now()));
      const per = g.r === 1 ? 1 : 4; if (ids.length) out.push({ g, ids, per, v: (g.dmg + ids.length * g.r * 0.03) / (ids.length * per) }); // 1 or 2 x 0.05% loot a piece, on a drop rate already up by 60%
    }
    out.sort((a, b) => b.v - a.v || a.g.lv - b.g.lv);
    for (const x of out) { x.ids = x.ids.slice(0, Math.floor(n / x.per)); n -= x.ids.length * x.per; }
    return out.filter((x) => x.ids.length);
  }
  async function openBox(id, acts) {
    const h = boxProps() || acts, old = new Set((party().equipmentInventory || []).map((e) => e.instanceId)); if (!h) return null;
    h.onAbrirCaixaDeConjunto(data().items[id].setId, id); await sleep(40);
    const e = await waitFor(() => (party().equipmentInventory || []).find((q) => !old.has(q.instanceId) && q.itemId === id && q.rarity === 'uncommon'), 1500);
    if (e) boxMade.add(e.instanceId); return e || null;
  }
  const gearRank = (e) => { const x = setOf(e.itemId); return x.fam * 10 + RARITIES.indexOf(e.rarity); };
  // Bag pieces somebody would still wear: the best one per member and slot that beats what is worn. Rare and
  // better also counts for members up to 15 levels short. Every other copy is spare.
  function gearKept() {
    const D = data(), keep = setKeep(), bag = (party().equipmentInventory || []).filter((e) => setOf(e.itemId) && D.items[e.itemId]);
    for (const m of party().members) for (const late of [false, true]) {
      const best = {};
      for (const e of bag) {
        const x = setOf(e.itemId), it = D.items[e.itemId], slot = it.slot || x.slot; if (x.line !== lineOf(m)) continue;
        const short = (it.requiredLevel || 1) - m.level; if (late ? short <= 0 || short > 15 || RARITIES.indexOf(e.rarity) < 2 : short > 0) continue;
        const w = wornIn(m, slot); if (w && setOf(w.itemId) && gearRank(w) >= gearRank(e)) continue;
        const b = best[slot], v = gearRank(e) * 100 + (e.refineLevel || 0); if (!b || v > b.v) best[slot] = { v, id: e.instanceId };
      }
      for (const b of Object.values(best)) keep.add(b.id);
    }
    return keep;
  }
  // Rare and better pieces a character below 99 grows into: the best of each kind per tier. They wait in the fusion pile.
  function gearLater() {
    const D = data(), out = new Set(), bag = (party().equipmentInventory || []).filter((e) => setOf(e.itemId) && D.items[e.itemId] && RARITIES.indexOf(e.rarity) >= 2).sort((a, b) => gearRank(b) - gearRank(a) || (b.refineLevel || 0) - (a.refineLevel || 0));
    for (const m of party().members.filter((q) => q.level < MAX_BASE)) {
      const got = new Set();
      for (const e of bag) { const it = D.items[e.itemId]; if (setOf(e.itemId).line !== lineOf(m) || (it.requiredLevel || 1) <= m.level || got.has(e.itemId)) continue; got.add(e.itemId); out.add(e.instanceId); }
    }
    return out;
  }
  function forgePlan() {
    const D = data(); const out = { craft: [], codex: [], fuse: null, max: null, choose: null, reroll: null, convert: null, scrap: [], hold: {}, demand: false }; if (!D) return out;
    const p = party(), top = mapContext().topFam, z = p.zeny, c = cash(), floor = (c.mode === 'low' ? 2 * c.line : c.line) + rebirthHold();
    const refused = (k) => ((mem.forgeNo || {})[k] || 0) > Date.now();
    const all = p.equipmentInventory.concat(...p.members.map((m) => m.equipmentInventory || []));
    const roomsBy = Object.values(roomsLive || {});
    const craftable = (fam, line) => all.some((e) => { const x = setOf(e.itemId); return x && x.fam === fam && x.line === line; })
      || roomsBy.some((q) => q && q.setTematico && q.setTematico.familia === FAMILIES[fam] && ((p.campeoesPorSala || {})[q.id] || 0) > 0);
    const field = fieldMembers().filter((m) => m.jobId !== 'novice');
    const pieceId = (fam, line, slot) => `set_${FAMILIES[fam]}_${line}_${slot}`;
    const fits = (id, m) => D.items[id] && (D.items[id].requiredLevel || 1) <= m.level;
    // An armor piece only replaces a refined older one at +4, which takes 4 Elunium.
    const eluFree = bagCount('elunium') - 4 * freshPieces().filter((e) => (e.refineLevel || 0) < 4).length >= 4;
    // 1. Craft: the best weapon that is clearly better, then set pieces nobody has dropped yet.
    for (const m of field) {
      const line = lineOf(m), cur = weaponValue(m, wornIn(m, 'weapon'));
      for (let fam = FAMILIES.length - 1; fam >= 0; fam--) {
        const id = pieceId(fam, line, 'weapon'); if (!fits(id, m) || !craftable(fam, line)) continue;
        if (weaponValue(m, { itemId: id, rarity: 'common' }) > 1.15 * cur && !p.equipmentInventory.some((e) => e.itemId === id) && !refused(id)) out.craft.push({ id, m, weapon: true, n: CRAFT_WEAPON[fam], score: isDealer(m) ? 9 : 7 });
        break;
      }
      let fam = top; while (fam > 0 && !(fits(pieceId(fam, line, 'armor'), m) && craftable(fam, line))) fam--;
      if (fam < top - 1 || fam < 1) continue; // about to be replaced
      const held = wornIn(m, 'weapon'), bothHands = !!(held && (D.items[held.itemId] || {}).twoHanded); // no hand left for a shield
      for (const slot of SET_SLOTS.filter((q) => q !== 'weapon' && !(q === 'shield' && bothHands))) {
        const id = pieceId(fam, line, slot), w = setOf((wornIn(m, slot) || {}).itemId);
        if (!fits(id, m) || refused(id) || ((mem.forgeMade || {})[m.id + ':' + id] || 0) > Date.now() - 3 * 86400e3 || (w && !eluFree) || (w && w.fam >= fam) || p.equipmentInventory.concat(m.equipmentInventory || []).some((e) => e.itemId === id)) continue;
        out.craft.push({ id, m, weapon: false, n: CRAFT_ARMOR[fam], score: 1 + (isDealer(m) ? 1 : 0), val: (w ? 0.15 : 0.5) * (isDealer(m) ? 1.3 : 1) / CRAFT_ARMOR[fam] });
      }
    }
    out.craft.sort((a, b) => b.score - a.score);
    // Gear Codex: craft the common pieces a set still lacks, most value per fragment first.
    const kept = gearKept(), sets = gearCodex(), wanted = new Set(codexPicks(sets, kept, true).map((q) => q.e.instanceId));
    for (const g of sets) {
      if (g.r !== 0 || g.fam > top) continue; // the forge only makes common pieces for a set that is not finished
      const own = (ids) => p.equipmentInventory.some((e) => ids.includes(e.itemId) && e.rarity === 'common');
      const todo = g.need.filter((q) => !own(q.ids)).map((q) => ({ id: q.ids[0], weapon: q.slot.startsWith('weapon') })).map((q) => ({ ...q, n: (q.weapon ? CRAFT_WEAPON : CRAFT_ARMOR)[g.fam], set: g.id }));
      const cost = todo.reduce((a, q) => a + q.n * (q.weapon ? 10 : 1), 0); if (!cost) continue;
      const val = (g.dmg + (g.line === '__armas__' ? 0.5 : 1)) / cost * (g.fam === top ? 0.5 : 1); // current sets still drop by themselves
      for (const q of todo) if (craftable(g.fam, setOf(q.id).line) && !refused(q.id)) out.codex.push({ ...q, val, last: g.need.length === 1 && g.dmg > 0 }); // last: this piece brings the 1% damage
    }
    out.codex.sort((a, b) => b.val - a.val);
    // 2. Spare pieces: not locked by the player, not for the Codex, and nobody could still wear them.
    const later = gearLater();
    const spare = p.equipmentInventory.filter((e) => setOf(e.itemId) && setOf(e.itemId).fam >= 0 && (!e.locked || gameLock(e)) && !wanted.has(e.instanceId) && !later.has(e.instanceId) && now() - (bagSince.get(e.instanceId) || now()) > 3 * 60000 && !kept.has(e.instanceId));
    // 3. Fuse: damage weapons first, then other weapons; armor only when rich. A weapon about to be replaced is left alone.
    const targets = field.flatMap((m) => Object.keys(m.equipped || {}).map((slot) => ({ m, slot, e: wornIn(m, slot) }))).filter((x) => x.e && setOf(x.e.itemId) && setOf(x.e.itemId).fam >= Math.max(1, top - 1) && FUSE_POINTS[x.e.rarity] && !refused('fuse' + x.e.instanceId)
      && !(x.slot === 'weapon' && out.craft.some((q) => q.weapon && q.m.id === x.m.id)));
    for (const x of targets) x.score = (x.slot === 'weapon' ? (isDealer(x.m) ? 10 : 4) : c.mode === 'rich' ? 1 : 0) - RARITIES.indexOf(x.e.rarity) * 0.5;
    const held = new Set();
    for (const x of targets.filter((q) => q.score > 0).sort((a, b) => b.score - a.score)) {
      const fam = setOf(x.e.itemId).fam, step = RARITIES.indexOf(x.e.rarity) + 1, price = Math.max(2000, (D.items[x.e.itemId].requiredLevel || 1) ** 2 * 40) * step;
      const pts = (e) => FUSE_POINTS[e.rarity][e.itemId === x.e.itemId ? 0 : 1];
      const use = []; let sum = 0;
      for (const e of spare.filter((q) => !held.has(q.instanceId) && !(q.cards || []).length && q.rarity === x.e.rarity && setOf(q.itemId).fam === fam).sort((a, b) => pts(b) - pts(a) || (a.refineLevel || 0) - (b.refineLevel || 0))) { if (sum >= 100) break; use.push(e); sum += pts(e); }
      const item = { rare: 1, epic: 3 }[x.e.rarity] || 0;
      if (!out.fuse && sum >= 100 && z - price >= floor && (!item || champItems(fam) >= item)) { out.fuse = { m: x.m, e: x.e, use, price, to: RARITIES[step] }; for (const e of use) held.add(e.instanceId); continue; }
      if (x.score < 5) continue; // only damage weapons reserve pieces for later
      for (const e of use) held.add(e.instanceId);
      if (sum < 100) out.hold[x.e.rarity] = 1;
    }
    // MVP coins left over from the enchants: 6 raise an affix to its maximum (attack: 20%). Only on weapons that stay for 10 more levels.
    if (bagCount('mvp_coin') >= 6 && !enchPlan().coinsHeld) for (const m of field.filter(isDealer)) {
      const e = wornIn(m, 'weapon'), x = e && setOf(e.itemId); if (!x || x.fam < top || refused('max' + e.instanceId)) continue;
      const next = D.items[pieceId(x.fam + 1, x.line, 'weapon')]; if (next && (next.requiredLevel || 1) <= m.level + 10) continue;
      const i = (e.affixes || []).findIndex((a) => a.kind === PCT(isCaster(m)) && a.value <= 15); if (i < 0) continue;
      if (!out.max || e.affixes[i].value < out.max.e.affixes[out.max.i].value) out.max = { m, e, i };
    }
    // 4. Affixes: every damage weapon should carry 10%+ attack. Shards for a weapon still to craft come first.
    const wantW = out.craft.filter((x) => x.weapon).reduce((a, x) => a + x.n, 0);
    const pend = (p.bancada || {}).escolha;
    if (pend) { // offers left open (a reload in between) block every further reroll
      const m = p.members.find((q) => (q.equipmentInventory || []).some((e) => e.instanceId === pend.instanceId)), e = m && m.equipmentInventory.find((q) => q.instanceId === pend.instanceId);
      if (!pendSince || pendSince.id !== pend.instanceId) pendSince = { id: pend.instanceId, t: now() };
      if (e && e.affixes[pend.indice] && now() - pendSince.t > 10 * 60000) out.choose = { m, e, i: pend.indice, opcoes: pend.opcoes };
    } else pendSince = null;
    if (!pend) for (const m of field.filter(isDealer).sort((a, b) => b.level - a.level)) {
      const e = wornIn(m, 'weapon'), x = e && setOf(e.itemId); if (!x || x.fam < Math.max(1, top - 1) || !(e.affixes || []).length) continue;
      const kind = PCT(isCaster(m)); let i = e.affixes.findIndex((a) => a.kind === kind);
      if (i >= 0 && e.affixes[i].value >= (x.fam >= top && c.mode !== 'low' ? 14 : 10)) continue; // offers run 5-20
      if (i < 0) i = e.affixes.map((a, k) => [affixScore(m, a), k]).sort((a, b) => a[0] - b[0])[0][1];
      const n = REROLL_COST[e.rarity], price = Math.max(1000, (D.items[e.itemId].requiredLevel || 1) ** 2 * 10);
      if (shards(true) - wantW >= n && z - price >= floor) { out.reroll = { m, e, i, n, price }; break; }
    }
    // 5. Fragments: 15 armor = 1 weapon, 1 weapon = 10 armor. A damage dealer's next weapon comes first.
    const first = out.craft.find((x) => x.weapon && isDealer(x.m)), lackW = first ? first.n - shards(true) : 0;
    const armor = out.craft.concat(out.codex).filter((x) => !x.weapon).sort((a, b) => b.val - a.val)[0] || null;
    out.armor = lackW > 0 && !(armor && armor.val > 0.02) ? null : armor; // saved up while that weapon is short, except for a bargain: finishing a Codex set (1% damage) for 20-60 fragments beats a weapon at 15 to 1
    // Kept back: weapons to craft, the next family within 3 levels, two rerolls.
    const soon = field.filter(isDealer).reduce((a, m) => { const e = wornIn(m, 'weapon'), x = e && setOf(e.itemId), fam = x ? x.fam + 1 : 0, it = x && D.items[pieceId(fam, x.line, 'weapon')]; return a + (it && !out.craft.some((q) => q.weapon && q.m.id === m.id) && (it.requiredLevel || 1) <= m.level + 3 && (it.requiredLevel || 1) > m.level ? CRAFT_WEAPON[fam] : 0); }, 0);
    out.spareW = shards(true) - wantW - soon - 8;
    out.codexW = out.codex.find((x) => x.weapon && x.last && shards(true) - wantW >= x.n) || out.codex.find((x) => x.weapon && out.spareW >= x.n) || null;
    if (lackW > 0 && !out.armor && shards(false) >= 15 * lackW) out.convert = { n: lackW, toWeapon: true };
    else if (lackW <= 0 && armor && !out.codex.some((x) => x.weapon) && shards(false) < armor.n) { const n = Math.min(out.spareW, Math.ceil((armor.n - shards(false)) / 10)); if (n > 0) out.convert = { n, toWeapon: false }; }
    // Piece boxes: four of the same piece become a rare one for an open Codex tier.
    const bx = c.mode === 'rich' && boxPlan().find((x) => x.per === 4 && x.g.open);
    if (bx) { const price = Math.max(2000, (D.items[bx.ids[0]].requiredLevel || 1) ** 2 * 40) * 2; if (z - price >= floor) out.box = { id: bx.ids[0], price }; }
    // 6. Dismantle what is left over: everything while fragments are wanted or 300 pieces lie around, else only what is two families
    // behind (no fusion takes it). Epics only two families behind, legendaries never.
    out.demand = !!armor || lackW > 0 || out.codex.length > 0;
    const old = spare.filter((e) => !held.has(e.instanceId) && (RARITIES.indexOf(e.rarity) <= 2 || (e.rarity === 'epic' && setOf(e.itemId).fam < top - 1)));
    const go = out.demand || p.equipmentInventory.length >= 300 ? old : old.filter((e) => setOf(e.itemId).fam < top - 1);
    if (go.length >= 5 || (out.demand && armor && shards(false) < armor.n)) out.scrap = go;
    return out;
  }
  let pendSince = null;
  const now = () => Date.now();
  const affixScore = (m, a) => (a.kind === PCT(isCaster(m)) ? a.value : a.kind === 'stat' ? a.value * (({ ranger: { dex: 1.5, agi: 1 }, arcane: { int: 1.5, dex: 1 }, merchant: { str: 1.5, dex: 1, agi: 1 } }[lineOf(m)] || { str: 1, agi: 1, dex: 1 })[a.stat] || 0.2) : a.kind === 'exp_percent' ? a.value * 0.7 : 0);
  const forgeStep = (F) => {
    const c = F.craft.find((x) => x.weapon && shards(true) >= x.n); if (c) return ['craft', c];
    if (F.fuse) return ['fuse', F.fuse]; if (F.max) return ['max', F.max]; if (F.choose) return ['choose', F.choose]; if (F.reroll) return ['reroll', F.reroll];
    if (F.convert && F.convert.toWeapon) return ['convert', F.convert];
    if (F.armor && shards(false) >= F.armor.n) return ['craft', F.armor]; if (F.codexW) return ['craft', F.codexW];
    if (F.box) return ['box', F.box];
    if (F.scrap.length) return ['scrap', F.scrap]; if (F.convert) return ['convert', F.convert]; return null;
  };
  const forWhom = (x) => (x.m ? 'for ' + x.m.name : 'for the gear Codex');
  const scrapYield = (l) => l.reduce((a, e) => { a[(data().items[e.itemId] || {}).slot === 'weapon' ? 1 : 0] += SHARDS[e.rarity]; return a; }, [0, 0]);
  const forgeText = ([w, x]) => { const n = (id) => (data().items[id] || {}).name || id; return w === 'craft' ? `craft ${n(x.id)} ${forWhom(x)}` : w === 'box' ? `make a rare ${n(x.id)} from 4 piece boxes` : w === 'fuse' ? `fuse ${x.m.name}'s ${n(x.e.itemId)} to ${x.to}` : w === 'max' ? `raise ${x.m.name}'s weapon attack to +20% (6 MVP coins)` : w === 'choose' ? `settle the open affix offers on ${x.m.name}'s gear` : w === 'reroll' ? `reroll an affix on ${x.m.name}'s weapon` : w === 'convert' ? (x.toWeapon ? `turn ${15 * x.n} armor fragments into ${x.n} weapon fragments` : `turn ${x.n} weapon fragments into ${10 * x.n} armor fragments`) : `dismantle ${x.length} spare pieces`; };
  async function forgeTab(i, handler) { // refine, affixes, fuse, craft, dismantle
    const t = $$('.modal-forja .visual-abas .visual-aba')[i]; if (!t) return null;
    if (t.getAttribute('aria-selected') !== 'true') t.click();
    return waitFor(() => firstProps(handler), 1500);
  }
  async function taskForge() {
    if (anyModalOpen() || userBusy() || !data() || !roomsLive) return;
    const b = forgeOpen(); if (!b) return;
    if (!due('forge', 3 * 60000)) return;
    const F0 = forgePlan(); if (!forgeStep(F0)) return;
    const acts = F0.box ? await bagActs(boxProps) : null; let boxed = 0;
    click(b.querySelector('button') || b);
    if (!await waitFor(() => $('.modal-forja .visual-abas'), 1500)) { log('forge: the window did not open'); await closeModals(); return; }
    const no = (k) => { mem.forgeNo = mem.forgeNo || {}; mem.forgeNo[k] = Date.now() + 3600e3; saveMem(); };
    const nameOf = (id) => (data().items[id] || {}).name || id;
    for (let i = 0; i < 20; i++) {
      const st = forgeStep(forgePlan()); if (!st) break; const [what, x] = st; const z0 = party().zeny;
      if (what === 'craft') {
        const h = await forgeTab(3, 'onFabricar'); if (!h) break;
        const ok = h.onFabricar(x.id, 'common'); await sleep(200);
        if (ok && x.m) { mem.forgeMade = mem.forgeMade || {}; mem.forgeMade[x.m.id + ':' + x.id] = Date.now(); saveMem(); }
        if (!ok) { no(x.id); log(`forge: ${nameOf(x.id)} refused`); } else log(`forge: crafted ${nameOf(x.id)} ${forWhom(x)} (${x.n} ${x.weapon ? 'weapon' : 'armor'} fragments)`);
      } else if (what === 'fuse') {
        const h = await forgeTab(2, 'onFundir'); if (!h) break;
        for (const e of x.use) if (e.locked) { h.onTravar(e.instanceId); await sleep(60); } // only the game's own padlocks
        const ok = (firstProps('onFundir') || h).onFundir(x.e.instanceId, x.use.map((e) => e.instanceId)); await sleep(200);
        if (!ok) { no('fuse' + x.e.instanceId); log(`forge: fusing ${nameOf(x.e.itemId)} refused`); } else log(`forge: ${x.m.name}'s ${nameOf(x.e.itemId)} is now ${x.to} (${x.use.length} spare pieces, ${fmtN(x.price)} z)`);
      } else if (what === 'box') {
        const h = await forgeTab(2, 'onFundir'); if (!h) break;
        const l = (party().equipmentInventory || []).filter((e) => boxMade.has(e.instanceId) && e.itemId === x.id && e.rarity === 'uncommon' && !e.locked).map((e) => e.instanceId).slice(0, 4); // left over from a try that failed
        while (l.length < 4) { const e = await openBox(x.id, acts); if (!e) break; l.push(e.instanceId); }
        if (l.length === 4) (firstProps('onFundir') || h).onFundir(l[0], l.slice(1));
        if (l.length === 4 && await waitFor(() => (party().equipmentInventory || []).some((e) => e.instanceId === l[0] && e.rarity === 'rare'), 2000)) boxed++; else { no('box' + x.id); log(`forge: a rare ${nameOf(x.id)} from piece boxes was refused`); }
      } else if (what === 'max') {
        const h = await forgeTab(1, 'onMaximizar'); if (!h) { no('max' + x.e.instanceId); break; }
        const old = x.e.affixes[x.i].value; h.onMaximizar(x.e.instanceId, x.i); await sleep(200);
        const v = ((wornIn(party().members.find((m) => m.id === x.m.id), 'weapon') || {}).affixes || [])[x.i];
        if (!v || v.value <= old) { no('max' + x.e.instanceId); log('forge: raising an affix with MVP coins was refused'); } else log(`forge: ${x.m.name}'s weapon attack +${old}% -> +${v.value}% for 6 MVP coins`);
      } else if (what === 'convert') {
        const h = await forgeTab(4, 'onConverter'); if (!h) break;
        const w0 = shards(true); h.onConverter(x.n, x.toWeapon ? 'pra_arma' : 'pra_armadura'); await sleep(200);
        if (shards(true) === w0) { log('forge: converting fragments was refused'); break; }
        log(`forge: ${x.toWeapon ? `${15 * x.n} armor fragments -> ${x.n} weapon` : `${x.n} weapon fragments -> ${10 * x.n} armor`}`);
      } else if (what === 'choose') {
        const h = await forgeTab(1, 'onTrocar'); if (!h) break;
        const best = x.opcoes.map((a, k) => [affixScore(x.m, a), k]).sort((a, b) => b[0] - a[0])[0];
        (firstProps('onEscolher', (p) => typeof p.onTrocar === 'function') || h).onEscolher(best && best[0] > affixScore(x.m, x.e.affixes[x.i]) ? best[1] : null); await sleep(200);
        if ((party().bancada || {}).escolha) break;
        log(`forge: settled open affix offers on ${x.m.name}'s gear`);
      } else if (what === 'reroll') {
        const h = await forgeTab(1, 'onTrocar'); if (!h) break;
        const old = x.e.affixes[x.i], oldS = affixScore(x.m, old);
        h.onTrocar(x.e.instanceId, x.i); await sleep(200);
        const pend = (party().bancada || {}).escolha; if (!pend || pend.instanceId !== x.e.instanceId) { no('roll'); break; }
        const best = pend.opcoes.map((a, k) => [affixScore(x.m, a), k]).sort((a, b) => b[0] - a[0])[0];
        const take = best && best[0] > oldS ? best[1] : null; const got = take === null ? null : pend.opcoes[take];
        (firstProps('onEscolher', (p) => typeof p.onTrocar === 'function') || h).onEscolher(take); await sleep(200);
        const show = (a) => `${(a.stat || a.kind.replace(/_/g, ' ').replace(' percent', ' %')).toUpperCase()} +${a.value}`;
        log(`forge: ${x.m.name}'s weapon affix ${show(old)} -> ${got ? show(got) : 'kept, the offers were worse'} (${x.n} fragments)`);
      } else {
        const h = await forgeTab(4, 'onDesmontar'); if (!h) break;
        for (const e of x) if (e.locked) { h.onTravar(e.instanceId); await sleep(60); }
        h.onDesmontar(x.map((e) => e.instanceId)); await sleep(200);
        const [fa, fw] = scrapYield(x); log(`forge: dismantled ${x.length} spare pieces for ${fa} armor and ${fw} weapon fragments`);
        if ((party().equipmentInventory || []).some((e) => e.instanceId === x[0].instanceId)) break; // refused: do not loop
      }
      spent += Math.max(0, z0 - party().zeny);
    }
    if (boxed) log(`forge: made ${boxed} rare pieces for the gear Codex from ${4 * boxed} piece boxes (${fmtN(bagCount(BOX))} left)`);
    await forgeTab(0, 'onRefine'); // the window remembers its tab; Refine expects its own
    await closeModals();
  }

  // ---- Costume enchants and MVP coins (decoded, measured in the engine) ----
  // A slot (head, eyes, mouth, back) with any costume on carries one enchant. A roll costs highest level² x 30
  // zeny and shows 3 of 10 types; the first roll of the account is free. Only "fixed cast" (0.1-0.5 s) on Wizards is
  // worth it: one 0.5 s slot on both brought +15% exp/h on the real page (4 runs each, note F7-F8), a second slot nothing
  // more, since the 7-piece set bonus already takes most of the fixed cast. In the engine magic attack,
  // cast %, defense ignored, and attack speed on the others stayed within noise, so nothing is spent on them.
  // Coins: 12 raise an enchant to its maximum, 12 buy a random back costume (that slot has no cheap ones). The
  // 6-coin weapon affix measured +0-4%, so it only gets what is left over.
  const ENCH_WANT = 'conjuracao_fixa', ENCH_MAX = 0.5, ENCH_PRICE = 12, CAPE_PRICE = 12, ENCH_COUNT = 1; // fixed-cast slots per caster
  const PLAIN = { topo: ['orelha_de_gato', 'chapeu_de_poring', 'gorro_de_natal', 'girassol', 'antenas_verdes', 'laco_grande', 'orelha_de_coelho'], meio: ['oculos_escuros', 'oculos_de_gatinho', 'orelhas_de_elfo', 'monoculo', 'orelhas_de_anjo', 'tapa_olho'], baixo: ['flor_romantica', 'folha_romantica', 'cigarro', 'bigode', 'sino_de_gato', 'torrada_crocante'] };
  const CAPES = { '2026-09': 'asas_do_aniversario aquario_do_galapago asas_do_sol asas_do_primeiro_lugar asas_do_segundo_lugar ursinho_noel asas_de_anjo_esvoacantes asas_de_baldur asas_sombrias capa_de_laco'.split(' '), '2026-10': 'foice_de_baphomet foice_sombria manto_do_dark_lord asas_de_aranha sexto_sentido_satanico praga_da_valquiria magnus_dominus halo_violeta asas_misticas manto_rubro_do_cajado'.split(' '), '2026-11': 'bolsa_do_gato_aventureiro bolsa_do_filir bolsa_de_baby_shark angeling_gigante tubarao_gigante labrys asas_de_leticia pena_de_papilio mochila_da_planta prancha_de_surfe'.split(' '), '2026-12': 'caudas_da_raposa_branca boneca_de_gato_branca coelhao bolsa_de_gato_preto bolsa_de_laco bolsa_do_coracao bolsa_de_urso leque_do_unicornio espada_de_tris bolsa_do_garm_bebe'.split(' ') };
  const ALBUM_CAPES = ['espada_de_thanatos', 'livro_magico_gigante', 'asas_de_corvo'];
  const ENCH_SLOTS = ['topo', 'meio', 'baixo', 'capa'], ENCH_NAME = { topo: 'head', meio: 'eyes', baixo: 'mouth', capa: 'back' };
  const topLevel = () => Math.max(1, ...party().members.map((m) => m.level || 1));
  const rollPrice = () => Math.max(5000, topLevel() ** 2 * 30), plainPrice = () => Math.max(2000, topLevel() ** 2 * 10);
  const enchOf = (m, s) => ((m.encantos || {})[s] || [])[0] || null;
  const wears = (m, s) => ((m.visual || {}).costumes || {})[s];
  function freeCostume(s) { // an owned one nobody wears; plain ones may be worn by everybody
    const own = party().guardaRoupa || {};
    if (s !== 'capa') return PLAIN[s].find((id) => own[id] > 0) || null;
    return [...Object.values(CAPES).flat(), ...ALBUM_CAPES].find((id) => (own[id] || 0) > party().members.filter((m) => Object.values((m.visual || {}).costumes || {}).includes(id)).length) || null;
  }
  // The next step only: { what, m, slot, zeny, coins }.
  function enchPlan() {
    const p = party(), c = cash(), coins = bagCount('mvp_coin'), roll = rollPrice(), mine = mem.enchMine || {};
    const out = { next: null, casters: [], coinsHeld: false };
    const list = fieldMembers().filter((m) => lineOf(m) === 'arcane' && isSecond(m.jobId)).sort((a, b) => b.level - a.level); out.casters = list;
    if (!cfg.features.enchant || !list.length) return out;
    const refused = (k) => ((mem.enchNo || {})[k] || 0) > Date.now();
    const good = (m, s) => (enchOf(m, s) || {}).tipo === ENCH_WANT;
    // A slot the player enchanted stays as it is; one of ours is rolled again until fixed cast shows up.
    const fixed = (m) => ENCH_SLOTS.filter((s) => good(m, s) && wears(m, s)).sort((q, r) => enchOf(m, r).valor - enchOf(m, q).valor); // best first
    const usable = (m, s) => !good(m, s) && (!enchOf(m, s) || mine[m.id + s]);
    const open = (m, s) => fixed(m).length < ENCH_COUNT && usable(m, s) && !refused(m.id + s);
    const pend = list.find((m) => m.encantoEmEscolha && mine['open' + m.id]); if (pend) { out.next = { what: 'choose', m: pend, slot: pend.encantoEmEscolha.slot, zeny: 0, coins: 0 }; return out; }
    const ready = list.filter((m) => !m.encantoEmEscolha);
    const shop = (p.abertos || []).includes('loja_de_chefes');
    const low = ready.flatMap((m) => fixed(m).slice(0, ENCH_COUNT).filter((s) => enchOf(m, s).valor < ENCH_MAX && !refused('max' + m.id + s)).map((s) => ({ m, slot: s, v: enchOf(m, s).valor }))).sort((a, b) => a.v - b.v);
    // A back costume only where the three zeny slots cannot give enough.
    const bare = ready.filter((m) => !wears(m, 'capa') && !enchOf(m, 'capa') && fixed(m).length + ENCH_SLOTS.filter((s) => s !== 'capa' && usable(m, s)).length < ENCH_COUNT);
    const cape = shop && !refused('cape') && bare.length > 0 && !freeCostume('capa');
    out.coinsHeld = low.length > 0 || cape || list.some((m) => ENCH_SLOTS.some((s) => open(m, s))); // the forge leaves the coins alone
    // Coins first, they cost no zeny: the weakest enchant if that gains 0.25 s, then a back costume, then the rest.
    const picks = ((p.albumDeCartas || {}).escolhasDeCostume || 0) > 0;
    if (cape && picks) { out.next = { what: 'pick', m: bare[0], slot: 'capa', zeny: 0, coins: 0 }; return out; }
    if (coins >= ENCH_PRICE && low.length && low[0].v <= 0.25) { out.next = { what: 'max', ...low[0], zeny: 0, coins: ENCH_PRICE }; return out; }
    if (coins >= CAPE_PRICE && cape) { out.next = { what: 'cape', m: bare[0], slot: 'capa', zeny: 0, coins: CAPE_PRICE }; return out; }
    if (coins >= ENCH_PRICE && low.length && !cape) { out.next = { what: 'max', ...low[0], zeny: 0, coins: ENCH_PRICE }; return out; }
    const free = !p.members.some((m) => m.encantoEmEscolha || Object.values(m.encantos || {}).some((l) => l && l.some(Boolean)));
    for (let i = 0; i < ENCH_SLOTS.length; i++) for (const m of ready) { // one slot on every Wizard before a second one
      const s = ENCH_SLOTS[i]; if (!open(m, s)) continue;
      const have = wears(m, s) || freeCostume(s); if (!have && s === 'capa') continue; // coins only
      const buy = have ? 0 : plainPrice(), cost = buy || (wears(m, s) ? (free ? 0 : roll) : 0);
      // The first slot is worth most and may use normal savings; later slots wait until zeny is plentiful.
      const ok = !cost || (p.zeny - cost - (buy && !free ? roll : 0) >= Math.max(cfg.zenyReserve, (i ? 2 : 1) * c.line) + rebirthHold() && (c.mode === 'rich' || (i === 0 && c.mode === 'ok')));
      const step = { what: !have ? 'buy' : !wears(m, s) ? 'wear' : 'roll', m, slot: s, zeny: cost, coins: 0, id: have || PLAIN[s][0] };
      if (ok) out.next = step; else out.wait = step;
      return out;
    }
    return out;
  }
  const enchText = (x) => { const n = ENCH_NAME[x.slot]; return { choose: `settle the open enchant offer (${n})`, pick: 'take a free back costume (card album reward)', cape: 'buy a back costume for 12 MVP coins', max: `raise fixed cast on the ${n} costume to 0.5 s (12 MVP coins)`, buy: `buy a plain ${n} costume for an enchant slot`, wear: `put on a ${n} costume for its enchant slot`, roll: `roll the ${n} enchant for shorter casts` }[x.what] + (x.zeny ? ` for ${fmtN(x.zeny)} z` : ''); };
  // The costume tab's own actions. They hang off the equipment panel's `costumes` element (not a function, so
  // propsWith cannot see it). The panel is mounted only with the wide layout's inventory window or the equipment window.
  function mountedCostumeActs() {
    for (const f of fibers()) { const c = f.memoizedProps && f.memoizedProps.costumes, a = c && c.props && c.props.acoes; if (a && typeof a.encantar === 'function') return a; }
    return null;
  }
  const costumeActs = () => bagActs(mountedCostumeActs);
  async function bagActs(find) { // open the panel, take the actions (they keep working), put it back
    let a = find(); if (a) return a;
    const dock = $('[data-guia=janela-mochila]');
    if (click(dock)) { a = await waitFor(find, 1500); click($('[data-guia=janela-mochila]')); return a; }
    if (!$('[data-guia=botao-equipar]')) { const d = $('[data-guia=personagem]'); click(d && (d.querySelector('button') || d)); await waitFor(() => $('[data-guia=botao-equipar]'), 1200); }
    if (click($('[data-guia=botao-equipar]'))) { a = await waitFor(find, 1500); await closeModals(); }
    return a;
  }
  async function taskEnchant() {
    if (anyModalOpen() || userBusy() || !data() || !due('enchant', 30000)) return;
    let x = enchPlan().next; if (!x) return;
    const live = () => party().members.find((q) => q.id === x.m.id), no = (k, h = 1) => { mem.enchNo = mem.enchNo || {}; mem.enchNo[k] = Date.now() + h * 3600e3; saveMem(); };
    const a = await costumeActs(); if (!a) { if (due('enchNoPanel', 600000)) log('enchant: the equipment panel was not found'); return; }
    mem.enchMine = mem.enchMine || {}; const z0 = party().zeny, c0 = bagCount('mvp_coin');
    if (x.what === 'cape') {
      const h = firstProps('onLojaMvp'); if (h) h.onLojaMvp(); else if (!click($('[data-guia=chefes]'))) { no('cape'); return; }
      const shop = await waitFor(() => firstProps('onComprarCaixaDeCostume'), 1500);
      if (shop) {
        const own = party().guardaRoupa || {}, lot = Object.keys(CAPES).sort((q, r) => CAPES[q].filter((id) => own[id]).length - CAPES[r].filter((id) => own[id]).length)[0]; // fewest owned: 5 different ones open a second enchant line
        shop.onComprarCaixaDeCostume(lot, 'capa'); await sleep(300);
      }
      await closeModals();
      if (bagCount('mvp_coin') < c0) log(`coins: bought a back costume for ${x.m.name} (12 MVP coins, ${bagCount('mvp_coin')} left)`); else { no('cape'); log('coins: the back costume could not be bought; next try in 1 h'); }
      return;
    }
    if (x.what === 'pick') {
      const id = Object.values(CAPES).flat().find((q) => !(party().guardaRoupa || {})[q]);
      if (!id || !a.escolherCostume(id)) no('cape'); else log(`enchant: took a free back costume for ${x.m.name} (card album reward)`);
      return;
    }
    if (x.what === 'max') {
      a.cravar(x.m.id, x.slot, 0); await sleep(200);
      if (bagCount('mvp_coin') < c0) log(`coins: ${x.m.name}'s ${ENCH_NAME[x.slot]} enchant, fixed cast ${x.v} s -> 0.5 s (12 MVP coins)`); else no('max' + x.m.id + x.slot);
      return;
    }
    if (x.what === 'buy') { const ok = a.liberarSimples(x.id); await sleep(150); if (!ok) { no(x.m.id + x.slot); return; } x = { ...x, what: 'wear' }; }
    if (x.what === 'wear') {
      const v = live().visual || { sexo: 'm', penteado: 1 };
      a.vestir(x.m.id, { ...v, costumes: { ...(v.costumes || {}), [x.slot]: x.id } }); await sleep(200);
      spent += Math.max(0, z0 - party().zeny);
      if (!wears(live(), x.slot)) { no(x.m.id + x.slot); log(`enchant: ${x.m.name} could not put on the ${ENCH_NAME[x.slot]} costume`); return; }
      log(`enchant: ${x.m.name} wears a ${ENCH_NAME[x.slot]} costume${z0 > party().zeny ? ` (${fmtN(z0 - party().zeny)} z)` : ''}; it opens an enchant slot`); return;
    }
    if (x.what === 'roll') {
      mem.enchMine['open' + x.m.id] = 1; saveMem();
      a.encantar(x.m.id, x.slot, 0); await sleep(200);
      if (!live().encantoEmEscolha) { delete mem.enchMine['open' + x.m.id]; no(x.m.id + x.slot); log(`enchant: the roll for ${x.m.name} was refused`); return; }
    }
    const e = live().encantoEmEscolha; if (!e) return;
    const val = (o) => (o.tipo === ENCH_WANT ? 100 + o.valor : o.tipo === 'conjuracao_variavel' ? 2 + o.valor / 100 : o.tipo === 'matk' ? 1 + o.valor / 100 : o.tipo === 'penetracao_magica' ? 0.5 : 0);
    const best = e.opcoes.map((o, i) => [val(o), i]).sort((q, r) => r[0] - q[0])[0], cur = enchOf(live(), e.slot), keep = cur && val(cur) >= best[0];
    a.escolherEncanto(x.m.id, keep ? null : best[1]); await sleep(200);
    if (live().encantoEmEscolha) { no(x.m.id + x.slot); return; }
    delete mem.enchMine['open' + x.m.id]; mem.enchMine[x.m.id + e.slot] = 1; saveMem();
    const cost = Math.max(0, z0 - party().zeny); spent += cost; const got = e.opcoes[best[1]];
    log(`enchant: ${x.m.name} ${ENCH_NAME[e.slot]}: ${got.tipo === ENCH_WANT && !keep ? `fixed cast -${got.valor} s` : 'no fixed cast offered, will roll again'} (${cost ? fmtN(cost) + ' z' : 'free'})`);
  }

  // ---- cards ----
  // Socketing is free. A card only comes back when its piece is sold or dismantled (taking it out destroys the
  // card or the piece), and a piece with cards is no fusion food. So: only cards worth something, only in
  // current gear. One of each other card goes to the album (rewards; can be taken out again), and once a card
  // is in the album its spare copies recycle for 10k zeny (monster up to Lv 40), 20k (Lv 80) or 30k (bosses).
  const CARD_X3 = new Set('drops fabre lunatic mummy poring savage thief_bug_male worm_tail pupa eggring leaf_lunatic desert_wolf_babe roda_frog thief_bug condor spore dancing_dragon solider vocal mastering eclipse vagabond_wolf rideword chonchon'.split(' ').map((x) => x + '_card'));
  const CARD_STATS = { guardian: { str: 1.5, vit: 1.5, agi: 0.5 }, ranger: { dex: 1.5, agi: 1 }, arcane: { int: 1.5, dex: 1 }, devout: { int: 1.5, vit: 1 }, merchant: { str: 1.5, dex: 1, agi: 1 }, shade: { str: 1, agi: 1.5 }, novice: { int: 1.5, dex: 1 } };
  // Effects the item table does not list (they sit in the game code): [who, worth].
  const CARD_EXTRA = { doppelganger_card: ['hit', 15], shecil_card: ['hit', 8], cruiser_card: ['hit', 4], rotar_zairo_card: ['hit', 4], dragon_tail_card: ['ranger', 15], harpy_card: ['arcane', 3], blood_butterfly_card: ['arcane', 12], phen_card: ['arcane', 4], drake_card: ['hit', 10], thanatos_card: ['hit', 25], baphomet_card: ['hit', 25], white_lady_card: ['devout', 12], horn_card: ['tank', 5], giant_octopus_card: ['tank', 12], hunter_fly_card: ['hit', 3], skeleton_card: ['hit', 2], farmiliar_card: ['hit', 1], requiem_card: ['hit', 3], osiris_card: ['tank', 20] };
  const CARD_MIN = 3, CARD_KEEP = 6; // worth a socket; worth keeping in the bag for a later socket
  // Also from the game code: damage vs element and vs mini-boss/MVP, shorter skill recharge, exp and loot vs race.
  const CARD_HUNT = { boitata_card: { el: { Wind: 40, Earth: 40 } }, ktullanux_card: { el: { Fire: 50 } }, mandragora_card: { el: { Wind: 20 } }, santa_poring_card: { el: { Dark: 20 } }, elder_card: { boss: 20 }, mistress_card: { recharge: 15 }, cookie_xmas_card: { exp: { Angel: 10 } }, anopheles_card: { drop: { Insect: 5 } }, gargoyle_card: { drop: { Insect: 10 } }, wraith_card: { drop: { Undead: 10 } } };
  // Share of the monsters the party hunts with this race or element: the current map counts most, then the maps
  // measured this day. A little weight is left for maps to come.
  function huntShare(key, val) {
    const D = data(), here = S().progress.roomId, now = Date.now(), weight = {}; let all = 0, hit = 0;
    for (const [id, r] of Object.entries(mem.modes || {})) if (now - (r.t || 0) < MAP_OLD) weight[id] = Math.min(6, r.w || 0);
    weight[here] = (weight[here] || 0) + 6;
    for (const [id, w] of Object.entries(weight)) {
      const ms = (((roomsLive || {})[id] || {}).mobIds || []).map((x) => D.monsters[x]).filter(Boolean); if (!ms.length || !w) continue;
      all += w; hit += w * ms.filter((x) => x[key] === val).length / ms.length;
    }
    return (all ? 0.7 * hit / all : 0) + 0.04;
  }
  function cardValue(m, id) {
    const it = data().items[id], line = lineOf(m), b = it.cardBonuses || {}, k = CARD_X3.has(id) ? 3 : 1, caster = isCaster(m), tank = line === 'guardian', deals = isDealer(m); let v = 0;
    for (const s of ['str', 'agi', 'vit', 'int', 'dex']) v += (b[s] || 0) * k * ((CARD_STATS[line] || {})[s] || 0);
    if (caster) v += ((b.matk || 0) + 1.5 * (b.matkPercent || 0)) * (deals ? 1 : 0.6); else v += (b.atk || 0) * (deals ? 1 : 0.5);
    v += (b.def || 0) * k * (tank ? 1.5 : 0.4) + (b.maxHp || 0) * k / (tank ? 30 : 80) + (b.flee || 0) * k * (tank ? 0.3 : 0.1) + (b.maxSp || 0) * k / 40;
    // Race, element and boss damage count for magic too.
    const h = CARD_HUNT[id] || {}, hurt = deals ? 1.5 : 0.7;
    for (const [r, x] of Object.entries(it.cardDamageVsRace || {})) v += x * huntShare('race', r) * hurt;
    for (const [q, x] of Object.entries(h.el || {})) v += x * huntShare('element', q) * hurt;
    for (const [r, x] of Object.entries(it.cardResistRace || {})) v += x * huntShare('race', r) * (tank ? 1 : 0.25);
    for (const [r, x] of Object.entries(h.exp || {})) v += x * huntShare('race', r) * 2;
    for (const [r, x] of Object.entries(h.drop || {})) v += x * huntShare('race', r) * 0.5;
    if (deals) v += (h.boss || 0) * 0.25; // bosses: a small part of the fighting
    if (caster) v += (h.recharge || 0) * 0.5;
    const e = CARD_EXTRA[id]; if (e && (e[0] === line || (e[0] === 'hit' && deals && !caster) || (e[0] === 'tank' && tank))) v += e[1];
    return v;
  }
  const slotGroup = (s) => (/^accessory/.test(s || '') ? 'accessory' : /^head_/.test(s || '') ? 'head' : s);
  function cardPlan() {
    const out = { socket: [], album: [], recycle: [] }, D = data(), p = party(); if (!D || !(p.abertos || []).includes('cartas')) return out;
    const top = mapContext().topFam, locked = ((p.autoSell || {}).excludedItemIds) || [], field = fieldMembers();
    const free = [];
    for (const m of field) for (const slot of Object.keys(m.equipped || {})) {
      const e = wornIn(m, slot), it = e && D.items[e.itemId], x = e && setOf(e.itemId); if (!it || (x && x.fam < top)) continue;
      const left = (it.slots || 0) - (e.cards || []).length; if (left > 0) free.push({ m, id: e.instanceId, group: slotGroup(it.slot), left });
    }
    const opts = [], left = {}, best = {};
    for (const i of p.inventory || []) {
      const it = D.items[i.itemId]; if (!it || it.type !== 'card' || !(i.quantity > 0)) continue; // padlock: stays out of the album, still goes on gear
      left[i.itemId] = i.quantity; best[i.itemId] = Math.max(...p.members.map((m) => cardValue(m, i.itemId)));
      for (const f of free) if (f.group === slotGroup(it.cardSlot)) { const v = cardValue(f.m, i.itemId); if (v >= CARD_MIN) opts.push({ card: i.itemId, f, v: v * (lineOf(f.m) === 'ranger' ? 1.1 : 1) }); }
    }
    for (const o of opts.sort((a, b) => b.v - a.v)) while (left[o.card] > 0 && o.f.left > 0) { left[o.card]--; o.f.left--; out.socket.push({ card: o.card, m: o.f.m, id: o.f.id, v: o.v }); }
    const pasted = (p.albumDeCartas || {}).coladas || {}, no = mem.cardNo || {};
    for (const [id, n] of Object.entries(left)) {
      if (locked.includes(id)) continue;
      if (n > 0 && !pasted[id] && !no[id]) out.album.push(id);
      else if (n > 0 && pasted[id] && best[id] < CARD_KEEP && ![...Object.values(D.items[id].cardDamageVsRace || {}), ...Object.values((CARD_HUNT[id] || {}).el || {})].some((x) => x >= 20) && !no['r' + id]) out.recycle.push(id);
    }
    return out;
  }
  async function taskCards() {
    if (anyModalOpen() || userBusy() || !data() || !roomsLive || phase() !== 'playing') return;
    const some = (c) => c.socket.length + c.album.length + c.recycle.length > 0;
    let c = cardPlan(); if (!some(c) || !due('cards', 300000)) return;
    let b = $('[data-guia=botao-cartas]');
    if (!b) { const g = $('[data-guia=personagem]'); if (!g) return; click(g.querySelector('button') || g); b = await waitFor(() => $('[data-guia=botao-cartas]'), 1200); if (!b) return; }
    click(b);
    if (!await waitFor(() => $('[data-guia=cartas-janela]'), 1500)) { log('cards: the window did not open'); await closeModals(); return; }
    const get = (h) => firstProps(h, (p) => p.party && p.items);
    const tab = async (i, h) => { const t = $$('.cartas-abas button')[i]; if (t) t.click(); return waitFor(() => get(h), 1500); };
    const nameOf = (id) => (data().items[id] || {}).name || id;
    const no = (k) => { mem.cardNo = mem.cardNo || {}; mem.cardNo[k] = 1; saveMem(); };
    if (c.socket.length && await tab(0, 'onEncaixar')) {
      const done = [];
      for (const x of c.socket) { const n = bagCount(x.card); get('onEncaixar').onEncaixar(x.id, x.card); await sleep(120); if (bagCount(x.card) < n) done.push(`${nameOf(x.card)} on ${x.m.name}`); }
      log('cards: socketed ' + (done.join(', ') || 'none, the game refused'));
    }
    c = cardPlan();
    if ((c.album.length || c.recycle.length) && await tab(1, 'onColar')) {
      const done = [];
      for (const id of c.album) { const n = bagCount(id); get('onColar').onColar(id); await sleep(120); if (bagCount(id) < n) done.push(nameOf(id)); else no(id); }
      if (done.length) log(`cards: ${done.join(', ')} into the album (${Object.keys((party().albumDeCartas || {}).coladas || {}).length} in it)`);
      const z0 = party().zeny; let n = 0;
      for (const id of cardPlan().recycle) { const q = bagCount(id); get('onReciclar').onReciclar(id); await sleep(120); if (bagCount(id) < q) n += q - bagCount(id); else no('r' + id); }
      if (n) { const got = party().zeny - z0; spent -= got; log(`cards: recycled ${n} spare cards for ${fmtN(got)} z`); }
    }
    await tab(0, 'onEncaixar'); await closeModals();
  }

  // HP potions. "Automatic" wants each potion to heal 20% of the missing HP, which pushes big characters to
  // White (0.15 HP per zeny) when Orange gives 0.54 and Red 1.22. With a healer around, a smaller one will do.
  function potionWant(m) {
    const D = data(); const cur = (m.autoPotion || {}).hpPotionId || null;
    const mine = (mem.potionSet || {})[m.id];
    if (!D || !m.autoPotion || (cur && cur !== mine)) return undefined; // chosen by the player: left alone
    const healed = hasHealer(fieldMembers()) || ((party().mercenaria || {}).segundos || 0) > 0;
    if (wipes.some((w) => Date.now() - w.t < 60 * 60000)) { mem.potionSafeUntil = Date.now() + 3 * 3600e3; saveMem(); }
    const mode = cash().mode;
    if (mode === 'rich' || !healed || (mem.potionSafeUntil || 0) > Date.now()) return null;
    const heal = (i) => (i.effect.amount + (i.effect.amountMax || i.effect.amount)) / 2;
    const list = Object.values(D.items).filter((i) => i.effect && i.effect.kind === 'heal_hp' && i.unlockLevel !== undefined && i.unlockLevel <= m.level && i.buyPrice);
    const cheap = (min) => list.filter((i) => heal(i) >= min * m.maxHp).sort((a, b) => a.buyPrice / heal(a) - b.buyPrice / heal(b))[0];
    // One potion every 2 s: 3% of max HP a sip while short, 4.5% otherwise. Automatic lands around 10%, or on the biggest one.
    const pick = cheap(mode === 'low' ? 0.03 : 0.045), auto = cheap(0.1) || list.slice().sort((a, b) => heal(b) - heal(a))[0];
    return pick && pick.buyPrice / heal(pick) < 0.99 * auto.buyPrice / heal(auto) ? pick.id : null;
  }
  // SP potions. Fighters with ~100 SP who spam Double Strafe or Arrow Shower drink a Blue Potion every few
  // seconds; that can cost more than the party's whole loot. Thrifty = no SP potions and no sitting: they cast
  // when SP allows and use the basic attack otherwise. Casters and healers are left alone (no SP, no use).
  const SP_USERS = ['mage', 'wizard', 'sage', 'high_wizard', 'professor', 'acolyte', 'priest', 'high_priest', 'monk', 'champion', 'super_novice'];
  // SP potions nearly double the kills (game engine, Lv 37-49 party: 2,700/h without, 4,800/h with; 6,400/h in Spread),
  // so the bank pays for them: saving starts only under 4x the cash line, and ends at 8x.
  function spThrifty() {
    const R = rates(); const t = mem.spThrift || { on: false }; const c = cash();
    if (t.on && c.z >= 8 * c.line) { mem.spThrift = { on: false }; saveMem(); log(`potions: ${fmtN(c.z)} z in the bank, fighters buy SP potions again`); return false; }
    if (!t.on && c.z >= 4 * c.line) return false;
    if (R.span < 5 * 60000 || R.gain === null) return t.on;
    if (!t.on && R.cost > 5000 && R.cost > cfg.potionMaxShare * R.gain) {
      mem.spThrift = { on: true, cost: R.cost }; saveMem();
      log(`potions: ${fmtN(R.cost)}/h on potions against ${fmtN(R.gain)}/h of income: fighters stop buying SP potions`);
    } else if (t.on && t.cost < 0.5 * cfg.potionMaxShare * R.gain) {
      mem.spThrift = { on: false }; saveMem(); log('potions: income covers SP potions again');
    }
    return mem.spThrift ? mem.spThrift.on : false;
  }
  const spNow = (m) => ({ thr: (m.autoPotion || {}).spThresholdPercent, strat: (m.rest || {}).spStrategy || 'auto' });
  const spThin = (x) => x.thr === 0 && x.strat === 'pocao';
  // null = leave it. The settings from before are kept and put back later.
  function spWant(m) {
    if (!m.autoPotion || SP_USERS.includes(m.jobId)) return null;
    const now = spNow(m), saved = (mem.spSaved || {})[m.id];
    if (spThrifty()) return spThin(now) || saved ? null : { thr: 0, strat: 'pocao' }; // changed back by the player: respected
    return saved && spThin(now) ? { thr: Math.max(30, saved.thr || 0), strat: 'pocao' } : null; // drink, never sit down
  }
  async function taskPotions() {
    if (anyModalOpen() || userBusy() || !due('potions', 60000)) return;
    for (const m of fieldMembers()) {
      let want = potionWant(m); const sp = spWant(m);
      if (want === ((m.autoPotion || {}).hpPotionId || null)) want = undefined;
      if (want === undefined && !sp) continue;
      const prev = party().activeId; const spNow0 = spNow(m);
      const pw = await openCombat(m.id);
      const w = pw && await waitFor(() => firstProps('onAutoPotionChange', (p) => p.character && p.character.id === m.id), 2500);
      if (!w) { log('potions: combat window did not open'); await closeModals(); return; }
      if (w.aba && w.aba !== 'cacada' && w.onAbaChange) { w.onAbaChange('cacada'); await sleep(250); }
      firstProps('onAutoPotionChange', (p) => p.character && p.character.id === m.id).onAutoPotionChange({ ...(want !== undefined ? { hpPotionId: want } : {}), ...(sp ? { spThresholdPercent: sp.thr } : {}) }); await sleep(200);
      if (sp) {
        const h = firstProps('onSpStrategyChange', (p) => p.character && p.character.id === m.id); if (h) { h.onSpStrategyChange(sp.strat); await sleep(200); }
        const got = spNow(party().members.find((x) => x.id === m.id) || m); const ok = got.thr === sp.thr && got.strat === sp.strat;
        mem.spSaved = mem.spSaved || {}; if (ok) { if (spThin(sp)) mem.spSaved[m.id] = spNow0; else delete mem.spSaved[m.id]; saveMem(); }
        log(`potions: ${m.name} ${spThin(sp) ? 'no longer buys SP potions' : 'buys SP potions again'}${ok ? '' : ' (refused)'}`);
      }
      const now = ((party().members.find((x) => x.id === m.id) || {}).autoPotion || {}).hpPotionId || null;
      if (want !== undefined && now === want) { mem.potionSet = mem.potionSet || {}; if (want) mem.potionSet[m.id] = want; else delete mem.potionSet[m.id]; saveMem(); }
      if (want !== undefined) log(`potions: ${m.name} -> ${want ? data().items[want].name : 'automatic'}${now === want ? '' : ' (refused)'}`);
      await closeModals();
      if (prev) await selectMember(prev);
      return; // one character per run
    }
  }

  // What a map pays per kill: exp, and the sale value of its materials (rolled "fatorDeCacada" times).
  const lootCache = {};
  function mapValue(id) {
    if (lootCache[id]) return lootCache[id];
    const D = data(); const r = roomsLive && roomsLive[id]; if (!D || !r || !r.mobIds) return null;
    const ms = r.mobIds.map((x) => D.monsters[x]).filter(Boolean); if (!ms.length) return null;
    const worth = (list) => (list || []).reduce((a, d) => { const it = D.items[d.itemId]; return a + (it && it.type === 'material' ? d.dropRate * ((d.minQty || 1) + (d.maxQty || 1)) / 2 * (it.sellPrice || 0) : 0); }, 0);
    const avg = (fn) => ms.reduce((a, m) => a + fn(m), 0) / ms.length;
    return (lootCache[id] = { zeny: avg((m) => (worth(m.drops) + worth(r.bonusDrops)) * (m.fatorDeCacada || 1)), mobs: ms, mult: r.expMultiplier || 1, hp: avg((m) => m.hp || 1), fator: avg((m) => m.fatorDeCacada || 1) });
  }
  // Measured kills/h and net zeny/h per map (potions included), kept 24 h.
  function noteRoomRate() {
    const cur = S().progress.roomId; const stay = Date.now() - mapSeen.t;
    if (mapSeen.room !== cur || stay < 10 * 60000 || phase() !== 'playing') return;
    const R = rates(Math.min(stay - 60000, cfg.rateWindowMin * 60000));
    if (!R.kills || R.zeny === null) return;
    mem.roomRate = mem.roomRate || {}; mem.roomRate[cur] = { t: Date.now(), kills: R.kills, zeny: R.zeny }; if (due('saveRates', 5 * 60000)) saveMem();
  }
  const HP0 = 800; // walking and overkill, as monster HP
  function estimate(id) {
    const v = mapValue(id); if (!v) return null;
    const seen = Object.entries(mem.roomRate || {}).filter(([k, x]) => Date.now() - x.t < 24 * 3600e3 && mapValue(k)).sort((a, b) => b[1].t - a[1].t);
    const own = seen.find(([k]) => k === id);
    if (own) return { kills: own[1].kills, zeny: own[1].zeny, exp: expGuess(id, own[1].kills), measured: true, known: true };
    // Other maps: scale the latest measured map by monster HP, and carry over its costs (potions).
    const ref = seen[0]; const rv = ref && mapValue(ref[0]);
    const kills = ref ? ref[1].kills * (rv.hp + HP0) / (v.hp + HP0) : 5e6 / (v.hp + HP0);
    const cost = ref ? Math.max(0, ref[1].kills * rv.zeny - ref[1].zeny) : 0;
    return { kills, zeny: kills * v.zeny - cost, exp: expGuess(id, kills), measured: false, known: !!ref };
  }
  // The game cuts a kill's exp by the level gap. Monster above: members near the party's top lose 5% a level past 10,
  // carried ones much more. Character above the monster: its own table.
  const CUT_CARRIED = [[10, 1], [15, 0.8], [20, 0.6], [25, 0.35], [30, 0.15]];
  const CUT_ABOVE = [[35, 0.1], [30, 0.35], [25, 0.6], [20, 0.85], [10, 0.95]];
  function cutFor(lv, mobLv, top) {
    const d = mobLv - lv;
    if (d <= 0) return (CUT_ABOVE.find(([k]) => -d >= k) || [0, 1])[1];
    if (lv >= top - 10) return d <= 10 ? 1 : Math.max(0.25, 1 - (d - 10) * 0.05);
    const i = CUT_CARRIED.findIndex(([k]) => d <= k); if (i <= 0) return i ? 0.15 : 1;
    const [a, x] = CUT_CARRIED[i - 1], [b, y] = CUT_CARRIED[i]; return x + ((d - a) / (b - a)) * (y - x);
  }
  function levelCut(mobLv) {
    const f = fieldMembers(), top = Math.max(...f.map((m) => m.level));
    return f.reduce((a, m) => a + cutFor(m.level, mobLv, top), 0) / f.length;
  }
  const killExp = (v) => (v.mobs.reduce((a, m) => a + (m.baseExp || 0) * levelCut(m.level || 1), 0) / v.mobs.length) * v.mult;
  // Party base exp/h measured on a map by the hunting mode windows: the chosen mode, else the best one. Fresh: same
  // setup (5 levels, gear, skills...) and hunted within a day.
  const MAP_OLD = 24 * 3600e3;
  // Everybody on the field at Lv 99 and the last job level: exp is worth nothing any more, so maps, hunting modes and side trips go by
  // net zeny (P15: 55M/h on Novus against 2-4M on the best exp map). A character still levelling on the field brings exp back.
  const capped = () => { const f = fieldMembers(); return cfg.mapMode !== 'exp' && f.length > 0 && f.every((m) => m.level >= MAX_BASE && m.jobLevel >= (m.renascido ? 70 : 50)); };
  const byZeny = () => zenyShort() || capped();
  function goalCheck() { // the goal changed: every map's hunting mode is chosen again from the windows it already has
    const g = capped() ? 'zeny' : 'exp'; if ((mem.goal || 'exp') === g) return;
    mem.goal = g; delete mem.explore; delete mem.mapTry; delete mem.exploreAt;
    for (const x of Object.values(mem.modesV === 3 && mem.modes || {})) { for (const a of Object.values(x.m)) a.last = 0; x.pickT = 0; modeSettle(x); }
    saveMem(); log(g === 'zeny' ? 'map: everybody on the field is at the top level: maps and hunting modes now go by zeny' : 'map: somebody on the field is levelling: maps and hunting modes go by exp again');
  }
  const netZeny = (a) => perH(a, 'g') - perH(a, 'c');
  function zenyRate(id) { // net zeny/h of a map in its best mode, from the same windows as mapRate
    const x = mem.modesV === 3 && (mem.modes || {})[id]; if (!x) return null;
    const had = ARMS.filter((a) => (x.m[a] || {}).ms && !x.m[a].bad), live = had.filter((a) => x.m[a].n), pool = live.length ? live : had; if (!pool.length) return null;
    const a = pool.sort((p, q) => netZeny(x.m[q]) - netZeny(x.m[p]))[0];
    return { exp: netZeny(x.m[a]), n: x.m[a].n || 1, fresh: Date.now() - x.t < MAP_OLD && !setupDiff(x.fp, setupNow()) };
  }
  // A map never hunted: sale value per kill over the root of the monster HP, scaled by the measured maps. Rough (live: up to 40% off from Lv 60 on), but the two best came out on top.
  function zenyGuess(id) {
    const own = zenyRate(id); if (own) return own.exp;
    const by = (k) => { const v = mapValue(k); return v ? v.zeny / Math.sqrt(v.hp + HP0) : 0; };
    const l = Object.keys(mem.modes || {}).map((k) => [by(k), (zenyRate(k) || {}).exp || 0]).filter(([b, z]) => b > 0 && z > 0);
    return l.length ? by(id) * Math.exp(l.reduce((a, [b, z]) => a + Math.log(z / b), 0) / l.length) : 0;
  }
  function mapRate(id) {
    const x = mem.modesV === 3 && (mem.modes || {})[id]; if (!x) return null;
    const had = ARMS.filter((a) => (x.m[a] || {}).ms && !x.m[a].bad); if (!had.length) return null;
    const live = had.filter((a) => x.m[a].n), pool = live.length ? live : had;
    const a = pool.includes(x.pick) ? x.pick : pool.sort((p, q) => perH(x.m[q], 'e') - perH(x.m[p], 'e'))[0];
    return { exp: perH(x.m[a], 'e'), n: x.m[a].n || 1, fresh: Date.now() - x.t < MAP_OLD && !setupDiff(x.fp, setupNow()) };
  }
  // Exp/h of a map: its own measurement; else from the measured maps, by this map's kill rate if it was hunted today
  // (within 5% of the live figures), else by monster HP (only a rough screen: it can be 2x off).
  function expGuess(id, kills) {
    const own = mapRate(id); if (own) return own.exp;
    const rated = (k) => { const x = (mem.roomRate || {})[k]; return x && Date.now() - x.t < 24 * 3600e3 ? x.kills : 0; };
    const byKills = (k, n = rated(k)) => (n / mapValue(k).fator) * killExp(mapValue(k));
    // Kills fall much slower than monster HP rises (a strong party mostly walks): the root ranks unvisited maps, HP alone hid the best one (P10-reborn-party.md).
    const byHp = (k) => killExp(mapValue(k)) / Math.sqrt(mapValue(k).hp + HP0);
    const refs = Object.keys(mem.modes || {}).map((k) => ({ k, r: mapValue(k) && mapRate(k) })).filter((x) => x.r && x.r.exp > 0);
    const scale = (f) => { const l = refs.filter((x) => f(x.k) > 0); return l.length ? Math.exp(l.reduce((a, x) => a + Math.log(x.r.exp / f(x.k)), 0) / l.length) : 0; };
    if (rated(id) && scale(byKills)) return byKills(id) * scale(byKills);
    return scale(byHp) ? byHp(id) * scale(byHp) : byKills(id, kills);
  }
  // Short on zeny: the map with the best income near the party's level, exp breaking near-ties.
  function lootPick(eligible, lvAvg) {
    const l = eligible.filter((r) => r.lv >= lvAvg - 12).map((r) => ({ r, e: estimate(r.id) })).filter((x) => x.e);
    if (!l.length) return null;
    const Z = Math.max(1, ...l.map((x) => x.e.zeny)), E = Math.max(1, ...l.map((x) => x.e.exp));
    const cur = S().progress.roomId;
    const val = (x) => x.e.zeny / Z + 0.3 * x.e.exp / E + (x.r.id === cur ? 0.1 : 0); // small bonus to stay put
    return l.sort((a, b) => val(b) - val(a))[0];
  }

  // 5b. Collect: patch gifts in messages, boxes in the bag (since game 1.2.2 boss drops go straight to the bag).
  async function openAndCall(openSel, propName, label) {
    const btn = $(openSel); if (!btn || btn.disabled || anyModalOpen()) return;
    click(btn);
    const p = await waitFor(() => firstProps(propName), 1500);
    if (p) { const r = p[propName](); log(`collect: ${label}${typeof r === 'number' ? ' (' + r + ')' : ''}`); await sleep(300); await taskPopups(); }
    await closeModals();
  }
  async function taskCollect() {
    if (anyModalOpen() || userBusy()) return;
    if (due('mail', 15 * 60000)) await openAndCall('[data-guia=botao-mensagens]', 'onResgatarTudo', 'gifts');
    if (due('boxes', 5 * 60000)) for (const id of ['gift_box', 'old_blue_box', 'old_card_album', 'old_violet_box']) {
      const n = Math.min(20, bagCount(id)), h = n && firstProps('onAbrirCaixa', (p) => typeof p.onSellOne === 'function'); if (!h) continue;
      const got = h.onAbrirCaixa(id, n) || []; await sleep(150);
      if (got.length) log(`collect: opened ${got.length} ${((data() || { items: {} }).items[id] || {}).name || id}`);
    }
  }

  // ---- pets (decoded, game 1.1) ----
  // One pet per character. Each pet kind unlocks one bonus, and any pet may carry any unlocked bonus; changing it is free. A bonus
  // is worth 0.7 / 1.3 / 2% from 0 / 10k / 100k party kills with it worn, and that level belongs to the bonus, so nothing is lost by
  // swapping. Exp and loot count once for the whole party, the rest only for the wearer. On L2 six pets were a tie (docs/notes/P9):
  // this is housekeeping that costs one window now and then. Pets are never released and no map is chosen for them.
  const PET_OF = { poring: 'lootPercent', moonlight_flower: 'expPercent', raydric: 'damagePercent', eremes_guile: 'damagePercent', deviruchi: 'matkPercent', cat_o_nine_tails: 'matkPercent', baphomet_jr: 'aspdPercent', zealotus: 'conjuracaoFixaPercent', golden_thief_bug: 'damageTakenPercent', alice: 'maxHpPercent', panda: 'maxHpPercent', loli_ruri: 'maxSpPercent', white_lady: 'healPercent', valkyrie_randgris: 'healPercent' };
  const PET_RACE = { Plant: 'lootPercent', Brute: 'maxHpPercent', Insect: 'aspdPercent', Fish: 'maxSpPercent', Formless: 'damageTakenPercent', Demihuman: 'damagePercent', Demon: 'matkPercent', Undead: 'conjuracaoFixaPercent', Angel: 'healPercent', Dragon: 'expPercent' };
  const PET_TEXT = { lootPercent: 'loot', expPercent: 'exp', damagePercent: 'damage', matkPercent: 'magic damage', aspdPercent: 'attack speed', conjuracaoFixaPercent: 'fixed cast', damageTakenPercent: 'damage taken', maxHpPercent: 'HP', maxSpPercent: 'SP', healPercent: 'healing' };
  const PET_GROUP = ['expPercent', 'lootPercent'];
  // What a wearer gains, best first. Everybody can use HP, so no unlocked pet stays without a use.
  const PET_ROLE = { conjurador: { matkPercent: 5, conjuracaoFixaPercent: 4, maxSpPercent: 2, maxHpPercent: 1 }, fisico: { damagePercent: 5, aspdPercent: 4, maxHpPercent: 1 }, tank: { damageTakenPercent: 4, maxHpPercent: 3, damagePercent: 2 }, suporte: { healPercent: 3, maxSpPercent: 2, damageTakenPercent: 1.5, maxHpPercent: 1 } };
  const PET_KILLS = 20000; // of its race, for one egg from the tamer
  const PET_TASKS = { panda: (p) => raceKills('Brute') + (p.brutosOffline || 0) >= 100000, valkyrie_randgris: (p) => ((p.torre || {}).recorde || 0) >= 50 };
  const petUnlocks = (id) => PET_OF[id] || PET_RACE[((data() || { monsters: {} }).monsters[id] || {}).race];
  const petBonus = (pet) => pet.bonus || petUnlocks(pet.monstro);
  function raceKills(race) {
    const D = data(); return D ? Object.entries(party().mobKills || {}).reduce((a, [id, n]) => a + ((D.monsters[id] || {}).race === race ? +n || 0 : 0), 0) : 0;
  }
  function petPlan() {
    const out = { claim: [], deliver: false, order: [], store: [], give: [], bonus: [] }, p = party(), D = data(); if (!D) return out;
    const stored = p.pets || [], field = fieldMembers(), eggs = p.ovos || [], on = p.members.filter((m) => m.pet), inField = (m) => field.some((f) => f.id === m.id);
    const open = new Set(stored.concat(on.map((m) => m.pet)).map((q) => petUnlocks(q.monstro)).filter(Boolean));
    out.claim = Object.keys(PET_TASKS).filter((id) => !(p.desafiosDePet || []).includes(id) && PET_TASKS[id](p));
    const o = p.encomenda; out.deliver = !!o && raceKills((D.monsters[o.pet] || {}).race) - (o.base || 0) >= PET_KILLS;
    // The next order: a kind whose bonus is still locked, the more useful and the more often hunted its race the better; then any, up to
    // one pet per seat. The tamer offers three kinds a week and refuses the others.
    if (!o || out.deliver) {
      const coming = new Set(eggs.map((e) => e.pet && petUnlocks(e.pet)).filter(Boolean).concat(o ? [petUnlocks(o.pet)] : [])), short = stored.length + on.length + eggs.length + (o ? 1 : 0) < p.slots;
      const worth = (b) => (PET_GROUP.includes(b) ? 6 : Math.max(...field.map((m) => (PET_ROLE[roleOf(m)] || {})[b] || 0)));
      out.order = Object.keys(PET_OF).filter((id) => D.monsters[id] && !PET_TASKS[id] && (short || !(open.has(PET_OF[id]) || coming.has(PET_OF[id]))))
        .map((id) => ({ id, v: (open.has(PET_OF[id]) || coming.has(PET_OF[id]) ? 0.1 : 1) * worth(PET_OF[id]) * (0.1 + huntShare('race', D.monsters[id].race)) })).sort((a, b) => b.v - a.v).map((x) => x.id);
    }
    // Pets go to hunting characters: from storage first, then from the bench. Who gains most by its own bonus comes first.
    const own = (m) => Object.entries(PET_ROLE[roleOf(m)] || {}).filter(([b]) => open.has(b)).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    const bare = field.filter((m) => !m.pet && m.jobId !== 'novice').sort((a, b) => own(b)[1] - own(a)[1]);
    out.store = on.filter((m) => !inField(m)).slice(0, Math.max(0, bare.length - stored.length)); out.give = bare.slice(0, stored.length + out.store.length);
    // The two party bonuses go to the wearers with the least use for one of their own; exp only while somebody can still use it.
    const wear = field.filter((m) => m.pet).sort((a, b) => own(a)[1] - own(b)[1] || p.members.indexOf(a) - p.members.indexOf(b)), want = new Map(), set = mem.petSet || {};
    const byHand = (m) => { const mine = set[m.id + ':' + m.pet.monstro]; return mine ? mine !== petBonus(m.pet) : !!m.pet.bonus; }; // chosen by the player: it stays
    for (const m of wear) if (byHand(m)) want.set(m, petBonus(m.pet));
    for (const b of PET_GROUP) {
      if (!open.has(b) || [...want.values()].includes(b) || (b === 'expPercent' && !field.some((m) => m.level < MAX_BASE || isFinite(needJob(m))))) continue;
      const m = wear.find((q) => !want.has(q)); if (m) want.set(m, b);
    }
    for (const m of wear) { if (!want.has(m) && own(m)[0]) want.set(m, own(m)[0]); if (want.has(m) && want.get(m) !== petBonus(m.pet)) out.bonus.push({ m, b: want.get(m) }); }
    return out;
  }
  const petOrderDue = () => Date.now() >= (mem.petAsk || 0);
  const petWork = (x) => x.claim.length || x.deliver || x.give.length || x.bonus.length || (x.order.length && petOrderDue());
  async function openPets() {
    let b = $('[data-guia=botao-pets]'); // in the "character" drawer; in narrow windows it is there but hidden, and still works
    if (!b) { const d = $('[data-guia=personagem]'); click(d && (d.querySelector('button') || d)); b = await waitFor(() => $('[data-guia=botao-pets]'), 1200); }
    return click(b) ? waitFor(() => firstProps('onDesafio', (p) => p.onEquipar && p.onAceitar), 2000) : null;
  }
  async function taskPets() {
    if (anyModalOpen() || userBusy() || !due('pets', 5 * 60000)) return;
    let x = petPlan(); if (!petWork(x)) return;
    const w = await openPets(); if (!w) { await closeModals(); lastRun.pets = Date.now() + 55 * 60000; log('pets: the window did not open; next try in 1 h'); return; }
    const name = (id) => (data().monsters[id] || {}).name || title(id), who = (id) => party().members.find((m) => m.id === id);
    for (const id of x.claim) { w.onDesafio(id); await sleep(200); if ((party().desafiosDePet || []).includes(id)) log(`pets: challenge done, ${name(id)} egg`); }
    if (x.deliver) { const o = party().encomenda.pet; w.onEntregar(); await sleep(200); if (!party().encomenda) { delete mem.petAsk; log(`pets: order done, ${name(o)} egg`); } }
    if (x.order.length && petOrderDue() && !party().encomenda) {
      for (const id of x.order) { w.onAceitar(id); await sleep(80); if (party().encomenda) break; }
      const o = party().encomenda; mem.petAsk = o ? 0 : Date.now() + 12 * 3600e3; saveMem(); // the offers change once a week
      if (o) log(`pets: ordered a ${name(o.pet)} egg from the tamer (${fmtN(PET_KILLS)} ${(data().monsters[o.pet] || {}).race} kills, unlocks ${PET_TEXT[petUnlocks(o.pet)]})`);
    }
    for (const m of x.store) { w.onGuardar(m.id); await sleep(150); }
    for (const m of x.give) { if (!(party().pets || []).length) break; w.onEquipar(m.id, 0); await sleep(150); const q = who(m.id); if (q && q.pet) { (mem.petSet = mem.petSet || {})[q.id + ':' + q.pet.monstro] = petBonus(q.pet); saveMem(); log(`pets: ${q.name} gets ${name(q.pet.monstro)}`); } }
    for (const { m, b } of petPlan().bonus) {
      w.onBonus(m.id, b); await sleep(150); const q = who(m.id); if (!q || !q.pet) continue;
      (mem.petSet = mem.petSet || {})[m.id + ':' + q.pet.monstro] = petBonus(q.pet); saveMem(); if (petBonus(q.pet) === b) log(`pets: ${q.name}'s pet now gives ${PET_TEXT[b]}`);
    }
    await closeModals();
  }

  // ---- Bestiary (decoded) ----
  // Every species pays at kill milestones, and only when collected by hand. Normal monsters: Elunium, ore,
  // level x 5,000 zeny, enriched Elunium, a card; then the zeny again every 10,000 kills. Minis end with +1 to a
  // stat for the whole account, MVPs with +1 to two or three. Champions pay fusion items once per type.
  const BEST_MARKS = { mob: [100, 500, 1500, 4000, 10000], mini: [2, 8, 20, 40, 60], mvp: [1, 5, 15, 30, 50] };
  const BEST_AGAIN = { mob: 10000, mini: 20, mvp: 10 };
  const CHAMP_META = { juggernaut: 100, swift: 100, furious: 100, elusive: 100, wall: 50, warded: 50, ringleader: 50, vampire: 20, frost: 20, kyrie: 5, volatile: 5, ancient: 1 };
  const bestKind = (m) => (m.bossClass !== 'Boss' ? 'mob' : m.isMvp ? 'mvp' : 'mini');
  let roomMobs = null; // species of the normal maps; Tower-only ones have their own milestones
  function isRoomMob(id) {
    if (!roomMobs && roomsLive) roomMobs = new Set(Object.values(roomsLive).flatMap((r) => (r && r.mobIds) || []));
    return !!roomMobs && roomMobs.has(id);
  }
  // Milestones reached and not collected yet: [{ id, n }].
  function bestiaryDue() {
    const D = data(), p = party(), out = []; if (!D || !p.codexMortes) return out;
    const paid = p.codexMarcos || {}, mk = p.mobKills || {};
    for (const id of new Set([...Object.keys(mk), ...Object.keys(p.codexMortes)])) {
      const at = id.indexOf('@'); let n = 0;
      if (at > 0) n = (mk[id] || 0) >= (CHAMP_META[id.slice(at + 1)] || Infinity) ? 1 : 0;
      else {
        const m = D.monsters[id]; if (!m) continue;
        const k = bestKind(m), kills = (k === 'mob' ? p.codexMortes : mk)[id] || 0, marks = BEST_MARKS[k], last = marks[marks.length - 1];
        if (k === 'mob' && !isRoomMob(id)) continue;
        n = marks.filter((x) => kills >= x).length + (kills > last ? Math.floor((kills - last) / BEST_AGAIN[k]) : 0);
      }
      if (n > (paid[id] || 0)) out.push({ id, n: n - (paid[id] || 0) });
    }
    return out;
  }
  async function taskBestiary() {
    if (anyModalOpen() || userBusy() || (mem.bestNo || 0) > Date.now()) return;
    const n = bestiaryDue().reduce((a, x) => a + x.n, 0); if (!n || !due('bestiary', 60000)) return;
    const mine = (p) => p.monsters && typeof p.onIrPraHunt === 'function';
    const w = await openCatalog(/^besti[aá]r/i, 'onColetar', mine);
    if (!w) return;
    const bag = () => Object.fromEntries((party().inventory || []).map((i) => [i.itemId, i.quantity]));
    const z0 = party().zeny, b0 = bag();
    w.onColetar(); await sleep(400);
    const left = bestiaryDue().reduce((a, x) => a + x.n, 0), z = Math.max(0, party().zeny - z0), b1 = bag();
    if (left < n) {
      spent -= z; // a one-off, not income (the game's own income counter leaves it out too)
      const got = Object.keys(b1).filter((id) => b1[id] > (b0[id] || 0)).map((id) => `${b1[id] - (b0[id] || 0)} ${(data().items[id] || {}).name || id}`);
      log(`bestiary: collected ${n - left} milestone${n - left > 1 ? 's' : ''}: ${[z ? fmtN(z) + ' zeny' : '', ...got.slice(0, 5)].filter(Boolean).join(', ') || 'done'}${got.length > 5 ? ', ...' : ''}`);
    } else { mem.bestNo = Date.now() + 3600e3; saveMem(); log('bestiary: nothing was collected; next try in 1 h'); }
    await closeModals();
  }
  // The 1,500-kill milestone pays level x 5,000 zeny per species: 10 min on a half-finished map can bring
  // 300k. Go there while that beats a fair hourly rate for the party's level; far below its level, twice that.
  function bestiaryPick(rows, lvAvg) {
    const D = data(), done = party().codexMortes; if (!D || !done || !roomsLive) return null;
    const here = S().progress.roomId, low = !!cash() && zenyShort(), fair = 8 * cashLine() * (low ? 0.5 : 1); let best = null;
    // Exp is the bottleneck: with money enough, a trip keeps at least 90% of the best measured map's exp/h.
    const cap = capped(), bestZ = cap ? Math.max(0, ...rows.filter((r) => r.st === 'ok').map((r) => (zenyRate(r.id) || {}).exp || 0)) : 0;
    const floor = low || cap ? 0 : 0.9 * Math.max(0, ...rows.filter((r) => r.st === 'ok').map((r) => (mapRate(r.id) || {}).exp || 0));
    for (const r of rows) {
      if (r.st !== 'ok') continue;
      const ms = ((roomsLive[r.id] || {}).mobIds || []).map((id) => D.monsters[id]).filter(Boolean); if (!ms.length) continue;
      const e = estimate(r.id); if (!e || !e.known) continue;
      if (floor && !((mapRate(r.id) || e.measured) && e.exp >= floor)) continue; // a guess by monster HP is not enough
      // The big kill counter counts a kill up to 2.4 times; milestones count it once.
      const perH = Math.min(17000, e.kills) / (ms.reduce((a, m) => a + (m.fatorDeCacada || 1), 0) / ms.length); if (!(perH > 0)) continue;
      const goals = ms.map((m) => { const k = done[m.id] || 0; return { need: (k < 1500 ? 1500 : k < 20000 ? 20000 : (Math.floor(k / 10000) + 1) * 10000) - k, pay: 5000 * (m.level || 1) }; });
      for (const g of goals) {
        const pay = goals.filter((x) => x.need <= g.need).reduce((a, x) => a + x.pay, 0);
        const hours = g.need * ms.length / perH, rate = pay / (hours + (r.id === here ? 0 : 0.03)); // about 2 min to change maps
        if (hours > 1.5 || rate < fair * (r.lv < lvAvg - 12 ? 2 : 1) * (r.id === here ? 0.7 : 1)) continue;
        if (cap && rate + zenyGuess(r.id) < 1.1 * bestZ) continue; // the best zeny map pays more than the trip
        if (!best || rate > best.rate) best = { r, hours, rate, pay };
      }
    }
    if (!best) return null;
    return { room: best.r.id, urgent: true, why: `bestiary: ${fmtN(best.pay)} zeny in about ${Math.max(1, Math.round(best.hours * 60))} min of kills` };
  }

  // 6. Party: create characters in free slots, leader catch-up, hunting mode.
  async function openPartyWindow() {
    if (anyModalOpen()) return false;
    click($('[data-guia=botao-grupo]'));
    return !!(await waitFor(() => firstProps('onSetModoDeCacada'), 1500));
  }
  // Roster size the game allows: 3 per field slot (max 18), 1 while there is a single slot.
  const rosterCap = (p) => (p.slots <= 1 ? 1 : Math.min(18, p.slots * 3));
  // Plan slots with the character filling each (m null = still missing).
  function planSlots() {
    const p = party();
    for (const m of p.members) planFor(m);
    const by = {};
    for (const m of p.members) { const i = mem.planOf[m.id]; if (i !== undefined && !by[i]) by[i] = m; }
    return planList().map((pl, i) => ({ i, pl, m: by[i] || null }));
  }
  // ---- hunting mode, measured ----
  // Which mode is best depends on the map, the party and its gear, and that drifts, so it is re-measured for as long
  // as the map is hunted. A window is 4 min (the first 45 s after a switch do not count). The score is base exp/h of
  // the fielded members (zeny/h when zeny is short) minus potion cost and deaths. One record per map: each mode's
  // windows add up (the last 12 or so), and the choice moves only when another mode is ahead by more than the noise.
  // Every other mode gets one window per 2 h of hunting there (6 h when over 25% behind). A changed setup (party,
  // 5 levels, skills, rotation, gear, enchant, puller, healer, SP potion rule) makes the old results a first guess.
  const MODES = ['espalhado', 'junto', 'puxar']; // in test order: Spread is the fastest
  const ARMS = [...MODES, 'puxar2'];             // puxar2 = Puller with the other melee member, tried once per setup
  const gameMode = (a) => (a === 'puxar2' ? 'puxar' : a);
  const MODE_MS = 4 * 60000, MODE_INIT = 2, MODE_HOLD = 10 * 60000, MODE_NMAX = 12;
  const MODE_EVERY = 2 * 3600e3, MODE_EVERY_FAR = 6 * 3600e3, MODE_CHASE = 30 * 60000; // of hunting on that map
  const MODE_NOISE = 0.11;                       // one window of the same mode swings by this much (live)
  const MODE_COST = { rich: 0.25, ok: 0.5, low: 1 }; // weight of potion cost / income against speed
  const modeRefused = {};                        // game mode or 'puller' -> retry after (the game said no)
  const refused = (k) => (modeRefused[k] || 0) > Date.now();
  // The puller the party would have anyway: the plan's tank, or without lineup the one already chosen.
  function mainPuller() {
    const tank = cfg.features.lineup ? (planSlots().find((s) => s.pl.tank) || {}).m : null;
    return tank && fieldMembers().some((m) => m.id === tank.id) && tank.jobId !== 'novice' && !climbing(tank) ? tank : fieldMembers().find((m) => m.puxadorEscolhido) || null;
  }
  function altPuller() {
    const main = cfg.features.lineup && cfg.features.huntMode && mainPuller(); if (!main) return null;
    return fieldMembers().filter((m) => m.id !== main.id && !climbing(m) && ['guardian', 'merchant', 'shade'].includes(lineOf(m))).sort((a, b) => b.maxHp - a.maxHp)[0] || null;
  }
  // The arm the party is hunting in right now. null: Together anchored on the other puller, not comparable.
  function currentArm() {
    const md = party().modoDeCacada || 'junto', alt = altPuller();
    if (!alt || !alt.puxadorEscolhido) return md;
    return md === 'puxar' ? 'puxar2' : md === 'junto' ? null : md;
  }
  // What the results depend on. Kept small: one of these per map in localStorage.
  const hash = (t) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7).toString(36);
  function setupNow() {
    const m = {};
    for (const c of fieldMembers()) {
      const lo = c.loadout || {}, w = wornIn(c, 'weapon');
      const worn = Object.values(c.equipped || {}).map((id) => (c.equipmentInventory || []).find((e) => e.instanceId === id)).filter(Boolean);
      m[c.id] = {
        j: key(c), l: c.level, s: Object.assign({}, c.skillLevels),
        r: hash([...(lo.rotation || []).filter((e) => e.enabled !== false).map((e) => e.skillId), '|', ...(lo.supportSlots || [])].join()),
        g: worn.map((e) => hash(e.itemId)), w: w ? hash(w.itemId) : '', f: worn.reduce((a, e) => a + (e.refineLevel || 0), 0), wf: w ? w.refineLevel || 0 : 0,
        a: w ? (w.affixes || []).reduce((a, x) => a + (/_percent$/.test(x.kind) ? x.value : 0), 0) : 0,
        e: ENCH_SLOTS.reduce((a, k) => a + (wears(c, k) && (enchOf(c, k) || {}).tipo === ENCH_WANT ? enchOf(c, k).valor : 0), 0),
      };
    }
    const tank = mainPuller();
    return { m, p: tank ? tank.id : '', h: hasHealer(fieldMembers()) || ((party().mercenaria || {}).segundos || 0) > 0, s: !!(mem.spThrift || {}).on };
  }
  // Why setup b needs new tests after a ('' = ordinary drift: a level or four, one refine, a piece or two, a few points).
  function setupDiff(a, b) {
    const ids = Object.keys(a.m).sort();
    if (ids.join() !== Object.keys(b.m).sort().join() || ids.some((i) => a.m[i].j !== b.m[i].j)) return 'party';
    const any = (f) => ids.some((i) => f(a.m[i], b.m[i]));
    if (any((o, n) => Math.abs(n.l - o.l) >= 5)) return 'levels';
    if (any((o, n) => o.r !== n.r)) return 'rotation';
    if (any((o, n) => [...new Set([...Object.keys(o.s), ...Object.keys(n.s)])].reduce((q, k) => q + Math.abs((n.s[k] || 0) - (o.s[k] || 0)), 0) >= 5)) return 'skills';
    if (any((o, n) => o.w !== n.w)) return 'weapon';
    if (any((o, n) => n.g.filter((x) => !o.g.includes(x)).length >= 3)) return 'gear';
    if (any((o, n) => Math.abs(n.f - o.f) >= 5 || Math.abs(n.wf - o.wf) >= 2)) return 'refine';
    if (any((o, n) => Math.abs(n.a - o.a) >= 5)) return 'weapon affix';
    if (any((o, n) => Math.abs(n.e - o.e) >= 0.2)) return 'enchant';
    return a.p !== b.p ? 'puller' : a.h !== b.h ? 'healer' : a.s !== b.s ? 'SP potions' : '';
  }
  // A mode picked on two other maps by the same party, and no other, is where a new map starts. It is still measured.
  function modeHabit() {
    const ids = fieldMembers().map((m) => m.id).sort().join(), here = S().progress.roomId;
    const won = Object.entries(mem.modes || {}).filter(([r, x]) => r !== here && x.done && Object.keys(x.fp.m).sort().join() === ids).map(([, x]) => x.pick);
    return won.length >= 2 && new Set(won).size === 1 ? won[0] : null;
  }
  function modeRec() {
    if (mem.modesV !== 3) { mem.modes = {}; mem.modesV = 3; } // older results scored kills: they cannot be compared
    const room = S().progress.roomId, now = Date.now(), fp = setupNow();
    let x = mem.modes[room];
    if (!x) {
      const old = Object.keys(mem.modes).sort((a, b) => mem.modes[b].t - mem.modes[a].t);
      for (const r of old.filter((r, i) => i >= 29 || now - mem.modes[r].t > 14 * 86400e3)) delete mem.modes[r];
      const start = modeHabit() || party().modoDeCacada || 'junto';
      x = mem.modes[room] = { t: now, fp, fpT: now, h: 0, m: {}, pick: start, pickT: 0, why: 'first guess' };
      saveMem(); return x;
    }
    const why = now - x.t > 48 * 3600e3 ? 'not hunted for 2 days' : setupDiff(x.fp, fp);
    // Gear often changes in steps: after one new test, the next waits 30 min (another party does not).
    if (why && (why === 'party' || now - x.fpT >= 30 * 60000 || now - x.t > 48 * 3600e3)) {
      // A new skill or piece rarely lifts a mode that was a fifth behind (gear: 15%): such a one waits for its timer (2 h of hunting)
      // instead of costing a window after every change. Another party, puller or healer starts from zero.
      const small = !/^(party|puller|healer|not hunted)/.test(why), { K, s } = modeScores(x), lead = Math.max(0, ...Object.values(s));
      // That timer must run on: gear changes every half hour would otherwise restart it for ever (seen live).
      for (const [k, a] of Object.entries(x.m)) { const skip = small && (a.n ? s[k] < lead - (/^(skills|rotation|weapon)$/.test(why) ? 0.2 : 0.15) * K : !!a.skip); Object.assign(a, { skip, n: 0, last: 0, old: true, bad: false, at: skip ? a.at || 0 : x.h }); }
      Object.assign(x, { t: now, fp, fpT: now, done: false, why: `new setup (${why})` }); saveMem();
      log(`mode: ${why} changed: testing ${roomName(room)} again`);
    }
    return x;
  }
  const perH = (a, f) => (a && a.ms ? (a[f] || 0) / (a.ms / 3600e3) : 0);
  // Scores of the arms measured with the current setup; K is the best raw rate, the yardstick for "ahead" and "behind".
  function modeScores(x) {
    const ms = ARMS.filter((m) => (x.m[m] || {}).ms && x.m[m].n), w = MODE_COST[mem.cashMode || 'ok'];
    const top = (f) => Math.max(0, ...ms.map((m) => perH(x.m[m], f))), all = { ms: 0, g: 0 };
    for (const m of ms) { all.ms += x.m[m].ms; all.g += x.m[m].g || 0; }
    const income = Math.max(cashLine(), perH(all, 'g'));
    // Zeny short, or everybody at the top level: net zeny/h. Otherwise exp/h. The 1% of a level a death takes is in the
    // measured exp already; 0.3% per death/h on top stands for the risk of a full wipe (2% made one death in a window look like -30%).
    const zeny = byZeny() || !top('e'), K = Math.max(1, top(zeny ? 'g' : 'e'));
    const of = (a) => (zeny ? perH(a, 'g') - perH(a, 'c') : perH(a, 'e') * Math.max(0.5, 1 - 0.003 * perH(a, 'd')) - w * K * perH(a, 'c') / income);
    return { K, of, s: Object.fromEntries(ms.map((m) => [m, of(x.m[m])])) };
  }
  const openArms = (x) => ARMS.filter((a) => !(x.m[a] || {}).bad && !refused(gameMode(a)) && (a !== 'puxar2' || (altPuller() && !refused('puller'))));
  const armN = (x, a) => (x.m[a] || {}).n || 0;
  // The next arm to measure and how much hunting is left until then (0: now).
  function nextTest(x) {
    const arms = openArms(x), { K, s } = modeScores(x), top = Math.max(...arms.filter((a) => armN(x, a)).map((a) => s[a]));
    const far = (a) => armN(x, a) > 0 && s[a] < top - 0.25 * K;
    const first = arms.filter((a) => a !== 'puxar2' && armN(x, a) < MODE_INIT && !far(a) && !(armN(x, a) === 0 && (x.m[a] || {}).skip)).sort((a, b) => armN(x, a) - armN(x, b) || (b === x.pick) - (a === x.pick));
    if (first.length) return { arm: first[0], in: 0, first: true };
    if (arms.includes('puxar2') && !armN(x, 'puxar2') && arms.includes('puxar') && !far('puxar') && !(x.m.puxar || {}).skip) return { arm: 'puxar2', in: 0, first: true };
    let next = null;
    for (const a of arms) {
      if (a === x.pick || a === 'puxar2') continue;
      // Its last window beat the chosen mode: look again soon, the sum may still be catching up.
      const every = (x.m[a] || {}).last > s[x.pick] ? MODE_CHASE : far(a) ? MODE_EVERY_FAR : MODE_EVERY;
      const left = ((x.m[a] || {}).at || 0) + every - x.h; // the most overdue first, so a window in progress is not cut off
      if (!next || left < next.in) next = { arm: a, in: left };
    }
    return next && { arm: next.arm, in: Math.max(0, next.in) };
  }
  // Move the choice only when another arm is ahead by more than the spread its windows can tell apart.
  function modeSettle(x) {
    const arms = openArms(x), t = nextTest(x), early = !!(t && t.first); // first round: the best so far leads until all are measured
    const { K, s } = modeScores(x), got = arms.filter((a) => armN(x, a)).sort((a, b) => s[b] - s[a]); if (!got.length) return;
    const cur = got.includes(x.pick) ? x.pick : null, margin = (a) => MODE_NOISE * Math.sqrt(1 / armN(x, a) + 1 / armN(x, cur)) * K;
    const best = cur ? got.find((a) => s[a] - s[cur] > margin(a)) || cur : got[0];
    const lead = cur && best !== cur ? `ahead of ${HUNT_LABEL[cur]} by ${Math.round((100 * (s[best] - s[cur])) / K)}%` : '';
    if (best !== x.pick && (!cur || early || Date.now() - x.pickT > MODE_HOLD)) Object.assign(x, { pick: best, pickT: early ? 0 : Date.now(), why: lead || 'best measured' });
    else if (best === x.pick) x.why = got.length < 2 ? 'the only one measured' : got[0] === x.pick ? 'best measured' : `${HUNT_LABEL[got[0]]} ahead within the noise: tie`;
    if (early) x.why += ' so far, still testing';
  }
  // Boss rooms, Treasure Maps and the Tower are not hunts.
  const calmRoom = () => { const r = S().progress.roomId; return !/^(mini_|mvp_|mapa_)/.test(r) && (!roomsLive || !!roomsLive[r]); };
  // No test starts while the hunt is about to be left. Collecting a beaten boss (`coleta`) pays items only and the
  // party hunts on, so it does not count.
  function testBlocked() {
    const p = party(), d = lastDecision && /^daily quest.*about (\d+) min/.exec(lastDecision.why);
    return !!(S().progress.torre || (p.torre || {}).coleta || (p.filaDeChefes && !p.filaDeChefes.coleta) || (p.filaRepetindo || []).length || mem.bossFight || (d && +d[1] < 15));
  }
  function armTarget() {
    if (cfg.huntMode !== 'auto') return cfg.huntMode;
    const cur = currentArm() || 'junto';
    if (!calmRoom() || fieldMembers().length < 3) return cur;
    const x = modeRec(), open = openArms(x); if (!open.length) return 'junto';
    const pick = open.includes(x.pick) ? x.pick : 'junto';
    const t = testBlocked() && !modeTesting() ? null : nextTest(x); // a window in progress is finished
    return t && !t.in ? t.arm : pick;
  }
  const modeTarget = () => gameMode(armTarget());
  // Who has to be the chosen puller for the wanted arm (it also anchors Together). null: leave it.
  function pullerWant() {
    const arm = armTarget(), alt = altPuller();
    const who = arm === 'puxar2' ? alt : arm === 'puxar' || (alt && alt.puxadorEscolhido) ? mainPuller() : null;
    return who && !who.puxadorEscolhido && !refused('puller') ? who : null;
  }
  const modeLine = (x) => ARMS.filter((m) => (x.m[m] || {}).ms && x.m[m].n).map((m) => `${HUNT_LABEL[m]} ${fmtN(perH(x.m[m], 'e'))} exp/h, ${fmtN(perH(x.m[m], 'c'))} z/h potions`).join(' · ');
  // The game counts potion spending per hunt and starts over at 0: add up the steps.
  let potSpent = 0, potSeen = null;
  function trackPotions() {
    const c = +S().progress.zenyEmConsumiveis || 0;
    if (potSeen !== null) potSpent += c >= potSeen ? c - potSeen : c;
    potSeen = c;
  }
  const incomeNow = () => ((party().contadores || {}).zenyGanho || 0) - soldOff;
  let modeSeg = null;
  // Quest hand-ins pay a lump of exp that no mode earned: a window with one (counted by the game, or a tracker
  // button the script clicked) is thrown away and measured again.
  const turnIns = () => { const c = party().contadores || {}; return (c.diariasEntregues || 0) + (c.semanaisEntregues || 0) + (party().missoesResgatadas || []).length; };
  // Base exp of the fielded members, level-ups included.
  const expNow = () => Object.fromEntries(fieldMembers().map((m) => [m.id, [!!m.renascido, expSoFar(baseTable(m), m.level, m.exp)]]));
  function trackMode() {
    if (cfg.huntMode !== 'auto' || phase() !== 'playing' || !calmRoom() || fieldMembers().length < 3) { modeSeg = null; return; }
    const x = modeRec(), room = S().progress.roomId, arm = currentArm(), now = Date.now(), alive = fieldMembers().filter((m) => m.alive).length;
    const gap = modeSeg && modeSeg.room === room ? now - modeSeg.seen : Infinity;
    if (gap < 60000) x.h += gap; // hours of hunting on this map drive the re-tests
    x.t = now;
    const start = () => ({ e0: expNow(), q0: turnIns(), c0: potSpent, g0: incomeNow(), t0: now, d: 0 });
    if (!arm || gap > 60000 || modeSeg.arm !== arm || modeSeg.fpT !== x.fpT) { modeSeg = { room, arm, fpT: x.fpT, from: now + 45000, d: 0, alive, seen: now }; return; }
    if (alive < modeSeg.alive) modeSeg.d += modeSeg.alive - alive;
    modeSeg.alive = alive; modeSeg.seen = now;
    if (now < modeSeg.from) return;
    const cur = expNow();
    if (!modeSeg.e0 || turnIns() !== modeSeg.q0 || lastTurnIn >= modeSeg.t0 || Object.entries(modeSeg.e0).some(([id, v]) => !cur[id] || cur[id][0] !== v[0])) { Object.assign(modeSeg, start()); return; }
    const a = x.m[arm] || { n: 0 }, ms = now - modeSeg.t0;
    const seg = { ms, e: Object.entries(modeSeg.e0).reduce((q, [id, v]) => q + cur[id][1] - v[1], 0), c: potSpent - modeSeg.c0, g: Math.max(0, incomeNow() - modeSeg.g0), d: modeSeg.d };
    if (ms < MODE_MS) {
      if (a.n || ms < 90000 || byZeny() || !MODES.some((m) => m !== arm && armN(x, m))) return;
      const q = modeScores(x); if (q.of(seg) > Math.max(...Object.values(q.s)) - 0.4 * q.K) return; // far behind: 90 s is enough
    }
    if (!a.n) Object.assign(a, { ms: 0, e: 0, c: 0, g: 0, d: 0, old: false });
    if (a.n >= MODE_NMAX) { for (const f of ['ms', 'e', 'c', 'g', 'd']) a[f] *= (MODE_NMAX - 1) / MODE_NMAX; a.n = MODE_NMAX - 1; } // older windows fade
    for (const f of ['ms', 'e', 'c', 'g', 'd']) a[f] += seg[f];
    a.n++; a.at = x.h; a.t = now; x.m[arm] = a; x.w = (x.w || 0) + 1; a.last = Math.round(modeScores(x).of(seg));
    modeSettle(x);
    const t = nextTest(x);
    if (!x.done && !(t && t.first)) { x.done = true; log(`mode test on ${roomName(room)}: ${modeLine(x)} -> ${HUNT_LABEL[x.pick]}`); }
    saveMem();
    Object.assign(modeSeg, start());
  }
  // A test window is being measured right now: leaving the map would throw it away (5 min at most).
  function modeTesting() {
    const x = modeSeg && Date.now() - modeSeg.seen < 60000 && (mem.modes || {})[S().progress.roomId], t = x && nextTest(x);
    return !!(t && !t.in && t.arm === modeSeg.arm);
  }
  function modeWiped() { // called on a wipe
    if (cfg.huntMode !== 'auto' || !calmRoom() || fieldMembers().length < 3) return;
    const arm = currentArm(); if (!arm || arm === 'junto') return; // Together is the safe fallback
    const x = modeRec(); (x.m[arm] = x.m[arm] || { n: 0, at: x.h }).bad = true;
    if (x.pick === arm) Object.assign(x, { pick: 'junto', pickT: Date.now(), why: 'wipe in the other mode' });
    saveMem(); log(`mode: ${HUNT_LABEL[arm]} dropped on this map after a wipe`);
  }

  // Set something in the party window and read it back from the game; one retry.
  async function accepted(set, took) {
    for (let i = 0; i < 2; i++) { set(); await sleep(200); if (took()) return true; }
    return false;
  }

  // What the party task would change right now (also shown in the panel's "Up next").
  function partyWants() {
    const p = party();
    const field = fieldMembers();
    const inField = new Set(field.map((m) => m.id));
    const slots = planSlots();
    const missing = slots.filter((s) => !s.m).sort((a, b) => (b.pl === SUPER) - (a.pl === SUPER)); // created in this order
    const freeField = field.length < p.slots;
    const canCreate = cfg.features.create && missing.length > 0 && p.members.length < rosterCap(p) && p.members.some((m) => m.jobId !== 'novice');
    // Seats in plan priority. The first missing plan character holds a seat only if it can be created.
    const seats = [];
    for (const s of slots) { if (s.m) seats.push(s.m); else if (canCreate && !seats.includes('new')) seats.push('new'); }
    const want = seats.slice(0, p.slots);
    // Leftover seats go to characters outside the plan (highest level first): extra hunters cost no exp.
    for (const m of p.members.filter((x) => mem.planOf[x.id] === undefined).sort((a, b) => b.level - a.level)) if (want.length < p.slots) want.push(m);
    const alt = altNext(slots, canCreate);
    if (alt && want.length && !want.includes(alt)) want[want.length - 1] = alt;
    const wantIds = new Set(want.filter((x) => x !== 'new').map((m) => m.id));
    // Bench order: outside the plan (lowest level first), then plan characters from the bottom of the plan.
    const rank = (m) => (mem.planOf[m.id] === undefined ? 1000 - m.level : mem.planOf[m.id]);
    let toAdd = [], toBench = [], wantCreate = false;
    if (cfg.features.lineup) {
      toAdd = want.filter((x) => x !== 'new' && !inField.has(x.id));
      wantCreate = want.includes('new');
      const need = toAdd.length + (wantCreate ? 1 : 0) - (p.slots - field.length);
      toBench = field.filter((m) => !wantIds.has(m.id)).sort((a, b) => rank(b) - rank(a)).slice(0, Math.max(0, need));
    } else {
      // Without lineup: only fill free seats, never bench anyone.
      const benched = slots.filter((s) => s.m && !inField.has(s.m.id)).map((s) => s.m);
      toAdd = freeField && benched.length ? [benched[0]] : [];
      wantCreate = canCreate && freeField && !toAdd.length;
    }
    const wantPuller = cfg.features.lineup && field.length >= 2 ? pullerWant() : null;
    const rosterFull = cfg.features.create && missing.length > 0 && p.members.length >= rosterCap(p);
    const lv = field.map((m) => m.level);
    const gap = Math.max(...lv) - Math.min(...lv);
    const low = field.slice().sort((a, b) => a.level - b.level)[0];
    const leaderMode = (p.expMode || 'igual') === 'nivelar';
    // Catch-up starts at catchUpGap. While it runs, the lead passes to the new lowest once the leader is 3+ levels above them; it ends at gap < 5.
    const leader = leaderMode ? field.find((m) => m.id === p.leaderId) : null;
    // Beside a Lv 99 character the lowest always leads: what the capped ones get is lost.
    const capped = low.level < MAX_BASE && Math.max(...lv) >= MAX_BASE;
    const leadTo = gap >= cfg.catchUpGap || capped || (leaderMode && gap >= 5 && (!leader || leader.level - low.level >= 3)) ? low : null;
    const wantLeader = cfg.features.leader && field.length > 1 && (leadTo ? !(leaderMode && p.leaderId === low.id) : (leaderMode && gap < 5));
    const wantMode = cfg.features.huntMode && field.length >= 3 && (p.modoDeCacada || 'junto') !== modeTarget() && !refused(modeTarget());
    return { p, field, slots, missing, freeField, want, toAdd, toBench, wantCreate, wantPuller, rosterFull, gap, low, leaderMode, leadTo, wantLeader, wantMode };
  }

  // ---- mercenary healer ----
  // Price/hour = max(5000, 500 x highest level). Heals ~6.3 x level HP every 4 s, buffs Blessing/Inc AGI
  // when nobody in the field has them. Takes no slot. Time runs only while hunting; up to 24 h banked.
  const hasHealer = (field) => field.some((m) => ((m.skillLevels || {}).al_heal || 0) > 0);
  let soldOff = 0; // zeny from selling an old pile: not income
  let spent = 0; // zeny this script spent (keeps the income rate honest)
  function mercWants() {
    const p = party(); const field = fieldMembers();
    const left = (p.mercenaria && p.mercenaria.segundos) || 0;
    const perH = Math.max(5000, (p.nivelMaisAlto || 1) * 500);
    const out = { left, perH, reason: null, hours: 0, want: false };
    if (!cfg.features.mercenary) { out.reason = null; return out; }
    if (p.members.length < 2) { out.block = 'needs 2 characters'; return out; }
    // A healer in the field makes her ~3% of income for nothing measurable (2026-12-23, L2: 3+3 runs, a tie, no deaths).
    if (!hasHealer(field)) out.reason = 'no healer (Heal) in the field';
    // With no healer she is the party's only heal (Lv 12-27 on a new save), so the reserve
    // shrinks to one hour of her: a young save rarely holds the full reserve.
    const reserve = (!hasHealer(field) ? Math.min(cfg.zenyReserve, perH) : cfg.zenyReserve) + rebirthHold();
    const spare = p.zeny - reserve;
    out.hours = [8, 3, 1].find((h) => left + h * 3600 <= 24 * 3600 && h * perH <= spare) || 0;
    out.want = !!out.reason && left < 3600 && out.hours > 0;
    if (out.reason && left < 3600 && !out.hours) out.block = `needs ${fmtN(perH + reserve)} zeny (reserve ${fmtN(reserve)})`;
    return out;
  }

  async function taskParty() {
    if (anyModalOpen() || userBusy() || !due('party', 60000)) return;
    altsWatch();
    const w = partyWants();
    const merc = mercWants();
    if (!w.wantCreate && !w.toAdd.length && !w.toBench.length && !w.wantPuller && !w.wantLeader && !w.wantMode && !merc.want) return;
    if (!(await openPartyWindow())) return;
    const pw = () => firstProps('onSetModoDeCacada');
    const hunting = (id) => fieldMembers().some((m) => m.id === id);
    // Lineup: bench first (frees seats), then seat the plan characters.
    for (const m of w.toBench) {
      pw().onToggleHunting(m.id); await sleep(200);
      log(`party: ${m.name} to the bench${hunting(m.id) ? ' (refused)' : ''} (${mem.planOf[m.id] === undefined ? 'outside the plan' : 'lower plan priority'})`);
    }
    for (const m of w.toAdd) {
      if (fieldMembers().length >= party().slots) break;
      pw().onToggleHunting(m.id); await sleep(200);
      log(`party: ${m.name} joins the field${hunting(m.id) ? '' : ' (refused)'}`);
    }
    if (w.wantPuller && pw().onEscolherPuxador) {
      const id = w.wantPuller.id;
      if (await accepted(() => pw().onEscolherPuxador(id), () => party().members.some((m) => m.id === id && m.puxadorEscolhido))) log(`party: ${w.wantPuller.name} set as puller`);
      else { modeRefused.puller = Date.now() + 15 * 60000; log(`party: the game refused ${w.wantPuller.name} as puller`); }
    }
    if (w.wantMode) {
      const md = modeTarget(), x = cfg.huntMode === 'auto' && (mem.modes || {})[S().progress.roomId], t = x && nextTest(x);
      const why = !x ? '' : t && !t.in && gameMode(t.arm) === md ? ` (test on ${roomName(S().progress.roomId)})` : ` (${x.why})`;
      if (await accepted(() => pw().onSetModoDeCacada(md), () => (party().modoDeCacada || 'junto') === md)) log('party: hunting mode -> ' + HUNT_LABEL[md] + why);
      else { modeRefused[md] = Date.now() + 15 * 60000; log(`party: the game refused hunting mode ${HUNT_LABEL[md]}`); }
    }
    if (w.wantLeader) {
      if (w.leadTo) { pw().onSetLeader(w.low.id); log(`party: ${w.low.name} leads (65% exp) ${isAlt(w.low) && altsOn() ? 'as the next extra character' : 'to catch up'}, gap ${w.gap}`); }
      else { pw().onSetLeader(w.p.leaderId); log('party: exp back to even split'); }
      await sleep(200);
    }
    if (merc.want && pw().onContratarMercenaria) {
      pw().onContratarMercenaria(merc.hours); await sleep(200);
      const now = (party().mercenaria || {}).segundos || 0;
      if (now > merc.left) { spent += merc.hours * merc.perH; log(`mercenary: hired ${merc.hours} h for ${fmtN(merc.hours * merc.perH)} zeny (${merc.reason})`); }
      else log('mercenary: hire refused by the game');
    }
    if (w.wantCreate && firstProps('onCreate')) {
      const slot = w.missing[0];
      firstProps('onCreate').onCreate();
      const t = await waitFor(() => firstProps('onStart'), 2000);
      if (t) {
        const names = ['Aldric', 'Brena', 'Corvin', 'Dalia', 'Eamon', 'Freya', 'Garron', 'Hilde', 'Ivo', 'Jora', 'Kael', 'Liora'];
        const name = names.find((n) => !w.p.members.some((m) => m.name === n)) || 'Hero' + w.p.members.length;
        const before = party().members.length;
        t.onStart(name, { sexo: Math.random() < 0.5 ? 'm' : 'f', penteado: 1 + Math.floor(Math.random() * 10) });
        await sleep(300);
        const nm = party().members.find((m) => m.name === name && m.jobId === 'novice');
        if (nm && party().members.length > before) {
          mem.planOf[nm.id] = slot.i; saveMem();
          log(`party: created ${name} for plan slot ${slot.i + 1} (${title(slot.pl.first)} → ${title(slot.pl.second)})`);
        } else log('party: character creation refused');
      }
    }
    await closeModals();
    if (w.toAdd.length || w.wantCreate) delete lastRun.party; // who leads and the mode follow from the new field: next tick
  }

  // Open an entry of the catalog menu (bestiary / codex / talents).
  // Returns the window props; false = entry locked in game; null = could not try now.
  async function openCatalog(re, prop, pred) {
    if (anyModalOpen()) return null;
    const cat = $('[data-guia=catalogo]');
    if (!cat) return null;
    const btn = cat.querySelector('button') || cat.closest('button') || cat; // the anchor is a wrapper span
    click(btn);
    // Windows under 900 px keep this menu in the page but hidden; its buttons still work.
    const b = await waitFor(() => btnByText(re) || $$('button', cat).find((x) => x !== btn && re.test(label(x))), 1200);
    if (!b) { await closeModals(); return null; }
    if (b.disabled) { click(btn); return false; } // locked: close the menu again
    click(b);
    const props = await waitFor(() => firstProps(prop, pred), 2000);
    if (!props) await closeModals();
    return props;
  }

  // ---- talents ----
  // Tree (decoded from the game): "key:type:parents" per node, one string per page.
  // Types: hp sp def mdef atk cast aspd, sF/sC/sS = Physical / Caster / Support+Tank star.
  const TALENT_TREE = [
    'vida1:hp: def1:def:vida1 estrela_suporte:sS:def1 mdef1:mdef:estrela_suporte ataque1:atk:mdef1 estrela_fisico:sF:ataque1|vida2 aspd1:aspd:estrela_fisico vida2:hp:def1 sp1:sp:vida2 ataque2:atk:sp1 estrela_conjurador:sC:ataque2 conjuracao1:cast:estrela_conjurador',
    'vida1:hp: def1:def:vida1 sp1:sp:vida1 estrela_suporte:sS:def1 mdef1:mdef:def1|sp1 conjuracao1:cast:sp1 ataque1:atk:estrela_suporte vida2:hp:mdef1 estrela_conjurador:sC:conjuracao1 aspd1:aspd:ataque1|vida2 def2:def:vida2|estrela_conjurador estrela_fisico:sF:aspd1 ataque2:atk:def2 sp2:sp:estrela_fisico mdef2:mdef:estrela_fisico|ataque2',
    'vida1:hp: def1:def:vida1 sp1:sp:def1 mdef1:mdef:def1 estrela_suporte:sS:sp1 vida2:hp:sp1|mdef1 conjuracao1:cast:mdef1 ataque1:atk:estrela_suporte aspd1:aspd:vida2 estrela_conjurador:sC:conjuracao1 def2:def:ataque1 estrela_fisico:sF:aspd1 sp2:sp:estrela_conjurador vida3:hp:def2|estrela_fisico mdef2:mdef:estrela_fisico|sp2 ataque2:atk:vida3 conjuracao2:cast:vida3|mdef2 aspd2:aspd:mdef2',
    'vida1:hp: def1:def:vida1 sp1:sp:vida1 estrela_suporte:sS:def1 vida2:hp:def1|sp1 mdef1:mdef:sp1 ataque1:atk:estrela_suporte|vida2 conjuracao1:cast:vida2|mdef1 def2:def:ataque1 estrela_fisico:sF:ataque1|conjuracao1 sp2:sp:conjuracao1 aspd1:aspd:def2|estrela_fisico mdef2:mdef:estrela_fisico|sp2 vida3:hp:aspd1 estrela_conjurador:sC:aspd1|mdef2 ataque2:atk:mdef2 conjuracao2:cast:vida3|estrela_conjurador def3:def:estrela_conjurador|ataque2 aspd2:aspd:conjuracao2 sp3:sp:conjuracao2|def3 mdef3:mdef:def3',
  ];
  const TAL_PAGE = [
    { max: 5, z: 4e4, e: 15, per: { hp: 6, sp: 2, def: 1, atk: 1 } },
    { max: 8, z: 2e5, e: 30, per: { hp: 12, sp: 4, def: 1, atk: 1 } },
    { max: 10, z: 75e4, e: 50, per: { hp: 14, sp: 6, def: 0.5, atk: 0.5 } },
    { max: 10, z: 15e5, e: 65, per: { hp: 10, sp: 8, def: 0.5, atk: 0.5 } },
  ];
  const TAL_NODES = [];
  TALENT_TREE.forEach((s, pg) => s.split(' ').forEach((t) => {
    const [k, ty, from] = t.split(':');
    TAL_NODES.push({ id: `p${pg + 1}_${k}`, pg, ty, max: /^s[FCS]$/.test(ty) ? 3 : TAL_PAGE[pg].max, from: from ? from.split('|').map((f) => `p${pg + 1}_${f}`) : [] });
  }));
  const TAL_LABEL = { hp: 'HP', sp: 'SP', def: 'DEF', mdef: 'MDEF', atk: 'ATK/MATK', cast: 'cast time', aspd: 'attack speed', sF: 'Physical star', sC: 'Caster star', sS: 'Support/Tank star' };
  // Role per build / class, as the game assigns it (decoded).
  const ROLE_JOB = { crusader: 'tank', mage: 'conjurador', wizard: 'conjurador', sage: 'conjurador', alchemist: 'conjurador', acolyte: 'suporte', priest: 'suporte', bard: 'suporte', dancer: 'suporte' };
  const ROLE_BUILD = { paladin: 'tank', crusader_b: 'tank', crusader_alt: 'tank', swordsman_vit: 'tank', wizard_b: 'conjurador', high_wizard: 'conjurador', sage_b: 'conjurador', professor: 'conjurador', stalker_plagio: 'conjurador', mage_elemental: 'conjurador', mage_firewall: 'conjurador', wizard_alt: 'conjurador', priest_alt: 'conjurador', sage_alt: 'conjurador', super_novice_magia: 'conjurador', super_novice_suporte: 'suporte', priest_b: 'suporte', high_priest: 'suporte', acolyte_suporte: 'suporte' };
  const roleOf = (m) => (!m.buildId && m.papelEscolhido) || (m.buildId && (ROLE_BUILD[m.buildId] || (isCustom(m.buildId) && ROLE_JOB[m.jobId]) || 'fisico')) || ROLE_JOB[m.jobId] || 'fisico';
  // Roles of the field plus the plan characters not created yet (talents are permanent).
  function roleCounts() {
    const c = { fisico: 0, conjurador: 0, suporte: 0, tank: 0, total: 0 };
    for (const m of fieldMembers()) {
      const pl = m.jobId === 'novice' && planOfPeek(m);
      c[pl ? ROLE_BUILD[pl.b2] || ROLE_JOB[pl.second] || 'fisico' : roleOf(m)]++; c.total++;
    }
    for (const s of planSlots().slice(0, cfg.plan.length)) if (!s.m) { c[ROLE_BUILD[s.pl.b2] || ROLE_JOB[s.pl.second] || 'fisico']++; c.total++; }
    return c;
  }
  // Worth of one level, in rough "% party power" (stars +0.5% damage per role member, etc.).
  function talentValue(n, rc) {
    const P = TAL_PAGE[n.pg].per; const N = rc.total;
    switch (n.ty) {
      case 'sF': return 0.5 * rc.fisico;
      case 'sC': return 0.5 * rc.conjurador;
      case 'sS': return 0.3 * (rc.suporte + rc.tank);
      case 'aspd': return 0.3 * (rc.fisico + 0.3 * (N - rc.fisico));
      case 'cast': return 0.3 * (rc.conjurador + 0.5 * rc.suporte);
      case 'atk': return 0.4 * P.atk * N;
      case 'def': case 'mdef': return 0.12 * P.def * N;
      case 'hp': return (P.hp / 60) * N;
      case 'sp': return (P.sp / 40) * N;
    }
    return 0;
  }
  const essence = () => ((party().inventory || []).find((i) => i.itemId === 'traco_de_talento') || {}).quantity || 0;
  let pendingCodex = null; // a worthwhile Codex exp tier not bought yet: it goes before talents III / IV
  let codexJudged = false; // the Codex has been weighed against a measured income and exp rate
  // Every open node ranked by value per zeny, with what blocks the best one.
  function talentPlan() {
    const p = party(); const lv = p.talentos || {}; const rc = roleCounts();
    const L = (id) => lv[id] || 0;
    const pageOpen = [true];
    for (let pg = 1; pg < 4; pg++) {
      const prev = TAL_NODES.filter((n) => n.pg === pg - 1);
      const have = prev.reduce((a, n) => a + L(n.id), 0); const tot = prev.reduce((a, n) => a + n.max, 0);
      pageOpen[pg] = pageOpen[pg - 1] && have >= Math.ceil(tot * 0.6);
    }
    const isOpen = (n) => pageOpen[n.pg] && (!n.from.length || n.from.some((f) => L(f) > 0));
    const list = [];
    for (const n of TAL_NODES) {
      if (!isOpen(n) || L(n.id) >= n.max || (mem.talSkip && mem.talSkip[n.id] > Date.now())) continue;
      let v = talentValue(n, rc);
      // First level also opens the nodes behind it: count half of the best one.
      if (!L(n.id)) { const kids = TAL_NODES.filter((k) => k.from.includes(n.id) && !isOpen(k)); if (kids.length) v += 0.5 * Math.max(...kids.map((k) => talentValue(k, rc))); }
      const z = TAL_PAGE[n.pg].z, e = TAL_PAGE[n.pg].e;
      list.push({ id: n.id, n, lv: L(n.id), v, z, e, score: v / z });
    }
    list.sort((a, b) => b.score - a.score);
    const reserve = Math.max(cfg.zenyReserve, 2 * cashLine()) + rebirthHold() + (pendingCodex ? pendingCodex.price : 0);
    // Pages III / IV (750k+ a level, damage only) wait until no worthwhile Codex exp tier is open.
    const wait = cfg.features.codex && (pendingCodex ? 'a Codex exp tier comes first' : !codexJudged && 'Codex not checked yet');
    const held = wait ? list.filter((n) => n.n.pg >= 2) : [];
    if (held.length) list.splice(0, list.length, ...list.filter((n) => n.n.pg < 2));
    const best = list[0] || null;
    let block = !best && held.length ? `pages III / IV wait: ${wait}` : null;
    if (best && p.zeny - best.z < reserve) block = `needs ${fmtN(best.z + reserve)} zeny in hand${pendingCodex ? ' (Codex tier first)' : ''}`;
    else if (best && essence() < best.e) block = `needs ${best.e} Monster Essence (have ${essence()})`;
    const levels = Object.values(lv).reduce((a, x) => a + x, 0);
    return { list, best, next: best && !block ? best : null, block, rc, pageOpen, levels };
  }
  // The endless node under page V: 20 points at most, point n costs n x 100 essence and no zeny, +1 to one stat for everybody. INT gave
  // casters 1-2%, every other stat 0-2% (P15), so it is bought for parties led by casters. Points already placed are never moved.
  const ENDLESS = 'p5_sem_fim', ENDLESS_MAX = 20, ENDLESS_NEED = { p5_aura: 7, p5_carta_mvp: 10, p5_moeda_mvp: 10 };
  function endlessPlan() {
    const p = party(), lv = p.talentos || {}, have = lv[ENDLESS] || 0, placed = Object.values(p.talentosAtributos || {}).reduce((a, x) => a + x, 0), rc = roleCounts();
    if (Object.entries(ENDLESS_NEED).some(([k, n]) => (lv[k] || 0) < n) || rc.conjurador <= rc.fisico) return null;
    const free = have > placed, cost = free ? 0 : 100 * (have + 1); if (!free && have >= ENDLESS_MAX) return null;
    return { have, placed, free, cost, go: essence() >= cost && !((mem.talSkip || {})[ENDLESS] > Date.now()) };
  }
  async function buyEndless() {
    const e0 = essence(), n0 = (endlessPlan() || {}).placed;
    for (let i = 0; i < ENDLESS_MAX; i++) {
      const x = endlessPlan(), h = x && x.go && firstProps('onEvoluirSemFim'); if (!h) break;
      h.onEvoluirSemFim('int'); await sleep(150);
      if (Object.values(party().talentosAtributos || {}).reduce((a, q) => a + q, 0) <= x.placed) { mem.talSkip = mem.talSkip || {}; mem.talSkip[ENDLESS] = Date.now() + 30 * 60000; saveMem(); log('talents: an endless point was refused by the game; skipped for 30 min'); break; }
    }
    const n = Object.values(party().talentosAtributos || {}).reduce((a, q) => a + q, 0) - n0;
    if (n > 0) log(`talents: ${n} endless point${n > 1 ? 's' : ''} in INT for ${fmtN(e0 - essence())} essence (${n0 + n}/${ENDLESS_MAX})`);
  }
  async function taskTalents() {
    if (anyModalOpen() || userBusy()) return;
    if (mem.talentsLocked > Date.now() || !due('talents', 120000)) return;
    const endless = () => { const x = !talentPlan().best && endlessPlan(); return x && x.go; };
    if (!talentPlan().next && !endless()) return;
    const side = $('[data-guia=botao-talentos]'); let w; // since game 1.2.5 in the side bar, before that in the catalogue menu
    if (side && !side.disabled) { click(side); w = await waitFor(() => firstProps('onEvoluir'), 2000); if (!w) await closeModals(); } else w = await openCatalog(/^talent/i, 'onEvoluir');
    if (w === false) { mem.talentsLocked = Date.now() + 10 * 60000; saveMem(); }
    if (!w) { lastRun.talents = 0; return; }
    for (let i = 0; i < 8; i++) {
      const tp = talentPlan(); if (!tp.next) break;
      const id = tp.next.id; const before = tp.next.lv;
      firstProps('onEvoluir').onEvoluir(id); await sleep(150);
      if (((party().talentos || {})[id] || 0) > before) {
        spent += tp.next.z;
        log(`talents: ${TAL_LABEL[tp.next.n.ty]} (page ${tp.next.n.pg + 1}) → ${before + 1}/${tp.next.n.max} for ${fmtN(tp.next.z)} z + ${tp.next.e} essence`);
      } else { mem.talSkip = mem.talSkip || {}; mem.talSkip[id] = Date.now() + 30 * 60000; saveMem(); log(`talents: ${id} refused by the game; skipped for 30 min`); break; }
    }
    if (endless()) await buyEndless();
    await closeModals();
  }

  // ---- Codex ----
  // Map Codex (decoded): each map asks for its monsters' materials; tier u needs (cumulative)
  // round([50,150,350,750,1550][u] x k x dropRate), k = 2/3/4/5 for map Lv <=30/50/70/above.
  // Tier bonus +0.5/0.5/1/1/4% exp (account-wide). Tiers 2-5 cost 30000 x k^2 x (u-1) zeny.
  const CODEX_CUM = [0, 50, 150, 350, 750, 1550];
  const CODEX_BONUS = [0, 0.5, 0.5, 1, 1, 4];
  function codexTiers(p, room, monsters, items) {
    const lvl = room.recommendedLevel || 1;
    const k = lvl <= 30 ? 2 : lvl <= 50 ? 3 : lvl <= 70 ? 4 : 5;
    const mats = new Map();
    for (const id of room.mobIds || []) for (const d of (monsters[id] && monsters[id].drops) || []) {
      const it = items[d.itemId];
      if (!it || it.type !== 'material' || d.itemId === 'traco_de_talento') continue;
      mats.set(d.itemId, Math.max(mats.get(d.itemId) || 0, d.dropRate));
    }
    const ent = p.codexEntregas || {}; const paid = p.codexDegrausPagos || {};
    const tiers = []; let prevDone = true;
    for (let u = 1; u <= 5; u++) {
      const itens = [];
      for (const [itemId, rate] of mats) {
        const f = CODEX_CUM[u] * k * rate; const pede = f >= 1 ? Math.round(f) : 0;
        if (pede > 0) itens.push({ itemId, pede, entregue: ent[room.id + ':' + itemId] || 0 });
      }
      const done = itens.length > 0 && itens.every((x) => x.entregue >= x.pede);
      const pago = u <= 1 || !!paid[room.id + '#' + u];
      tiers.push({ u, itens, done, pago, open: prevDone && pago, prevDone, price: u <= 1 ? 0 : 30000 * k * k * (u - 1), bonus: CODEX_BONUS[u] });
      prevDone = done;
    }
    return tiers;
  }
  let codexSnap = null; // last computed Codex summary, for the panel
  const pieceSeen = new Map(); // instanceId -> first time seen in the bag
  async function taskCodex() {
    if (anyModalOpen() || userBusy() || !due('codex', 600000)) return;
    const boxActs = boxPlan().some((x) => x.per === 1) ? await bagActs(boxProps) : null;
    const cp0 = await openCatalog(/^c[oó]dex/i, 'onEntregarEmpilhavel');
    if (cp0 === false) { codexSnap = { locked: true, t: Date.now() }; codexJudged = true; pendingCodex = null; return; }
    if (!cp0) { lastRun.codex = Date.now() - 540000; return; } // retry in a minute
    const cp = () => firstProps('onEntregarEmpilhavel') || cp0;
    const have = () => {
      const h = {}; for (const i of party().inventory || []) h[i.itemId] = (h[i.itemId] || 0) + i.quantity;
      // What an open "collect" quest counts in the bag is not for the Codex.
      const d = party().diarias || {};
      if (cfg.features.quests) for (const o of [...(d.lista || []), ...(d.semanais || [])]) if (o.tipo === 'coleta' && !o.entregue && h[o.chave]) h[o.chave] = Math.max(0, h[o.chave] - (o.alvo || 0));
      return h;
    };
    const rooms = Object.values(cp0.rooms || {}).filter((r) => r && r.mobIds).sort((a, b) => (a.recommendedLevel || 0) - (b.recommendedLevel || 0));
    if (!roomsLive && cp0.rooms) roomsLive = cp0.rooms;
    // 1. Hand in materials for every open tier, lowest maps first (what the game's "turn in on all hunts" does).
    const handIn = (list) => {
      let n = 0;
      for (const r of list) {
        for (let k = 0; k < 5; k++) { // a tier that completes may uncover an already-paid next tier
          const t = codexTiers(party(), r, cp0.monsters, cp0.items).find((x) => !x.done);
          if (!t || !t.open) break;
          const h = have(); let got = 0;
          for (const it of t.itens) {
            const q = Math.min(h[it.itemId] || 0, it.pede - it.entregue);
            if (q > 0 && cp().onEntregarEmpilhavel(it.itemId, q, r.id) !== false) { got += q; h[it.itemId] -= q; }
          }
          n += got;
          if (!got) break;
        }
      }
      return n;
    };
    const handed = handIn(rooms);
    if (handed) log(`codex: handed in ${fmtN(handed)} materials`);
    // 2. Pay exp tiers first: materials mostly in the bag already (>=50%), or the map we hunt now (its
    //    materials are then kept instead of sold). Best exp% per zeny first (all bonuses are account-wide and
    //    permanent; a paid tier counts once its materials are handed in).
    const p = party(); const h = have(); const cur = S().progress.roomId;
    const cands = [];
    let tiersDone = 0, expPct = 0;
    for (const r of rooms) {
      const ts = codexTiers(p, r, cp0.monsters, cp0.items);
      for (const t of ts) if (t.done) { tiersDone++; expPct += t.bonus; }
      const t = ts.find((x) => !x.done);
      if (!t || t.pago || !t.prevDone) continue;
      const need = t.itens.reduce((a, x) => a + Math.max(0, x.pede - x.entregue), 0);
      const got = t.itens.reduce((a, x) => a + Math.min(h[x.itemId] || 0, Math.max(0, x.pede - x.entregue)), 0);
      const ready = need ? got / need : 0;
      // An open tier also takes every matching drop until it is full: count what those would have sold for.
      const mats = t.itens.reduce((a, x) => a + Math.max(0, x.pede - x.entregue) * ((cp0.items[x.itemId] || {}).sellPrice || 0), 0);
      if (ready >= 0.5 || r.id === cur) cands.push({ room: r.id, u: t.u, price: t.price, bonus: t.bonus, ready, cost: t.price + mats, score: t.bonus / (t.price + mats) });
    }
    cands.sort((a, b) => b.score - a.score);
    // Everybody at the top level: a tier only helps characters still to come, so it may cost 6 min of income.
    // Cut-off: worth it if hours to earn (price + materials) / zeny per h < hours to Lv 99 x bonus / (100 + exp bonus now).
    const R = rates(), purse0 = cash();
    const top = fieldMembers().filter((m) => m.level < MAX_BASE).sort((a, b) => b.level - a.level || b.exp - a.exp)[0];
    const rate = top && (R.m[top.id] || {}).base;
    const hours99 = !top ? 0 : rate > 0 ? expTo(baseTable(top), top.level, top.exp, MAX_BASE) / rate : null;
    const gearExp = Object.keys(p.codexEntregas || {}).reduce((a, k) => a + (CODEX_BONUS[RARITIES.indexOf(k.split('#')[1]) + 1] || 0) / 10, 0);
    codexJudged = purse0.net > 0 && hours99 !== null;
    if (!codexJudged && R.span < 5 * 60000) lastRun.codex = Date.now() - 540000; // rates unknown after a reload: again in a minute
    pendingCodex = null; let opened = 0;
    for (const c of cands) {
      if (!codexJudged || c.cost / purse0.net >= (top ? hours99 * c.bonus / (100 + expPct + gearExp) : 0.1)) continue;
      const ch = cash(); // only from a full purse, 3 tiers a run; the rest is saved for
      if (opened >= 3 || ch.mode !== 'rich' || party().zeny - c.price < zenyKeep()) { if (!pendingCodex) pendingCodex = c; continue; }
      cp().onAbrirDegrau(c.room, c.u); await sleep(150);
      if ((party().codexDegrausPagos || {})[c.room + '#' + c.u]) {
        spent += c.price; opened++;
        const n = handIn(rooms.filter((r) => r.id === c.room));
        log(`codex: opened ${roomName(c.room)} tier ${c.u} for ${fmtN(c.price)} zeny (+${c.bonus}% exp when done); handed in ${fmtN(n)} more`);
      }
      else { log(`codex: ${roomName(c.room)} tier ${c.u} refused`); break; }
    }
    // 3. Gear Codex: one piece per slot of the open tier, once nobody would wear it any more.
    const now = Date.now(); let pieces = 0;
    for (const e of party().equipmentInventory || []) if (!pieceSeen.has(e.instanceId)) pieceSeen.set(e.instanceId, now);
    const giveGear = () => {
      const kept = gearKept();
      for (const { e } of codexPicks(gearCodex().filter((g) => g.open), kept)) {
        if ((!boxMade.has(e.instanceId) && now - (pieceSeen.get(e.instanceId) || now) < 5 * 60000) || kept.has(e.instanceId)) continue;
        if (cp().onEntregarPeca(e.instanceId) !== false && !(party().equipmentInventory || []).some((o) => o.instanceId === e.instanceId)) pieces++;
      }
    };
    let boxes = 0;
    const giveBoxes = async () => {
      for (const x of boxPlan().filter((q) => q.per === 1 && q.g.open)) for (const id of x.ids) {
        const e = await openBox(id, boxActs); if (!e) return; boxes++;
        if (cp().onEntregarPeca(e.instanceId) !== false) pieces++; await sleep(30);
      }
    };
    giveGear(); await sleep(100); await giveBoxes();
    // A paid tier pays off when half of it is ready: 1% damage for the class line plus its exp and loot. Boxes count as ready pieces.
    for (let i = 0; i < 5 && !pendingCodex && cp().onAbrirConjunto; i++) {
      const kept = gearKept(), boxed = boxPlan(), purse = cash(); if (purse.mode !== 'rich' || purse.net === null) break;
      const closed = gearCodex().filter((g) => !g.open).map((g) => ({ g, have: codexPicks([g], kept).filter((q) => !kept.has(q.e.instanceId)).length + ((boxed.find((x) => x.g.id === g.id) || {}).ids || []).length })).filter((q) => q.have >= q.g.need.length / 2).sort((a, b) => (1 + b.g.dmg) / b.g.price - (1 + a.g.dmg) / a.g.price)[0];
      if (!closed || closed.g.price > cfg.codexMaxHours * purse.net || party().zeny - closed.g.price < Math.max(cfg.zenyReserve, 2 * purse.line) + rebirthHold()) break;
      const { g } = closed, z0 = party().zeny; cp().onAbrirConjunto(g.id, g.r + 1, g.lv); await sleep(150);
      if (party().zeny >= z0) break;
      spent += g.price; log(`codex: opened the ${g.id.replace(':', ' ')} set, ${g.rarity} tier, for ${fmtN(g.price)} zeny`); giveGear(); await giveBoxes();
    }
    if (boxes) log(`codex: opened ${boxes} piece boxes for missing pieces (${fmtN(bagCount(BOX))} left)`);
    if (pieces) log(`codex: handed in ${pieces} gear piece${pieces > 1 ? 's' : ''} (gear Codex)`);
    codexSnap = { t: Date.now(), tiersDone, tiersTotal: rooms.length * 5, expPct, next: cands[0] || null, pending: pendingCodex };
    await closeModals();
  }

  // 7. Map choice.
  const wipes = [];
  let lastAliveCount = null;
  let lastExp = {};
  function trackWipes() {
    const f = fieldMembers(); const alive = f.filter((m) => m.alive).length;
    // The game revives a wiped party within seconds, so a 4 s tick often never sees alive = 0.
    // A death always costs exp, though: everyone in the field losing exp at the same level = a wipe.
    const room = S().progress.roomId;
    const prev = lastExp; lastExp = {};
    for (const m of f) lastExp[m.id] = { lv: m.level, exp: m.exp, room };
    const lost = f.length > 0 && f.every((m) => { const o = prev[m.id]; return o && o.room === room && o.lv === m.level && m.exp < o.exp; });
    const last = wipes[wipes.length - 1];
    if (((lastAliveCount > 0 && alive === 0) || lost) && !(last && Date.now() - last.t < 15000)) {
      wipes.push({ room, t: Date.now() }); modeWiped();
      const recent = wipes.filter((w) => w.room === room && Date.now() - w.t < 15 * 60000).length;
      log(`wipe on ${room} (${recent} in 15 min)`);
      if (recent >= 2) {
        // Each repeat bench of the same map within 3 h doubles: 30 min, 1 h, 2 h, 4 h.
        mem.benchHist = mem.benchHist || {};
        const hist = (mem.benchHist[room] || []).filter((t) => Date.now() - t < 3 * 3600e3);
        hist.push(Date.now()); mem.benchHist[room] = hist;
        const min = 30 * 2 ** Math.min(3, hist.length - 1);
        mem.banned[room] = Date.now() + min * 60000; saveMem(); log(`map: ${room} benched for ${min} min`);
      }
    }
    lastAliveCount = alive;
  }
  // Unfinished objective lines (trials, NPC requests, dailies) from the quest tracker.
  // Each line carries `onde` = where it progresses; for map objectives, the list of map ids.
  function objectives() {
    const out = []; const seen = new Set();
    for (const f of fibers()) {
      const p = f.memoizedProps;
      if (!p || !Array.isArray(p.linhas)) continue;
      for (const l of p.linhas) {
        if (!l || !l.onde || l.onde.tipo !== 'mapas' || !(l.atual < l.alvo)) continue;
        const key = (l.texto || '') + '|' + l.onde.salas.join(',');
        if (seen.has(key)) continue; seen.add(key);
        const rotate = /diferentes|different/i.test((l.curto || '') + (l.texto || ''));
        const anyMap = !rotate && l.onde.salas.length > 6; // "any monster/boss": progresses anywhere
        out.push({ text: l.texto, salas: l.onde.salas, rotate, anyMap, have: l.atual, goal: l.alvo });
      }
    }
    return out;
  }
  // Kills made in a map since we arrived (party.mobKills counts per monster).
  const arrival = { room: null, kills: 0 };
  function killsIn(roomId) {
    const r = roomsLive && roomsLive[roomId]; const mk = party().mobKills || {};
    if (!r || !r.mobIds) return 0;
    return r.mobIds.reduce((a, id) => a + (mk[id] || 0), 0);
  }
  function trialPick(eligible) {
    const cur = S().progress.roomId;
    if (arrival.room !== cur) { arrival.room = cur; arrival.kills = killsIn(cur); }
    mem.trialVisited = mem.trialVisited || {};
    // The tracker lists dailies too, without an id: same target and progress. dailyPick places those (fastest map).
    const daily = ((party().diarias || {}).lista || []).filter((d) => !d.entregue && DAILY_MAP.includes(d.tipo)).map((d) => [d.alvo, dailyHave(d)]);
    const seen = objectives(), lines = seen.length || !party().members.some((m) => m.prova) ? seen : questLines; // no tracker in a narrow window
    for (const o of lines) {
      if (o.anyMap || daily.some(([goal, have]) => goal === o.goal && Math.abs(have - o.have) <= 5)) continue; // kills land between the two reads
      const ok = eligible.filter((r) => o.salas.includes(r.id));
      if (!ok.length) continue;
      if (o.rotate) {
        // "N kills on different maps": stay until N(+2) kills here, then move to a map not used yet.
        const per = parseInt(((o.text || "").match(/\d+/) || [30])[0], 10) + 2;
        if (o.salas.includes(cur) && killsIn(cur) - arrival.kills >= per) { mem.trialVisited[cur] = Date.now(); saveMem(); }
        const fresh = ok.filter((r) => !(Date.now() - (mem.trialVisited[r.id] || 0) < 3 * 3600e3)).sort((a, b) => b.lv - a.lv);
        if (fresh.some((r) => r.id === cur)) return { room: cur, why: 'trial: different maps (staying for kills)', urgent: true };
        if (fresh.length) return { room: fresh[0].id, why: 'trial: different maps (next map)', urgent: true };
        continue;
      }
      const best = ok.sort((a, b) => b.lv - a.lv)[0];
      return { room: best.id, why: 'objective: ' + (o.text || 'trial'), urgent: true };
    }
    return null;
  }
  const famIdx = (r) => FAMILIES.indexOf(r.fam);
  // Every map with the reason it can or cannot be used now (the panel's Maps tab shows this).
  function mapContext() {
    const p = party();
    const field = fieldMembers();
    const lvAvg = field.reduce((a, m) => a + m.level, 0) / field.length;
    const unlockLv = p.nivelMaisAlto || Math.max(...field.map((m) => m.level));
    const P = partyPower();
    const powerTier = Math.max(-1, Math.floor((P - 30) / 100) - 1);
    const now = Date.now();
    // Level is the main gate. Power (gear) only limits maps above the party's average level,
    // and maps more than one gear tier above what the party wears.
    const rows = roomTable().map((r) => {
      let st = 'ok';
      if (r.lv > unlockLv) st = 'locked';
      else if (mem.banned[r.id] > now) st = 'benched';
      else if (r.lv > lvAvg + cfg.levelAbove) st = 'too high';
      else if (!(r.lv <= lvAvg || recPower(r.fam) <= P + 50)) st = 'low power';
      else if (famIdx(r) > Math.max(powerTier + 2, 1)) st = 'gear tier';
      return Object.assign({}, r, { st, score: 0 });
    });
    const eligible = rows.filter((r) => r.st === 'ok');
    const topFam = eligible.length ? Math.max(...eligible.map(famIdx)) : 0;
    const needy = field.filter((m) => lineOf(m) !== 'novice' && !gearDone(m, topFam));
    // (Novice sets only drop from champions: no map is worth choosing for them.)
    // The drop roll uses the gear family and the field's classes, not the map: any map of the family will do.
    for (const r of eligible) {
      if (famIdx(r) !== topFam) continue;
      r.score = needy.reduce((a, m) => a + Math.max(1, 10 - coveredSlots(m, topFam)), 0);
    }
    return { p, field, lvAvg, unlockLv, P, powerTier, rows, eligible, topFam, needy };
  }
  // Catch-up: a field character far behind leads (65% exp) and the party hunts a map within
  // 10 levels of that character, where its exp is not cut (decoded: carried characters lose
  // 20-85% beyond 10 levels, while low-level multipliers make a near-level map worth 3-4x).
  // Carried by Lv 99 characters the killing speed is no limit, so the map with the most exp per kill after the level cut
  // wins. Exp/h of the carried one in thousands before the cut: a line through 38 L2 runs with full Lv 99 gear
  // (docs/notes/P8-sage-or-rebirth.md); two maps measured clearly below it.
  const CARRY_PACE = { room_harpy: 2150, room_butterfly: 2200 };
  const carryPace = (r, lv) => (CARRY_PACE[r.id] || (r.exp ? 800 + 25 * r.lv : 1000 + 5 * r.lv)) * cutFor(lv, r.lv, MAX_BASE);
  function catchUpPick(rows, field) {
    if (!cfg.features.leader || field.length < 2) return null;
    const s = field.slice().sort((a, b) => a.level - b.level);
    const low = s[0]; const top = s[s.length - 1];
    const capped = top.level >= MAX_BASE && low.level < MAX_BASE;
    if (top.level - low.level < cfg.catchUpGap && !(capped && altsOn() && isAlt(low))) return null;
    if (capped) {
      const can = rows.filter((r) => (r.st === 'ok' || r.st === 'too high') && r.lv <= low.level + 20).map((r) => ({ r, v: carryPace(r, low.level) })).sort((a, b) => b.v - a.v || b.r.lv - a.r.lv);
      if (!can.length) return null;
      const here = can.find((x) => x.r.id === S().progress.roomId), to = here && here.v >= 0.9 * can[0].v ? here : can[0];
      return { room: to.r.id, why: `catch-up: ${low.name} (Lv ${low.level}) leads, carried by Lv ${MAX_BASE}s, on the map with the best exp for that level`, urgent: !here || here.v < 0.75 * can[0].v, catchUp: low.id };
    }
    // 'too high' is measured against the average, which the newcomer drags down; gear limits still apply.
    const ok = rows.filter((r) => (r.st === 'ok' || r.st === 'too high') && r.lv <= Math.min(low.level + 7, top.level));
    if (!ok.length) return null;
    const ln = lineOf(low);
    const score = (r) => r.lv + (r.exp ? 3 : 0) + (r.lines.includes(ln) ? 2 : 0);
    const best = ok.sort((a, b) => score(b) - score(a))[0];
    const cur = rows.find((r) => r.id === S().progress.roomId);
    const urgent = !cur || cur.lv > low.level + 10 || cur.lv < low.level - 8;
    return { room: best.id, why: `catch-up: ${low.name} (Lv ${low.level}) leads on a map near their level`, urgent, catchUp: low.id };
  }
  // Dailies: they pay far more than hunting (a "collect 100" paid 264k zeny), and the weekly for 12 dailies
  // pays millions. For the ones a map can finish, go where it takes the least time.
  const DAILY_MAP = ['mapa', 'raca', 'elemento', 'coleta'];
  function dailyHave(o) {
    if (o.tipo === 'coleta') return bagCount(o.chave);
    const D = data(); if (!D) return 0;
    return Object.entries(party().mobKills || {}).reduce((a, [id, n]) => {
      const m = D.monsters[id]; if (!m) return a;
      const hit = o.tipo === 'mapa' ? (((roomsLive || {})[o.chave] || {}).mobIds || []).includes(id) : !m.isMvp && (o.tipo === 'raca' ? m.race : m.element) === o.chave;
      return a + (hit ? +n || 0 : 0);
    }, 0) - (o.base || 0);
  }
  // Daily and weekly pay (and kill targets) follow the hunting group's power, x1 per 100, live. A weak carried
  // member can drop a step: ready ones wait for it to come back, but never past 20:00 (they end at midnight).
  function questHold() {
    const s = (party().diarias || {}).escala, lv = fieldMembers().map((m) => m.level); if (!s || lv.length < 2) return false;
    if (Math.max(...lv) - Math.min(...lv) < cfg.catchUpGap) { if (mem.questScale !== s) { mem.questScale = s; saveMem(); } return false; }
    return s < (mem.questScale || 0) && new Date(Date.now()).getHours() < 20;
  }
  // A map daily no usable map finishes within 3 h is swapped, when its pay is at least 3x the price of the swap.
  function dailySwap() {
    const p = party(), d = p.diarias, D = data(); if (!d || !D || !roomsLive || (d.trocasHoje || 0) >= 3) return null;
    const { eligible } = mapContext(); if (eligible.length < 3) return null; // too little known to call one unreachable
    const cost = Math.max(2500, 500 * (p.nivelMaisAlto || Math.max(...p.members.map((m) => m.level))));
    if (p.zeny - cost < zenyKeep()) return null;
    const perH = Math.max(2000, rates().kills || 6000);
    const week = (d.semanais || []).find((o) => o.tipo === 'diarias' && !o.entregue), share = week ? ((week.premio || {}).zeny || 0) / (week.alvo || 12) : 0;
    for (const o of d.lista || []) {
      const rem = (o.alvo || 0) - dailyHave(o), pay = ((o.premio || {}).zeny || 0) + share;
      if (o.entregue || !DAILY_MAP.includes(o.tipo) || rem <= 0 || pay < 3 * cost) continue;
      if (!eligible.some((r) => rem / (perH * dailyShare(o, r)) <= 3)) return { o, cost, pay };
    }
    return null;
  }
  // Part of a map's kills (or drops per kill) that count for a daily.
  function dailyShare(o, r) {
    const D = data(), ms = (((roomsLive[r.id] || {}).mobIds) || []).map((id) => D.monsters[id]).filter(Boolean); if (!ms.length) return 0;
    if (o.tipo === 'mapa') return r.id === o.chave ? 1 : 0;
    if (o.tipo === 'coleta') return ms.reduce((a, m) => a + (m.drops || []).filter((x) => x.itemId === o.chave).reduce((q, x) => q + (x.dropRate || 0) * ((x.minQty || 1) + (x.maxQty || 1)) / 2, 0), 0) / ms.length;
    return ms.filter((m) => (o.tipo === 'raca' ? m.race : m.element) === o.chave).length / ms.length;
  }
  function dailyPick(eligible) {
    const d = party().diarias, D = data(); if (!d || !D || !roomsLive) return null;
    const perH = Math.max(2000, Math.min(6000, rates().kills || 2500));
    const week = (d.semanais || []).find((o) => o.tipo === 'diarias' && !o.entregue), share = week ? ((week.premio || {}).zeny || 0) / (week.alvo || 12) : 0;
    let best = null; const here = S().progress.roomId, rank = (r) => r.lv + (r.id === here ? 1000 : 0); // near-tie: stay here, walking costs more
    for (const o of d.lista || []) {
      if (o.entregue || !DAILY_MAP.includes(o.tipo)) continue;
      const rem = (o.alvo || 0) - dailyHave(o); if (rem <= 0) continue; // done: the quest task hands it in
      for (const r of eligible) {
        const f = dailyShare(o, r);
        if (!f) continue;
        const hours = rem / (perH * f), pay = ((o.premio || {}).zeny || 0) + share;
        if (hours > 3 || pay / hours < 60000) continue;
        if (!best || hours < best.hours - 0.02 || (Math.abs(hours - best.hours) <= 0.02 && rank(r) > rank(best.r))) best = { o, r, hours, rem, pay };
      }
    }
    if (!best) return null;
    const what = best.o.tipo === 'coleta' ? `${fmtN(best.rem)} more ${(D.items[best.o.chave] || {}).name || best.o.chave}` : `${fmtN(best.rem)} more kills`;
    return { room: best.r.id, urgent: true, why: `daily quest: ${what}, about ${Math.max(1, Math.round(best.hours * 60))} min for ${fmtN((best.o.premio || {}).zeny || 0)} zeny` };
  }
  // The map with the most exp/h: measured ones are compared; a promising unmeasured one is visited for two windows,
  // at most one visit an hour (lab/eng/noise-map.js: about 8 min of exp lost a day).
  const MAP_NEAR = 0.8, MAP_WINDOWS = 2, MAP_VISIT = 30 * 60000, MAP_PACE = 3600e3, MAP_MOVE = 2 / 60; // 2 min to change maps
  const goal = () => (capped() ? 'zeny' : 'exp');
  const mapText = (x) => `${roomName(x.id)} ${fmtN(x.m.exp)}${capped() ? ' z' : ''}/h`;
  // A Codex tier with nothing left to pay (tier 1, or already bought) that still needs drops from this map.
  function freeTier(id) {
    const D = data(), r = (roomsLive || {})[id];
    if (!D || !r || !r.mobIds || !cfg.features.codex || !codexSnap || codexSnap.locked) return null;
    const t = codexTiers(party(), r, D.monsters, D.items).find((x) => !x.done);
    return t && t.open && t.itens.some((x) => x.pede - x.entregue > bagCount(x.itemId)) ? t : null;
  }
  function expPick(pool, lvAvg) {
    // Highest EXP-tagged map we qualify for (falls back to the highest map): the guess while nothing is measured.
    const l = pool.slice().sort((x, y) => (y.exp - x.exp) || (y.lv - x.lv)), top = l.filter((r) => r.lv <= lvAvg + 1)[0] || l[0];
    if (cfg.huntMode !== 'auto' || fieldMembers().length < 3) return { room: top.id, why: '' }; // nothing gets measured
    const cur = S().progress.roomId, now = Date.now(), cap = capped(); // capped: "exp" below is net zeny/h
    const all = pool.map((r) => ({ id: r.id, lv: r.lv, m: cap ? zenyRate(r.id) : mapRate(r.id), e: cap ? zenyGuess(r.id) : (estimate(r.id) || {}).exp || 0 }));
    const here = all.find((x) => x.id === cur);
    const got = all.filter((x) => x.m && (x.m.fresh || x === here)).sort((a, b) => b.m.exp - a.m.exp), best = got[0];
    const wins = (id) => (((mem.modes || {})[id] || {}).w || 0);
    const measuring = (id, done) => ({ room: id, why: `${goal()}: measuring ${roomName(id)} (window ${done + 1} of ${MAP_WINDOWS})${best && best.id !== id ? `, best so far ${mapText(best)}` : ''}` });
    const v = mem.explore;
    if (v) {
      const done = wins(v.room) - v.w0;
      if (all.some((x) => x.id === v.room) && done < MAP_WINDOWS && now - v.t < MAP_VISIT) return measuring(v.room, done);
      if (done >= MAP_WINDOWS && mem.mapTry) delete mem.mapTry[v.room]; // only visits that measured nothing count as tries
      delete mem.explore; mem.exploreAt = now; saveMem();
    }
    mem.mapTry = mem.mapTry || {};
    const tries = (id) => (mem.mapTry[id] && now - mem.mapTry[id].t < MAP_OLD ? mem.mapTry[id].n : 0);
    const near = (x) => !got.includes(x) && tries(x.id) < 2 && x.e >= MAP_NEAR * best.m.exp;
    // A new setup makes older figures a guess, but one clearly ahead of the best fresh map is not left waiting.
    const free = now - (mem.exploreAt || 0) >= MAP_PACE, clear = (x) => x.m && x.m.exp > (1 + MODE_NOISE) * best.m.exp;
    const visit = best && (here && near(here) ? here : all.filter((x) => near(x) && (free || clear(x))).sort((a, b) => b.e - a.e)[0]);
    if (visit) {
      mem.explore = { room: visit.id, t: now, w0: wins(visit.id) };
      mem.mapTry[visit.id] = { t: now, n: tries(visit.id) + 1 }; saveMem();
      return measuring(visit.id, 0);
    }
    if (!best) { // nothing fresh: the best older figure, else the guess; the hunting mode windows will measure it
      const old = all.filter((x) => x.m).sort((a, b) => b.m.exp - a.m.exp)[0];
      return old ? { room: old.id, why: `${goal()}: ${mapText(old)} before the setup changed` } : { room: top.id, why: '' };
    }
    // Stay unless another map is ahead by more than the windows can tell apart, the walk included.
    const at = got.includes(here) ? here : null;
    const pick = !at ? best : got.find((x) => x !== at && x.m.exp * (1 - MAP_MOVE) - at.m.exp > MODE_NOISE * Math.sqrt(1 / at.m.n + 1 / x.m.n) * best.m.exp) || at;
    // Its exp bonus stays for good: fill it on a map at most 10% behind the best.
    if (!cap && !freeTier(pick.id)) {
      const open = got.filter((x) => x.m.exp >= 0.9 * best.m.exp && freeTier(x.id)), c = open.includes(at) ? at : open[0];
      if (c) return { room: c.id, why: `codex: ${mapText(c)} measured, tier ${freeTier(c.id).u} needs only drops (+${freeTier(c.id).bonus}% exp for good)` };
    }
    const next = got.find((x) => x !== pick), guess = all.filter((x) => !got.includes(x) && x.id !== pick.id).sort((a, b) => b.e - a.e)[0];
    return { room: pick.id, why: `${goal()}: ${mapText(pick)} measured${next ? `, next ${mapText(next)}` : guess && guess.e ? `, next ${roomName(guess.id)} ~${fmtN(guess.e)}${cap ? ' z' : ''}/h guessed` : ''}` };
  }
  function decideRoom() {
    const { field, lvAvg, P, eligible, topFam, needy, rows } = mapContext();
    if (powerSeen() === null && mem.power === undefined) return { room: S().progress.roomId, why: 'waiting: party power is not on screen (window too narrow)' };
    if (!eligible.length) return { room: 'room_poring', why: 'nothing eligible yet' };

    if (cfg.mapMode === 'manual' && cfg.manualRoom) return { room: cfg.manualRoom, why: 'manual' };

    const tp = trialPick(eligible);
    if (tp) return tp;
    const dq = cfg.features.quests && cfg.mapMode === 'auto' ? dailyPick(eligible) : null;
    if (dq) return dq;
    const bp = cfg.features.bestiary && cfg.mapMode === 'auto' ? bestiaryPick(rows, lvAvg) : null;
    if (bp) return bp;
    const cu = catchUpPick(rows, field);
    if (cu) return cu;
    if (cfg.features.cash && cfg.mapMode === 'auto') {
      const c = cash(); const l = zenyShort() && !capped() ? lootPick(eligible, lvAvg) : null;
      if (l) return { room: l.r.id, why: `loot: zeny is short (${fmtN(c.z)}, back to exp at ${fmtN(2 * c.line)})${l.e.known ? `; about ${fmtN(l.e.zeny)}/h here${l.e.measured ? '' : ' (estimate)'}` : '; best loot per kill for its monster HP'}` };
    }
    // Gear: who lacks the set of the best family we can farm? Every map of it drops the same sets: take the most exp.
    const gearRooms = eligible.filter((r) => r.score > 0);
    if ((cfg.mapMode === 'gear' || cfg.mapMode === 'auto') && gearRooms.length) {
      const g = expPick(gearRooms, lvAvg);
      return { room: g.room, why: `gear: ${FAMILIES[topFam]} set for ${needy.map((m) => `${m.name} ${coveredSlots(m, topFam)}/10`).join(', ')}${g.why ? ` (${g.why})` : ''}` };
    }
    const best = expPick(eligible, lvAvg);
    return { room: best.room, why: best.why || `${goal()} (power ${P}, avg lv ${lvAvg.toFixed(0)})` };
  }
  let roomSince = 0, lastRoom = null; // 0: the first decision after loading may switch right away
  let lastDecision = null;            // last map decision, for the panel
  async function goToRoom(roomId) {
    if (anyModalOpen()) return false;
    const list = await openMapList();
    if (!list) return false;
    if (!roomId || !list.rooms[roomId]) { await closeMapList(); return false; }
    list.onSelect(roomId);
    await sleep(500); await closeMapList();
    return true;
  }
  // In some window sizes the list replaces the hunting page instead of opening on top of it, and closeModals() only
  // knows windows. Left open it hides the boss, treasure and map buttons for minutes.
  async function closeMapList() {
    await closeModals();
    const back = phase() === 'playing' && !anyModalOpen() && $('.hunt-column > .town-scroll > button.primary-button');
    if (back) { click(back); await waitFor(() => !back.isConnected, 1000); }
  }
  async function openMapList() {
    // While hunting, the game's own "Change" button opens the list in every layout.
    const ch = $('[data-guia=trocar]'), cb = ch && (ch.matches('button') ? ch : $('button', ch));
    if (visible(cb)) {
      click(cb); const l = await waitFor(() => firstProps('onSelect', (p) => p.rooms), 2000);
      if (l) { roomsLive = l.rooms; partyPower(); return l; }
      await closeModals();
    }
    // Town window: "Hunt" tab then the "Hunt"/"Caçada" entry of its menu opens the map list.
    const tab = btnByText(/^(hunt|caçar)$/i);
    if (!tab) return false;
    click(tab); await sleep(300);
    const sub = $$('button').filter((b) => visible(b) && /^(hunt|caçada)$/i.test(label(b))).pop();
    if (sub && sub !== tab) { click(sub); }
    const list = await waitFor(() => firstProps('onSelect', (p) => p.rooms), 2000);
    if (!list) { await closeModals(); return null; }
    roomsLive = list.rooms;
    return list;
  }
  async function taskMap() {
    const st = S(); const ph = phase();
    const cur = st.progress.roomId;
    if (cur !== lastRoom) { if (lastRoom !== null) roomSince = Date.now(); lastRoom = cur; }
    if (st.progress.torre || (party().torre || {}).coleta || ph === 'boss' ) { status = 'tower / boss fight: map choice paused'; return; } // never interrupt tower/boss runs
    if (userBusy() || anyModalOpen() || inBossRoom()) return;
    if (roomsLive ? powerSeen() === null && due('powerLook', 1800000) : due('harvestRooms', 30000)) { if (await openMapList()) await closeMapList(); }
    noteSetPieces(); noteRoomRate(); goalCheck();
    const d = decideRoom();
    lastDecision = Object.assign({ t: Date.now(), from: cur }, d);
    status = d.room === cur ? `stay on ${roomName(cur)}: ${d.why}` : `${roomName(cur)} → ${roomName(d.room)}: ${d.why}`;
    const inTown = ph === 'town';
    // Current map far below the party (or benched) counts as urgent.
    const curRoom = roomTable().find((r) => r.id === cur);
    const lvAvg = fieldMembers().reduce((a, m) => a + m.level, 0) / fieldMembers().length;
    if (curRoom && curRoom.lv < lvAvg - 10 && d.room !== cur) d.urgent = true;
    const stayedEnough = Date.now() - roomSince > cfg.minStayMin * 60000;
    if (!inTown && (d.room === cur || (!d.urgent && !stayedEnough && !(mem.banned[cur] > Date.now())))) return;
    if (!due('map', 20000)) return;
    log(`map: ${roomName(cur)} → ${roomName(d.room)} (${d.why})`);
    if (!(await goToRoom(d.room))) log(`map: could not open ${roomName(d.room)} from the map list`);
  }

  // ---- mini-bosses and MVPs (decoded) ----
  // A boss room costs nothing; cooldown 60-90 min (mini) or 2-4 h (MVP). Once a boss has been beaten, the
  // queue collects its full loot in ~10 s to half the fight's time while the party keeps hunting. So: beat
  // every safe boss once, weakest first, then collect all of them whenever they are ready.
  let bossRooms = null; // {id: {level, hp, atk, mvp}} taken from the queue window
  const inBossRoom = () => phase() === 'playing' && (!!S().progress.mapaAntigo || /^(mini|mvp)_/.test(S().progress.roomId || '') || !!(bossRooms || {})[S().progress.roomId]); // in town the game still names the last boss room
  function partyDps() { // from the game's own damage meter
    const ok = (v) => v && typeof v === 'object' && 'gasto' in v && 'kills' in v && v.dano;
    const dps = (v) => (v.segundosDeDano > 60 ? Object.values(v.dano).reduce((a, d) => a + (d.total || 0), 0) / v.segundosDeDano : mem.dps || 0);
    for (const f of fibers()) {
      const p = f.memoizedProps;
      if (p && typeof p === 'object') for (const v of Object.values(p)) { if (ok(v)) return dps(v); if (v && ok(v.current)) return dps(v.current); }
      for (let h = f.memoizedState, n = 0; h && typeof h === 'object' && n < 500; h = h.next, n++) { const v = h.memoizedState; if (ok(v)) return dps(v); if (v && ok(v.current)) return dps(v.current); }
    }
    return mem.dps || 0;
  }
  // DEF of a member from the worn pieces: base x rarity, +1 per refine, DEF affix. Set bonuses and cards are left
  // out, so it reads a little low and a hit reads a little high. Soft DEF the same way: level and spent VIT only.
  const DEF_RARITY = { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 2 };
  function bossHit(b, m) { // the larger of one plain hit after this member's DEF and the boss's magic (DEF does not stop it)
    const D = data(); let def = 0;
    for (const id of Object.values(m.equipped || {})) {
      const e = D && (m.equipmentInventory || []).find((x) => x.instanceId === id), it = e && D.items[e.itemId];
      if (it && it.armorDef) def += (it.armorDef * (DEF_RARITY[e.rarity] || 1) + (e.refineLevel || 0)) * (1 + (e.affixes || []).reduce((a, x) => a + (x.kind === 'armor_def_percent' ? x.value : 0), 0) / 100);
    }
    const soft = Math.floor(((m.level || 1) + ((m.allocatedStatPoints || {}).vit || 0)) / 2);
    if (b.pierce) return Math.max(1, b.atk, b.matk || 0); // Critical Slash and the like ignore DEF: nearly every Lv 99 MVP has one
    return Math.max(1, Math.floor(b.atk * (4000 + def) / (4000 + def * 10)) - soft, b.matk || 0);
  }
  // Collecting takes half as long as the last win did, and the game times a win by the clock: one won while the computer slept is
  // stored as hours, and its collection then blocks the whole queue that long (seen live: 3.5 h). Such a boss is fought again instead.
  const SLOW_COLLECT = 600;
  const slowCollect = (id) => ((party().vitoriasNosChefes || {})[id] || 0) / 2 > SLOW_COLLECT;
  const QUICK_RISK = 0.35;
  // With 90+ beaten bosses one is ready at nearly every check, so a new fight would wait forever (seen live, 12-28). Under a minute it goes first.
  const fightFirst = (b) => !!b.fight && !b.fight.trial && b.fight.secs <= 60;
  function bossPlan() {
    const p = party(); const out = { collect: [], fight: null, next: 0 };
    if (!bossRooms || !(p.abertos || []).includes('miniboss')) return out;
    const t = Date.now() / 1000, top = Math.max(...p.members.map((m) => m.level)), cd = p.mvpCooldowns || {}, won = p.vitoriasNosChefes || {};
    const tank = fieldMembers().reduce((a, m) => ((m.maxHp || 0) > (a.maxHp || 0) ? m : a), {}); const dps = mem.dps || 0; const healer = hasHealer(fieldMembers());
    const fee = 500 * fieldMembers().reduce((a, m) => a + (m.level || 1), 0), cands = [], trials = [];
    const trial = cfg.features.rebirth && p.members.some((m) => onTrial(m) && !trialDone(m));
    for (const [id, b] of Object.entries(bossRooms)) {
      if (Math.min(MAX_BASE, b.level - 3) > top || (b.mvp && !(p.abertos || []).includes('mvp'))) continue;
      const wait = (cd[id] || 0) - t, forTrial = trial && b.mvp && b.level >= TRIAL_LV, beaten = won[id] !== undefined;
      const again = beaten && wait <= 0 && slowCollect(id);
      if (beaten && wait <= 0 && !again) { out.collect.push(id); continue; } // collecting counts for the trial too
      if (beaten && !again) { out.next = out.next ? Math.min(out.next, wait) : wait; if (!forTrial) continue; }
      const lost = (mem.bossLost || {})[id];
      if (lost && !(lost.power && partyPower() >= lost.power * 1.12) && !(top >= lost.top + 3) && !(forTrial && Date.now() - (lost.t || 0) > TRIAL_AGAIN)) continue;
      if (wait > 0 && !forTrial) continue;
      // Measured on the real page (docs/notes/F2-boss-rule.md), hit as a share of the biggest HP bar: up to 8% nobody died;
      // 10-20% was won 6 of 8 times, mostly with one death (1% of a level). One win means its loot every few hours without a
      // fight, a loss costs about 8 min, so those get one try an hour once no safe boss is left. Without a healer: half.
      // A full wipe also takes 500 zeny per level of the whole party: harder ones wait until that is under a fifth of the zeny.
      const hit = bossHit(b, tank), risk = hit / (tank.maxHp || 1) * (healer ? 1 : 2);
      // A capped party that ends the fight within a minute may take more: Hydrolancer (32%) was won 14 of 14 times, no deaths.
      const quick = top >= MAX_BASE && b.hp / dps <= 60;
      // The trial's own MVP may be harder, but never when a full wipe costs over a fifth of the zeny. A cooling one
      // is fought "for the trial only" (no loot, no cooldown).
      if (!dps || b.hp / dps > 480 || risk > (forTrial ? TRIAL_RISK : quick ? QUICK_RISK : 0.21)) continue;
      if (forTrial ? p.zeny < fee * 5 || (!beaten && risk > 0.08 && Date.now() - (mem.bossTryAt || 0) < 3600e3) : risk > 0.08 && (Date.now() - (mem.bossTryAt || 0) < 3600e3 || p.zeny < fee * 5)) continue;
      const c = { id, secs: Math.round(b.hp / dps), danger: hit * b.hp, risky: risk > 0.08 && (!beaten || again), ...(again ? { again } : {}) };
      if (forTrial) trials.push({ ...c, trial: true, quiet: wait > 0, beaten }); else cands.push(c);
    }
    out.fight = cands.sort((a, b) => a.risky - b.risky || a.danger - b.danger)[0] || null;
    if (trial) {
      const counts = (id) => bossRooms[id].mvp && bossRooms[id].level >= TRIAL_LV;
      out.collect.sort((a, b) => counts(b) - counts(a)); // the queue takes five: the trial's go first
      if (!out.collect.some(counts) && trials.length) out.fight = trials.sort((a, b) => b.beaten - a.beaten || a.danger - b.danger)[0]; // easiest first
    }
    return out;
  }
  // Narrow windows drop the menus and show plain "Change / Treasures / Queue" buttons beside the map instead.
  const roomAction = (re) => $$('button.room-action').find((b) => visible(b) && re.test(label(b)));
  async function openBossQueue() {
    let q = $('[data-guia=botao-fila]') || roomAction(/^(queue|fila)$/i);
    if (!q) {
      const g = $('[data-guia=menu-chefes]'); const m = (g && (g.matches('button') ? g : g.querySelector('button'))) || $$('button').find((b) => visible(b) && !b.closest('#nva-panel') && /mini-?\s?(boss|chefe).*mvp/i.test((b.title || '') + (b.getAttribute('aria-label') || ''))); if (!m) return null;
      m.click(); q = await waitFor(() => $('[data-guia=botao-fila]'), 1200); if (!q) return null;
    }
    q.click(); return waitFor(() => firstProps('onCacar', (p) => p.mvpRooms && p.monstros), 1500);
  }
  async function bossSettled() { // the last fight ended: note a loss so it is not repeated at the same strength, go back to hunting
    const f = mem.bossFight; if (!f || inBossRoom() || party().filaDeChefes) return;
    if (Date.now() - f.t < 8000) return; // still travelling there
    delete mem.bossFight; const won = f.mid ? ((party().mobKills || {})[f.mid] || 0) > f.k : (party().vitoriasNosChefes || {})[f.id] !== undefined; const name = (bossRooms && bossRooms[f.id] || {}).name || f.id;
    if (won) { if (mem.bossLost) delete mem.bossLost[f.id]; log(`boss: beat ${name} in ${Math.round((Date.now() - f.t) / 1000)} s. From now on its loot is collected without a fight`); }
    else { const top = Math.max(...party().members.map((m) => m.level)); (mem.bossLost = mem.bossLost || {})[f.id] = { power: partyPower(), top, t: Date.now() }; log(`boss: lost to ${name}; next try at ${partyPower() ? Math.ceil(partyPower() * 1.12) + ' power or ' : ''}top level ${top + 3}`); }
    saveMem();
    if (f.from && phase() === 'town' && !cfg.features.map && !(await goToRoom(f.from))) log('boss: could not go back to the hunting map'); // the map task does this when it is on
  }
  // The game itself gives up only when a fight would take over an hour. After 10 min (the longest win measured took
  // under 5) the script stops its own fight and goes back to hunting; bossSettled then notes it as lost.
  // Warp Portal stands the whole party up once after a full wipe, at 10-40% HP, with the wipe already paid (500 zeny per
  // level). The second wipe costs the same again (seen live), so unless the boss is nearly down the party leaves.
  async function bossTooLong() {
    const g = S().progress, boss = (g.activeMonsters || []).find((q) => q.isBoss), wiped = !!g.warpPortalUsado && !!boss && !(boss.currentHp <= 0.25 * g.hpCheioDoChefe);
    const f = mem.bossFight; if (!f || !f.from || (Date.now() - f.t < 600000 && !wiped) || userBusy() || g.mapaAntigo || g.torre || g.roomId !== f.id || !due('bossLeave', wiped ? 3000 : 30000)) return;
    log(wiped ? 'boss: full wipe, leaving before a second one' : 'boss: over 10 min without a win, back to hunting');
    if (party().filaDeChefes) { const q = await openBossQueue(); if (q) { q.onParar(); await sleep(300); } await closeModals(); }
    if (!(await goToRoom(f.from))) log('boss: could not leave the room, trying again');
  }
  // Boss rooms and the Tower can run at 1x, 2x or 3x; one button cycles through them and the game remembers it.
  // Set to 3x once: a speed the player picks afterwards stays.
  async function fightSpeed() {
    if (mem.speedSet || userBusy()) return;
    for (let i = 0; i < 2 && (party().velocidadeDaLuta || 1) < 3; i++) { const h = firstProps('onVelocidade'); if (!h) return; h.onVelocidade(); await sleep(150); }
    if ((party().velocidadeDaLuta || 1) === 3) { mem.speedSet = 1; saveMem(); log('boss: fights now run at 3x speed'); }
  }
  async function taskBosses() {
    await bossSettled();
    const p = party();
    if (anyModalOpen() || userBusy() || phase() !== 'playing' || inBossRoom() || S().progress.torre || !(p.abertos || []).includes('miniboss')) return;
    if (p.filaDeChefes && mem.bossFight && !p.filaDeChefes.coleta && Date.now() - mem.bossFight.t > 15000 && due('bossStop', 20000)) {
      const q = await openBossQueue(); // the party left the room mid-fight: clear the stuck queue, not a loss
      if (q) { q.onParar(); await sleep(300); delete mem.bossFight; saveMem(); log('boss: the fight was interrupted; the queue is cleared'); }
      await closeModals(); return;
    }
    const col = (p.filaDeChefes || {}).coleta;
    if (col && !(p.filaRepetindo || []).length && slowCollect(col.salaId) && col.fimMs - Date.now() > SLOW_COLLECT * 1000 && due('bossStop', 20000)) {
      const q = await openBossQueue(); if (q) { q.onParar(); await sleep(300); log(`boss: stopped a collection that had ${Math.round((col.fimMs - Date.now()) / 60000)} min left and held up the queue`); }
      await closeModals(); return;
    }
    if (p.filaDeChefes || (p.filaRepetindo || []).length) return; // a queue is running, or the player repeats one
    const dps = partyDps(); if (dps) mem.dps = dps;
    // Dailies pay more than a first boss win and end at the daily reset: new fights wait for them.
    const busy = () => cfg.features.quests && cfg.features.map && !!dailyPick(mapContext().eligible);
    if (bossRooms) { const b = bossPlan(); if (!b.collect.length && (!b.fight || (busy() && !b.fight.trial))) return; }
    if (!due('bosses', 60000)) return;
    const h = await openBossQueue();
    if (!h) { if (due('bossNoWindow', 600000)) log('boss: the queue window did not open'); await closeModals(); return; }
    bossRooms = {};
    for (const [id, q] of Object.entries(h.mvpRooms)) { const m = h.monstros[q.mvpMonsterId]; if (m && !q.soDaTorre) bossRooms[id] = { mid: q.mvpMonsterId, name: m.name || id, level: m.level || 1, hp: m.hp, atk: m.atk, matk: m.matk, mvp: !!m.isMvp, pierce: (m.skills || []).some((k) => k.ignoraDefesa && !k.magica && k.tipo === 'golpe') }; }
    const b = bossPlan();
    if (b.collect.length && !(fightFirst(b) && !busy())) { b.collect.splice(5); /* the queue holds 5 */ h.onCacar(b.collect, false); log(`boss: collecting ${b.collect.map((id) => bossRooms[id].name).join(', ')} while hunting`); }
    else if (b.fight && (b.fight.trial || !busy()) && cfg.features.skills && fieldMembers().some(bossProfileDiff) && due('bossProf', 600000)) { await bossProfiles(fieldMembers()); delete lastRun.bosses; return; } // then the fight
    else if (b.fight && (b.fight.trial || !busy())) {
      const f = b.fight, mid = f.trial || f.again ? bossRooms[f.id].mid : undefined, collects = party().modoDaFila !== 'lutar';
      if (f.quiet && !h.onLutarPelaProva) return void (await closeModals());
      if (f.again && collects && !h.onModoDaFila) return void (await closeModals());
      mem.bossFight = { id: f.id, t: Date.now(), from: S().progress.roomId, ...(mid ? { mid, k: (party().mobKills || {})[mid] || 0 } : {}) };
      if (f.risky) mem.bossTryAt = Date.now(); saveMem();
      if (f.quiet) h.onLutarPelaProva(f.id);
      else { // the queue collects beaten bosses unless its own "fight" switch is on; it looks at the switch only while starting
        const swap = f.again && collects; if (swap) h.onModoDaFila(true);
        try { h.onCacar([f.id], false); } finally { if (swap) h.onModoDaFila(false); }
      }
      log(`${f.trial ? 'rebirth: trial fight, ' : f.again ? 'boss: rematch for a shorter collection, ' : 'boss: fighting '}${bossRooms[f.id].name} (about ${f.secs} s${f.quiet ? ', for the trial only: no loot, no cooldown' : ''}${f.risky ? ', a harder one: one try' : ''})`);
    }
    await sleep(300);
    if (anyModalOpen() && !inBossRoom()) await closeModals();
  }

  // ---- Arena (decoded) ----
  // Up to 3 members from Lv 60, 5 fights a day, 1 MVP coin and 20k zeny per win. A loss costs half the points a win
  // would have cost. Three opponents are offered, redrawing them is free, and bots fight at 55-70% strength. In the
  // game's own simulator every team of three beat the bots 10 of 10; Crusader + Wizard + Knight or Hunter also won
  // 4 of 4 against mixed player teams. Only the game's own buttons are pressed: it works out and reports each result.
  const ARENA_ORDER = ['crusader', 'wizard', 'knight', 'hunter', 'priest'];
  const arenaDay = () => new Date().toISOString().slice(0, 10);
  // A Professor at 99 takes the Knight's seat: 12 of 12 wins in the game's simulator against 7 of 12 (P15).
  function arenaPick(prof) {
    const p = party(), rank = (m) => { const i = ARENA_ORDER.indexOf(m.jobId); return !isSecond(m.jobId) ? 9 : prof && m.jobId === 'sage' && m.renascido && m.level >= MAX_BASE ? 1.5 : i < 0 ? 5 : i; }, seen = new Set();
    const l = p.members.filter((m) => m.level >= 60 && m.jobId !== 'novice').sort((a, b) => rank(a) - rank(b) || b.level - a.level || !!b.renascido - !!a.renascido);
    const first = l.filter((m) => !seen.has(m.jobId) && seen.add(m.jobId));
    return [...first, ...l.filter((m) => !first.includes(m))].slice(0, 3).map((m) => m.id);
  }
  function arenaTeam() {
    const p = party(), own = (p.timeDaArena || []).filter((id) => p.members.some((m) => m.id === id && m.level >= 60));
    // Any other team is the player's choice. The script's memory can be lost: its former pick counts as its own.
    if (own.length && own.length === p.timeDaArena.length && ![mem.arenaTeam, String(arenaPick(false))].includes(String(p.timeDaArena))) return own;
    return arenaPick(true);
  }
  function arenaReady() {
    return (party().abertos || []).includes('mvp') && mem.arenaDone !== arenaDay() && !(mem.arenaNo > Date.now()) && arenaTeam().length === 3;
  }
  function arenaView() {
    const box = $('.arena'); if (!box) return null;
    const last = $$('.arena-eu span', box).map((e) => /^\D*(\d+)\s*\/\s*(\d+)\D*$/.exec(e.textContent)).filter(Boolean).pop(); // the rank line ("40/100 to Silver") comes before it
    const foes = $$('.arena-adversario', box).map((e) => ({ bot: !!$('.arena-bot', e), points: +((/(\d+)\D*$/.exec(($('.inventory-price', e) || { textContent: '' }).textContent) || [])[1] || 9999), btn: $('button', e) }));
    const bar = $$('.arena-bloco-titulo', box), note = $('.album-aviso', box);
    return { used: last ? +last[1] : null, max: last ? +last[2] : 5, foes, save: bar[0] && $('button', bar[0]), redraw: bar[1] && $('button', bar[1]), note: note && note.style.visibility !== 'hidden' ? note.textContent.trim() : '' };
  }
  // Wide window: the menu beside the map (Hunt, Bosses, Tower, Town). Game 1.2.1 took the MVP shop out of it, so the boss queue names it.
  const placesMenu = () => firstProps('onAbrir', (q) => typeof q.onFila === 'function');
  // Narrow window: go to town and press one of its tabs. Seen live: one press of "Leave" can be ignored, and the tabs are
  // hidden (but work) while the bar at the bottom shows party, inventory or earnings.
  async function townTab(re) {
    const tab = () => $$('button.cidade-aba').find((q) => re.test(label(q)));
    for (let i = 0; i < 3 && !tab(); i++) { click($('[data-guia=cidade]')); await waitFor(tab, 2500); }
    return click(tab());
  }
  async function taskArena() {
    const p = party();
    if (!arenaReady() || anyModalOpen() || userBusy() || inBossRoom() || S().progress.torre || S().progress.mapaAntigo || p.filaDeChefes || mem.bossFight || !due('arena', 60000)) return;
    const later = (why, h = 1) => { mem.arenaNo = Date.now() + h * 3600e3; saveMem(); log(`arena: ${why}; next try in ${h} h`); };
    const nav = placesMenu(), from = S().progress.roomId;
    const home = async () => { await closeModals(); if (!cfg.features.map && phase() === 'town') await goToRoom(from); }; // the map task does this when it is on
    if (nav) nav.onAbrir('arena'); // the party waits in town meanwhile
    else { // narrow window: the Arena is a tab in town
      if (!(await townTab(/^arena$/i))) { later('its menu was not found'); await home(); return; }
    }
    const h = await waitFor(() => firstProps('onEscolherTime'), 3000); if (!h) { later('the window did not open'); await home(); return; }
    const team = arenaTeam();
    if (String(p.timeDaArena || []) !== String(team)) {
      h.onEscolherTime(team); mem.arenaTeam = String(team); saveMem(); await sleep(400);
      const v = arenaView(); if (v && v.save) { click(v.save); await sleep(1500); } // the saved copy is what others fight against
    }
    const loaded = () => { const v = arenaView(); return v && v.used !== null && (v.used >= v.max || (v.foes.length && v.foes.some((f) => f.btn && !f.btn.disabled))) ? v : null; };
    let v = await waitFor(loaded, 20000);
    if (!v) { const n = (arenaView() || {}).note; later(n ? `no fights (${n})` : 'no opponents shown (it needs a signed-in game account)', 6); await home(); return; }
    let won = 0, lost = 0, stuck = false; const z0 = p.zeny;
    while (v && v.used < v.max && won + lost < 5) {
      for (let i = 0; i < 4 && !v.foes.some((f) => f.bot) && v.redraw; i++) { if (!click(v.redraw)) break; await sleep(2000); v = (await waitFor(loaded, 10000)) || v; }
      const foe = v.foes.filter((f) => f.btn && !f.btn.disabled).sort((a, b) => b.bot - a.bot || a.points - b.points)[0]; if (!foe) break;
      const used = v.used, c0 = bagCount('mvp_coin');
      click(foe.btn);
      v = await waitFor(() => { const q = loaded(); return q && q.used > used ? q : null; }, 90000);
      if (!v) { stuck = true; break; }
      if (bagCount('mvp_coin') > c0) won++; else lost++;
      await sleep(1000);
    }
    const n = (arenaView() || {}).note;
    if (won + lost) log(`arena: ${won} won, ${lost} lost: +${won} MVP coin${won === 1 ? '' : 's'}, +${fmtN(Math.max(0, party().zeny - z0))} z`);
    if (v && v.used >= v.max) { mem.arenaDone = arenaDay(); saveMem(); } else later(stuck ? `a fight did not finish${n ? ` (${n})` : ''}` : 'fights are left over');
    await home();
  }

  // ---- Treasure Maps (decoded) ----
  // Champions drop them (10%, 50 at most). A run: 120-150 monsters, then a boss, then a chest: a jewel (2-4k
  // zeny), 3-8 armor fragments, maybe a recipe book or another map. Zeny is about the same as hunting, exp a
  // little lower, so the fragments are the reason to go. "Boss" maps give two chests for ~30 s more.
  const TREASURE_LV = { mapa_prontera: 40, mapa_byalan: 50, mapa_piramide: 58, mapa_sograt: 63, mapa_colmeia: 68, mapa_glastheim: 78 };
  function treasurePlan() {
    const all = party().mapasAntigos || [], out = { have: all.length, run: null, why: '' }; if (!all.length) return out;
    const f = fieldMembers(), avg = f.reduce((a, m) => a + m.level, 0) / f.length;
    const ok = all.filter((m) => !m.travado && (TREASURE_LV[m.salaId] || 99) <= avg + 8);
    const score = (m) => (m.regras.includes('chefe') ? 4 : 0) - (m.regras.includes('furiosos') ? 1 : 0) - (m.regras.includes('resistentes') ? 1 : 0) - (m.regras.includes('bando') ? 1 : 0) - (m.regras.includes('maldicao') ? 0.5 : 0);
    const best = ok.sort((a, b) => score(b) - score(a))[0]; if (!best || (mem.treasureNo || 0) > Date.now()) return out;
    const lack = forgeOpen() && roomsLive ? forgePlan().craft.find((x) => !x.weapon && shards(false) < x.n) : null;
    const daily = ((party().diarias || {}).lista || []).some((o) => o.tipo === 'tesouro' && !o.entregue);
    out.why = daily ? 'daily quest' : all.length >= 45 ? `${all.length} of 50 maps held` : lack ? `armor fragments for ${(data().items[lack.id] || {}).name || lack.id} (${shards(false)} of ${lack.n})` : '';
    if (out.why) out.run = best;
    return out;
  }
  function treasureSettled() { // a won run always brings fragments
    const t = mem.treasure; if (!t || (phase() === 'playing' && S().progress.mapaAntigo) || Date.now() - t.t < 8000) return;
    delete mem.treasure; const got = shards(false) - t.shards;
    if (got > 0) { mem.treasureLost = 0; log(`treasure: map done in ${Math.round((Date.now() - t.t) / 1000)} s, +${got} armor fragments`); }
    else { mem.treasureLost = (mem.treasureLost || 0) + 1; if (mem.treasureLost >= 2) { mem.treasureNo = Date.now() + 12 * 3600e3; mem.treasureLost = 0; } log('treasure: no chest this time' + (mem.treasureNo > Date.now() ? '; pausing Treasure Maps for 12 h' : '')); }
    saveMem();
  }
  async function taskTreasure() {
    treasureSettled();
    if (anyModalOpen() || userBusy() || !data() || phase() !== 'playing' || S().progress.torre || party().filaDeChefes || !lastDecision || modeTesting()) return;
    const full = (party().mapasAntigos || []).length >= 45; // at 50 new maps are lost
    if (!(full ? /^(exp|zeny|gear|loot|catch-up|bestiary)/ : /^(exp|zeny|gear|loot)/).test(lastDecision.why)) return;
    const t = treasurePlan(); if (!t.run) return;
    // A run often drops the next map, so a full pile would never end: one run per 15 min, more only when zeny is short.
    if (/maps held/.test(t.why) && cash().mode !== 'low' && Date.now() - (mem.treasureAt || 0) < 15 * 60000) return;
    if (!due('treasure', 60000)) return;
    let h = firstProps('onExplorar', (p) => p.party);
    if (!h) {
      const g = $('[data-guia=aba-mapas]'); if (g) { click(g.matches('button') ? g : g.querySelector('button') || g); await sleep(300); }
      const b = roomAction(/^(treasures?|tesouros?)$/i) || $$('button').filter((x) => visible(x) && /^(treasures?|treasure maps?|tesouros)$/i.test(label(x))).pop(); if (!b) { log('treasure: the menu entry was not found'); await closeModals(); return; }
      click(b); h = await waitFor(() => firstProps('onExplorar', (p) => p.party), 1500); if (!h) { await closeModals(); return; }
    }
    mem.treasure = { t: Date.now(), shards: shards(false) }; mem.treasureAt = Date.now(); saveMem();
    log(`treasure: running a ${t.run.salaId.replace('mapa_', '')} map (${t.why})`);
    h.onExplorar(t.run.uid); await sleep(500); await closeModals();
  }

  // ---- Tower (decoded, measured on a save copy: docs/notes/P3-tower.md) ----
  // A run takes 1 of 2 charges (one per 12 h). "Climb" pays the floors up to 10 below the record without fighting
  // and plays the rest live; "Collect" pays the whole record. The climbers leave the hunt for the run. A wipe costs
  // exp and zeny; leaving by the town button costs nothing and keeps what was paid and the record.
  const TOWER_LV = 70, TOWER_GAIN = 6 /* levels; relics counted half, gear in gearPower: a climb costs about 10 min of hunting */, TOWER_ORDER = ['priest', 'crusader', 'wizard', 'knight', 'hunter']; // measured: with the Crusader record 34, with a Hunter 29
  // The Tower and relics open by level (70), not through party.abertos.
  const towerOpen = () => { const p = party(); return Math.max(p.nivelMaisAlto || 0, ...p.members.map((m) => m.level)) >= TOWER_LV; };
  function towerCharges(t = party().torre || {}, now = Date.now()) {
    const c = t.cargas; if (!c || c.n >= 2) return c ? c.n : 2;
    return Math.min(2, c.n + Math.floor(Math.max(0, now - c.desde) / 43200000));
  }
  // MVP coins buy a charge when none is left: 10 for the first of the day (the player's own calendar day), 20 for the second. Only while the
  // Tower coins still have a relic to go into, and 100 coins stay for enchants, affixes and back costumes.
  const CHARGE_PRICE = [10, 20], COIN_KEEP = 100;
  function chargePrice(t = party().torre || {}, d = new Date()) {
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, x = t.reaberturas;
    const price = CHARGE_PRICE[x && x.dia === day ? x.vezes : 0];
    return price && towerCharges(t) < 1 && !t.pausada && cfg.features.relics && bagCount('mvp_coin') - price >= COIN_KEEP && relicNext() ? price : 0;
  }
  // Up to three second classes from Lv 70, each class once: healer, tank, then damage.
  function towerTeam() {
    const p = party(), rank = (m) => { const i = TOWER_ORDER.indexOf(m.jobId); return i < 0 ? 9 : i; }, seen = new Set();
    return p.members.filter((m) => m.level >= TOWER_LV && isSecond(m.jobId)).sort((a, b) => rank(a) - rank(b) || b.level - a.level)
      .filter((m) => !seen.has(m.jobId) && seen.add(m.jobId)).slice(0, Math.max(1, Math.min(3, p.slots))).map((m) => m.id);
  }
  const relicCount = (m) => Object.values(m.reliquias || {}).reduce((a, r) => a + 1 + (r.especial ? 4 : 0) + (r.refino || 0) * 0.2, 0);
  // Worn set pieces in the same points: a weapon counts 2 per rarity and 3 per family, any other piece a tenth of that.
  const gearPower = (m) => Object.keys(m.equipped || {}).reduce((a, s) => { const e = wornIn(m, s), x = e && setOf(e.itemId); return a + (x ? (2 * RARITIES.indexOf(e.rarity) + 3 * x.fam) * (s === 'weapon' ? 1 : 0.1) : 0); }, 0);
  // How much stronger the climbers are than at the last climb: levels, relics and gear.
  const towerStrength = (ids) => Math.round(party().members.filter((m) => ids.includes(m.id)).reduce((a, m) => a + m.level + relicCount(m) / 2 + gearPower(m), 0));
  // What a charge would be spent on now: { mode: 'subir' | 'coletar', ids } or { mode: null, why }.
  function towerPlan() {
    const p = party(), t = p.torre || {}, rec = t.recorde || 0, ids = towerTeam(), no = (why) => ({ mode: null, why, ids });
    if (!towerOpen()) return no('locked until a character reaches Lv 70');
    if (t.coleta) return no('the Tower is calculating');
    const buy = chargePrice(t); if (towerCharges(t) < 1 && !buy) return no('no charge');
    const sig = towerStrength(ids), last = mem.tower || {};
    const can = ids.length >= Math.min(3, p.slots) && p.zeny - ids.reduce((a, id) => a + p.members.find((m) => m.id === id).level * 500, 0) >= zenyKeep();
    if (can && (!rec || !last.sig || sig >= last.sig + TOWER_GAIN)) return { mode: 'subir', ids, sig, buy, why: !rec ? 'first record' : last.sig ? `stronger than at the last climb, record ${rec}` : `not climbed by the script yet, record ${rec}` };
    if (rec >= 1) return { mode: 'coletar', ids, sig, buy, why: `collect record ${rec}` };
    return no(ids.length < Math.min(3, p.slots) ? 'fewer than three classes at Lv 70' : 'zeny too close to the reserve for a first climb');
  }
  const towerRunning = () => !!S().progress.torre;
  const towerCalculating = () => !!(party().torre || {}).coleta;
  // While the climbers are up nothing else touches the game. Measured: a boss floor wiped the team twice (-213k zeny,
  // 11 deaths), so leave when only one is standing; paid floors and the record are kept. Checked every second.
  let towerLeaving = 0;
  function towerWatch() {
    const run = (mem.tower || {}).run;
    if (!cfg.enabled || !cfg.features.tower || !run || !S() || !towerRunning()) return;
    run.floor = Math.max(run.floor || 0, S().progress.torre.andar || 0);
    const team = party().members.filter((m) => run.ids.includes(m.id)), up = team.filter((m) => m.alive).length;
    const spent = (S().progress.torre.folhasUsadas || 0) >= 3 || !bagCount('leaf_of_yggdrasil'); // nobody gets up any more
    if (team.length < 2 || (up > 1 && !(up < team.length && spent)) || Date.now() - towerLeaving < 3000) return;
    const h = firstProps('onReturnToTown'); if (!h) return;
    towerLeaving = Date.now(); run.left = true; saveMem(); h.onReturnToTown(); log(`tower: left on floor ${run.floor} with ${up} climber${up === 1 ? '' : 's'} standing`);
  }
  // The run is over: one line in the log.
  function towerSettled() {
    const run = (mem.tower || {}).run; if (!run || towerRunning() || towerCalculating() || Date.now() - run.t < 8000) return;
    const t = party().torre || {}; if (t.pausada) return;
    delete mem.tower.run; saveMem();
    log(`tower: ${run.mode === 'subir' ? 'climb' : 'collect'} done, record ${run.rec} -> ${t.recorde || 0}, +${fmtN(Math.max(0, bagCount('moeda_da_torre') - run.coins))} coins, ${Math.round((Date.now() - run.t) / 1000)} s`);
    samples.length = 0; mapSeen.t = Date.now(); // Tower time is not hunting: the rate window starts over
  }
  async function openTower() {
    const h = () => firstProps('onSubir', (q) => typeof q.onComprarFolha === 'function'); if (h()) return h();
    const nav = placesMenu();
    if (nav) nav.onAbrir('torre');
    else { // narrow window: a tab in town
      if (!(await townTab(/^(tower|torre)$/i))) return null;
    }
    return waitFor(h, 3000);
  }
  async function taskTower() {
    const p = party(), t = p.torre || {};
    if (anyModalOpen() || userBusy() || !['town', 'playing'].includes(phase()) || inBossRoom() || S().progress.mapaAntigo || p.filaDeChefes || (p.filaRepetindo || []).length || mem.bossFight || (cfg.features.huntMode && modeTesting())) return;
    if (t.pausada) { // a run cut short by a reload: resume our own, leave the player's alone
      if (!(mem.tower || {}).run || !due('tower', 60000)) return;
      const h = await openTower(); if (h && h.onRetomar) { h.onRetomar(); log('tower: resumed the paused run'); await sleep(500); }
      return;
    }
    const plan = towerPlan(); if (!plan.mode || (mem.towerNo || 0) > Date.now() || !due('tower', 60000)) return;
    const from = S().progress.roomId;
    const later = async (why, min = 60) => { mem.towerNo = Date.now() + min * 60000; saveMem(); log(`tower: ${why}; next try in ${min} min`); await closeModals(); if (!cfg.features.map && phase() === 'town') await goToRoom(from); };
    let h = await openTower(); if (!h) return later('its window did not open', 10);
    if (plan.buy) {
      const c0 = bagCount('mvp_coin'); if (h.onComprarCarga) h.onComprarCarga();
      if (!(await waitFor(() => towerCharges() >= 1, 2000))) return later('no charge could be bought');
      log(`tower: bought a charge for ${c0 - bagCount('mvp_coin')} MVP coins (${fmtN(bagCount('mvp_coin'))} left)`); h = (await openTower()) || h;
    }
    for (let i = 0; i < 3 && plan.mode === 'subir' && bagCount('leaf_of_yggdrasil') < 3 && bagCount('moeda_da_torre') >= 3 && h.onComprarFolha; i++) { h.onComprarFolha(); await sleep(250); h = (await openTower()) || h; }
    const before = towerCharges(), run = { t: Date.now(), mode: plan.mode, ids: plan.ids, rec: (party().torre || {}).recorde || 0, coins: bagCount('moeda_da_torre') };
    mem.tower = Object.assign(mem.tower || {}, { run }, plan.mode === 'subir' ? { sig: plan.sig } : {}); saveMem();
    if (plan.mode === 'subir') h.onSubir(plan.ids); else h.onColetar();
    if (!(await waitFor(() => towerRunning() || towerCalculating() || towerCharges() < before, 3000))) { delete mem.tower.run; return later('the game refused'); }
    const names = plan.ids.map((id) => party().members.find((m) => m.id === id).name).join(', ');
    log(plan.mode === 'subir' ? `tower: climbing with ${names} (${plan.why})` : `tower: ${plan.why}`);
  }

  // ---- relics (decoded) ----
  // Six pieces per character, bought with Tower coins: a status line (30), from record 50 the class line on armor,
  // shield and shoes (120), from record 80 the skill line on weapon and accessories (300), refine 3 x next level.
  const RELIC_SLOTS = ['arma', 'armadura', 'escudo', 'sapatos', 'brinco', 'colar'], RELIC_CLASS = ['armadura', 'escudo', 'sapatos'], RELIC_SKILL = ['arma', 'brinco', 'colar'];
  const RELIC_SETS = { knight_alt: 'brandish', knight_b: 'bowling', lord_knight: 'frenesi', crusader_alt: 'holycross', crusader_b: 'grandcross', paladin: 'martirio', wizard_alt: 'jupitel', wizard_b: 'stormgust', high_wizard: 'gravitation',
    hunter_alt: 'blitz', hunter_b: 'strafing', sniper: 'falcon', priest_alt: 'magnus', priest_b: 'fullsuporte', high_priest: 'mana', sage_alt: 'bolts', professor: 'bolts', sage_b: 'hindsight',
    bard_alt: 'melodia', bard_b: 'dissonancia', clown: 'apoio', alchemist_alt: 'bomba', alchemist_b: 'acido', creator: 'demonstracao', super_novice_golpe: 'sn_golpe', super_novice_magia: 'sn_magia', super_novice_suporte: 'sn_suporte' };
  const relicStatus = (m) => (m.jobId === 'priest' ? 'cura' : ['wizard', 'sage'].includes(m.jobId) || m.buildId === 'super_novice_magia' ? 'matq' : 'atq');
  const relicSet = (m) => RELIC_SETS[m.buildId] || RELIC_SETS[(planOfPeek(m) || cfg.plan.find((s) => s.second === m.jobId) || {}).b2] /* a custom build: the plan's skill */;
  // The next purchase for the hunting field, best damage per coin first: { id, name, slot, act, arg, cost } or null.
  function relicNext() {
    const p = party(), rec = (p.torre || {}).recorde || 0;
    const rank = (m) => ['wizard', 'sage', 'hunter', 'knight', 'crusader', 'priest', 'super_novice'].indexOf(m.jobId);
    const all = fieldMembers().filter((m) => isSecond(m.jobId) || m.jobId === 'super_novice').sort((a, b) => rank(a) - rank(b)), dealers = all.filter((m) => m.jobId !== 'priest');
    const piece = (m, s) => (m.reliquias || {})[s];
    const make = (m, slot, act, arg, cost) => ({ id: m.id, name: m.name, slot, act, arg, cost });
    const lines = (list) => { for (const m of list) for (const s of RELIC_SLOTS) if (!piece(m, s)) return make(m, s, 'criar', relicStatus(m), 30); };
    const special = (list, slots, price, value, n) => { for (const m of list) { const v = value(m); if (v) for (const s of slots.slice(0, n)) { const q = piece(m, s); if (q && q.especial !== v) return make(m, s, 'especializar', v, price); } } };
    const refine = (list, slots, to) => { for (let lv = 0; lv < to; lv++) for (const m of list) for (const s of slots) { const q = piece(m, s); if (q && (q.refino || 0) === lv && (slots === RELIC_SLOTS || q.especial)) return make(m, s, 'refinar', false, 3 * (lv + 1)); } };
    const cls = (m) => m.jobId, C = rec >= 50, K = rec >= 80;
    return lines(dealers) || (C && special(dealers, RELIC_CLASS, 120, cls, 3)) || (C && refine(dealers, RELIC_CLASS, 3))
      || (K && special(dealers, RELIC_SKILL, 300, relicSet, 2)) || lines(all) || (K && special(dealers, RELIC_SKILL, 300, relicSet, 3))
      || (C && special(all, RELIC_CLASS, 120, cls, 3)) || (C && refine(all, RELIC_CLASS, 7)) || (K && refine(dealers, RELIC_SKILL, 7)) || refine(all, RELIC_SLOTS, 4) || null;
  }
  // Coins kept for the three Leaves of the next climb.
  const relicPurse = () => bagCount('moeda_da_torre') - (cfg.features.tower ? 3 * Math.max(0, 3 - bagCount('leaf_of_yggdrasil')) : 0);
  async function taskRelics() {
    const p = party(); if (anyModalOpen() || userBusy() || !towerOpen() || !due('relics', 60000)) return;
    let x = relicNext(); if (!x || relicPurse() < x.cost) return;
    const prev = p.activeId, bought = {}; let spentCoins = 0;
    for (let i = 0; i < 40 && x && relicPurse() >= x.cost; i++) {
      if (!(await selectMember(x.id))) break;
      const a = await bagActs(() => harvest('acoesDaReliquia')); if (!a) { if (due('relicWindow', 3600000)) log('relics: the game\'s relic buttons are not on screen'); break; }
      const c0 = bagCount('moeda_da_torre'), state = () => JSON.stringify(((party().members.find((m) => m.id === x.id).reliquias) || {})[x.slot] || null), s0 = state();
      if (x.act === 'refinar') a.refinar(x.slot, false); else a[x.act](x.slot, x.arg);
      if (!(await waitFor(() => bagCount('moeda_da_torre') < c0 || state() !== s0, 1500))) { lastRun.relics = Date.now() + 15 * 60000; log(`relics: the game refused ${x.act} on ${x.name}`); break; }
      spentCoins += c0 - bagCount('moeda_da_torre'); (bought[x.name] = bought[x.name] || []).push(`${x.act === 'criar' ? x.arg : x.act === 'refinar' ? 'refine' : x.arg} ${x.slot}`);
      x = relicNext();
    }
    if (prev) await selectMember(prev);
    for (const [n, l] of Object.entries(bought)) log(`relics: ${n}: ${l.join(', ')}`);
    if (spentCoins) log(`relics: ${spentCoins} coins spent, ${bagCount('moeda_da_torre')} left`);
  }

  // --------------------------------------------------------------- loop ----
  let running = false;
  async function tick() {
    if (running || !cfg.enabled) return;
    running = true;
    try {
      if (!S()) { status = 'waiting for game'; return; }
      const ph = phase();
      if (ph !== 'town' && ph !== 'playing') { status = 'phase: ' + ph; if (cfg.features.popups) await taskPopups(); return; }
      const F = cfg.features;
      if (ph === 'playing' && inBossRoom()) { // a boss fight: hands off until it is over
        status = S().progress.mapaAntigo ? 'Treasure Map run: everything else waits' : 'boss fight: everything else waits'; lastAliveCount = null; modeSeg = null; if (F.bosses) { await fightSpeed(); await bossTooLong(); } if (F.popups) await taskPopups(); return;
      }
      trackPotions();
      if (towerRunning() || towerCalculating()) { // the climbers are away, or the game is about to take them: hands off
        status = towerRunning() ? `Tower floor ${S().progress.torre.andar}: everything else waits` : 'Tower is calculating: everything else waits'; doing = 'Tower'; modeSeg = null; lastAliveCount = null; lastExp = {};
        if (F.tower) { await fightSpeed(); towerWatch(); } if (F.popups) await taskPopups(); return;
      }
      trackWipes(); trackMode();
      if (F.tower) towerSettled(); // before anything spends the coins it reports
      doing = 'dialogs and pop-ups'; if (F.popups) await taskPopups();
      doing = 'class change build'; if (F.builds) await taskBuildPopup();
      doing = 'quests'; if (F.quests) await taskQuests();
      doing = 'job changes'; if (F.jobs) await taskJobs();
      doing = 'rebirth'; if (F.rebirth) await taskRebirth();
      doing = 'builds'; if (F.builds) await taskBuilds();
      doing = 'skill settings'; if (F.skills) await taskSkills();
      doing = 'equipment'; if (F.equip) await taskEquip();
      doing = 'selling'; if (F.sell) await taskSell();
      doing = 'collecting'; if (F.collect) await taskCollect();
      doing = 'pets'; if (F.pets) await taskPets();
      doing = 'Bestiary'; if (F.bestiary) await taskBestiary();
      doing = 'party'; await taskParty();
      doing = 'enchants'; if (F.enchant) await taskEnchant();
      doing = 'Codex'; if (F.codex) await taskCodex();
      doing = 'materials'; if (F.materials) await taskMaterials();
      doing = 'bosses'; if (F.bosses) await taskBosses();
      doing = 'Arena'; if (F.arena) await taskArena();
      doing = 'treasure maps'; if (F.treasure) await taskTreasure();
      doing = 'relics'; if (F.relics) await taskRelics();
      if (inBossRoom() || mem.bossFight) { status = 'boss fight: everything else waits'; return; } // the map task would walk right out again
      doing = 'cards'; if (F.cards) await taskCards();
      doing = 'forging'; if (F.forge) await taskForge();
      doing = 'refining'; if (F.refine) await taskRefine();
      doing = 'potions'; if (F.potions) await taskPotions();
      doing = 'talents'; if (F.talents) await taskTalents();
      doing = 'Tower'; if (F.tower) await taskTower();
      if (towerRunning() || towerCalculating()) return;
      doing = 'map choice'; if (F.map) await taskMap();
      doing = userBusy() ? 'paused: you are playing' : 'idle (hunting)';
    } catch (e) {
      log('error: ' + (e && e.message));
      console.error(e);
    } finally { running = false; ui.render(); }
  }

  // ---------------------------------------------------------- estimates ----
  // Exp tables per character (the game picks them by class and rebirth).
  const effJob = (m) => (m.renascido ? REBIRTH[m.jobId] || m.jobId : m.jobId);
  function jobTable(m) {
    const j = effJob(m);
    if (j === 'novice') return JOB_EXP.novice;
    if (j === 'super_novice') return JOB_EXP.super_novice;
    if (j === 'novice_high') return JOB_EXP.novice_high;
    if (FIRST_JOBS.includes(j)) return JOB_EXP.first;
    if (/_high$/.test(j)) return JOB_EXP.first_high;
    if (SECOND_TO_FIRST[j]) return JOB_EXP.second;
    return JOB_EXP.trans;
  }
  const baseTable = (m) => (m.renascido ? EXP_TRANS : EXP_BASE);
  const needBase = (m) => (m.level >= MAX_BASE ? Infinity : baseTable(m)[m.level - 1]);
  const needJob = (m) => (m.jobLevel >= jobTable(m).length ? Infinity : jobTable(m)[m.jobLevel - 1]);
  // Exp still needed to go from (lv, exp) to level `target`.
  function expTo(table, lv, exp, target) { let s = -exp; for (let l = lv; l < target; l++) s += table[l - 1] || 0; return Math.max(0, s); }
  // Exp earned since level 1 of the table (lets rates span level-ups).
  function expSoFar(table, lv, exp) { let s = exp; for (let l = 1; l < lv; l++) s += table[l - 1] || 0; return s; }
  const totalKills = (p) => Object.values(p.mobKills || {}).reduce((a, b) => a + (+b || 0), 0);

  // Samples every 15 s; rates come from the last `rateWindowMin` minutes.
  const samples = [];
  const objHist = {};                       // tracker line -> first sample {t, atual}
  const mapSeen = { room: undefined, t: Date.now(), fromLoad: true };
  function sample() {
    const st = S(); if (!st || !st.party || st.progress.torre) return; // Tower time is not hunting
    const p = st.party; const now = Date.now();
    const ms = {};
    for (const m of p.members) {
      ms[m.id] = { bk: m.renascido ? 'T' : 'N', b: expSoFar(baseTable(m), m.level, m.exp), jk: key(m), j: expSoFar(jobTable(m), m.jobLevel, m.jobExp) };
    }
    samples.push({ t: now, zeny: p.zeny + spent, gain: incomeNow(), pot: potSpent, kills: totalKills(p), m: ms });
    while (samples.length > 2 && now - samples[0].t > 90 * 60000) samples.shift();
    for (const l of trackerLines()) {
      if (l.alvo == null) continue;
      const h = objHist[l.key];
      if (!h || l.atual < h.atual) objHist[l.key] = { t: now, atual: l.atual };
    }
    const cur = st.progress.roomId;
    if (mapSeen.room === undefined) mapSeen.room = cur;
    else if (cur !== mapSeen.room) Object.assign(mapSeen, { room: cur, t: now, fromLoad: false });
  }
  function rates(windowMs = cfg.rateWindowMin * 60000) {
    const now = Date.now();
    const win = samples.filter((s) => now - s.t <= windowMs);
    const last = samples[samples.length - 1];
    const out = { span: 0, zeny: null, kills: null, gain: null, cost: null, m: {} };
    if (!last || !win.length) return out;
    const first = win[0]; out.span = last.t - first.t;
    const hrs = (a) => (last.t - a.t) / 3600e3;
    if (out.span >= 60000) { out.zeny = (last.zeny - first.zeny) / hrs(first); out.kills = (last.kills - first.kills) / hrs(first); out.gain = (last.gain - first.gain) / hrs(first); out.cost = (last.pot - first.pot) / hrs(first); } // the game's own potion counter
    for (const id of Object.keys(last.m)) {
      const L = last.m[id]; const r = { base: null, job: null };
      const fb = win.find((s) => s.m[id] && s.m[id].bk === L.bk);
      const fj = win.find((s) => s.m[id] && s.m[id].jk === L.jk);
      if (fb && last.t - fb.t >= 60000) r.base = (L.b - fb.m[id].b) / hrs(fb);
      if (fj && last.t - fj.t >= 60000) r.job = (L.j - fj.m[id].j) / hrs(fj);
      out.m[id] = r;
    }
    return out;
  }
  // Every line of the quest tracker (trials, requests, dailies) with its counter.
  function trackerLines() {
    const out = []; const seen = new Set();
    for (const f of fibers()) {
      const p = f.memoizedProps;
      if (!p || !Array.isArray(p.linhas)) continue;
      for (const l of p.linhas) {
        if (!l) continue;
        const text = l.texto || l.curto || '';
        const k = text + '|' + (l.alvo == null ? '' : l.alvo);
        if (!text || seen.has(k)) continue; seen.add(k);
        out.push({ key: k, text, atual: typeof l.atual === 'number' ? l.atual : null, alvo: typeof l.alvo === 'number' ? l.alvo : null,
          where: l.onde && l.onde.tipo === 'mapas' ? l.onde.salas : null });
      }
    }
    // Main-quest card in the corner ("Reach level 15 · 13/15").
    const num = (x) => Number(String(x).replace(/[^\d]/g, ''));
    for (const el of document.querySelectorAll('.missao-no-canto')) {
      const name = ($('.missao-no-canto-nome', el) || {}).textContent || '';
      const text = ($('.missao-no-canto-texto', el) || {}).textContent || '';
      const cnt = /([\d.,]+)\s*\/\s*([\d.,]+)/.exec(($('.missao-na-caca-conta', el) || {}).textContent || '');
      const k = 'q|' + name + '|' + text;
      if (!name || seen.has(k)) continue; seen.add(k);
      out.push({ key: k, text: name + ': ' + text.replace(/\.$/, ''), atual: cnt ? num(cnt[1]) : null, alvo: cnt ? num(cnt[2]) : null, where: null });
    }
    return out;
  }
  const etaMs = (remaining, perHour) => (!(remaining > 0) ? 0 : perHour > 0 ? (remaining / perHour) * 3600e3 : null);
  const maxEta = (...a) => (a.some((x) => x == null) ? null : Math.max(...a));
  function fmtDur(ms) {
    if (ms == null || !isFinite(ms)) return '?';
    if (ms <= 0) return 'now';
    const m = ms / 60e3; if (m < 1) return Math.ceil(ms / 1e3) + 's';
    if (m < 60) return Math.round(m) + 'm';
    const h = m / 60; if (h < 48) return (h < 10 ? h.toFixed(1) : Math.round(h)) + 'h';
    return (h / 24).toFixed(1) + 'd';
  }
  const fmtEta = (ms) => (ms == null ? '<span class="n-dim">?</span>' : ms <= 0 ? 'now' : '~' + fmtDur(ms));
  function fmtN(n) {
    if (n == null || !isFinite(n)) return '?';
    const a = Math.abs(n);
    if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M';
    if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'k';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const planOfPeek = (m) => (mem.planOf[m.id] !== undefined ? planList()[mem.planOf[m.id]] || null : null);
  const HUNT_LABEL = { puxar: 'Puller', junto: 'Together', espalhado: 'Spread', puxar2: 'Puller (other member)' };

  // Set pieces worn, per family; `best` = highest family worn.
  function gearOf(m) {
    const eq = new Set(Object.values(m.equipped || {}));
    const c = {};
    for (const inst of m.equipmentInventory || []) {
      if (!eq.has(inst.instanceId)) continue;
      const mm = /^set_([a-z]+)_/.exec(inst.itemId || ''); if (mm) c[mm[1]] = (c[mm[1]] || 0) + 1;
    }
    let best = null; for (const f of FAMILIES) if (c[f]) best = f;
    return { counts: c, best, n: best ? c[best] : 0 };
  }

  // Next milestone of a character and the time it should take at the current rate.
  function memberForecast(m, R) {
    const pl = planOfPeek(m);
    const r = (R && R.m[m.id]) || {};
    const bt = baseTable(m), jt = jobTable(m), mj = jt.length;
    const nb = needBase(m), nj = needJob(m);
    const toLv = (n) => (m.level >= n ? 0 : etaMs(expTo(bt, m.level, m.exp, n), r.base));
    const toJob = (n) => (m.jobLevel >= n ? 0 : etaMs(expTo(jt, m.jobLevel, m.jobExp, n), r.job));
    let next;
    if (m.prova) next = { text: onTrial(m) ? `Rebirth trial: kill one MVP Lv ${TRIAL_LV}+` : `${title(m.prova.classe)} trial running (see objectives)`, eta: null };
    else if (m.jobId === 'novice') next = pl === SUPER ? { text: `Lv ${SUPER_LV} → Super Novice`, eta: maxEta(toLv(SUPER_LV), toJob(10)) } : { text: pl ? `Job 10 → ${title(pl.first)} trial` : 'Job 10 → job change (not in plan: yours)', eta: toJob(10) };
    else if (FIRST_JOBS.includes(m.jobId)) next = { text: pl ? `Job 50 → ${title(pl.second)} trial` : 'Job 50 → 2nd class (not in plan: yours)', eta: toJob(50) };
    else if (m.jobId === 'super_novice') next = { text: `Lv ${MAX_BASE} / Job ${mj} (max, no rebirth)`, eta: maxEta(toLv(MAX_BASE), toJob(mj)) };
    else if (!m.renascido) next = { text: `Lv 99 + Job 50 → rebirth trial${!cfg.features.rebirth ? ' (switch off: yours)' : isAlt(m) ? ' (extra character: yours to start)' : ''}`, eta: maxEta(toLv(MAX_BASE), toJob(50)) };
    else next = { text: `Lv ${MAX_BASE} / Job ${mj} (max)`, eta: maxEta(toLv(MAX_BASE), toJob(mj)) };
    return {
      m, pl, r, next, gear: gearOf(m), maxJob: mj, toLv, toJob,
      lvPct: isFinite(nb) ? m.exp / nb : 1, jobPct: isFinite(nj) ? m.jobExp / nj : 1,
      etaLv: isFinite(nb) ? etaMs(nb - m.exp, r.base) : 0, etaJob: isFinite(nj) ? etaMs(nj - m.jobExp, r.job) : 0,
    };
  }
  // Party-wide milestones: next map unlock, next gear tier, next party slot.
  function partyForecast(R) {
    const p = party(); const out = {};
    if (!p.members.length) return out;
    const unlockLv = p.nivelMaisAlto || Math.max(...p.members.map((m) => m.level));
    const top = p.members.slice().sort((a, b) => b.level - a.level || b.exp - a.exp)[0];
    const r = R.m[top.id] || {};
    const at = (lv) => etaMs(expTo(baseTable(top), top.level, top.exp, lv), r.base);
    const rooms = roomTable().slice().sort((a, b) => a.lv - b.lv);
    const next = rooms.find((x) => x.lv > unlockLv);
    if (next) out.unlock = { room: next, who: top.name, eta: at(next.lv) };
    const topTier = Math.max(...rooms.filter((x) => x.lv <= unlockLv).map(famIdx), 0);
    const tier = rooms.find((x) => famIdx(x) > topTier);
    if (tier) out.tier = { room: tier, who: top.name, eta: at(tier.lv) };
    const ns = p.slots + 1;
    if (ns <= 6) out.slot = { n: ns, cost: SLOT_COST[ns], quest: !!p.aberturaPorMissao, eta: p.zeny >= SLOT_COST[ns] ? 0 : etaMs(SLOT_COST[ns] - p.zeny, R.zeny) };
    return out;
  }

  // What the script will do next, soonest first. eta null = informational.
  const INTERVAL = { bestiary: 60e3, equip: 90e3, sell: 180e3, storage: 300e3, mail: 900e3, questWindow: 120e3, party: 60e3, codex: 600e3, talents: 120e3, skills: 60e3, materials: 120e3, forge: 180e3, bosses: 60e3, treasure: 60e3, cards: 300e3, enchant: 30e3, refine: 180e3, potions: 60e3, pets: 300e3 };
  const nextRun = (name) => Math.max(0, (lastRun[name] || 0) + INTERVAL[name] - Date.now());
  function upNext() {
    const out = []; const F = cfg.features; const now = Date.now();
    if (!cfg.enabled) return [{ eta: null, text: 'Autoplayer is OFF. Press ON to resume.' }];
    if (userBusy()) out.push({ eta: 20000 - (now - lastUserInput), text: 'Paused while you play; resumes after 20 s without clicks' });
    const p = party(); const st = S(); const cur = st.progress.roomId;
    for (const m of p.members) {
      const pl = planOfPeek(m);
      if (onTrial(m)) { out.push({ eta: null, text: `${esc(m.name)}: rebirth trial; ${F.rebirth ? 'the script fights the MVP and presses the rebirth' : 'turning it in rebirths the character: yours to press'}` }); continue; }
      if (m.prova) { out.push({ eta: null, text: `${esc(m.name)}: ${title(m.prova.classe)} trial; turned in as soon as the tracker shows it done` }); continue; }
      if (F.jobs) {
        if (pl === SUPER && m.jobId === 'novice') out.push({ eta: m.level >= SUPER_LV && m.jobLevel >= 10 ? 0 : null, text: `${esc(m.name)} stays a Novice until Lv ${SUPER_LV}, then Super Novice` });
        else if (m.jobId === 'novice' && m.jobLevel >= 10) out.push({ eta: 0, text: pl ? `Start ${title(pl.first)} trial for ${esc(m.name)}` : `${esc(m.name)} can change job (not in plan: yours)` });
        else if (FIRST_JOBS.includes(m.jobId) && m.jobLevel >= 50) out.push({ eta: 0, text: pl ? `Start ${title(pl.second)} trial for ${esc(m.name)}` : `${esc(m.name)} can take a 2nd class (yours)` });
        else if (isSecond(m.jobId) && !m.renascido && m.level >= 99 && m.jobLevel >= 50) out.push({ eta: 0, text: F.rebirth && isAlt(m) ? `${esc(m.name)} stays Lv 99 on the bench: the script only rebirths the six of the plan. To rebirth it, start its trial yourself` : F.rebirth ? ((rebirthNext() || {}).id === m.id ? `Start rebirth trial for ${esc(m.name)}` : `${esc(m.name)} waits for its turn to be reborn (one at a time)`) : `${esc(m.name)} can take the rebirth trial: switch on "rebirth" in Settings or start it yourself` });
      }
      if (F.builds && m.escolhaDeBuildPendente) out.push({ eta: 0, text: `Pick a build for ${esc(m.name)}` });
    }
    if (F.map) {
      const d = lastDecision;
      if (st.progress.torre) out.push({ eta: null, text: 'Tower run: map choice paused' });
      else if (d && d.room !== cur) out.push({ eta: d.urgent ? 0 : Math.max(0, roomSince + cfg.minStayMin * 60000 - now), text: `Move to <b>${esc(roomName(d.room))}</b>: ${esc(d.why)}` });
      else if (d) out.push({ eta: null, text: `Stay on <b>${esc(roomName(cur))}</b>: ${esc(d.why)}` });
    }
    const w = partyWants();
    for (const m of w.toBench) out.push({ eta: nextRun('party'), text: `Bench <b>${esc(m.name)}</b> (${mem.planOf[m.id] === undefined ? 'outside the plan' : 'lower plan priority'})` });
    for (const m of w.toAdd) out.push({ eta: nextRun('party'), text: `<b>${esc(m.name)}</b> joins the field (plan slot ${(mem.planOf[m.id] ?? -1) + 1 || '-'})` });
    if (w.wantPuller) out.push({ eta: nextRun('party'), text: `Set <b>${esc(w.wantPuller.name)}</b> as puller` });
    if (w.rosterFull) out.push({ eta: null, text: `<span class="n-warn">Roster full (${w.p.members.length}/${rosterCap(w.p)})</span>: ${w.missing.map((x) => title(x.pl.second)).join(', ')} can't be created until you buy a field slot or delete a character` });
    if (F.builds) for (const m of p.members) {
      const pl = planOfPeek(m); if (!pl || m.escolhaDeBuildPendente) continue;
      const w = planBuild(m, pl), tgt = w && w.id;
      if (tgt && m.buildId !== tgt && (mem.buildTried || {})[m.id + ':' + key(m)] !== tgt) { const c = buildSwapCost(m); out.push({ eta: c && p.zeny - c < cfg.zenyReserve ? null : 0, text: `${esc(m.name)}: build ${esc(m.buildId || '-')} → <b>${esc(buildLabel(m, tgt, w))}</b> (${c ? fmtN(c) + ' z' : 'free'}; sets its skills)` }); }
    }
    if (F.skills) for (const m of p.members) { const d = skillsDiff(m); if (d.why.length) out.push({ eta: nextRun('skills'), text: `${esc(m.name)}: set skills (${d.why.join(', ')})${d.want ? ': ' + d.want.map((x) => esc(x.id.replace(/^[a-z]+_/, '')) + (x.min > 1 ? ' ' + x.min + '+' : '')).join(' &gt; ') : ''}` }); }
    if (w.wantCreate) { const s0 = w.missing[0]; out.push({ eta: nextRun('party'), text: `Create a new character for plan slot ${s0.i + 1}: <b>${title(s0.pl.first)} → ${title(s0.pl.second)}</b>` }); }
    else if (F.create && w.missing.length && !w.freeField) out.push({ eta: null, text: `${w.missing.length} plan character${w.missing.length > 1 ? 's' : ''} missing; waiting for a free field slot` });
    const mc = mercWants();
    if (mc.want) out.push({ eta: nextRun('party'), text: `Hire the mercenary ${mc.hours} h for ${fmtN(mc.hours * mc.perH)} z (${esc(mc.reason)})` });
    else if (mc.reason && mc.block) out.push({ eta: null, text: `Mercenary wanted (${esc(mc.reason)}): ${esc(mc.block)}` });
    if (F.talents && !(mem.talentsLocked > now)) { const tp = talentPlan(); if (tp.next) out.push({ eta: nextRun('talents'), text: `Talent: ${TAL_LABEL[tp.next.n.ty]} (page ${tp.next.n.pg + 1}) for ${fmtN(tp.next.z)} z` }); }
    if (F.codex) out.push({ eta: nextRun('codex'), text: 'Codex turn-ins' + (codexSnap && codexSnap.next ? `, then open ${esc(roomName(codexSnap.next.room))} tier ${codexSnap.next.u}` : ''), routine: !(codexSnap && codexSnap.next) });
    if (w.wantMode) out.push({ eta: nextRun('party'), text: `Set hunting mode to ${HUNT_LABEL[modeTarget()]}` });
    if (w.wantLeader) out.push({ eta: nextRun('party'), text: w.leadTo ? `${esc(w.low.name)} leads for 65% exp (level gap ${w.gap})` : 'Back to even exp split' });
    if (F.equip) out.push({ eta: nextRun('equip'), text: 'Equip best', routine: true });
    if (F.materials) out.push({ eta: nextRun('materials'), text: 'Sell materials', routine: true });
    if (F.bosses && bossRooms) { const x = bossPlan(); if (x.collect.length || x.fight) out.push({ eta: nextRun('bosses'), text: x.collect.length && !fightFirst(x) ? `Collect ${x.collect.length} beaten boss${x.collect.length > 1 ? 'es' : ''}` : `Fight ${esc(bossRooms[x.fight.id].name)}` }); }
    if (F.forge && forgeOpen() && roomsLive) { const x = forgeStep(forgePlan()); if (x) out.push({ eta: nextRun('forge'), text: `Forge: ${esc(forgeText(x))}` }); }
    if (F.enchant && data()) { const x = enchPlan(), y = x.next || x.wait; if (y) out.push({ eta: x.next ? nextRun('enchant') : null, text: `${esc(y.m.name)}: ${esc(enchText(y))}${x.next ? '' : ' (waiting for zeny)'}` }); }
    if (F.pets && data()) { const x = petPlan(); if (petWork(x)) out.push({ eta: nextRun('pets'), text: 'Pets: ' + [x.claim.length && 'claim a challenge egg', x.deliver && 'collect the ordered egg', x.order.length && petOrderDue() && 'order an egg', x.give.length && `hand out ${x.give.length}`, x.bonus.length && `set ${x.bonus.length} bonus${x.bonus.length > 1 ? 'es' : ''}`].filter(Boolean).join(', ') }); }
    if (F.arena && arenaReady()) out.push({ eta: 0, text: 'Arena: the 5 daily fights' });
    if (F.refine) { const x = nextRefine(); if (x) out.push({ eta: nextRun('refine'), text: `Refine ${esc(x.m.name)}'s ${esc(x.name)} to +${x.l + 1} for ${fmtN(x.z)} z` }); }
    if (F.sell) out.push({ eta: nextRun('sell'), text: 'Sell', routine: true });
    if (F.quests) out.push({ eta: nextRun('questWindow'), text: 'Quests', routine: true });
    if (F.collect) { out.push({ eta: nextRun('storage'), text: 'Storage', routine: true }); out.push({ eta: nextRun('mail'), text: 'Gifts', routine: true }); }
    return out.sort((a, b) => (a.eta == null ? -1 : a.eta) - (b.eta == null ? -1 : b.eta));
  }

  // ----------------------------------------------------------------- ui ----
  const CSS = `
#nva-panel{position:fixed;z-index:99999;width:450px;max-height:80vh;display:flex;flex-direction:column;background:rgba(16,20,31,.96);color:#e6ebf5;font:11.5px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;border:1px solid #46506b;border-radius:10px;box-shadow:0 8px 28px #000b;overflow:hidden;text-align:left}
#nva-panel *{box-sizing:border-box;letter-spacing:normal}
#nva-panel .n-hd{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#222a3e;cursor:move;user-select:none}
#nva-panel .n-hd .n-ttl{flex:1;font-weight:700;font-size:12px}
#nva-panel button{background:#33405e;color:#e6ebf5;border:1px solid #55638a;border-radius:5px;padding:2px 8px;font:inherit;cursor:pointer;line-height:1.4}
#nva-panel button:hover{background:#41517a}
#nva-panel .n-pill{padding:1px 8px;border-radius:9px;font-weight:700;font-size:10.5px}
#nva-panel .n-on{background:#1f7a4a}#nva-panel .n-off{background:#8a2f3a}#nva-panel .n-paused{background:#8a6d1f}
#nva-panel .n-tabs{display:flex;background:#1a2032;border-bottom:1px solid #313a52}
#nva-panel .n-tabs a{flex:1;text-align:center;padding:5px 0;cursor:pointer;color:#9aa6c4;text-decoration:none}
#nva-panel .n-tabs a.n-act{color:#fff;box-shadow:inset 0 -2px #6ea8ff;background:#202842}
#nva-panel .n-bd{overflow:auto;padding:8px;flex:1}
#nva-panel .n-mini{padding:4px 8px;font-size:10.5px;color:#c3cce0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nva-panel h4{margin:9px 0 3px;font-size:10px;letter-spacing:.07em;text-transform:uppercase;color:#8d9bbd}
#nva-panel h4:first-child{margin-top:0}
#nva-panel .n-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
#nva-panel .n-kpi{background:#1d2437;border-radius:6px;padding:4px 6px;min-width:0}
#nva-panel .n-kpi i{display:block;font-style:normal;color:#8d9bbd;font-size:9.5px;text-transform:uppercase;letter-spacing:.05em}
#nva-panel .n-kpi b{font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nva-panel .n-kpi small{display:block;color:#8d9bbd;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nva-panel .n-row{display:flex;gap:8px;padding:2px 0;border-bottom:1px solid #ffffff0c}
#nva-panel .n-row .n-t{flex:0 0 48px;color:#9ad1ff;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
#nva-panel .n-row .n-x{flex:1;min-width:0}
#nva-panel .n-dim{color:#8d9bbd}
#nva-panel .n-good{color:#7fe0a0}#nva-panel .n-warn{color:#e5c06a}#nva-panel .n-bad{color:#ff8f8f}
#nva-panel .n-bar{position:relative;height:14px;background:#2a3248;border-radius:4px;overflow:hidden;margin:2px 0}
#nva-panel .n-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#2f6fd0,#5aa0ff)}
#nva-panel .n-bar.n-j i{background:linear-gradient(90deg,#7a4bd0,#b084ff)}
#nva-panel .n-bar.n-o i{background:linear-gradient(90deg,#2f8a55,#58c985)}
#nva-panel .n-bar span{position:relative;display:block;padding:0 5px;font-size:10px;line-height:14px;white-space:nowrap;text-shadow:0 1px 1px #000}
#nva-panel .n-card{background:#1d2437;border-radius:7px;padding:6px 7px;margin-bottom:6px}
#nva-panel .n-card .n-hdr{display:flex;gap:6px;align-items:baseline;margin-bottom:2px}
#nva-panel .n-card .n-hdr b{font-size:12px}
#nva-panel .n-two{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#nva-panel table{width:100%;border-collapse:collapse;font-size:10.5px}
#nva-panel td,#nva-panel th{padding:2px 3px;text-align:left;border-bottom:1px solid #ffffff0c;vertical-align:top}
#nva-panel th{color:#8d9bbd;font-weight:600;position:sticky;top:-8px;background:#10141f}
#nva-panel tr.n-cur td{background:#1d3a2a}#nva-panel tr.n-tgt td{background:#26305a}#nva-panel tr.n-lock td{opacity:.55}
#nva-panel .n-tag{display:inline-block;padding:0 4px;border-radius:3px;background:#2d3650;margin:0 2px 1px 0;font-size:9.5px}
#nva-panel .n-tag.n-hit{background:#2f6b45}
#nva-panel pre{white-space:pre-wrap;margin:0;font:10px/1.4 ui-monospace,Consolas,monospace;color:#b9c3d9}
#nva-panel input,#nva-panel select{background:#141a28;color:#e6ebf5;border:1px solid #46506b;border-radius:4px;font:inherit;padding:1px 3px}
#nva-panel input[type=number]{width:56px}
#nva-panel label{cursor:pointer}
#nva-panel .n-set{display:grid;grid-template-columns:1fr auto;gap:4px 8px;align-items:center}
#nva-panel .n-feat{display:grid;grid-template-columns:auto 1fr;gap:2px 6px;align-items:start}
#nva-panel .n-stage{display:inline-block;padding:0 5px;border-radius:4px;background:#2a3248;margin:1px 0}
#nva-panel .n-stage.n-now{background:#3d6fd6;color:#fff;font-weight:700}
#nva-panel .n-stage.n-done{background:#244a35;color:#a9e6c2}
`;
  const FEATURE_HELP = {
    popups: 'Click through NPC dialogs, promotion scenes, tutorial tips',
    quests: 'Start/claim quests, turn in trials, dailies and requests; hunts where an open daily finishes fastest (dailies pay 100-260k zeny, 12 a week pay millions)',
    jobs: 'Start class trials at Job 10 / 50',
    rebirth: 'Rebirth at Lv 99 / Job 50: trial, MVP fight and the rebirth itself, one character at a time, tank and healer last. Off until you switch it on: a rebirth cannot be undone',
    skills: 'Set each fighter\'s rotation for mobbing: big AoE first and only on 2-3+ monsters, cheap single-target filler last, priority mode; keep Fire Wall / Provoke / Kyrie / Magnificat... in support slots',
    builds: "Keep plan characters on the plan's build; the build sets stats, skills and rotation (free to Lv 20 and once after, then Lv × 3,000 z). Wizards get a custom build with a better skill order when the swap costs nothing extra; custom builds you made are never touched",
    equip: '"Equip best" on every character every 90 s',
    sell: 'Sell surplus gear up to your auto-sell rarity every 3 min',
    materials: 'Turn on "sell materials on drop" and sell the pile in the bag; open Codex tiers, quests and refining keep what they need, locked items are never sold',
    bosses: 'Fight each boss once when it is safe (under 8 min, no hit above 12% of the tank\'s HP), then collect the loot of beaten bosses every time they are off cooldown',
    enchant: 'Put costumes on Wizards and enchant them for shorter casts (+19% kills measured); MVP coins go there first',
    arena: 'Play the 5 daily Arena fights, bots first (1 MVP coin and 20k zeny per win). It is a weekly ranking against other players',
    cards: 'Socket cards that help the wearer into current gear, paste one of each other card in the album, recycle spares for 10-30k zeny each',
    tower: 'From Lv 70: climb the Tower when the climbers got stronger (the hunt pauses; the script leaves before a full wipe), otherwise collect the record; log one line per run',
    relics: 'Buy relics with Tower coins: damage lines first, then class pieces (record 50), skill pieces (record 80), refines',
    treasure: 'Run Treasure Maps (about 5 min each) when the Forge needs armor fragments, a daily asks for one, or 45 of the 50 slots are full; maps with two chests first',
    forge: 'Craft missing set pieces and gear Codex sets, fuse spare pieces into better weapons, reroll weapon affixes until they carry 14%+ attack, convert fragments, and choose per rarity whether drops are sold, dismantled or kept for fusion',
    refine: 'Refine worn set gear: everything to +4 (never fails), current-tier weapons to the safe limit, armor too when rich',
    potions: 'While someone heals and nobody has died lately, use a cheaper HP potion; back to automatic after a wipe or when rich. Fighters stop buying SP potions when potions eat over 40% of income',
    cash: 'Zeny short: hunt the best-paying map instead of exp or gear, until zeny is twice the line',
    collect: 'Collect patch gifts and open boxes in the bag',
    map: 'Choose and switch hunting maps',
    create: 'Create the plan\'s missing characters (one at a time, straight into the field)',
    superNovice: `Off by default: level a Super Novice before the other extra characters once the plan is Lv 99 and geared. A Novice until Lv ${SUPER_LV}, then up to Job 99; it cannot be reborn, and in tests it killed 11-13% less than the character whose seat it took`,
    pets: 'Give stored pets to hunting characters, choose their bonuses (free; a bonus you pick yourself stays), take eggs from the tamer and the challenges. Never releases a pet',
    alts: 'Once the whole plan is Lv 99 and geared: level extra characters one at a time in the last seat, creating them when needed',
    leader: 'A character far behind leads (65% exp) on a map near its level',
    mercenary: 'Hire the mercenary healer only while nobody in the field has Heal',
    talents: 'Buy talent levels: best value per zeny for your roles',
    codex: 'Turn in Codex materials and spare gear; open paid tiers',
    bestiary: 'Collect Bestiary milestones as they are reached; make short trips to maps where a zeny milestone (level x 5,000 per species) is close',
    huntMode: 'Set the party hunting mode (3+ hunters); auto tries Together, Puller and Spread on each map, keeps the one with the most exp and re-checks it (Maps tab)',
    lineup: 'Field = plan characters by priority (bench the rest when a plan character needs the seat); Crusader set as puller',
  };
  const TABS = [['overview', 'Overview'], ['party', 'Party'], ['maps', 'Maps'], ['plan', 'Plan'], ['upg', 'Upgrades'], ['log', 'Log'], ['settings', 'Settings']];
  const bar = (pct, text, cls = '') => `<div class="n-bar ${cls}"><i style="width:${Math.max(0, Math.min(1, pct)) * 100}%"></i><span>${text}</span></div>`;
  const rowT = (t, x) => `<div class="n-row"><span class="n-t">${t}</span><span class="n-x">${x}</span></div>`;
  const kpi = (label, val, sub) => `<div class="n-kpi"><i>${label}</i><b>${val}</b><small>${sub || '&nbsp;'}</small></div>`;
  const jobLabel = (m) => title(effJob(m)) + (m.renascido && !REBIRTH[m.jobId] ? ' (reborn)' : '');
  const measuring = (R) => `measuring (${Math.max(1, Math.ceil((60000 - R.span) / 1000))}s)`;

  function vOverview() {
    const st = S(); const p = st.party; const R = rates(); const now = Date.now();
    const cur = st.progress.roomId; const room = roomTable().find((r) => r.id === cur);
    const field = fieldMembers();
    const expH = field.reduce((a, m) => a + ((R.m[m.id] || {}).base || 0), 0);
    const hasRate = R.span >= 60000;
    let h = '<div class="n-grid">' +
      kpi('Map', esc(roomName(cur)), room ? `Lv ${room.lv} · ${title(room.fam)} gear${room.exp ? ' · EXP map' : ''}` : esc(phase() || '')) +
      kpi('Time here', fmtDur(now - mapSeen.t), mapSeen.fromLoad ? 'since page load' : 'since arrival') +
      kpi('Party power', partyPower() || '?', `${field.length} hunting · ${p.members.length} total`) +
      kpi(`Zeny · ${esc(cash().mode)}`, fmtN(p.zeny), hasRate ? `${R.zeny >= 0 ? '+' : ''}${fmtN(R.zeny)}/h income` : measuring(R)) +
      kpi('Kills / hour', hasRate ? fmtN(R.kills) : '…', `over last ${fmtDur(R.span)}`) +
      kpi('Base exp / hour', hasRate ? fmtN(expH) : '…', 'sum of hunters') +
      '</div>';
    h += '<h4>Now</h4>' + rowT('', `<b>${esc(doing)}</b>`) + rowT('map', esc(status));
    if (lastAction) h += rowT(fmtDur(now - lastAction.t) + ' ago', esc(lastAction.text));
    const nx = upNext();
    h += '<h4>Up next</h4>' + nx.filter((x) => !x.routine).slice(0, 7).map((x) => rowT(x.eta == null ? '·' : x.eta <= 0 ? 'now' : fmtDur(x.eta), x.text)).join('');
    const rt = nx.filter((x) => x.routine);
    if (rt.length) h += rowT('routine', '<span class="n-dim">' + rt.map((x) => `${x.text} ${x.eta <= 0 ? 'now' : fmtDur(x.eta)}`).join(' · ') + '</span>');
    h += '<h4>Milestones <span style="text-transform:none;letter-spacing:0">· at the current exp rate; better maps later make far ones shorter</span></h4>';
    const ms = [];
    for (const m of p.members) { const f = memberForecast(m, R); ms.push({ eta: f.next.eta, html: `<b>${esc(m.name)}</b> ${esc(f.next.text)} <span class="n-dim">· Lv ${m.level + 1} ${fmtEta(f.etaLv)} · Job ${m.jobLevel + 1} ${fmtEta(f.etaJob)}</span>` }); }
    const pf = partyForecast(R);
    if (pf.unlock) ms.push({ eta: pf.unlock.eta, html: `<b>Map</b> ${esc(roomName(pf.unlock.room.id))} unlocks at Lv ${pf.unlock.room.lv} <span class="n-dim">(${esc(pf.unlock.who)})</span>` });
    if (pf.tier && (!pf.unlock || pf.tier.room.id !== pf.unlock.room.id)) ms.push({ eta: pf.tier.eta, html: `<b>Gear</b> ${title(pf.tier.room.fam)} tier at Lv ${pf.tier.room.lv} (${esc(roomName(pf.tier.room.id))})` });
    if (pf.slot) ms.push({ eta: pf.slot.quest ? null : pf.slot.eta, html: pf.slot.quest ? `<b>Slot ${pf.slot.n}</b> opens through an NPC request (Quests)` : `<b>Slot ${pf.slot.n}</b> buy for ${fmtN(pf.slot.cost)} zeny (have ${fmtN(p.zeny)}; buying is yours)` });
    ms.sort((a, b) => (a.eta == null ? Infinity : a.eta) - (b.eta == null ? Infinity : b.eta));
    h += ms.map((x) => rowT(fmtEta(x.eta), x.html)).join('');
    const obj = trackerLines().filter((l) => l.alvo != null);
    if (obj.length) {
      h += '<h4>Objectives</h4>';
      for (const l of obj) {
        const hs = objHist[l.key]; let eta = null;
        if (l.atual >= l.alvo) eta = 0;
        else if (hs && l.atual > hs.atual && now - hs.t > 20000) eta = ((l.alvo - l.atual) / (l.atual - hs.atual)) * (now - hs.t);
        h += bar(l.atual / Math.max(1, l.alvo), `${esc(l.text)} · ${fmtN(l.atual)}/${fmtN(l.alvo)} · ${l.atual >= l.alvo ? 'done' : fmtEta(eta).replace(/<[^>]+>/g, '')}`, 'n-o');
      }
    }
    if (!hasRate) h += `<div class="n-dim" style="margin-top:6px">Estimates appear after 1 minute of hunting and use the last ${cfg.rateWindowMin} min.</div>`;
    return h;
  }

  function vParty() {
    const p = party(); const R = rates();
    const field = new Set(fieldMembers().map((m) => m.id));
    const mc = mapContext();
    let h = `<div class="n-dim" style="margin-bottom:5px">Exp split: <b>${p.expMode === 'nivelar' ? 'leader gets 65%' : 'even'}</b>${p.expMode === 'nivelar' ? ' (' + esc((p.members.find((m) => m.id === p.leaderId) || {}).name || '?') + ')' : ''} · hunting mode <b title="${esc(modeLine((mem.modes || {})[S().progress.roomId] || { m: {} }) || 'not measured on this map yet')}">${HUNT_LABEL[p.modoDeCacada || 'junto']}</b> · slots ${p.slots}/6</div>`;
    for (const m of p.members) {
      const f = memberForecast(m, R);
      const pl = f.pl;
      const rb = f.r.base, rj = f.r.job;
      const topPieces = coveredSlots(m, mc.topFam); const gk = gearHuntKills(m, mc.topFam);
      h += `<div class="n-card"><div class="n-hdr"><b>${esc(m.name)}</b><span>${jobLabel(m)}${pl ? ` <span class="n-dim">→ ${title(pl.second)} · ${esc(pl.role)}</span>` : ' <span class="n-dim">(not in plan)</span>'}</span>
        <span style="margin-left:auto" class="${field.has(m.id) ? 'n-good' : 'n-dim'}">${field.has(m.id) ? 'hunting' : 'bench'}${m.alive === false ? ' · <span class="n-bad">down</span>' : ''}</span></div>
        <div class="n-two">
          <div>${bar(f.lvPct, `Lv ${m.level} · ${Math.floor(f.lvPct * 100)}% · next ${fmtEta(f.etaLv).replace(/<[^>]+>/g, '')}`)}<span class="n-dim">${rb != null ? fmtN(rb) + ' exp/h' : 'rate: measuring'}</span></div>
          <div>${bar(f.jobPct, `Job ${m.jobLevel}/${f.maxJob} · ${Math.floor(f.jobPct * 100)}% · next ${fmtEta(f.etaJob).replace(/<[^>]+>/g, '')}`, 'n-j')}<span class="n-dim">${rj != null ? fmtN(rj) + ' job exp/h' : 'rate: measuring'}</span></div>
        </div>
        ${rowT(fmtEta(f.next.eta), 'Next: ' + esc(f.next.text))}
        <div class="n-dim" style="margin-top:2px">Gear: ${f.gear.best ? `${title(f.gear.best)} set ${f.gear.n}/10` : 'no set pieces'}${mc.eligible.length && LINE_OF[m.jobId] !== 'novice' ? ` · ${title(FAMILIES[mc.topFam])} (best farmable) ${topPieces}/10 slots covered${gearDone(m, mc.topFam) ? ', <span class="n-good">done</span>' : cfg.gearKills > 0 ? `, ${fmtN(gk)}/${fmtN(cfg.gearKills)} kills` : ''}` : ''} · line ${LINE_LABEL[lineOf(m)]} · build <b>${esc(m.buildId || (m.escolhaDeBuildPendente ? 'pending' : 'none'))}</b>${m.prova ? ` · <span class="n-warn">${title(m.prova.classe)} trial</span>` : ''}</div>
      </div>`;
    }
    return h;
  }

  function vMaps() {
    const mc = mapContext(); const cur = S().progress.roomId; const d = lastDecision;
    const lines = new Set(mc.field.map(lineOf));
    const stLabel = { ok: '<span class="n-good">usable</span>', locked: 'locked', benched: '<span class="n-bad">benched</span>', 'too high': '<span class="n-warn">level too high</span>', 'low power': '<span class="n-warn">power too low</span>', 'gear tier': '<span class="n-warn">gear tier too high</span>' };
    let h = `<div class="n-dim" style="margin-bottom:4px">Avg level <b>${mc.lvAvg.toFixed(1)}</b> · unlocked to Lv <b>${mc.unlockLv}</b> · power <b>${mc.P}</b> · mode <b>${cfg.mapMode}</b> · may go ${cfg.levelAbove} Lv above avg<br>
      Gear lines hunting: ${[...lines].map((l) => `<span class="n-tag n-hit">${LINE_LABEL[l]}</span>`).join('')} · gear score = missing ${title(FAMILIES[mc.topFam])} slots in the party (every map of a gear tier drops the same sets, for your field classes)</div>`;
    if (d) h += rowT('pick', `<b>${esc(roomName(d.room))}</b>: ${esc(d.why)} <span class="n-dim">(${fmtDur(Date.now() - d.t)} ago)</span>`);
    const showLocked = cfg.ui.showLocked;
    let lockedShown = 0, lockedHidden = 0;
    h += '<table><tr><th>Map</th><th>Lv</th><th>Gear</th><th>Drops for</th><th>State</th><th>Score</th><th>z / kill</th></tr>';
    for (const r of mc.rows.slice().sort((a, b) => a.lv - b.lv)) {
      if (r.st === 'locked' && !showLocked && lockedShown >= 3) { lockedHidden++; continue; }
      if (r.st === 'locked') lockedShown++;
      const cls = r.id === cur ? 'n-cur' : d && r.id === d.room ? 'n-tgt' : r.st === 'locked' ? 'n-lock' : '';
      const ban = r.st === 'benched' ? ' ' + fmtDur(mem.banned[r.id] - Date.now()) : '';
      h += `<tr class="${cls}"><td>${esc(roomName(r.id))}${r.exp ? ' <span class="n-tag">EXP</span>' : ''}${r.id === cur ? ' ◀ here' : ''}</td><td>${r.lv}</td><td>${title(r.fam)}</td>
        <td>${r.lines.length > 3 ? '<span class="n-tag n-hit">every class</span>' : r.lines.map((l) => `<span class="n-tag ${lines.has(l) ? 'n-hit' : ''}">${LINE_LABEL[l] || l}</span>`).join('')}</td><td>${stLabel[r.st] || r.st}${ban}</td><td>${r.score || ''}</td><td>${mapValue(r.id) ? Math.round(mapValue(r.id).zeny) : ''}</td></tr>`;
    }
    h += '</table>';
    if (lockedHidden || showLocked) h += `<div style="margin-top:4px"><button data-a="locked">${showLocked ? 'Hide' : `Show ${lockedHidden} more`} locked maps</button></div>`;
    h += '<div class="n-dim" style="margin-top:6px">Green row = current map, blue row = chosen map. EXP maps give bonus exp; others give extra loot.</div>';
    return h + vModes();
  }

  // Measured hunting modes, most recently hunted map first.
  function vModes() {
    const rooms = mem.modesV === 3 ? Object.entries(mem.modes).sort((a, b) => b[1].t - a[1].t) : []; if (!rooms.length || cfg.huntMode !== 'auto') return '';
    let h = '<h4>Hunting mode per map</h4>';
    for (const [room, x] of rooms) {
      const t = nextTest(x);
      h += `<div class="n-card"><div class="n-hdr"><b>${esc(roomName(room))}</b><span class="n-dim">${HUNT_LABEL[x.pick]}: ${esc(x.why)} · ${!t ? 'no other mode to test' : `next test ${HUNT_LABEL[t.arm]} ${t.in ? `after ${fmtDur(t.in)} of hunting here` : 'now'}`}</span></div>
        <table><tr><th>Mode</th><th>exp/h</th><th>Measured</th><th>Age</th></tr>${ARMS.filter((a) => x.m[a]).map((a) => { const q = x.m[a]; return `<tr class="${a === x.pick ? 'n-cur' : ''}"><td>${HUNT_LABEL[a]}</td><td>${q.ms ? fmtN(perH(q, 'e')) : ''}</td><td>${q.bad ? 'dropped (wipe)' : `${Math.round((q.ms || 0) / 60000)} min${q.old ? ' (old setup)' : ''}`}</td><td>${q.t ? fmtDur(Date.now() - q.t) : ''}</td></tr>`; }).join('')}</table></div>`;
    }
    return h;
  }

  function vPlan() {
    const p = party(); const byIdx = {};
    for (const m of p.members) if (mem.planOf[m.id] !== undefined) byIdx[mem.planOf[m.id]] = m;
    let h = `<div class="n-dim" style="margin-bottom:5px">Join order and field priority, top first: with your <b>${p.slots}</b> field slots, slots 1–${Math.min(p.slots, cfg.plan.length)} hunt. A field slot opens at party Lv 12 / 20 / 28 / 38 / 48; until the Acolyte joins, the mercenary heals. Matched by class, highest level first. Edit <code>DEFAULT_PLAN</code> in the script to change it.</div>`;
    cfg.plan.forEach((pl, i) => {
      const m = byIdx[i];
      const stage = !m ? -1 : m.jobId === 'novice' ? 0 : FIRST_JOBS.includes(m.jobId) ? 1 : !m.renascido ? 2 : 3;
      const st = (n, txt) => `<span class="n-stage ${stage === n ? 'n-now' : stage > n ? 'n-done' : ''}">${txt}</span>`;
      const w = m && planBuild(m, pl), tgt = w && w.id;
      const bld = !m ? '' : tgt && m.buildId && m.buildId !== tgt ? ` · <span class="n-warn">build ${esc(buildLabel(m, m.buildId))} → ${esc(buildLabel(m, tgt, w))}</span>` : m.buildId ? ` · <span class="n-dim">${esc(buildLabel(m, m.buildId))}</span>` : '';
      const sk = m && cfg.features.skills ? skillsDiff(m) : null;
      const skl = sk && (sk.want || sk.sup.length) ? `<div class="n-dim" style="margin-top:3px">skills${sk.why.length ? ' <span class="n-warn">(will set)</span>' : ' <span class="n-good">ok</span>'}: ${(sk.want || []).map((x) => esc(x.id.replace(/^[a-z]+_/, '')) + (x.min > 1 ? ' <small>' + x.min + '+</small>' : '')).join(' › ') || '-'}${sk.sup.length ? ' · support: ' + sk.sup.map((x) => esc(x.replace(/^[a-z]+_/, ''))).join(', ') : ''}</div>` : '';
      const seat = m ? (fieldMembers().some((x) => x.id === m.id) ? ' <span class="n-good">field</span>' : ' <span class="n-warn">bench</span>') : '';
      h += `<div class="n-card"><div class="n-hdr"><b>${i + 1}. ${title(pl.second)}</b><span class="n-dim">${esc(pl.role)} · ${LINE_LABEL[LINE_OF[pl.first]]} gear</span>
        <span style="margin-left:auto">${m ? esc(m.name) + ` (Lv ${m.level}/${m.jobLevel})` + seat + bld : `<span class="n-dim">missing: ${i < p.slots ? 'created next' : SLOT_LEVEL[i + 1] ? `joins at party Lv ${SLOT_LEVEL[i + 1]} (field slot ${i + 1})` : 'created when a field slot frees'}</span>`}</span></div>
        ${st(0, 'Novice')} → ${st(1, `${title(pl.first)} <small>${esc(pl.b1)}</small>`)} → ${st(2, `${title(pl.second)} <small>${esc(pl.b2)}</small>`)} → ${st(3, `${title(REBIRTH[pl.second])} <small>${esc(pl.bT)}</small>`)}${skl}</div>`;
    });
    if (cfg.features.alts) h += `<h4>Extra characters ${altsOn() ? '(levelling now)' : `(after the plan is Lv ${MAX_BASE} and geared)`}</h4>` + (altsOn() ? planList().slice(cfg.plan.length) : cfg.features.superNovice ? ALTS.concat(SUPER) : ALTS).map((a, i) => { const m = byIdx[cfg.plan.length + i]; return rowT(title(a.second), `${esc(a.role)}${m ? ` · ${esc(m.name)} Lv ${m.level}/${m.jobLevel}` : ''}`); }).join('');
    const off = p.members.filter((m) => mem.planOf[m.id] === undefined);
    if (off.length) h += '<h4>Not in plan (left to you)</h4>' + off.map((m) => rowT('', `${esc(m.name)} · ${jobLabel(m)} ${m.level}/${m.jobLevel}`)).join('');
    return h;
  }

  function vUpgrades() {
    const p = party(); const now = Date.now(); const R = rates();
    // Mercenary
    const mc = mercWants();
    const c = cash(); const inv = (p.autoSell || {}).enabledOnline;
    let h = '<h4>Cash</h4>';
    h += rowT('mode', `<b class="${c.mode === 'low' ? 'n-warn' : ''}">${c.mode}</b> · ${fmtN(c.z)} z · ${c.net === null ? 'income: measuring (5 min)' : `net ${fmtN(c.net)}/h = income ${fmtN(R.gain)} − potions and other costs ${fmtN(R.cost)}`}`);
    h += rowT('rule', c.mode === 'low' ? `loot maps and cheap potions until ${fmtN(2 * c.line)} z` : `short below ${fmtN(c.line)} z · rich from ${fmtN(Math.max(4 * c.line, 3 * cfg.zenyReserve))} z`);
    if (rebirthHold()) h += rowT('rebirth', `${fmtN(rebirthHold())} z kept back for rebirth fees`);
    h += rowT('SP potions', (mem.spThrift || {}).on ? 'fighters do not buy them (too dear for the income)' : 'as set in the game');
    h += rowT('materials', inv ? 'sold as they drop; open Codex tiers and quests keep theirs' : 'kept in the bag (sell on drop is off)');
    const rp = refinePlan(c.mode), rn = rp[0];
    { const bp = bossPlan(), won = Object.keys(party().vitoriasNosChefes || {}).length; h += rowT('bosses', !(party().abertos || []).includes('miniboss') ? '<span class="n-dim">locked in game</span>' : `${won} beaten · ${bp.fight ? 'next fight: ' + esc(bossRooms[bp.fight.id].name) + ' (~' + bp.fight.secs + ' s)' : 'no safe new boss at this strength'}${bp.next ? ' · next loot in ' + Math.ceil(bp.next / 60) + ' min' : ''}`); }
    { const cp = cardPlan(), n = fieldMembers().reduce((a, m) => a + Object.keys(m.equipped || {}).reduce((x, s) => x + ((wornIn(m, s) || {}).cards || []).length, 0), 0); h += rowT('cards', `${n} socketed · ${Object.keys((party().albumDeCartas || {}).coladas || {}).length} in the album${cp.socket.length + cp.album.length + cp.recycle.length ? ` · next: ${cp.socket.length} to socket, ${cp.album.length} to paste, ${cp.recycle.length} kinds to recycle` : ''}`); }
    { const n = bestiaryDue().reduce((a, x) => a + x.n, 0), b = roomsLive ? bestiaryPick(mapContext().rows, mapContext().lvAvg) : null; h += rowT('bestiary', `${n ? `<b>${n} ready to collect</b>` : 'all reached milestones collected'}${b ? ` · next trip: ${esc(roomName(b.room))}, ${esc(b.why.replace('bestiary: ', ''))}` : ' · no trip worth it now'}`); }
    { const t = treasurePlan(); h += rowT('treasure', `${t.have} of 50 maps held${t.run ? ' · next run: ' + esc(t.why) : ''}`); }
    { const fp = forgeOpen() && roomsLive ? forgePlan() : null, st = fp && forgeStep(fp); h += rowT('forge', fp ? `${st ? 'next: ' + esc(forgeText(st)) : (fp.craft.find((x) => x.weapon) || fp.armor) ? ((x) => `saving for ${esc((data().items[x.id] || {}).name)} ${esc(forWhom(x))} (${shards(x.weapon)}/${x.n})`)(fp.craft.find((x) => x.weapon) || fp.armor) : 'nothing to do'} · fragments ${shards(false)} armor, ${shards(true)} weapon` : '<span class="n-dim">Forge locked in game</span>'); }
    if (data() && roomsLive) { const g = gearCodex(), a = g.filter((x) => x.r === 0 && x.fam <= mapContext().topFam).sort((x, y) => x.need.length - y.need.length)[0], tot = Object.keys(p.codexEntregas || {}).filter((k) => /#/.test(k)).length; h += rowT('gear Codex', `${tot} pieces handed in${a ? ` · closest set: ${esc(title(a.id.replace(':__armas__', ' weapons').replace(':', ' ')))} common, ${a.need.length} missing` : ''}`); }
    { const b = party().equipmentInventory || [], pile = b.filter((e) => e.praFusao).length; h += rowT('bag', `${b.length - pile}/${bagRoom()} gear pieces · ${b.filter((e) => e.locked && !e.praFusao).length} padlocked · ${pile} in the fusion pile (no bag room)`); }
    h += rowT('refine', !forgeOpen() ? '<span class="n-dim">Forge locked in game (Lv 25 and an NPC request)</span>' : rn ? `next: ${esc(rn.m.name)} ${esc(rn.name)} +${rn.l + 1} · ${fmtN(rn.z)} z, ${bagCount(rn.ore)}/${rn.n} ${rn.ore} · ${rp.length} left` : 'nothing left to refine');
    h += '<h4>Mercenary healer</h4>';
    h += rowT('time', mc.left > 0 ? `<b>${fmtDur(mc.left * 1000)}</b> hunting time left` : 'not hired');
    h += rowT('cost', `${fmtN(mc.perH)} z/hour${R.zeny > 0 ? ` · ${Math.round(mc.perH / R.zeny * 100)}% of income` : ''}`);
    h += rowT('rule', mc.reason ? `wanted: ${esc(mc.reason)}${mc.block ? ` · <span class="n-warn">${esc(mc.block)}</span>` : mc.left >= 3600 ? ' · topped up below 1 h' : ''}` : (cfg.features.mercenary ? 'not needed: the field has a healer' : 'feature off'));
    h += '<div class="n-dim">Heals ~6.3 × top level HP every 4 s, buffs Blessing / Increase AGI if nobody has them. No party slot. A Priest out-heals her several times over.</div>';
    // Talents
    const tp = talentPlan(); const rc = tp.rc, en = !tp.best && endlessPlan();
    h += '<h4>Talents</h4>';
    if (mem.talentsLocked > now) h += rowT('', '<span class="n-dim">locked in game (opens at party Lv 30, or by NPC request); checked every 10 min</span>');
    h += rowT('owned', `${tp.levels} levels · essence ${fmtN(essence())} · pages open: ${tp.pageOpen.map((o, i) => o ? ['I', 'II', 'III', 'IV'][i] : null).filter(Boolean).join(', ')}`);
    h += rowT('roles', `Physical ${rc.fisico} · Caster ${rc.conjurador} · Support ${rc.suporte} · Tank ${rc.tank} <span class="n-dim">(field + plan characters still missing)</span>`);
    h += rowT('next', tp.best ? `<b>${TAL_LABEL[tp.best.n.ty]}</b> page ${tp.best.n.pg + 1} (${tp.best.lv}/${tp.best.n.max}) · ${fmtN(tp.best.z)} z + ${tp.best.e} essence${tp.block ? ` · <span class="n-warn">${esc(tp.block)}</span>` : ''}` : tp.block || (en ? `endless point ${en.placed + 1}/${ENDLESS_MAX} in INT · ${fmtN(en.cost)} essence (have ${fmtN(essence())})` : 'everything open is maxed'));
    h += '<table><tr><th>Buy order</th><th>Lv</th><th>Value</th><th>Cost</th></tr>' + tp.list.slice(0, 6).map((x) => `<tr><td>${TAL_LABEL[x.n.ty]} <span class="n-dim">p${x.n.pg + 1} ${x.n.id.split('_').slice(1).join('_')}</span></td><td>${x.lv}/${x.n.max}</td><td>${x.v.toFixed(2)}</td><td>${fmtN(x.z)}</td></tr>`).join('') + '</table>';
    h += '<div class="n-dim">Value ≈ % party power per level for your roles (stars +0.5% per role member). A first level also counts half of what it unlocks.</div>';
    // Codex
    h += '<h4>Codex</h4>';
    if (codexSnap && codexSnap.locked) h += rowT('', '<span class="n-dim">Codex locked in game (opens at party Lv 15, or by the Prontera Librarian request); checked every 10 min</span>');
    else if (!codexSnap) h += rowT('', `<span class="n-dim">${cfg.features.codex ? 'first check in ' + fmtDur(nextRun('codex')) + ' (needs the Codex unlocked in game)' : 'feature off'}</span>`);
    else {
      h += rowT('done', `<b>${codexSnap.tiersDone}</b> of ${codexSnap.tiersTotal} map tiers · +${codexSnap.expPct.toFixed(1)}% exp`);
      const nx = codexSnap.next;
      h += rowT('next', nx ? `${esc(roomName(nx.room))} tier ${nx.u}: ${fmtN(nx.price)} z for +${nx.bonus}% exp · ${Math.round(nx.ready * 100)}% of materials in bag${codexSnap.pending ? ' · <span class="n-warn">saving zeny (talents wait)</span>' : ''}` : 'no tier ready to open (needs half its materials in the bag, or the current map)');
      h += rowT('checked', fmtDur(now - codexSnap.t) + ' ago · next ' + fmtDur(nextRun('codex')));
    }
    h += '<div class="n-dim">Tiers give +0.5/0.5/1/1/4% exp each (7% per map, account-wide). Open tiers get their materials first; the surplus is sold. Paid tiers (2+) are opened when cash is "rich" and earning their price takes less time than they save on the way to Lv 99; talents III / IV wait for them.</div>';
    return h;
  }

  function vLog() {
    return `<div style="margin-bottom:4px"><button data-a="clearlog">Clear</button> <span class="n-dim">${logLines.length} lines, newest first</span></div><pre>${esc(logLines.join('\n'))}</pre>`;
  }

  function vSettings() {
    const opt = (v, cur, label) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label || v)}</option>`;
    const rooms = roomTable().slice().sort((a, b) => a.lv - b.lv);
    const num = (k, label, min, max) => `<label for="nva-${k}">${label}</label><input id="nva-${k}" type="number" data-n="${k}" min="${min}" max="${max}" value="${cfg[k]}">`;
    return `<h4>Map choice</h4><div class="n-set">
        <label>Map mode</label><select data-c="mapMode">${opt('auto', cfg.mapMode, 'auto: trials, then gear, then exp (zeny once all are Lv 99)')}${opt('exp', cfg.mapMode, 'exp: best exp map')}${opt('gear', cfg.mapMode, 'gear: set pieces first')}${opt('manual', cfg.mapMode, 'manual: map below')}</select>
        <label>Manual map</label><select data-c="manualRoom">${opt('', cfg.manualRoom, '(none)')}${rooms.map((r) => opt(r.id, cfg.manualRoom, `Lv ${r.lv} ${roomName(r.id)}`)).join('')}</select>
        <label>Hunting mode</label><select data-c="huntMode">${opt('auto', cfg.huntMode, 'auto: measure all three per map')}${opt('puxar', cfg.huntMode, 'Puller')}${opt('junto', cfg.huntMode, 'Together')}${opt('espalhado', cfg.huntMode, 'Spread')}</select>
        ${num('levelAbove', 'Max levels above party average', 0, 20)}
        ${num('minStayMin', 'Minutes before a non-urgent map switch', 0, 120)}
        ${num('fullSetPieces', 'Set slots that count as "geared" (of 10)', 1, 10)}
        ${num('cashLine', 'Zeny is short below: highest level² × this', 0, 1000)}
        ${num('potionMaxShare', 'Potions: at most this share of income (0-1)', 0, 5)}
        ${num('codexMaxHours', 'Paid gear Codex set: at most this many hours of income', 0, 100)}
        ${num('gearKills', 'Stop hunting a set after this many kills (0 = never)', 0, 1000000)}
        ${num('catchUpGap', 'Level gap that starts 65% catch-up', 3, 99)}
        ${num('rateWindowMin', 'Minutes used to measure rates', 2, 90)}
      </div>
      <h4>Spending</h4><div class="n-set">
        <label for="nva-zenyReserve">Zeny never spent (reserve)</label><input id="nva-zenyReserve" type="number" data-n="zenyReserve" min="0" step="10000" value="${cfg.zenyReserve}" style="width:90px">
      </div>
      <h4>Features</h4><div class="n-feat">${Object.keys(cfg.features).map((k) => `<input type="checkbox" id="nva-f-${k}" data-f="${k}" ${cfg.features[k] ? 'checked' : ''}><label for="nva-f-${k}"><b>${k}</b> <span class="n-dim">${FEATURE_HELP[k] || ''}</span></label>`).join('')}</div>
      <h4>Tools</h4><div style="display:flex;flex-wrap:wrap;gap:4px">
        <button data-a="ticknow">Run one tick now</button><button data-a="resetrates">Reset rate measurements</button>
        <button data-a="unban">Clear benched maps</button><button data-a="forgetplan">Forget plan slots</button><button data-a="resetpos">Reset panel position</button></div>
      <div class="n-dim" style="margin-top:6px">${window.NVA_LOADER ? `Loaded ${esc(window.NVA_LOADER.version)} from ${esc(window.NVA_LOADER.from)} (auto-update loader).` : "Installed directly: Violentmonkey checks GitHub for updates on its own schedule."}</div>
      <div class="n-dim" style="margin-top:4px">Console: <code>NVA.decideRoom()</code>, <code>NVA.forecast()</code>, <code>NVA.state()</code>.</div>`;
  }
  const VIEWS = { overview: vOverview, party: vParty, maps: vMaps, plan: vPlan, upg: vUpgrades, log: vLog, settings: vSettings };

  const ui = {
    el: null,
    render(force) {
      if (!this.el) return;
      const busy = cfg.enabled && userBusy();
      const pill = this.el.querySelector('.n-pill');
      pill.className = 'n-pill ' + (!cfg.enabled ? 'n-off' : busy ? 'n-paused' : 'n-on');
      pill.textContent = !cfg.enabled ? 'OFF' : busy ? 'PAUSED' : 'ON';
      this.el.querySelector('[data-a=toggle]').textContent = cfg.enabled ? 'Turn off' : 'Turn on';
      const st = S();
      if (!st || !st.party) return;
      const mini = this.el.querySelector('.n-mini');
      const tabs = this.el.querySelector('.n-tabs'); const bd = this.el.querySelector('.n-bd');
      tabs.style.display = bd.style.display = cfg.ui.min ? 'none' : '';
      mini.style.display = cfg.ui.min ? '' : 'none';
      if (cfg.ui.min) {
        const nx = upNext().filter((x) => !x.routine)[0];
        const when = nx && nx.eta != null ? ' (' + (nx.eta <= 0 ? 'now' : fmtDur(nx.eta)) + ')' : '';
        mini.innerHTML = `${esc(doing)}${nx ? ' · ' + nx.text.replace(/<[^>]+>/g, '') + when : ' · ' + esc(roomName(st.progress.roomId))}`;
        return;
      }
      tabs.querySelectorAll('a').forEach((a) => a.classList.toggle('n-act', a.dataset.tab === cfg.ui.tab));
      // Settings keeps its inputs: only redrawn when opened.
      if (cfg.ui.tab === 'settings' && !force) return;
      const top = bd.scrollTop;
      try { bd.innerHTML = (VIEWS[cfg.ui.tab] || vOverview)(); } catch (e) { bd.textContent = 'panel error: ' + e.message; console.error(e); }
      bd.scrollTop = top;
    },
    place() {
      const d = this.el; const { x, y } = cfg.ui;
      if (x == null || y == null) { d.style.left = ''; d.style.top = ''; d.style.right = '84px'; d.style.bottom = '8px'; return; }
      d.style.right = ''; d.style.bottom = '';
      d.style.left = Math.max(0, Math.min(window.innerWidth - d.offsetWidth, x)) + 'px';
      d.style.top = Math.max(0, Math.min(window.innerHeight - 40, y)) + 'px';
    },
    mount() {
      if (document.getElementById('nva-panel')) return;
      if (!document.getElementById('nva-style')) { const s = document.createElement('style'); s.id = 'nva-style'; s.textContent = CSS; document.head.appendChild(s); }
      const d = document.createElement('div');
      d.id = 'nva-panel';
      // The game's English mode rewrites page text (and turns 1,163 into 1.163); this attribute opts out.
      d.setAttribute('data-sem-traducao', '');
      d.innerHTML = `
        <div class="n-hd"><span class="n-pill">ON</span><span class="n-ttl">Norvane Autoplayer <span class="n-dim">${VERSION}</span></span>
          <button data-a="toggle">Turn off</button><button data-a="min" title="Minimize">${cfg.ui.min ? '▢' : '_'}</button></div>
        <div class="n-mini"></div>
        <div class="n-tabs">${TABS.map(([k, l]) => `<a data-tab="${k}">${l}</a>`).join('')}</div>
        <div class="n-bd"></div>`;
      document.body.appendChild(d);
      this.el = d; this.place();
      window.addEventListener('resize', () => { if (this.el === d) this.place(); }); // a smaller window must not leave the panel outside
      d.addEventListener('change', (e) => {
        const t = e.target;
        if (t.dataset.f) cfg.features[t.dataset.f] = t.checked;
        if (t.dataset.c) cfg[t.dataset.c] = t.value;
        if (t.dataset.n) { const v = Number(t.value); if (Number.isFinite(v)) cfg[t.dataset.n] = v; }
        saveCfg();
      });
      d.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-tab]');
        if (tab) { cfg.ui.tab = tab.dataset.tab; saveCfg(); this.el.querySelector('.n-bd').scrollTop = 0; this.render(true); return; }
        const b = e.target.closest('[data-a]'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'toggle') { cfg.enabled = !cfg.enabled; saveCfg(); log(cfg.enabled ? 'enabled' : 'disabled'); }
        if (a === 'min') { cfg.ui.min = !cfg.ui.min; saveCfg(); b.textContent = cfg.ui.min ? '▢' : '_'; }
        if (a === 'locked') cfg.ui.showLocked = !cfg.ui.showLocked;
        if (a === 'clearlog') logLines.length = 0;
        if (a === 'ticknow') { lastUserInput = 0; tick(); }
        if (a === 'resetrates') { samples.length = 0; for (const k of Object.keys(objHist)) delete objHist[k]; sample(); log('rates reset'); }
        if (a === 'unban') { mem.banned = {}; saveMem(); log('benched maps cleared'); }
        if (a === 'forgetplan' && confirm('Forget which plan slot each character fills? They are re-matched by class on the next tick.')) { mem.planOf = {}; saveMem(); log('plan slots forgotten'); }
        if (a === 'resetpos') { cfg.ui.x = cfg.ui.y = null; saveCfg(); this.place(); }
        this.render(a !== 'toggle' && a !== 'min' ? true : false);
      });
      // Drag by the header.
      const hd = d.querySelector('.n-hd');
      hd.addEventListener('mousedown', (e) => {
        if (e.target.closest('button')) return;
        const r = d.getBoundingClientRect(); const ox = e.clientX - r.left, oy = e.clientY - r.top;
        const move = (ev) => { cfg.ui.x = ev.clientX - ox; cfg.ui.y = ev.clientY - oy; this.place(); };
        const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); saveCfg(); };
        window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
        e.preventDefault();
      });
      this.render(true);
    },
  };

  // --------------------------------------------------------------- boot ----
  const timers = [];
  async function boot() {
    await waitFor(() => S(), 120000);
    sample();
    ui.mount();
    log('ready. phase=' + phase());
    timers.push(every(tick, cfg.tickMs), every(towerWatch, 1000), every(sample, 15000), every(() => { if (!document.hidden) ui.render(); }, 2000));
  }
  function forecast() {
    const R = rates();
    return { rates: R, members: party().members.map((m) => { const f = memberForecast(m, R); return { name: m.name, job: effJob(m), level: m.level, jobLevel: m.jobLevel, expPerHour: f.r.base, jobExpPerHour: f.r.job, nextLevelIn: fmtDur(f.etaLv), nextJobLevelIn: fmtDur(f.etaJob), next: f.next.text, nextIn: fmtDur(f.next.eta) }; }),
      party: partyForecast(R), upNext: upNext().map((x) => ({ in: x.eta == null ? '-' : fmtDur(x.eta), what: x.text.replace(/<[^>]+>/g, '') })) };
  }
  if (window.NVA && window.NVA.stop) window.NVA.stop(); // re-injection replaces the old instance
  window.NVA = {
    boxPlan, towerWatch, towerPlan, towerTeam, towerCharges, chargePrice, relicNext, state: S, phase, decideRoom, objectives, trackerLines, forecast, mapContext, talentPlan, mercWants, cash, refinePlan, endlessPlan, bossPlan, setBossRooms: (x) => { bossRooms = x; }, partyDps, treasurePlan, bestiaryDue, bestiaryPick, modeHabit, modeScores, modeLine, dailyPick, cardPlan, petPlan, enchPlan, enchText, arenaTeam, arenaReady, cardValue, forgePlan, forgeStep, forgeText, gearCodex, codexPicks, potionWant, spWant, modeTarget, modeRec, trackMode, mapValue, estimate, materialKeep, data, partyWants, planSlots, skillsDiff, wantedRotation, planBuild, codex: () => codexSnap, lastRun, config: cfg, memory: mem, log: logLines, tick, propsWith, version: VERSION,
    stop() { timers.forEach((off) => off()); const el = document.getElementById('nva-panel'); if (el) el.remove(); },
  };
  boot();
})();
