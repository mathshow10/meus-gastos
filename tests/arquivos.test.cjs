/* A lista de arquivos do app fica igual em todo lugar: index.html (ordem dos scripts), sw.js (o que
   fica guardado para funcionar sem internet) e o carregador dos testes (tests/lib/app.cjs). */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { EXTRAS } = require('./lib/app.cjs');

const DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, '..'));
const ler = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const scripts = [...ler('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const sw = ler('sw.js');
const guardados = JSON.parse(/var ARQUIVOS = (\[[\s\S]*?\]);/.exec(sw)[1]);

teste('todo script do index.html existe; config.js vem primeiro e js/app.js depois de todos os js/', () => {
  for (const s of scripts) assert.ok(fs.existsSync(path.join(DIR, s)), s + ' não existe');
  assert.strictEqual(scripts[0], 'config.js');
  const doApp = scripts.filter(s => s.startsWith('js/'));
  assert.strictEqual(doApp[doApp.length - 1], 'js/app.js');
  assert.ok(doApp.indexOf('js/util.js') === 0 && doApp.indexOf('js/contas.js') < doApp.indexOf('js/armazem.js'));
});

teste('todo arquivo de js/ está no index.html (nenhum esquecido) e se registra em window.MG', () => {
  for (const f of fs.readdirSync(path.join(DIR, 'js'))) {
    assert.ok(scripts.includes('js/' + f), 'js/' + f + ' não está no index.html');
    const texto = ler('js/' + f);
    assert.match(texto, /\}\)\(window\.MG = window\.MG \|\| \{\}\);\s*$/, 'js/' + f + ' não termina registrando em window.MG');
    assert.ok(!/\bimport\b|\bexport\b/.test(texto.replace(/"[^"]*"|\/\/.*$/gm, '')), 'js/' + f + ' usa import/export (o app não tem build)');
  }
});

teste('sw.js guarda todos os scripts, na ordem do index.html, e só arquivos que existem', () => {
  assert.deepStrictEqual(guardados.filter(f => /\.js$/.test(f)), scripts);
  for (const f of guardados) if (f !== './') assert.ok(fs.existsSync(path.join(DIR, f)), 'sw.js guarda ' + f + ', que não existe');
  assert.match(sw, /var VERSAO = "meus-gastos-v\d+";/);
});

teste('o carregador dos testes deixa de fora só os arquivos de visual', () => {
  for (const e of EXTRAS) assert.ok(scripts.includes(e), e + ' não está no index.html');
  assert.ok(!EXTRAS.some(e => e.startsWith('js/')));
});
