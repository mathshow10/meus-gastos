// Zoom da página 150% (262 px) e 200% (196 px), letra Normal e Muito grande: o que sai da tela ou é cortado.
// Uso: npx http-server . -p 10650 -s -c-1 &  depois  node tools/a11y-reflow150.mjs  (SAIDA=pasta, PORTA=porta)
// Checagens dinâmicas: foco/Tab, regiões vivas, Natal, Como usar, movimento, zoom 200%, paisagem, espaçamento de texto,
// contraste medido em pixel nos fundos com degradê, contraste de bordas/indicadores (não-texto).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const require = createRequire('/home/user/wt-a11y/x.cjs');
const scMod = require('@sparticuz/chromium');
const sc = scMod.default || scMod;
const BASE = 'http://127.0.0.1:' + (process.env.PORTA || 10650) + '/index.html';
const OUT = process.env.SAIDA || '/tmp/a11y-auditoria';
const SHOTS = path.join(OUT, 'prints');

let semente = fs.readFileSync('/home/user/wt-a11y/demo/demo.js', 'utf8')
  .replace('var PREFIXO = "demo.";', 'var PREFIXO = "";')
  .replace('var pedido = (location.hash || "").slice(1);',
    'var pedido = sessionStorage.getItem("semeado") ? "" : "exemplo"; sessionStorage.setItem("semeado", "1"); var __primeira = pedido === "exemplo";');
semente += `
;(function(){ try {
  if (sessionStorage.getItem("aparenciaPosta")) return;
  sessionStorage.setItem("aparenciaPosta","1");
  var v = window.__VARIANTE || {};
  localStorage.setItem("meusGastos.aparencia", JSON.stringify({ ajudaVista: v.ajudaVista !== false, letra: v.letra || "normal", contraste: !!v.contraste }));
  if (v.natal) localStorage.removeItem("meusGastos.presenteVisto");
} catch(e){} })();`;

async function abrir(variante = {}, op = {}) {
  const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
  const ctx = await browser.newContext({
    viewport: op.viewport || { width: 393, height: 851 }, deviceScaleFactor: op.dsf || 2.75,
    isMobile: op.isMobile !== false, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
    reducedMotion: op.reducedMotion || 'no-preference',
  });
  await ctx.addInitScript(`window.__VARIANTE = ${JSON.stringify(variante)};`);
  await ctx.addInitScript(semente);
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto(BASE);
  await page.waitForTimeout(300);
  return { page, erros, fechar: async () => { await ctx.close(); await browser.close(); } };
}
async function digitar(page, valor) { for (const ch of valor) await page.click(`#tecladoPrincipal .tecla[data-tecla="${ch}"]`); }
const R = {};

const DESCREVER_FOCO = () => {
  const e = document.activeElement;
  if (!e || e === document.body) return { el: 'body' };
  const s = getComputedStyle(e);
  const b = e.getBoundingClientRect();
  let op = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) op *= parseFloat(getComputedStyle(x).opacity);
  const nome = (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 45);
  return {
    el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''),
    nome, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outlineWidth + ' ' + s.outlineColor : 'none',
    sombra: s.boxShadow !== 'none' ? s.boxShadow.slice(0, 60) : 'none', opacidade: Math.round(op * 100) / 100,
    naTela: b.bottom > 0 && b.top < innerHeight && b.width > 2 && b.height > 2,
    dentroDeModal: !!e.closest('.janela, .ajuda, #presente'),
  };
};
async function tabs(page, n) {
  const seq = [];
  for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(DESCREVER_FOCO)); }
  return seq;
}

const PASSOS = {
  anotar: async p => {},
  tipo: async p => { await digitar(p, '12,50'); await p.click('#btnProximo'); },
  mes: async p => { await p.click('.aba[data-aba="mes"]'); },
  contas: async p => { await p.click('.aba[data-aba="contas"]'); },
  lista: async p => { await p.click('.aba[data-aba="lista"]'); },
  editarGasto: async p => { await p.click('.aba[data-aba="mes"]'); await p.click('.segmento[data-visao="dias"]'); await p.click('.item-toque >> nth=0'); },
  jaPaguei: async p => { await p.click('.aba[data-aba="contas"]'); await p.click('.conta-paguei >> nth=0'); },
  comoUsar: async p => { await p.click('#btnAjuda'); },
};
const MEDIR = () => {
  const d = document.documentElement;
  const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]');
  const fora = [];
  document.querySelectorAll('button, input, label, h1, h2, h3, p, strong, span, small').forEach(e => {
    if (!vis(e)) return;
    const b = e.getBoundingClientRect();
    if (b.width && (b.right > innerWidth + 2 || b.left < -2)) fora.push((e.id ? '#' + e.id : e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 25) + '" ' + Math.round(b.left) + '..' + Math.round(b.right));
  });
  const cortados = [];
  document.querySelectorAll('*').forEach(e => {
    if (!vis(e) || !Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const s = getComputedStyle(e);
    if (/hidden|clip/.test(s.overflowX + s.overflow) && e.scrollWidth > e.clientWidth + 1) cortados.push((e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 30) + '" ' + e.scrollWidth + '>' + e.clientWidth);
    if (/hidden|clip/.test(s.overflowY + s.overflow) && e.scrollHeight > e.clientHeight + 2 && s.overflowY !== 'auto' && s.overflowY !== 'scroll') cortados.push('V ' + (e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 30) + '" ' + e.scrollHeight + '>' + e.clientHeight);
  });
  // botões das janelas e o principal à vista?
  const prin = document.querySelector('.janela-botoes .botao-grande, .ajuda-proximo:not([hidden])');
  let botaoJanela = null;
  if (prin && vis(prin)) { const b = prin.getBoundingClientRect(); botaoJanela = { top: Math.round(b.top), bottom: Math.round(b.bottom), ok: b.bottom <= innerHeight && b.top >= 0 }; }
  const main = document.querySelector('main');
  return { largura: innerWidth, altura: innerHeight, docLargo: d.scrollWidth > d.clientWidth + 1, fora: fora.slice(0, 12), cortados: cortados.slice(0, 12), botaoJanela,
    mainRola: main.scrollHeight > main.clientHeight, mainAltura: main.clientHeight, topo: document.querySelector('.topo').offsetHeight, barra: document.querySelector('.barra').offsetHeight };
};

R.reflow = {};
const CF = [
  { id: '262x567', viewport: { width: 262, height: 567 }, dsf: 4 },
  { id: '262x567-muito', viewport: { width: 262, height: 567 }, dsf: 4, letra: 'muito' },
  { id: '196x425', viewport: { width: 196, height: 425 }, dsf: 5.5 },
  { id: '196x425-muito', viewport: { width: 196, height: 425 }, dsf: 5.5, letra: 'muito' },
];
for (const c of CF) {
  R.reflow[c.id] = {};
  for (const [nome, ir] of Object.entries(PASSOS)) {
    const { page, fechar } = await abrir({ letra: c.letra }, { viewport: c.viewport, dsf: c.dsf });
    try { await ir(page); await page.waitForTimeout(350); R.reflow[c.id][nome] = await page.evaluate(MEDIR);
      R.reflow[c.id][nome].largos = await page.evaluate(() => { const out=[]; document.querySelectorAll('body *').forEach(e => { const b=e.getBoundingClientRect(); if (e.getClientRects().length && b.right > innerWidth + 2) out.push((e.id?'#'+e.id:e.className||e.tagName)+' '+Math.round(b.right)); }); return out.slice(0,8); });
      await page.screenshot({ path: path.join(SHOTS, `z150-${c.id}-${nome}.png`) }); }
    catch (e) { R.reflow[c.id][nome] = { falha: String(e).slice(0, 200) }; }
    await fechar();
  }
}
fs.writeFileSync(path.join(OUT, 'reflow150.json'), JSON.stringify(R, null, 1));
console.log('ok');
