// Cópia dos scripts da auditoria de acessibilidade (docs/revisao/acessibilidade.md). Uso: npx http-server . -p 10650 -s -c-1 &  depois  node tools/<este>.mjs  (SAIDA=pasta dos resultados, PORTA=porta)
// Auditoria de acessibilidade do Meus Gastos (só leitura: não grava nada no repositório).
// Uso: node /home/user/relatorios/a11y/auditar.mjs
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
fs.mkdirSync(SHOTS, { recursive: true });

// semente: o demo.js do próprio app, com as chaves de verdade (sem o prefixo "demo.")
let semente = fs.readFileSync('/home/user/wt-a11y/demo/demo.js', 'utf8')
  .replace('var PREFIXO = "demo.";', 'var PREFIXO = "";')
  .replace('var pedido = (location.hash || "").slice(1);',
    'var pedido = sessionStorage.getItem("semeado") ? "" : "exemplo"; sessionStorage.setItem("semeado", "1"); var __primeira = pedido === "exemplo";');
semente += `
;(function(){ try {
  if (!window.__primeira && sessionStorage.getItem("aparenciaPosta")) return;
  sessionStorage.setItem("aparenciaPosta","1");
  var v = window.__VARIANTE || {};
  localStorage.setItem("meusGastos.aparencia", JSON.stringify({ ajudaVista: true, letra: v.letra || "normal", contraste: !!v.contraste }));
  if (v.natal) localStorage.removeItem("meusGastos.presenteVisto");
} catch(e){} })();`;

const SO_V = process.env.SO_V ? process.env.SO_V.split(',') : null, SO_T = process.env.SO_T ? process.env.SO_T.split(',') : null;
const VARIANTES = [
  { id: 'normal', letra: 'normal', contraste: false },
  { id: 'muito', letra: 'muito', contraste: false },
  { id: 'contraste', letra: 'normal', contraste: true },
  { id: 'muito-contraste', letra: 'muito', contraste: true },
];

/* ---------------- código que roda na página ---------------- */
const NA_PAGINA = String.raw`
window.__A11Y = (function(){
  function parse(c){ var m = c.match(/rgba?\(([^)]+)\)/); if(!m) return null; var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; }
  function lum(c){ function f(v){ v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4);} return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); }
  function razao(a,b){ var l1=lum(a), l2=lum(b); return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05); }
  function mistura(cima, baixo){ var a=cima.a; return {r:cima.r*a+baixo.r*(1-a), g:cima.g*a+baixo.g*(1-a), b:cima.b*a+baixo.b*(1-a), a:1}; }
  function coresGradiente(bi){ var cs = bi.match(/rgba?\([^)]+\)/g) || []; return cs.map(parse); }
  // fundo efetivo: sobe os ancestrais juntando as cores; gradiente: devolve cada cor dele (pior caso)
  function fundos(el){
    var pilha = [];
    for (var e = el; e && e.nodeType === 1; e = e.parentElement){
      var s = getComputedStyle(e);
      var bi = s.backgroundImage;
      if (bi && bi !== 'none' && /gradient/.test(bi)) { pilha.push({grad: coresGradiente(bi)}); break; }
      var c = parse(s.backgroundColor);
      if (c && c.a > 0) { pilha.push({cor:c}); if (c.a >= 1) break; }
    }
    var base = [{r:255,g:255,b:255,a:1}];
    var ult = pilha[pilha.length-1];
    if (ult && ult.grad) { base = ult.grad.map(function(g){ return mistura(g,{r:255,g:255,b:255,a:1}); }); pilha.pop(); }
    for (var i = pilha.length-1; i >= 0; i--) base = base.map(function(b){ return mistura(pilha[i].cor, b); });
    return base;
  }
  function opac(el){ var o=1; for (var e=el; e && e.nodeType===1; e=e.parentElement){ o *= parseFloat(getComputedStyle(e).opacity); } return o; }
  function visivel(el){
    if (!el.getClientRects().length) return false;
    var s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none') return false;
    if (opac(el) < 0.05) return false;
    if (el.closest('[hidden]')) return false;
    return true;
  }
  function desc(el){
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).join('.');
    var p = el.parentElement, cam = [];
    for (var k=0; p && k<2; k++, p=p.parentElement){ cam.unshift(p.tagName.toLowerCase() + (p.id? '#'+p.id : (p.className && typeof p.className==='string' && p.className.trim()? '.'+p.className.trim().split(/\s+/)[0] : ''))); }
    return cam.join(' > ') + ' > ' + s;
  }
  function raiz(){
    var aj = document.querySelector('.ajuda-fundo:not([hidden])'); if (aj) return [aj];
    var pr = document.getElementById('presente'); if (pr && !pr.hidden) return [pr];
    var js = document.querySelectorAll('.janela-fundo'); if (js.length) return [js[js.length-1].querySelector('.janela')];
    var r = [document.querySelector('.topo'), document.querySelector('.tela.ativa'), document.querySelector('.barra')];
    var av = document.getElementById('aviso'); if (av.classList.contains('visivel')) r.push(av);
    return r.filter(Boolean);
  }
  function contraste(){
    var res = [];
    raiz().forEach(function(r){
      var todos = [r].concat(Array.prototype.slice.call(r.querySelectorAll('*')));
      todos.forEach(function(el){
        var temTexto = Array.prototype.some.call(el.childNodes, function(n){ return n.nodeType===3 && n.textContent.trim(); });
        if (!temTexto) return;
        if (!visivel(el)) return;
        var s = getComputedStyle(el);
        var texto = Array.prototype.filter.call(el.childNodes, function(n){return n.nodeType===3;}).map(function(n){return n.textContent;}).join('').trim();
        // só emoji/símbolo: não é texto para contraste (é imagem)
        if (!/[A-Za-z0-9À-ÿ$]/.test(texto)) return;
        var fg;
        if (el instanceof SVGElement) { fg = parse(s.fill) || parse(s.color); } else fg = parse(s.color);
        if (!fg) return;
        var o = opac(el);
        var bgs = fundos(el instanceof SVGElement ? el.ownerSVGElement.parentElement : el);
        var pior = 99, bgPior = null;
        bgs.forEach(function(b){ var f = fg.a<1||o<1 ? mistura({r:fg.r,g:fg.g,b:fg.b,a:fg.a*o}, b) : fg; var x = razao(f,b); if (x < pior){ pior = x; bgPior = b; } });
        var px = parseFloat(s.fontSize), peso = parseInt(s.fontWeight,10) || 400;
        var grande = px >= 24 || (px >= 18.66 && peso >= 700);
        var minimo = grande ? 3 : 4.5;
        res.push({ el: desc(el), texto: texto.slice(0,50), razao: Math.round(pior*100)/100, minimo: minimo, px: px, peso: peso,
          fg: s.color, bg: bgPior ? 'rgb('+[bgPior.r,bgPior.g,bgPior.b].map(Math.round).join(',')+')' : '?', falha: pior < minimo });
      });
    });
    return res;
  }
  function interativos(){
    var sel = 'button, a[href], input:not([type=hidden]), select, textarea, summary, label[for], [role=button], [role=switch], [role=tab], [tabindex]:not([tabindex="-1"])';
    var res = [];
    raiz().forEach(function(r){
      Array.prototype.forEach.call(r.querySelectorAll(sel), function(el){
        if (!visivel(el)) return;
        var b = el.getBoundingClientRect();
        if (b.width < 1 || b.height < 1) return;
        res.push({ el: desc(el), texto: (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g,' ').slice(0,40), w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y) });
      });
    });
    return res;
  }
  function estadoSemAria(){
    // botão com cara de "escolhido" (classe) sem aria-pressed / aria-checked / aria-selected / aria-current
    var res = [];
    raiz().forEach(function(r){
      Array.prototype.forEach.call(r.querySelectorAll('button, [role=button]'), function(el){
        if (!visivel(el)) return;
        var c = el.className || '';
        if (!/\b(ativo|ativa|escolhido|escolhida|feito)\b/.test(c) && !el.closest('.lista-item.feito')) return;
        if (el.hasAttribute('aria-pressed') || el.hasAttribute('aria-checked') || el.hasAttribute('aria-selected') || el.hasAttribute('aria-current')) return;
        res.push({ el: desc(el), texto: (el.getAttribute('aria-label') || el.textContent).trim().slice(0,40) });
      });
    });
    return res;
  }
  function transbordo(){
    var d = document.documentElement;
    var res = { docLargura: d.scrollWidth, janelaLargura: d.clientWidth, cortados: [] };
    raiz().forEach(function(r){
      Array.prototype.forEach.call(r.querySelectorAll('*'), function(el){
        if (!visivel(el)) return;
        var s = getComputedStyle(el);
        var temTexto = Array.prototype.some.call(el.childNodes, function(n){ return n.nodeType===3 && n.textContent.trim(); });
        if (!temTexto) return;
        if ((s.overflow === 'hidden' || s.overflowX === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1)
          res.cortados.push({ el: desc(el), texto: el.textContent.trim().slice(0,40), sw: el.scrollWidth, cw: el.clientWidth });
        var b = el.getBoundingClientRect();
        if (b.right > window.innerWidth + 1 || b.left < -1) res.cortados.push({ el: desc(el), texto: el.textContent.trim().slice(0,40), fora: [Math.round(b.left), Math.round(b.right), window.innerWidth] });
      });
    });
    return res;
  }
  return { contraste: contraste, interativos: interativos, estadoSemAria: estadoSemAria, transbordo: transbordo, desc: desc };
})();
`;

/* ---------------- árvore de acessibilidade (CDP) ---------------- */
const EMOJI = /\p{Extended_Pictographic}/u;
async function arvore(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const porId = new Map(nodes.map(n => [n.nodeId, n]));
  const linhas = [];
  const achados = [];
  const props = n => Object.fromEntries((n.properties || []).map(p => [p.name, p.value && p.value.value]));
  // percorre na ordem da árvore (ordem de leitura)
  const raizes = nodes.filter(n => !n.parentId);
  const visitar = (n, nivel) => {
    if (!n) return;
    const role = n.role && n.role.value;
    const name = (n.name && n.name.value) || '';
    const pr = props(n);
    if (!n.ignored && role && !['generic', 'none', 'InlineTextBox', 'LineBreak'].includes(role) && !(role === 'StaticText' && n.parentId && porId.get(n.parentId) && porId.get(n.parentId).name && porId.get(n.parentId).name.value && ['button','link','heading','tab','switch','checkbox','DisclosureTriangle'].includes(porId.get(n.parentId).role && porId.get(n.parentId).role.value))) {
      const est = ['pressed', 'checked', 'selected', 'expanded', 'disabled', 'modal', 'live', 'level', 'hasPopup'].filter(k => pr[k] !== undefined && pr[k] !== false && pr[k] !== 'false').map(k => k + '=' + pr[k]).join(' ');
      linhas.push('  '.repeat(Math.min(nivel, 12)) + role + ' "' + name.replace(/\s+/g, ' ').slice(0, 110) + '"' + (est ? ' [' + est + ']' : ''));
      const interativo = ['button', 'link', 'checkbox', 'switch', 'tab', 'textbox', 'searchbox', 'combobox', 'radio', 'menuitem', 'spinbutton', 'DisclosureTriangle', 'Date', 'date', 'DateTime', 'InputTime'].includes(role);
      if (interativo) {
        if (!name.trim()) achados.push({ tipo: 'sem-nome', role, name, backend: n.backendDOMNodeId });
        else {
          if (EMOJI.test(name) || /[✔✕➜⬅◀▶▲▼⌫➕−]/.test(name)) achados.push({ tipo: 'emoji-no-nome', role, name, backend: n.backendDOMNodeId });
          if (/^[^A-Za-zÀ-ÿ0-9]{1,3}$/.test(name.trim())) achados.push({ tipo: 'so-simbolo', role, name, backend: n.backendDOMNodeId });
        }
      }
    }
    for (const c of n.childIds || []) visitar(porId.get(c), nivel + (n.ignored ? 0 : 1));
  };
  raizes.forEach(r => visitar(r, 0));
  // nomes repetidos (botões iguais que fazem coisas diferentes)
  const cont = {};
  nodes.forEach(n => { const r = n.role && n.role.value; const nm = n.name && n.name.value; if (!n.ignored && r === 'button' && nm) cont[nm] = (cont[nm] || 0) + 1; });
  const repetidos = Object.entries(cont).filter(([, v]) => v > 1).map(([k, v]) => k + ' ×' + v);
  await cdp.detach();
  return { linhas, achados, repetidos };
}

/* ---------------- passos para chegar em cada tela ---------------- */
async function digitar(page, valor) {
  for (const ch of valor) await page.click(`#tecladoPrincipal .tecla[data-tecla="${ch === ',' ? ',' : ch}"]`);
}
async function abrirMais(page) {
  await page.click('.aba[data-aba="mes"]');
  await page.evaluate(() => { document.querySelector('details.mais').open = true; });
}
const TELAS = [
  { id: 'anotar-vazio', ir: async p => {} },
  { id: 'anotar-valor', ir: async p => { await digitar(p, '12,50'); } },
  { id: 'tipo', ir: async p => { await digitar(p, '12,50'); await p.click('#btnProximo'); } },
  { id: 'anotacao', ir: async p => { await digitar(p, '12,50'); await p.click('#btnProximo'); await p.click('#btnNota'); } },
  { id: 'parcelas', ir: async p => { await digitar(p, '120'); await p.click('#btnProximo'); await p.click('.forma[data-forma="cartao"]'); await p.click('.categoria[data-cat="roupas"]'); } },
  { id: 'valor-alto', ir: async p => { await digitar(p, '150000'); await p.click('#btnProximo'); await p.click('.categoria[data-cat="casa"]'); } },
  { id: 'aviso-anotado', ir: async p => { await digitar(p, '12,50'); await p.click('#btnProximo'); await p.click('.forma[data-forma="cartao"]'); await p.click('.categoria[data-cat="lanche"]'); await p.waitForTimeout(400); } },
  { id: 'mes-por-tipo', ir: async p => { await p.click('.aba[data-aba="mes"]'); } },
  { id: 'mes-dia-a-dia', ir: async p => { await p.click('.aba[data-aba="mes"]'); await p.click('.segmento[data-visao="dias"]'); } },
  { id: 'gastos-do-tipo', ir: async p => { await p.click('.aba[data-aba="mes"]'); await p.click('.tipo-linha >> nth=0'); } },
  { id: 'editar-gasto', ir: async p => { await p.click('.aba[data-aba="mes"]'); await p.click('.segmento[data-visao="dias"]'); await p.click('.item-toque >> nth=0'); } },
  { id: 'apagar-confirmar', ir: async p => { await p.click('.aba[data-aba="mes"]'); await p.click('.segmento[data-visao="dias"]'); await p.click('.item-apagar >> nth=0'); } },
  { id: 'procurar', ir: async p => { await p.click('.aba[data-aba="mes"]'); await p.click('#btnProcurar'); await p.fill('.campo-procurar', 'cart'); } },
  { id: 'limite', ir: async p => { await abrirMais(p); await p.click('#btnLimite'); } },
  { id: 'mais-opcoes', ir: async p => { await abrirMais(p); await p.evaluate(() => document.querySelector('details.mais').scrollIntoView()); } },
  { id: 'tipos', ir: async p => { await abrirMais(p); await p.click('#btnTipos'); } },
  { id: 'editar-tipo', ir: async p => { await abrirMais(p); await p.click('#btnTipos'); await p.click('.tipo-editar >> nth=0'); } },
  { id: 'contas', ir: async p => { await p.click('.aba[data-aba="contas"]'); } },
  { id: 'ja-paguei', ir: async p => { await p.click('.aba[data-aba="contas"]'); await p.click('.conta-paguei >> nth=0'); } },
  { id: 'ver-compras', ir: async p => { await p.click('.aba[data-aba="contas"]'); await p.click('.conta-ver >> nth=0'); } },
  { id: 'editar-conta', ir: async p => { await p.click('.aba[data-aba="contas"]'); await p.click('.conta-editar >> nth=0'); } },
  { id: 'nova-conta', ir: async p => { await p.click('.aba[data-aba="contas"]'); await p.click('#btnNovaConta'); } },
  { id: 'dia-vence', ir: async p => { await p.click('.aba[data-aba="contas"]'); await p.click('.conta-editar >> nth=0'); await p.click('button.contador-valor'); } },
  { id: 'lista', ir: async p => { await p.click('.aba[data-aba="lista"]'); } },
  { id: 'como-usar', ir: async p => { await p.click('#btnAjuda'); await p.waitForTimeout(300); } },
  { id: 'como-usar-3', ir: async p => { await p.click('#btnAjuda'); await p.click('.ajuda-proximo'); await p.click('.ajuda-proximo'); } },
  { id: 'natal', natal: true, ir: async p => { await p.waitForTimeout(300); } },
];

async function novaPagina(_b, variante, opcoes = {}) {
  const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
  const ctx0 = await browser.newContext({
    viewport: opcoes.viewport || { width: 393, height: 851 }, deviceScaleFactor: opcoes.dsf || 2.75,
    isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
    reducedMotion: opcoes.reducedMotion || 'no-preference',
  });
  await ctx0.addInitScript(`window.__VARIANTE = ${JSON.stringify({ ...variante, natal: !!opcoes.natal })};`);
  await ctx0.addInitScript(semente);
  await ctx0.addInitScript(NA_PAGINA);
  const page = await ctx0.newPage();
  const ctx = { close: async () => { await ctx0.close(); await browser.close(); } };
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  await page.goto(BASE);
  await page.waitForTimeout(250);
  return { ctx, page, erros };
}

const resultado = {};
const browser = null;
try {
  for (const v of VARIANTES.filter(v => !SO_V || SO_V.includes(v.id))) {
    resultado[v.id] = {};
    for (const t of TELAS.filter(t => !SO_T || SO_T.includes(t.id))) {
      const { ctx, page, erros } = await novaPagina(browser, v, { natal: t.natal });
      let r = { erros };
      try {
        await t.ir(page);
        await page.waitForTimeout(350);
        r.contraste = (await page.evaluate(() => window.__A11Y.contraste())).filter(x => x.falha);
        r.alvos = (await page.evaluate(() => window.__A11Y.interativos())).filter(x => x.w < 48 || x.h < 48);
        r.estadoSemAria = await page.evaluate(() => window.__A11Y.estadoSemAria());
        r.transbordo = await page.evaluate(() => window.__A11Y.transbordo());
        if (v.id === 'normal' || v.id === 'muito') {
          const a = await arvore(page);
          r.ax = { achados: a.achados.map(x => ({ tipo: x.tipo, role: x.role, name: x.name })), repetidos: a.repetidos };
          fs.writeFileSync(path.join(OUT, `ax-${v.id}-${t.id}.txt`), a.linhas.join('\n'));
        }
        await page.screenshot({ path: path.join(SHOTS, `${v.id}-${t.id}.png`) });
      } catch (e) { r.falhaAoAbrir = String(e).slice(0, 300); }
      resultado[v.id][t.id] = r;
      await ctx.close();
    }
    console.log('variante', v.id, 'ok');
  }
} finally {
  fs.writeFileSync(path.join(OUT, process.env.SAIDA || 'resultado.json'), JSON.stringify(resultado, null, 1));
}
