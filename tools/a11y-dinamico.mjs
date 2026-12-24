// Cópia dos scripts da auditoria de acessibilidade (docs/revisao/acessibilidade.md). Uso: npx http-server . -p 10650 -s -c-1 &  depois  node tools/<este>.mjs  (SAIDA=pasta dos resultados, PORTA=porta)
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

/* 1. Foco e Tab */
{
  const { page, fechar } = await abrir();
  R.tabAnotar = await tabs(page, 22);
  await digitar(page, '12,50');
  await page.click('#btnProximo');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  R.tabTipo = await tabs(page, 24);
  await page.click('.aba[data-aba="mes"]');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  R.tabMes = await tabs(page, 18);
  await page.click('.aba[data-aba="contas"]');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  R.tabContas = await tabs(page, 16);
  // janela: foco inicial e Tab preso
  await page.click('.conta-editar >> nth=0');
  await page.waitForTimeout(200);
  R.focoInicialEditarConta = await page.evaluate(DESCREVER_FOCO);
  R.tabEditarConta = await tabs(page, 70);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  R.focoDepoisEsc = await page.evaluate(DESCREVER_FOCO);
  await fechar();
}
/* 2. Aviso (região viva): o que fica no aviso depois que some; o Desfazer some de verdade? */
{
  const { page, fechar } = await abrir();
  const mudancas = [];
  await page.exposeFunction('__anotarMudanca', x => mudancas.push(x));
  await page.evaluate(() => {
    const av = document.getElementById('aviso');
    new MutationObserver(() => window.__anotarMudanca(av.textContent.trim())).observe(av, { subtree: true, childList: true, characterData: true });
  });
  R.avisoAntes = await page.evaluate(() => ({ texto: document.getElementById('aviso').textContent.trim(), desfazerHidden: document.getElementById('avisoDesfazer').hidden }));
  // Tab até o Desfazer invisível?
  const seq0 = await tabs(page, 30);
  R.desfazerInvisivelNoTab = seq0.filter(x => x.el.includes('avisoDesfazer'));
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await digitar(page, '12,50');
  await page.click('#btnProximo');
  await page.click('.categoria[data-cat="lanche"]');
  await page.waitForTimeout(300);
  R.avisoVisivel = await page.evaluate(() => ({ texto: document.getElementById('aviso').innerText, classes: document.getElementById('aviso').className }));
  await page.screenshot({ path: path.join(SHOTS, 'din-aviso-anotado.png') });
  await page.waitForTimeout(10600);
  R.avisoDepoisDeSumir = await page.evaluate(() => {
    const av = document.getElementById('aviso'), s = getComputedStyle(av);
    return { texto: av.textContent.trim(), opacity: s.opacity, visibility: s.visibility, desfazerHidden: document.getElementById('avisoDesfazer').hidden, ariaHidden: av.getAttribute('aria-hidden') };
  });
  R.avisoMudancas = mudancas;
  // visor: há região viva para o valor digitado?
  R.visorAriaLive = await page.evaluate(() => { const v = document.querySelector('#tecladoPrincipal .visor'); return { live: v.getAttribute('aria-live'), role: v.getAttribute('role'), label: v.getAttribute('aria-label') }; });
  await fechar();
}
/* 3. Natal (mensagem de presente) */
{
  const { page, fechar } = await abrir({ natal: true, ajudaVista: false });
  R.natal = await page.evaluate(() => {
    const p = document.getElementById('presente');
    return { role: p.getAttribute('role'), modal: p.getAttribute('aria-modal'), label: p.getAttribute('aria-labelledby') || p.getAttribute('aria-label'), focoNaAbertura: document.activeElement && (document.activeElement.id || document.activeElement.tagName),
      mainInert: document.querySelector('main').inert, emojiHidden: document.querySelector('.presente-emoji').getAttribute('aria-hidden') };
  });
  R.natalTab = await tabs(page, 6);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.click('#btnComecar');
  await page.waitForTimeout(500);
  R.comoUsarDepoisDoNatal = await page.evaluate(() => ({ aberta: !!(window.MGAjuda && window.MGAjuda.aberta()), foco: document.activeElement && document.activeElement.className }));
  R.comoUsarTab = await tabs(page, 4);
  R.comoUsarArvore = await page.evaluate(() => { const a = document.querySelector('.ajuda'); return { role: a.getAttribute('role'), labelledby: a.getAttribute('aria-labelledby'), describedby: a.getAttribute('aria-describedby') }; });
  await fechar();
}
/* 4. Movimento reduzido */
{
  const { page, fechar } = await abrir({ natal: true }, { reducedMotion: 'reduce' });
  R.movimentoReduzido = await page.evaluate(() => {
    const f = document.querySelector('.floco'); const s = f && getComputedStyle(f);
    const t = getComputedStyle(document.querySelector('.tela.ativa'));
    return { floco: s && { dur: s.animationDuration, it: s.animationIterationCount, name: s.animationName }, tela: { dur: t.animationDuration } };
  });
  await page.screenshot({ path: path.join(SHOTS, 'din-natal-reduzido.png') });
  await fechar();
  const b = await abrir({ natal: true }, { reducedMotion: 'no-preference' });
  R.movimentoNormal = await b.page.evaluate(() => { const s = getComputedStyle(document.querySelector('.floco')); return { dur: s.animationDuration, it: s.animationIterationCount }; });
  await b.fechar();
}
/* 5. Zoom 200% (393/2 = 196 px de largura), paisagem e 360x640, com e sem "Muito grande" */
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
R.tamanhos = {};
const CONFIGS = [
  { id: 'zoom200', viewport: { width: 196, height: 425 }, dsf: 4 },
  { id: 'zoom200-muito', viewport: { width: 196, height: 425 }, dsf: 4, letra: 'muito' },
  { id: 'paisagem', viewport: { width: 851, height: 393 }, dsf: 2.75 },
  { id: 'paisagem-muito', viewport: { width: 851, height: 393 }, dsf: 2.75, letra: 'muito' },
  { id: '360x640-muito', viewport: { width: 360, height: 640 }, dsf: 3, letra: 'muito' },
];
for (const c of CONFIGS) {
  R.tamanhos[c.id] = {};
  for (const [nome, ir] of Object.entries(PASSOS)) {
    const { page, fechar, erros } = await abrir({ letra: c.letra }, { viewport: c.viewport, dsf: c.dsf });
    try { await ir(page); await page.waitForTimeout(350); R.tamanhos[c.id][nome] = await page.evaluate(MEDIR); R.tamanhos[c.id][nome].erros = erros; await page.screenshot({ path: path.join(SHOTS, `tam-${c.id}-${nome}.png`) }); }
    catch (e) { R.tamanhos[c.id][nome] = { falha: String(e).slice(0, 200) }; }
    await fechar();
  }
}
/* 6. Espaçamento de texto (1.4.12) */
R.espacamento = {};
for (const [nome, ir] of Object.entries(PASSOS)) {
  const { page, fechar } = await abrir({ letra: 'normal' });
  await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
  try { await ir(page); await page.waitForTimeout(300); R.espacamento[nome] = await page.evaluate(MEDIR); await page.screenshot({ path: path.join(SHOTS, `esp-${nome}.png`) }); }
  catch (e) { R.espacamento[nome] = { falha: String(e).slice(0, 200) }; }
  await fechar();
}
/* 7. Contraste medido em pixel (fundos com degradê) e contraste de bordas / indicadores */
async function piorFundo(page, seletor) {
  // esconde o texto do elemento e mede o pixel mais claro e o mais escuro do fundo atrás dele
  const caixa = await page.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; e.dataset.corAntes = e.style.color; e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important'); e.querySelectorAll('.icone').forEach(i => i.style.visibility = 'hidden'); /* o emoji colorido não some com color: transparent */ const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; }, seletor);
  if (!caixa) return null;
  const png = await page.screenshot({ clip: caixa });
  await page.evaluate(sel => { const e = document.querySelector(sel); e.style.color = e.dataset.corAntes || ''; e.style.textShadow = ''; e.querySelectorAll('.icone').forEach(i => i.style.visibility = ''); }, seletor);
  return page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const L = (r, g, b) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    let max = -1, min = 2, cmax, cmin;
    // ignora 3 px das bordas (cantos arredondados, borda do botão)
    for (let yy = 3; yy < c.height - 3; yy++) for (let xx = 3; xx < c.width - 3; xx++) { const i = (yy * c.width + xx) * 4; const l = L(d[i], d[i + 1], d[i + 2]); if (l > max) { max = l; cmax = [d[i], d[i + 1], d[i + 2]]; } if (l < min) { min = l; cmin = [d[i], d[i + 1], d[i + 2]]; } }
    return { maisClaro: cmax, maisEscuro: cmin, razaoBrancoNoMaisClaro: Math.round((1.05 / (max + 0.05)) * 100) / 100 };
  }, png.toString('base64'));
}
R.pixel = {};
for (const v of [{ id: 'normal' }, { id: 'muito', letra: 'muito' }, { id: 'contraste', contraste: true }]) {
  const { page, fechar } = await abrir(v);
  R.pixel[v.id] = {};
  R.pixel[v.id].topoRotulo = await piorFundo(page, '#topoRotulo');
  R.pixel[v.id].topoValor = await piorFundo(page, '#topoValor');
  R.pixel[v.id].titulo = await piorFundo(page, '#tituloApp');
  R.pixel[v.id].tecla = await piorFundo(page, '.tecla[data-tecla="5"]');
  await page.click('.aba[data-aba="mes"]'); await page.waitForTimeout(300);
  R.pixel[v.id].totalGasto = await piorFundo(page, '.cartao-total > span');
  R.pixel[v.id].limiteTexto = await piorFundo(page, '.limite-texto');
  await fechar();
}
{
  const { page, fechar } = await abrir({ natal: true });
  R.pixel.natalCartao = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.presente-cartao')); return c.backgroundColor; });
  await fechar();
}
/* contraste de componentes (1.4.11): bordas de campos, escolhido, trilho do interruptor, foco */
R.naoTexto = {};
for (const v of [{ id: 'normal' }, { id: 'contraste', contraste: true }]) {
  const { page, fechar } = await abrir(v);
  await digitar(page, '12,50'); await page.click('#btnProximo');
  const pegar = sels => page.evaluate(sels => sels.map(([nome, sel, prop, fundoSel]) => {
    const e = document.querySelector(sel); if (!e) return [nome, null];
    const s = getComputedStyle(e);
    const f = fundoSel ? getComputedStyle(document.querySelector(fundoSel)).backgroundColor : s.backgroundColor;
    return [nome, s[prop], f];
  }), sels);
  R.naoTexto[v.id] = await pegar([
    ['dia não escolhido (borda)', '.dia:not(.ativo)', 'borderTopColor', 'main'],
    ['dia escolhido (borda)', '.dia.ativo', 'borderTopColor', 'main'],
    ['dia escolhido (fundo)', '.dia.ativo', 'backgroundColor', 'main'],
    ['forma não escolhida (borda)', '.forma:not(.ativo)', 'borderTopColor', 'main'],
    ['forma escolhida (borda)', '.forma.ativo', 'borderTopColor', 'main'],
    ['categoria (borda)', '.categoria', 'borderTopColor', 'main'],
    ['categoria (borda baixo, cor do tipo)', '.categoria[data-cat="outros"]', 'borderBottomColor', 'main'],
  ]);
  await page.click('.aba[data-aba="lista"]');
  R.naoTexto[v.id] = R.naoTexto[v.id].concat(await pegar([
    ['campo da lista (borda)', '#campoItem', 'borderTopColor', 'main'],
    ['caixinha da lista (borda)', '.lista-caixa', 'borderTopColor', '.lista-item'],
    ['item da lista (fundo)', '.lista-item', 'backgroundColor', 'main'],
  ]));
  await page.click('.aba[data-aba="mes"]');
  await page.evaluate(() => { document.querySelector('details.mais').open = true; });
  R.naoTexto[v.id] = R.naoTexto[v.id].concat(await pegar([
    ['interruptor trilho (desligado)', '.interruptor-trilho', 'backgroundColor', '.interruptor'],
    ['interruptor (fundo)', '.interruptor', 'backgroundColor', 'main'],
    ['segmento ativo (fundo)', '.segmento.ativo', 'backgroundColor', '.segmentos'],
    ['segmentos (trilho)', '.segmentos', 'backgroundColor', 'main'],
    ['barra do tipo (trilho)', '.tipo-barra', 'backgroundColor', '.tipo-linha'],
  ]));
  await page.click('#btnTipos'); await page.click('.tipo-editar >> nth=0'); await page.waitForTimeout(200);
  R.naoTexto[v.id] = R.naoTexto[v.id].concat(await pegar([
    ['campo de texto da janela (borda)', '.janela .campo-texto', 'borderTopColor', '.janela'],
    ['emoji (borda)', '.emoji-opcao', 'borderTopColor', '.janela'],
  ]));
  await fechar();
}
fs.writeFileSync(path.join(OUT, 'dinamico.json'), JSON.stringify(R, null, 1));
console.log('ok');
