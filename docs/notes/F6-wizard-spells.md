# F6 Wizard spells: same or different, which order (L2, bundle index-DzZAgTZB)

## Finding
* Every cast puts down its own field, so the same spell from two Wizards stacks. A frozen monster takes no Storm Gust damage
  until something else hits it; frozen time was 3% or less in every run, so this costs little.
* The order of the area spells makes no difference that can be measured.
* With all big spells learned, the 5 steps were all area spells (2-3 monsters needed): only the staff against a lone monster or a boss.

## Evidence (party exp/h in thousands, 3 min runs, Puller, both Wizards the same)
| Map | Setup | Runs | Mean |
|---|---|---|---|
| Dark Forest | Storm Gust > Thunderstorm (used now) | 275 212 225 266 264 303 | 257 |
| Dark Forest | Thunderstorm, no Storm Gust | 269 298 253 258 251 213 | 257 |
| Dark Forest | Thunderstorm > Storm Gust | 192 276 | 234 |
| Dark Forest | Thunderstorm > Fire Ball | 228 242 | 235 |
| Mjolnir | Storm Gust > Thunderstorm (used now) | 333 414 | 373 |
| Mjolnir | Thunderstorm, no Storm Gust | 391 374 | 382 |
| Dark Forest, spells maxed | Storm Gust > Vermilion > Meteor > Heaven's Drive | 252 252 273 281 | 265 |
| Dark Forest, spells maxed | Vermilion > Heaven's Drive > Thunderstorm | 289 240 267 290 | 272 |
| Dark Forest, spells maxed | Thunderstorm > Heaven's Drive > Vermilion | 344 243 213 | 267 |

One run per setup swings by up to 60k: a single run proves nothing.

## Decision
* Order unchanged, both Wizards the same. Meteor was the weakest big spell (22-39k damage a minute): learn it last, as now.
* The last step is always the best single-target spell.

## Script change
`wantedRotation`. Checked by `lab/eng/simrot.js`.
