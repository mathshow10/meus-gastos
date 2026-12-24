#!/usr/bin/env node
/* Mede o app com anos de dados (tools/gerar-dados.cjs) no Chromium com a CPU 6x mais lenta (celular fraco).
   Uso (de dentro da pasta do app): node tools/medir-desempenho.mjs [anos=5] [lentidao=6] [porta=10150]
   Mostra, em milissegundos (mediana de 5 vezes): abrir o app, anotar um gasto, abrir Meu mês, Dia a dia,
   Contas, Procurar, guardar e recuperar a cópia. E o espaço usado no localStorage e o limite medido
   neste navegador (enche até dar QuotaExceededError). Resultados em docs/ROBUSTEZ.md. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(AQUI, '..');
const require = createRequire(path.join(AQUI, 'x.cjs'));
const scMod = require('@sparticuz/chromium');
const sc = scMod.default || scMod;
const { gerar, tamanho } = require('./gerar-dados.cjs');

const ANOS = +process.argv[2] || 5, LENTO = +process.argv[3] || 6, PORTA = +process.argv[4] || 10150;
const VEZES = 5;

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const arq = path.join(APP, path.normalize(p).replace(/^(\.\.[\/\\])+/, ''));
  if (!arq.startsWith(APP) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(arq).pipe(res);
});
await new Promise(ok => srv.listen(PORTA, '127.0.0.1', ok));
const URL_APP = `http://127.0.0.1:${PORTA}/index.html`;

const storage = gerar({ anos: ANOS, ate: '2026-12-24' });
const nGastos = JSON.parse(storage['meusGastos.v1']).length;
const copiaArq = path.join(os.tmpdir(), 'meus-gastos-copia-medida.json');

const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true, locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', acceptDownloads: true });
const page = await ctx.newPage();
const erros = [];
page.on('pageerror', e => erros.push(e.message));
// relógio em 24/12/2026 15h (andando), sem mexer no performance.now (o clock do Playwright mexe)
await page.addInitScript(alvo => {
  const R = Date, dif = alvo - R.now();
  function D(...a) { if (!(this instanceof D)) return new R(R.now() + dif).toString(); return a.length ? new R(...a) : new R(R.now() + dif); }
  D.prototype = R.prototype; D.now = () => R.now() + dif; D.UTC = R.UTC; D.parse = R.parse;
  window.Date = D;
}, Date.parse('2026-12-24T15:00:00-03:00'));
await page.goto(URL_APP);
await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: LENTO });

const med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const res = {};
async function medir(nome, fn) {
  const t = [];
  for (let i = 0; i < VEZES; i++) t.push(await fn(i));
  res[nome] = Math.round(med(t));
}
/* Mede o trabalho síncrono de um toque, com o cálculo de estilo e de posição (layout) que ele causa */
const toque = (sel, antes) => page.evaluate(([sel, antes]) => {
  if (antes) for (const s of antes) document.querySelector(s).click();
  const t = performance.now();
  document.querySelector(sel).click();
  document.body.getBoundingClientRect(); getComputedStyle(document.body).color;
  void document.body.offsetHeight;
  return performance.now() - t;
}, [sel, antes || null]);

await medir('abrir', async () => {
  await page.reload({ waitUntil: 'load' });
  return page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n.loadEventEnd - n.startTime; });
});
await medir('anotar', async () => {
  await page.evaluate(() => {
    document.querySelector('.aba[data-aba="anotar"]').click();
    for (const k of ['1', '2', ',', '5']) document.querySelector('#tecladoPrincipal .tecla[data-tecla="' + k + '"]').click();
    document.getElementById('btnProximo').click();
  });
  return toque('#categorias .categoria[data-cat="lanche"]');
});
await medir('meuMes', async () => { await page.evaluate(() => document.querySelector('.aba[data-aba="anotar"]').click()); return toque('.aba[data-aba="mes"]'); });
await medir('diaADia', async () => {
  await page.evaluate(() => { document.querySelector('.segmento[data-visao="resumo"]').click(); });
  return toque('.segmento[data-visao="dias"]');
});
await medir('contas', async () => { await page.evaluate(() => document.querySelector('.aba[data-aba="anotar"]').click()); return toque('.aba[data-aba="contas"]'); });
await medir('procurar', async () => {
  await page.evaluate(() => { document.querySelector('.aba[data-aba="mes"]').click(); });
  const t = await page.evaluate(() => {
    const t0 = performance.now();
    document.getElementById('btnProcurar').click();
    const campo = document.querySelector('.campo-procurar');
    campo.value = 'farmacia';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    void document.body.offsetHeight;
    return performance.now() - t0;
  });
  await page.evaluate(() => MG.janelas && document.querySelectorAll('.janela-fundo').forEach(j => j.remove()));
  return t;
});
await medir('guardarCopia', async () => {
  const baixar = page.waitForEvent('download');
  const t = await toque('#btnCopia');
  const d = await baixar; await d.saveAs(copiaArq);
  return t;
});
await medir('recuperarCopia', async () => {
  await page.evaluate(() => { window.__t0 = 0; document.getElementById('avisoTexto').textContent = ''; });
  await page.evaluate(() => { window.__t0 = performance.now(); });
  await page.setInputFiles('#arquivoCopia', copiaArq);
  await page.waitForFunction(() => /já estavam|Recuperei|Não consegui/.test(document.getElementById('avisoTexto').textContent));
  return page.evaluate(() => performance.now() - window.__t0);
});
const espaco = await page.evaluate(() => {
  let s = 0; const porChave = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const n = (k.length + localStorage.getItem(k).length) * 2; s += n; porChave[k] = n; }
  return { usado: s, porChave };
});
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
// limite deste navegador: enche uma chave de teste até não caber mais (busca binária, em caracteres)
const limite = await page.evaluate(() => {
  const k = 'meusGastos.__teste'; let lo = 0, hi = 12 * 1024 * 1024;
  while (hi - lo > 1024) {
    const mid = (lo + hi) >> 1;
    try { localStorage.setItem(k, 'x'.repeat(mid)); lo = mid; } catch (e) { hi = mid; }
  }
  localStorage.removeItem(k);
  let usado = 0; for (let i = 0; i < localStorage.length; i++) { const kk = localStorage.key(i); usado += kk.length + localStorage.getItem(kk).length; }
  return { caracteresLivres: lo, caracteresUsados: usado };
});
await browser.close(); srv.close();

const MB = b => (b / 1048576).toFixed(2) + ' MB';
const total = limite.caracteresLivres + limite.caracteresUsados;
console.log(JSON.stringify({ anos: ANOS, lentidao: LENTO, gastos: nGastos, ms: res, erros }, null, 1));
console.log(`espaço: ${MB(espaco.usado)} (UTF-16); gerador: ${MB(tamanho(storage))}`);
console.log(`limite medido: ~${(total / 1048576).toFixed(2)} M caracteres (${MB(total * 2)} em UTF-16); usado ${(limite.caracteresUsados / total * 100).toFixed(0)}%`);
for (const [k, v] of Object.entries(espaco.porChave)) console.log('  ' + k + ': ' + MB(v));
