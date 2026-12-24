/* A demonstração (página de teste) sai do repositório com tools/montar-demo.cjs (R-23)
   e os dados de exemplo do demo/demo.js abrem certo no app atual. */
process.env.TZ = process.env.TZ || 'America/Sao_Paulo';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawnSync } = require('child_process');
const { JSDOM, VirtualConsole } = require('jsdom');
const { teste } = require('./lib/teste.cjs');

const DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, '..'));
const SAIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-demo-'));
process.on('exit', () => { try { fs.rmSync(SAIDA, { recursive: true, force: true }); } catch (e) {} });

function montar() {
  const r = spawnSync(process.execPath, [path.join(DIR, 'tools', 'montar-demo.cjs'), SAIDA], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr || r.stdout);
}

/* Abre dist-demo/app/index.html no jsdom, rodando os scripts na ordem do HTML */
function abrirDemo(hash) {
  const app = path.join(SAIDA, 'app');
  const html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) erros.push(e.message); });
  vc.on('error', (...a) => erros.push(a.join(' ')));
  const semScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(semScripts, { url: 'https://exemplo.github.io/demo/app/index.html' + hash, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  for (const m of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
    try { w.eval(m[1] ? fs.readFileSync(path.join(app, m[1]), 'utf8') : m[2]); } catch (e) { erros.push((m[1] || 'cabeça') + ': ' + e.message); }
  }
  return { w, d: w.document, erros };
}

teste('montar-demo gera a página de teste e o app com MG_LS, demo.js antes de tudo e sem service worker', () => {
  montar();
  assert.ok(fs.existsSync(path.join(SAIDA, 'index.html')));
  const pagina = fs.readFileSync(path.join(SAIDA, 'index.html'), 'utf8');
  assert.match(pagina, /src="app\/index\.html#exemplo"/);
  const html = fs.readFileSync(path.join(SAIDA, 'app', 'index.html'), 'utf8');
  const ordem = [...html.matchAll(/<script(?: src="([^"]+)")?>/g)].map(m => m[1] || 'cabeça');
  assert.strictEqual(ordem[0], 'demo.js');
  assert.ok(ordem.indexOf('demo.js') < ordem.indexOf('cabeça') && ordem.indexOf('cabeça') < ordem.indexOf('config.js'));
  for (const f of fs.readdirSync(path.join(SAIDA, 'app'), { recursive: true }).filter(f => /\.(js|html)$/.test(f) && f !== 'demo.js')) {
    assert.ok(!/\blocalStorage\b/.test(fs.readFileSync(path.join(SAIDA, 'app', f), 'utf8')), f + ' ainda usa localStorage');
  }
  assert.ok(!fs.existsSync(path.join(SAIDA, 'app', 'sw.js')));
  assert.ok(!/serviceWorker\.register/.test(fs.readFileSync(path.join(SAIDA, 'app', 'js', 'app.js'), 'utf8')));
  // o roteiro fala das funções novas
  for (const t of ['Pagou como?', 'Já paguei', 'Procurar', 'Limpar']) assert.ok(pagina.includes(t), 'roteiro sem ' + t);
  assert.strictEqual((pagina.match(/<li>/g) || []).length, 8);
});

teste('montar-demo não apaga uma pasta que não é demonstração', () => {
  const outra = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-outra-'));
  fs.writeFileSync(path.join(outra, 'importante.txt'), 'não apague');
  const r = spawnSync(process.execPath, [path.join(DIR, 'tools', 'montar-demo.cjs'), outra], { encoding: 'utf8' });
  assert.notStrictEqual(r.status, 0);
  assert.ok(fs.existsSync(path.join(outra, 'importante.txt')));
  fs.rmSync(outra, { recursive: true, force: true });
});

teste('#exemplo: os dados de exemplo abrem sem erro, com cartão e Jorjão de compras, parcelas e anotações', () => {
  const a = abrirDemo('#exemplo');
  assert.deepStrictEqual(a.erros, []);
  const ls = k => JSON.parse(a.w.MG_LS.getItem(k));
  const contas = ls('meusGastos.contas');
  assert.deepStrictEqual(contas.map(c => c.id + ':' + c.tipo), ['cartao:compras', 'jorjao:compras', 'luz:fixa']);
  const g = ls('meusGastos.v1');
  assert.ok(g.some(x => x.forma === 'cartao' && x.parcelas === 3));
  assert.ok(g.some(x => x.forma === 'jorjao'));
  assert.ok(g.some(x => x.nota));
  assert.ok(!(ls('meusGastos.estragados') || []).length, 'nenhum gasto de exemplo foi recusado pelo app');
  assert.ok(a.d.getElementById('presente').hidden, 'com exemplo não mostra a mensagem');
  assert.notStrictEqual(a.d.getElementById('topoValor').textContent, 'R$ 0,00');
  // nada foi para o localStorage de verdade sem o prefixo demo.
  for (let i = 0; i < a.w.localStorage.length; i++) assert.match(a.w.localStorage.key(i), /^demo\./);
});

teste('#zero: começa do zero, com a mensagem de Natal', () => {
  const a = abrirDemo('#zero');
  assert.deepStrictEqual(a.erros, []);
  assert.ok(!a.d.getElementById('presente').hidden);
});
