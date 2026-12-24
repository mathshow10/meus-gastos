/* Robustez no Chromium de verdade (docs/ROBUSTEZ.md). Uso: node tests/e2e-robustez.mjs [pasta-do-app]
   (o tests/rodar.cjs roda com --e2e). Confere:
   - duas abas do app abertas: o evento "storage" faz uma ver o que a outra gravou, e nada é gravado por cima;
   - celular cheio de verdade (QuotaExceededError do Chromium): aviso de erro, nada some em silêncio;
   - 5 anos de dados com a CPU 6x mais lenta: abrir e cada ação abaixo de limites folgados (os números
     de verdade ficam no docs/ROBUSTEZ.md; aqui é só para pegar uma piora grande). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(process.argv[2] || path.join(AQUI, '..'));
const require = createRequire(path.join(AQUI, 'x.cjs'));
const scMod = require('@sparticuz/chromium');
const sc = scMod.default || scMod;
const { gerar } = require(path.join(APP, 'tools', 'gerar-dados.cjs'));

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
async function portaLivre() {
  const ini = (+process.env.PORTA_INICIAL || 8200) + 100;
  for (let p = ini + Math.floor(Math.random() * 50); p < ini + 100; p++) {
    const livre = await new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(p, '127.0.0.1'); });
    if (livre) return p;
  }
  throw new Error('sem porta livre');
}
const porta = await portaLivre();
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const arq = path.join(APP, path.normalize(p).replace(/^(\.\.[\/\\])+/, ''));
  if (!arq.startsWith(APP) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(arq).pipe(res);
});
await new Promise(ok => srv.listen(porta, '127.0.0.1', ok));
const URL_APP = `http://127.0.0.1:${porta}/index.html`;

const resultado = { ok: 0, falhou: 0, pendente: 0 };
function checar(cond, msg, detalhe) {
  if (cond) { resultado.ok++; console.log('OK  ' + msg); }
  else { resultado.falhou++; console.log('FALHOU ' + msg + (detalhe ? '\n      ' + (typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)) : '')); }
}

const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true, locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
const erros = [];
// relógio em 24/12/2026 (andando), sem mexer no performance.now
await ctx.addInitScript(alvo => {
  const R = Date, dif = alvo - R.now();
  function D(...a) { if (!(this instanceof D)) return new R(R.now() + dif).toString(); return a.length ? new R(...a) : new R(R.now() + dif); }
  D.prototype = R.prototype; D.now = () => R.now() + dif; D.UTC = R.UTC; D.parse = R.parse;
  window.Date = D;
}, Date.parse('2026-12-24T15:00:00-03:00'));
async function novaAba() {
  const p = await ctx.newPage();
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL_APP);
  return p;
}
const anotar = (page, valor, cat) => page.evaluate(([valor, cat]) => {
  document.querySelector('.aba[data-aba="anotar"]').click();
  for (const k of valor) document.querySelector('#tecladoPrincipal .tecla[data-tecla="' + (k === ',' ? ',' : k) + '"]').click();
  document.getElementById('btnProximo').click();
  document.querySelector('#categorias .categoria[data-cat="' + cat + '"]').click();
  return document.getElementById('avisoTexto').textContent;
}, [valor, cat]);
const gastos = page => page.evaluate(() => JSON.parse(localStorage.getItem('meusGastos.v1') || '[]').map(g => g.valor).sort((a, b) => a - b));

try {
  /* ---------- duas abas ---------- */
  const a = await novaAba();
  await a.evaluate(() => { localStorage.clear(); localStorage.setItem('meusGastos.presenteVisto', '1'); });
  await a.reload();
  const b = await novaAba();
  await anotar(a, '20', 'lanche');
  await b.waitForTimeout(150); // o evento "storage" chega na outra aba
  await anotar(b, '30', 'farmacia');
  await a.waitForTimeout(150);
  checar(JSON.stringify(await gastos(b)) === '[2000,3000]', 'duas abas: a B gravou com o gasto que a A anotou', await gastos(b));
  checar((await a.locator('#topoValor').textContent()).replace(/\u00a0/g, ' ') === 'R$ 50,00', 'duas abas: o topo da A mostra o gasto da B', await a.locator('#topoValor').textContent());
  checar(JSON.stringify(await a.evaluate(() => MG.dados.gastos.map(g => g.valor).sort((x, y) => x - y))) === '[2000,3000]', 'duas abas: a memória da A também');
  await b.close();

  /* ---------- celular cheio de verdade ---------- */
  await a.evaluate(() => {
    let lo = 0, hi = 12 * 1024 * 1024;
    while (hi - lo > 64) { const m = (lo + hi) >> 1; try { localStorage.setItem('outroApp.lixo', 'x'.repeat(m)); lo = m; } catch (e) { hi = m; } }
    localStorage.setItem('outroApp.lixo', 'x'.repeat(lo));
  });
  await a.reload();
  const antes = await a.evaluate(() => localStorage.getItem('meusGastos.v1'));
  const aviso = await anotar(a, '25', 'lanche');
  checar(/^⚠️ Não consegui guardar: o espaço do app no celular acabou\. Guarde uma cópia\./.test(aviso), 'celular cheio: aviso de erro (não "Anotado")', aviso);
  checar((await a.locator('#topoValor').textContent()).replace(/\u00a0/g, ' ') === 'R$ 50,00', 'celular cheio: o gasto não guardado não entra no topo');
  checar(await a.evaluate(() => localStorage.getItem('meusGastos.v1')) === antes, 'celular cheio: o que estava guardado continua igual');
  await a.evaluate(() => document.querySelector('.aba[data-aba="mes"]').click());
  checar(await a.locator('#faixaCopia.faixa-espaco').isVisible(), 'celular cheio: faixa vermelha de espaço quase cheio no Meu mês');
  await a.evaluate(() => localStorage.removeItem('outroApp.lixo'));
  await a.reload();
  checar(/Anotado/.test(await anotar(a, '25', 'lanche')), 'espaço liberado: volta a anotar');
  checar(JSON.stringify(await gastos(a)) === '[2000,2500,3000]', 'nada se perdeu', await gastos(a));
  await a.close();

  /* ---------- 5 anos de dados, CPU 6x mais lenta ---------- */
  const p = await novaAba();
  await p.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, gerar({ anos: 5, ate: '2026-12-24' }));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await p.reload({ waitUntil: 'load' });
  const abrir = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n.loadEventEnd - n.startTime; });
  const t = await p.evaluate(() => {
    const ms = f => { const t0 = performance.now(); f(); void document.body.offsetHeight; return Math.round(performance.now() - t0); };
    const clicar = s => document.querySelector(s).click();
    const r = {};
    clicar('#tecladoPrincipal .tecla[data-tecla="7"]'); clicar('#btnProximo');
    r.anotar = ms(() => clicar('#categorias .categoria[data-cat="lanche"]'));
    r.meuMes = ms(() => clicar('.aba[data-aba="mes"]'));
    r.diaADia = ms(() => clicar('.segmento[data-visao="dias"]'));
    r.contas = ms(() => clicar('.aba[data-aba="contas"]'));
    return r;
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('      5 anos, CPU 6x lenta (ms): ' + JSON.stringify(Object.assign({ abrir: Math.round(abrir) }, t)));
  checar(abrir < 1500, '5 anos: abrir em menos de 1,5 s (meta 1 s; folga para máquina ocupada)', abrir);
  for (const [k, v] of Object.entries(t)) checar(v < 600, `5 anos: ${k} em menos de 600 ms (meta 300 ms; folga para máquina ocupada)`, v);
  checar(erros.length === 0, 'nenhum erro de JS', erros);
} finally {
  await browser.close();
  srv.close();
}
console.log(`@@RESUMO ${JSON.stringify(resultado)}`);
process.exitCode = resultado.falhou ? 1 : 0;
