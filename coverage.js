// Which game mechanics does MECHANICS.md not mention? node coverage.js <game bundle index-*.js>
// Reads the game's own unlock list, its main windows, every action its engine exports and every window action
// (onSomething; one the script uses counts as covered). Exit code 1 = gaps.
const fs = require('fs'), path = require('path');
const t = fs.readFileSync(process.argv[2], 'utf8'), doc = fs.readFileSync(path.join(__dirname, 'MECHANICS.md'), 'utf8'), script = fs.readFileSync(path.join(__dirname, 'norvane-autoplayer.user.js'), 'utf8');
const known = new Set([...doc.matchAll(/`([\w-]+)`/g)].map((m) => m[1]));
const at = t.indexOf('sellAllMaterials:'); if (at < 0) throw new Error('engine export table not found');
const names = new Set([...t.slice(Math.max(0, at - 60000), at + 60000).matchAll(/[{,](\w+):[\w$]+(?=[,}])/g)].map((m) => m[1]));
const verb = /^(abrir|aceitar|alimentar|ativar|avancar|buy|cacar|chamar|coletar|colher|comer|comprar|conquistar|contratar|converter|cozinhar|cravar|criar|derrotar|desafiar|desbloquear|desmontar|doar|encantar|encaixar|entregar|equipar|escolher|estudar|evoluir|explorar|fabricar|fundir|gastar|guardar|iniciar|investir|liberar|lutar|maximizar|pagar|pintar|receber|reciclar|refin|renascer|resgatar|resortear|ressortear|sell|sortear|subir|trocar|usar|vestir)/;
const groups = {
  unlocks: [...t.matchAll(/\{id:"(\w+)",rotulo:"[^"]+",descricao:"/g)].map((m) => m[1]),
  windows: [...t.matchAll(/"data-guia":"(botao-[\w-]+)"/g)].map((m) => m[1]),
  'window actions': [...t.matchAll(/[,{](on[A-Z]\w+):/g)].map((m) => m[1]).filter((n) => !new RegExp('\\b' + n + '\\b').test(script)),
  'engine actions': [...names].filter((n) => verb.test(n)),
};
let gaps = 0;
for (const [g, l] of Object.entries(groups)) { const all = [...new Set(l)].sort(), miss = all.filter((x) => !known.has(x)); gaps += miss.length; console.log(`${g}: ${all.length - miss.length} of ${all.length} covered${miss.length ? '\n  missing: ' + miss.join(' ') : ''}`); }
process.exit(gaps ? 1 : 0);
