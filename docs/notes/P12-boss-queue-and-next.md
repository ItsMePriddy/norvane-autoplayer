# P12: the stuck boss queue, and what comes after 99 (12-27, game 1.2.3)

**Finding.** Boss pages of the Codex are the biggest stat source left, and they stood still: one Dark Lord collection held the queue for 3.5 h.

**Cause (game code).** Collecting a beaten boss takes half as long as the last win (`segundosDaColetaDoChefe`, 10 s at least). The win is timed by the
clock from entering the room (`registrarVitoriaNoChefe`), so a computer that sleeps in the fight adds hours. The save held 25,053 s for Dark
Lord, all others 7 to 305 s. The newest win replaces the stored time.

**Evidence.** L1: 2 bosses collected in 2.6 h, 86 waiting, `coleta` running 12,527 s. Share of the day the queue is busy when every boss is taken on
cooldown: 1.30 with that time (impossible), 0.43 without Dark Lord.

**Script change (v1.29.1).** `slowCollect`: over 10 min of collecting (`SLOW_COLLECT`). Such a boss is never collected but fought again, under the same
safety rules as a new one (`again` in `bossPlan`); the queue's own "fight" switch (`onModoDaFila`) is on only while that queue starts. A running
slow collection is stopped. A queue the player repeats is left alone. A lost rematch waits like any lost boss. Suite `simqueue.js`.

**What boss pages give.** Last mark (60 kills of a mini, 50 of an MVP) = +1 to 1 or 3 stats for everybody, 30 per stat at most. Now 23 points.
At one kill per cooldown, all day: 65 after 2 days, about 150 after 7. Not beaten yet: Hydrolancer, Turtle General, Evil Snake Lord, Bangungot.

**Other stat sources.** Gear Codex: +1% damage per finished tier for a class line, 0.5-2.3M zeny plus ten pieces. Mastery page: 250M zeny and 10,000
essence left before the endless node (21,000 essence for +20 points) opens; income 6.3M zeny/h.
Arena pays 1 coin and 20k zeny a win (2,439 coins are idle), so no class is worth levelling for it.

**L2.** Save copy: rematch started, Dark Lord beaten in 36 s, queue goes on collecting, no page errors. A page load drops a running queue.

**Do the stats or another class kill more? (L2, `l2/c-1227.js`, Fortress, Spread, thousand kills/h.)** No difference beyond the noise: today 72.7 79.6 83.5;
boss pages of 7 days 79.3 80.3 75.1; endless +20 INT 77.5 82.4 79.7; Assassin Cross for the Knight 76.1 79.9; Clown 76.9 80.4; one round each:
Whitesmith 75.2, Sniper 67.7, Champion 63.6. Hunting is no longer limited by damage here; stats may still help in bosses and the Tower (not measured).
