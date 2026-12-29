# Every game mechanic and who handles it

Built from the game's own code (1.2.2), not from memory. After every game update run
`node coverage.js <index-*.js>`: it lists each unlock, main window, engine action and window action that neither this file nor the script names.
A name here means "looked at and decided", not "automated": the status says which.

[x] script does it · [~] partly · [ ] not automated yet, worth doing · [-] left out on purpose, reason given

## MVP coins (`mvp`, `loja_de_chefes`, `gastarMoedasDeMvp`)

Coins come from mini-bosses (25% drop on most), MVPs (1-2 each), an Arena win (1), season and attendance gifts, and a
late talent.

| | What coins buy | Price | Decision |
|---|---|---|---|
| [x] | Raise an enchant to its maximum (`cravarEncanto`) | 12 | first for a fixed-cast enchant of 0.25 s or less, last for the rest |
| [x] | Random back costume (`comprarCaixaDeCostume`) | 12 | one per Wizard: opens the 4th enchant slot |
| [~] | Raise a weapon affix to its maximum (`maximizarAfixo`) | 6 | measured +0-4% kills, so only with coins left over |
| [-] | Costume of your choice (`escolherCostume`) | 24 | same slot for 12 from the random box. The free pick from 25 album cards is used |
| [x] | Set piece box (`abrirCaixaDaMochila`) | 5 | boxes from the bag fill the gear Codex: 1 per uncommon slot, 4 fused per rare slot (P16). Buying more (`comprarCaixa`) is not done |
| [-] | Treasure Map (`comprarMapaDoTesouro`) | 4 | champions drop more than get used |
| [-] | 10 Elunium, Oridecon, Phracon or Emveretarcon (`buyEquipmentWithCoins`) | 1 | the party has a surplus |
| [x] | Tower charge for MVP coins | 10, then 20, twice a day: about 400 Tower coins each at record 114, bought while a relic still needs them; 100 coins stay (docs/notes/P15-endgame.md) | `onComprarCarga` |

## Growth

| | Mechanic | State | Game names |
|---|---|---|---|
| [x] | Classes, trials, rebirth trial | with `rebirth` on the script runs the whole rebirth, one character at a time, tank and healer last; off (default) it is the player's (docs/notes/P7-rebirth.md) | `iniciarProva` `entregarProva` `entregarArmaDaVocacao` `renascer` `botao-classe` |
| [x] | Builds, stats, skills, rotation | custom Wizard build; reborn Wizards on the area build, +32% kills (docs/notes/P10-reborn-party.md); class change window answered | `trocarDeBuild` `guardarBuildPropria` `investirSkillsDaBuild` `botao-status` `botao-skills` |
| [x] | Character slots | slots over 100k are the player's call | `segundo_personagem` `terceiro_personagem` `quarto_personagem` `quinto_personagem` `sexto_personagem` `buyPartySlot` `comprarVaga` `abrirVagasPeloNivel` `botao-grupo` |
| [x] | Talents | value per zeny | `talentos` `evoluirTalento` `evoluirTalentoAteOMaximo` `botao-talentos` |
| [x] | Endless talent (after page V is full) | 20 points at most, 21,000 essence, no zeny; +1 to one stat for everybody. All in INT (+1-2% on casters, the other stats 0-2%, docs/notes/P15-endgame.md) when the field has more casters than physical dealers; points already placed stay | `evoluirSemFim` `onRedistribuirSemFim` |
| [~] | Costumes and enchants | v1.17.0, Wizards only: other classes showed no measurable gain | `encantar` `escolherEncanto` `ressortearEncanto` `vestirCostume` `liberarChapeuSimples` `guardarCostume` `sortearCostumeDeChefe` `botao-chapeus-simples` |
| [-] | Second enchant line | needs 5 different costumes of one slot, up to 60 MVP coins; coins go to the fixed-cast enchants first (+15% on L2) |  |
| [-] | Recycle spare costumes | max(1000, lv^2 x 5) = 25k z at Lv 70, under a minute of income; duplicates only come from random boxes | `reciclarCostume` `reciclarRepetidos` |
| [x] | Pets (game 1.1.0) | v1.27.0: handed out, bonuses chosen, tamer orders and challenges taken; never released, no map chosen for them. Six pets at the top level are a tie on L2 (note P9-pets-super-novice), so this is housekeeping | `guide-pets` `botao-pets` `equiparPet` `guardarPet` `escolherBonusDoPet` `escolherAparenciaDoPet` `aceitarEncomenda` `entregarEncomenda` `onEquipar` `onGuardar` `onSoltar` `onBonus` `onNome` `onAparencia` `onAceitar` `onDesafio` `pets` `ovos` `encomenda` `amizadeDosPets` `bonusDosPets` `desafiosDePet` `brutosOffline` |
| [~] | Super Novice (game 1.2.0, a Novice's choice from Lv 45) | v1.27.0: switch `superNovice`, off by default: 11-13% fewer kills than the Hunter it would replace (same note), so only ever an extra character | `super_novice` |
| [-] | Homunculus | The game levels and evolves it (Lv 50) by itself. Vanilmirth and Filir tie, Lif and Amistr are far behind; 3-4% of the party's damage, so the script never switches it (note P13) | `botao-homunculo` `escolherHomunculo` `evoluirHomunculo` `usarSkillDoHomunculo` `usarMoonlight` |

## Gear and items

| | Mechanic | State | Game names |
|---|---|---|---|
| [x] | Equip, refine | | `botao-equipar` `equiparMelhor` `equiparConjuntoMaisAlto` `refineEquipment` `refineLevel` `refineBonus` |
| [x] | Forge: craft, fuse, affixes, dismantle, convert | | `forja` `botao-forja` `fabricarPeca` `fundir` `fundirPeloPlano` `desmontarPeca` `converterFragmentos` `converterFragmentosDeArma` `trocarAfixo` `escolherAfixo` `sortearAfixoDeTroca` `ressortearAfixo` |
| [x] | Set stat and set bonus type (free switches) | measured on two maps: nothing clearly beats the game's defaults, Wizards already get -40% fixed cast; mana or life instead loses 14-24%. Left alone | `onAtributosDoConjunto` `onTipoDoConjunto` `onPapel` |
| [x] | Cards and album | | `cartas` `botao-cartas` `reciclarCarta` `reciclarSobrando` `entregarCostumesDoAlbum` |
| [x] | Selling, drop rules, padlocks, bag room | bag 135 pieces + 15 per two levels of Enlarge Weight Limit; the fusion pile is not counted (`docs/notes/P11-bag.md`) | `venda_automatica` `sellAllMaterials` `sellPriceFor` |
| [x] | Gifts, old boxes | since game 1.2.2 boss drops go straight to the bag; the script no longer opens the storage | `botao-armazem` `botao-de-caixa` `coletarDoArmazem` `coletarTudoDoArmazem` `abrirCaixaDoArmazem` `abrirCaixaAntiga` `guardarNoArmazem` `botao-mensagens` `resgatarPresente` `entregarPresenteDaPromocao` |
| [-] | Kitchen and food | measured in P16: attack speed potions bring the six nothing beside a Priest, element potions nothing on the present maps, a +5 dish 0-0.5% | `cozinha` `cozinhar` `guardarIngredientesDaCozinha` `comprarComida` `comerUm` `comerNoGrupo` `comerSozinho` |
| [-] | Own storage (game 1.2.2, 300 pieces) | the script sells, hands in or forges what it finds; only gear that did not fit a full bag lands there by itself | `onColetarTudo` `guardarPecaNoStorage` `guardarPilhaNoStorage` `onGuardarNoStorage` `onGuardarPeca` `onGuardarPilha` `onTirarPeca` `onTirarPilha` |
| [-] | Shop gear for zeny | drops and the forge are better | `buyEquipment` |
| [-] | Wardrobe (saved outfits of gear and build) | the script sets both directly | `trocarPecaDoConjunto` `botao-armario` `guardarNoArmario` `vestirDoArmario` `vestirArmarioDoGrupoSalvo` `guardarGrupo` |

## Hunting and fights

| | Mechanic | State | Game names |
|---|---|---|---|
| [x] | Map, hunting mode, puller, mercenary | | `escolherPuxadorDoGrupo` `contratarMercenaria` |
| [x] | Mini-bosses, MVP rooms, queue, collection | no MVP win seen live yet | `miniboss` `botao-fila` `onPularChefe` `iniciarFila` `avancarFila` `iniciarColeta` `coletarOChefe` |
| [x] | Fight speed in boss rooms and the Tower | v1.17.0 sets 3x once | `onVelocidade` |
| [x] | Boss profile | v1.21.0: a copy of the hunting settings without minimum targets, so area skills also hit a lone boss (21% faster, L2). A profile the player made is left alone | `onPerfilChefeChange` `onToggleSoEmChefe` `onToggleSoSuporteEmChefe` |
| [-] | Dodge and fight-back switches, preferred target, traps | six variants measured, all a tie (note P4-switches): defaults stay. No plan class uses traps | `onToggleNaoFogeDeArea` `onToggleNaoRevida` `onDefinirAlvoPreferido` `onAlternarArmadilha` |
| [-] | Branches that summon a boss | highest level² x 400 z for a mini and x 2,000 for an MVP (1.74M and 8.7M at Lv 66), doubling each time that day: far too dear for 1-2 coins | `usarGalho` |
| [x] | Arena | v1.18.0: 5 fights a day from Lv 60, bots first, 1 coin and 20k z per win. The player asked for it (ranked against others) | `lutarNaArena` |
| [x] | **Tower** | feature `tower`: climb when the climbers got stronger (Crusader, Wizard, Priest), else collect; leave when one stands. Hunting beats it for exp. `docs/notes/P3-tower.md` | `torre` `pagarAndar` `comprarFolhaDaTorre` `usarFolhaDaTorre` |
| [x] | **Relics** | feature `relics`: damage lines, class pieces (record 50), skill pieces (80), refine | `reliquias` `criarReliquia` `refinarReliquia` `trocarConjuntoDeReliquias` |
| [x] | Treasure Maps | | `mapas_do_tesouro` `abrirMapaAntigo` `guardarMapaAntigo` |
| [-] | Reroll a Treasure Map's rules | 10 armor fragments a reroll, about two chests' worth; the forge needs those for the 10-piece bonus | `resortearRegrasDoMapa` `resortearAteARegra` |
| [-] | Throw a Treasure Map away (game 1.2.3) | the script runs the stored maps one by one, and every run pays; a thrown one is gone for nothing | `onJogarFora` |
| [-] | Map Domain | measured: loses exp and zeny, and an Echo's win counting since 1.2.0 does not change that | `dominio` `conquistarMapa` `subirNivelDaGuilda` |
| [x] | Champions | hunted when met | `guardarCampeoes` |
| [x] | Offline hunting | uses the last map | `offline` `iniciarCatchUpOffline` `gastarContratoOffline` |

## Quests, collections, account

| | Mechanic | State | Game names |
|---|---|---|---|
| [x] | Quests, requests, dailies | a daily no map finishes within 3 h is swapped when it pays 3x the swap price (500 x top level), 3 a day at most; ready dailies wait while a weak carried member lowers the pay step (not past 20:00) | `botao-missoes` `iniciarMissao` `resgatarMissao` `aceitarPedido` `entregarPedido` `entregarDiaria` `trocarDiaria` |
| [x] | Season pass and attendance are claimed (today's cell only, costs nothing) | | `coletarPresenca` `resgatarDegrau` `resgatarTudoDaTemporada` `resgatarAtrasados` |
| [x] | Codex, gear Codex, Bestiary | | `codex` `botao-codex` `botao-bestiario` `abrirDegrau` `abrirDegrauDeConjunto` `entregarEmpilhavel` `entregarPeca` `entregarTudoNoCodex` `entregarOuGuardar` `entregarMarcosDoCodex` |
| [-] | Looks: hair, colors, aura, titles | no effect on fights | `botao-visual` `pintarCostume` `escolherAura` `escolherTitulo` |
| [-] | Account and guide windows | the player's | `botao-conta` `botao-guia` |

## Engine internals (nothing to decide)

`abrirBarraDeConjuracao` `abrirRodaNaEntrada` `avancarDeArea` `avancarPorAmostra` `comerPeloKyrie` `criarAndarDaTorre`
`criarPecaSimples` `criarPerfilDeChefe` `escolherSkillDeChefe` `gastarFlechaEncantada` `gastarKa` `guardarConquistasFeitas`
`guardarNoTalkieBox` `iniciarArea` `sortearCampeao` `sortearEstadosDeCarta`

## Window actions reviewed

Same thing as a mechanic above, by another button: `onAbandonar` `onAbrirCaixaDeConjunto` `onAbrirTesouros` `onAbrirTorre`
`onAllocateStat` `onAlternarPasso` `onAlternarSuporte` `onAlternarSuporteTotal` `onAlvoDeSuporte` `onArmario`
`onArmarioDaArena` `onBuy` `onColarSozinho` `onColarTodas` `onComer` `onComerUm` `onComidaAutomatica`
`onComidasAutomaticas` `onComprar` `onComprarCaixa` `onComprarComida` `onComprarFolha` `onComprarMapa` `onContratar`
`onCozinhar` `onCravar` `onDevolver` `onDevolverDaPilha` `onEncantar` `onEntregaAutomatica` `onEntregar`
`onEntregarDiaria` `onEntregarPedido` `onEquip` `onEquiparConjunto` `onEscolherCostume` `onEscolherEncanto`
`onEscolherTime` `onEvoluirAteOMaximo` `onEvoluirSemFim` `onExplorarTodos` `onFamiliasParaVender` `onFight`
`onFightPelaProva` `onFundirAte` `onGuardarIngredientes` `onLiberarSimples` `onLimparSlot` `onLimparSupportSlot`
`onLutar` `onLutarPelaProva` `onModoDaFila` `onMoveSupport` `onNovoSlot` `onPassoDaGuilda` `onPausarComida`
`onPorTodas` `onPorTodasDeSuporte` `onReabrirTorre` `onReciclarSobrando` `onRenascer` `onResetar` `onResgatar`
`onResortear` `onResortearAte` `onResortearTodos` `onRessortear` `onRessortearEncanto` `onRetomar` `onSellBackpack`
`onSetSlot` `onSubir` `onUnequip` `onUnequipAll` `onUsarGalho` `onUsarGrupo` `onVenderNoDrop` `onVestirArmario`
`onVestirSozinho` `onZerarEspera`

Player's own (chat, looks, names, saves, favorites, what happens on return): `onAlternarPrivado` `onAlternarPlagio`
`onAoVoltar` `onApagar` `onApagarGrupo` `onCampeaoNaHora` `onCidade` `onClearOfflineRoom` `onConnect` `onDepoisDoChefe`
`onDisconnectInto` `onEnviarAgora` `onEscolherAura` `onEscolherTitulo` `onFavorito` `onGrupoPadrao` `onGuardarGrupo`
`onOffline` `onPararDeRepetir` `onQuemAparece` `onRenomear` `onRenomearGrupo` `onReturnToTown` `onToggleFavorite`
`onTravarCostume` `onTrocarDeSave`

Window plumbing: `onAba` `onAbrir` `onAbrirBicho` `onAbrirCampeao` `onAbrirFila` `onAbrirMissoes` `onAbrirOffline`
`onAbrirRanking` `onAbrirRotacao` `onAcao` `onAdd` `onAplicar` `onBlur` `onChange` `onClick` `onClose` `onConcluir` `onConfirmar`
`onContextMenu` `onCriar` `onDetalhesChange` `onDoubleClick` `onDragEnd` `onDragOver` `onDragStart` `onDrop` `onEntrou`
`onError` `onFalar` `onFalarPedido` `onFechar` `onFila` `onFim` `onFocarSlot` `onFocus` `onIniciar` `onIr` `onIrPara`
`onKeyDown` `onLimparFiltro` `onMouseEnter` `onMouseLeave` `onMove` `onMover` `onMudar` `onOpenClasse` `onOpenConfig`
`onOpenRoomPicker` `onPagina` `onPasso` `onPercent` `onPickWhat` `onPointerCancel` `onPointerDown`
`onPointerDownCapture` `onPointerEnter` `onPointerLeave` `onPointerMove` `onPointerUp` `onReiniciar` `onSalvar`
`onReadyBeingFired` `onShaderError` `onScroll` `onSelecionar` `onSlot` `onSoltarSlot` `onSubmit` `onTirar` `onToggle` `onTrocarAba` `onVista` `onVitoria`
`onZerar`

## Runtime data in the save (nothing to decide)

`abriu` `activeBuffs` `ajustesAplicados` `allocatedStatPoints` `armazem` `armaEsquerdaVisual` `armaVisual` `auraEscolhida` `awaitingRoomSelection` `bossSpawned` `caixasAbertas` `cidade` `combo` `comidasComidas` `conquistasFeitas` `corridas` `costumesTravados` `criticoExtraAte` `currentHp` `currentSp` `encantosDaArma` `energyCoatUntil` `esferas` `esperasZeradas` `fimMs` `galhoDaVez` `galhos` `gastos` `homunculoEscolhido` `homunculos` `imageSmoothingEnabled` `imageSmoothingQuality` `inheritedSkillPoints` `inicioMs` `isBoss` `jaTeveVocacao` `killCount` `ladderPrivado` `lastTickTimestamp` `linhagemDoRenascido` `loopEnabled` `mensagensResgatadas` `missaoAtual` `missoesIniciadas` `missoesResgatadas` `missoesVistas` `monsterAttackReadyAt` `naCidade` `noMapa` `numero` `offlineTime` `onerror` `onmessage` `ordemNaTela` `osiris` `pagos` `paraORanking` `pedidos` `peloGalho` `pendingRespawns` `pneumaAte` `presenca` `protegidoPor` `proxima` `quedas` `recompensasUnicas` `recorde` `roomStats` `sala` `salaAntesDoChefe` `search` `sementeDaConta` `semRecompensa` `skillCooldowns` `spawnCenter` `temaDaTela` `terraProtegidaAte` `torreRecorde` `ultimaCorrida` `ultimaQueda` `vendido` `vivo` `homunculo` `zIndex`

## Guide pages and saved settings, decided in the Phase 1 audit

Details and code evidence: `docs/notes/A1.md` to `A6.md`. Work that follows from them: `ROADMAP.md`.

| Status | What | Names |
|---|---|---|
| [x] | Guide pages read against code and script | `guide-primeiros-passos` `guide-cacada` `guide-offline` `guide-status-e-builds` `guide-skills-e-rotacao` `guide-classes` `guide-equipamento` `guide-armario` `guide-visual` `guide-grupo` `guide-chefes` `guide-debuffs` `guide-torre` `guide-reliquias` `guide-poder` `guide-forja` `guide-cartas` `guide-codex` `guide-talentos` `guide-missoes` `guide-loja-mvp` `guide-configuracoes` `guide-consulta-itens` `guide-consulta-skills` `guide-licoes` |
| [-] | Fixed map area: off on every normal map, no bonus to gain | `areaEscolhida` |
| [-] | Offline map: only the player sets one ("Hunt offline"); left as chosen | `offlineRoomId` |
| [-] | After a boss: "caca" | saves about 20 s per fight; only first wins are fought, a few per week | `depoisDoChefe` |
| [-] | Queue and hunt defaults are right; the script changes maps itself; it turns the queue's "fight" switch on only for a rematch (P12) | `modoDaFila` `filaDeCaca` `aoVoltar` `campeaoNaHora` `chefesFavoritos` |
| [-] | No effect found in the engine, or tutorial only | `stamina` `cacadaDeTreino` |
| [-] | Support options: defaults fit the plan classes | `alvoDeSuporte` `suporteTotal` `apoiador` |
| [-] | Wardrobe: free build and gear swap for bosses, Tower, Arena | boss settings already cover the rotation (4 of 4 wins); a second build needs its own skill points plan for a few fights per week | `armario` `armarioDaArena` `vagaDoArmario` `vestirSozinho` |
| [-] | Set bonus type and stats: the class defaults are best | `tipoDoConjunto` `atributosDoConjunto` `principal` `secundario` |
| [-] | Saved parties | the script seats the party itself; Tower and Arena choose their three without touching the field | `gruposSalvos` `grupoPadrao` `lider` |
| [x] | Tower team and mode | best three without a repeated class, climbs or collects (note P3-tower) | `escolhidos` `modo` `companheiros` |
| [-] | Relic sets: one set is enough at first | `conjuntoDeReliquia` `reliquiasGuardadas` |
| [-] | Game's own auto Codex and auto food: they ignore the script's reserves. The player's own auto food is left alone | `codexAutomatico` `comidaAutomatica` `comidaAutomaticaPausada` |
| [ ] | Endless attribute talent: 20 points, INT planned (docs/notes/P15-endgame.md) | `talentosAtributos` |
| [-] | Spread hunting: all gather on a champion (game default since 1.2.5) or not: the default stays, not measured | `semJuntarNoCampeao` `onSetJuntarNoCampeao` |
| [-] | "Where does it drop" link in the bag: opens the item search, for the player | `onOndeCai` |

## Next, in order

1. Tower and relics, before the party reaches Lv 70.
2. Boss profile, then the dodge and target switches: free settings, never measured.
3. Kitchen for MVP fights (only after a lost first fight).
4. Second enchant line.
