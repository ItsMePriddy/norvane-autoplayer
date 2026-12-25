// Which game mechanics does MECHANICS.md not mention? node coverage.js <game bundle index-*.js>
// Reads the game's own unlock list, its main windows, every action its engine exports, every window action
// (onSomething; one the script uses counts as covered), every Guide page and every field the save or a window writes.
// Names under "## Not decided yet" in MECHANICS.md are reported as open. Exit code 1 = gaps or open names.
const fs = require('fs'), path = require('path');
const t = fs.readFileSync(process.argv[2], 'utf8'), doc = fs.readFileSync(path.join(__dirname, 'MECHANICS.md'), 'utf8'), script = fs.readFileSync(path.join(__dirname, 'norvane-autoplayer.user.js'), 'utf8');
const names1 = (x) => new Set([...x.matchAll(/`([\w-]+)`/g)].map((m) => m[1]));
const [decided, undecided = ''] = doc.replace(/\r\n/g, '\n').split('\n## Not decided yet\n'), later = undecided.indexOf('\n## ');
const known = names1(decided + (later < 0 ? '' : undecided.slice(later))), open = names1(later < 0 ? undecided : undecided.slice(0, later));
const at = t.indexOf('sellAllMaterials:'); if (at < 0) throw new Error('engine export table not found');
const names = new Set([...t.slice(Math.max(0, at - 60000), at + 60000).matchAll(/[{,](\w+):[\w$]+(?=[,}])/g)].map((m) => m[1]));
const verb = /^(abrir|aceitar|alimentar|ativar|avancar|buy|cacar|chamar|coletar|colher|comer|comprar|conquistar|contratar|converter|cozinhar|cravar|criar|derrotar|desafiar|desbloquear|desmontar|doar|encantar|encaixar|entregar|equipar|escolher|estudar|evoluir|explorar|fabricar|fundir|gastar|guardar|iniciar|investir|liberar|lutar|maximizar|pagar|pintar|receber|reciclar|refin|renascer|resgatar|resortear|ressortear|sell|sortear|subir|trocar|usar|vestir)/;
const word = (n) => new RegExp('\\b' + n + '\\b').test(script), all = (re, x) => [...x.matchAll(re)].map((m) => m[1]);
const cut = (from, to, what) => { const a = t.indexOf(from), b = to ? t.indexOf(to, a) : a; if (a < 0 || b < 0) throw new Error(what + ' not found'); return [a, b]; };
const [g0, g1] = cut('=[{id:"primeiros-passos"', '{id:"licoes",grupo', 'Guide pages');
const [l0] = cut('modoDeCacada:["espalhado","junto","puxar"].find(', '', 'save loader'), loader = t.slice(l0 - 9000, l0 + 9000);
const u0 = t.search(/\w\.modoDeCacada=[\w$]+,[\w$]+\(\)\}/), ui = t.slice(u0 - 50000); if (u0 < 0) throw new Error('window code not found'); // variable names change with every build
const fields = [...all(/([a-z]\w{3,}):(?:typeof )?[a-z]\.(?=\1)/g, loader), ...all(/(?<![\w$])a\.([a-z]\w{3,})=(?!=)/g, loader), ...all(/!==void 0\?\{([a-z]\w{3,}):[a-z]\}/g, t),
  ...all(/(?<![\w$.])[\w$]+(?:\.current|\(\))?(?:\.party|\.progress)?\.([a-z][A-Za-z]{3,})(?:\?\?)?=(?![=>])/g, ui)];
const groups = {
  'guide pages': [...all(/\{id:"([a-z0-9-]+)",grupo:"/g, t.slice(g0, g1)), 'licoes'].map((x) => 'guide-' + x),
  'saved settings': fields.filter((n) => !word(n)),
  unlocks: [...t.matchAll(/\{id:"(\w+)",rotulo:"[^"]+",descricao:"/g)].map((m) => m[1]),
  windows: [...t.matchAll(/"data-guia":"(botao-[\w-]+)"/g)].map((m) => m[1]),
  'window actions': [...t.matchAll(/[,{](on[A-Z]\w+):/g)].map((m) => m[1]).filter((n) => !new RegExp('\\b' + n + '\\b').test(script)),
  'engine actions': [...names].filter((n) => verb.test(n)),
};
let gaps = 0; const seen = new Set();
for (const [g, l] of Object.entries(groups)) {
  const list = [...new Set(l)].sort(), un = list.filter((x) => open.has(x)), miss = list.filter((x) => !known.has(x) && !open.has(x)); list.forEach((x) => seen.add(x)); gaps += miss.length + un.length;
  console.log(`${g}: ${list.length - miss.length - un.length} of ${list.length} decided${un.length ? `, ${un.length} open` : ''}${miss.length ? '\n  missing: ' + miss.join(' ') : ''}`);
}
if (process.argv.includes('--open')) console.log('open: ' + [...open].filter((x) => seen.has(x)).join(' '));
process.exit(gaps ? 1 : 0);
