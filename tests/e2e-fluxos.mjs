/* Toque duplo e letra grande do Android no Chromium de verdade (docs/revisao/teste-usuaria-3.md, V-01 a V-05,
   V-09, V-10 e V-03). Uso: node tests/e2e-fluxos.mjs [pasta-do-app] (o tests/rodar.cjs roda com --e2e).
   O toque duplo é page.mouse.click duas vezes no mesmo ponto, com 80 ms entre eles, em 360x640.
   A letra grande do Android: o zoom de página 130% (360x640 vira 277x492; 393x851 vira 302x655) e só o
   texto 30% maior (html com font-size maior). Paisagem: 640x360 e 851x393. */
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

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
async function portaLivre() {
  const ini = (+process.env.PORTA_INICIAL || 8200) + 200;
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
  else { resultado.falhou++; console.log('FALHOU ' + msg + (detalhe !== undefined ? '\n      ' + (typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)) : '')); }
}

/* cartão dia 5, Jorjão dia 10, Luz R$ 120 dia 15 (com a de novembro sem pagar), dois Lanches de R$ 12 */
const ESTADO = {
  'meusGastos.presenteVisto': '1',
  'meusGastos.aparencia': JSON.stringify({ ajudaVista: true }),
  'meusGastos.contas': JSON.stringify([
    { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-11-01' },
    { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: '2026-11-01' },
    { id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: 15, tipo: 'fixa', criada: '2026-11-01' }
  ]),
  'meusGastos.v1': JSON.stringify([
    { id: 'g1', valor: 1200, cat: 'lanche', data: '2026-12-10', criado: 1 },
    { id: 'g2', valor: 1200, cat: 'lanche', data: '2026-12-17', criado: 2 }
  ])
};

const erros = [];
const caminho = await sc.executablePath();
let browser = null;
/* um navegador por cenário, com um contexto só (o Chromium deste ambiente roda num processo só) */
async function abrir({ w = 360, h = 640, estado = ESTADO, fonte = 0, letra = '' } = {}) {
  browser = await chromium.launch({ executablePath: caminho, args: sc.args, headless: true });
  const ctx0 = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
  const ctx = { close: async () => { await browser.close(); browser = null; } };
  await ctx0.addInitScript(alvo => {
    const R = Date, dif = alvo - R.now();
    function D(...a) { if (!(this instanceof D)) return new R(R.now() + dif).toString(); return a.length ? new R(...a) : new R(R.now() + dif); }
    D.prototype = R.prototype; D.now = () => R.now() + dif; D.UTC = R.UTC; D.parse = R.parse;
    window.Date = D;
  }, Date.parse('2026-12-24T10:00:00-03:00'));
  await ctx0.addInitScript(([e, letra]) => {
    if (localStorage.getItem('meusGastos.v1')) return;
    for (const k of Object.keys(e)) localStorage.setItem(k, e[k]);
    if (letra) localStorage.setItem('meusGastos.aparencia', JSON.stringify({ ajudaVista: true, letra }));
  }, [estado, letra]);
  if (fonte) await ctx0.addInitScript(f => document.addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = 'html{font-size:calc(' + f + 'px * var(--escala)) !important}'; document.head.appendChild(s);
  }), 20 * fonte);
  const page = await ctx0.newPage();
  page.on('pageerror', e => erros.push(e.message));
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { ctx, page };
}
const centro = (page, sel) => page.locator(sel).first().evaluate(e => {
  e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
async function duplo(page, sel) {
  const p = await centro(page, sel);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(80);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(500);
}
async function tocar(page, sel) { const p = await centro(page, sel); await page.mouse.click(p.x, p.y); await page.waitForTimeout(450); }
async function digitar(page, txt) { for (const t of txt) await tocar(page, `#tecladoPrincipal .tecla[data-tecla="${t}"]`); }
const gastos = page => page.evaluate(() => JSON.parse(localStorage.getItem('meusGastos.v1') || '[]'));
const pagamentos = page => page.evaluate(() => JSON.parse(localStorage.getItem('meusGastos.pagamentos') || '[]'));
const visor = page => page.locator('#tecladoPrincipal .visor-numero').textContent();
const telaAtiva = page => page.locator('.tela.ativa').getAttribute('id');
const ultima = '.janela-fundo:last-of-type';

try {
  /* ---------- V-01: toque duplo em "Foi com o quê?" ---------- */
  {
    const { ctx, page } = await abrir();
    /* V-16: tocar no botão sem valor diz o que fazer (o botão desligado não recebe click) */
    { const p = await centro(page, '#btnProximo'); await page.touchscreen.tap(p.x, p.y); }
    await page.waitForTimeout(200);
    checar(/Digite primeiro quanto gastou/.test(await page.locator('#avisoTexto').textContent()), 'V-16: "Foi com o quê?" sem valor diz "Digite primeiro quanto gastou"', await page.locator('#avisoTexto').textContent());
    await page.waitForTimeout(300);
    await digitar(page, '25,9');
    await duplo(page, '#btnProximo');
    checar(await telaAtiva(page) === 'telaTipo', 'V-01: toque duplo em "Foi com o quê?" fica no passo 2', await telaAtiva(page));
    checar((await gastos(page)).length === 2, 'V-01: nada foi anotado no tipo que estava no lugar do botão', (await gastos(page)).length);

    /* ---------- V-04: toque duplo num tipo não deixa número fantasma nem tira o aviso ---------- */
    await duplo(page, '#categorias .categoria[data-cat="lanche"]');
    const g = await gastos(page);
    checar(g.length === 3 && g[2].valor === 2590, 'V-04: toque duplo no tipo anota uma vez só', g.map(x => x.valor));
    checar(await visor(page) === '0', 'V-04: o 2º toque não vira um número no teclado', await visor(page));
    checar(await page.locator('#aviso.visivel').count() === 1, 'V-04: o aviso "Anotado" continua à vista');

    /* ---------- V-02: toque duplo no "Repetir" ---------- */
    await page.evaluate(() => document.getElementById('avisoTexto').click());
    await page.waitForTimeout(300);
    const antes = (await gastos(page)).length;
    await duplo(page, '#repetir .repetir-botao');
    checar((await gastos(page)).length === antes + 1, 'V-02: toque duplo no "Repetir" anota uma vez só', (await gastos(page)).length - antes);

    /* tocar duas vezes rápido na mesma tecla continua valendo ("55") */
    await page.evaluate(() => document.getElementById('avisoTexto').click());
    await page.waitForTimeout(450);
    await tocar(page, '#tecladoPrincipal .tecla[data-tecla="1"]');
    await duplo(page, '#tecladoPrincipal .tecla[data-tecla="5"]');
    checar(await visor(page) === '155', 'mesma tecla duas vezes rápido continua valendo (155)', await visor(page));
    await ctx.close();
  }

  /* ---------- V-04: "3x" e "Sim, anotar" ---------- */
  {
    const { ctx, page } = await abrir();
    await digitar(page, '90');
    await tocar(page, '#btnProximo');
    await tocar(page, '#formas .forma[data-forma="jorjao"]');
    await tocar(page, '#categorias .categoria[data-cat="roupas"]');
    await duplo(page, `${ultima} .parcela-opcao[data-vezes="3"]`);
    const g = await gastos(page);
    checar(g.length === 5 && await visor(page) === '0' && await page.locator('.janela-fundo').count() === 0,
      'V-04: toque duplo no "3x": 3 parcelas, nenhuma janela nem número fantasma', { gastos: g.length, visor: await visor(page) });
    await page.evaluate(() => document.getElementById('avisoTexto').click());
    await page.waitForTimeout(450);
    await digitar(page, '700');
    await tocar(page, '#btnProximo');
    await tocar(page, '#categorias .categoria[data-cat="casa"]');
    checar(await page.locator(`${ultima} .janela-pergunta`).count() === 1, 'R$ 700 pede confirmação (valor alto a partir de R$ 500)');
    await duplo(page, `${ultima} .janela-botoes .botao-principal`);
    checar((await gastos(page)).length === 6 && await visor(page) === '0', 'V-04: toque duplo no "Sim, anotar" anota uma vez e não deixa número', { n: (await gastos(page)).length, visor: await visor(page) });
    await ctx.close();
  }

  /* ---------- W-02: toque duplo (dedo, 150 ms) num tipo da 1ª linha com o "Repetir" à vista ----------
     O 1º toque anota e a tela volta para o valor: o "Foi com o quê?" (desligado) cai no lugar do tipo e o
     2º toque dispara o pointerup dele. Não pode trocar o "✔ Anotado" por "Digite primeiro quanto gastou." */
  {
    const { ctx, page } = await abrir();
    checar(await page.locator('#repetir:not([hidden]) .repetir-botao').count() === 1, 'W-02: o "Repetir com um toque" está à vista');
    // os tipos cujo meio fica dentro do "Foi com o quê?" da tela do valor (onde o 2º toque cai)
    const btn = await page.locator('#btnProximo').boundingBox();
    await digitar(page, '1'); await tocar(page, '#btnProximo');
    const sob = await page.evaluate(b => [...document.querySelectorAll('#categorias .categoria')].map(e => {
      const r = e.getBoundingClientRect(); return { cat: e.dataset.cat, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }).filter(c => c.x > b.x && c.x < b.x + b.width && c.y > b.y && c.y < b.y + b.height).map(c => c.cat), btn);
    await tocar(page, '#btnVoltar'); await tocar(page, '#tecladoPrincipal .visor-limpar');
    checar(sob.length > 0, 'W-02: há tipo no lugar do "Foi com o quê?" (o caso do toque duplo)', sob);
    for (const cat of sob.slice(0, 3)) {
      await page.evaluate(() => { const a = document.getElementById('avisoTexto'); if (document.getElementById('aviso').classList.contains('visivel')) a.click(); });
      await page.waitForTimeout(450);
      const antes = (await gastos(page)).length;
      await digitar(page, '23,9');
      await tocar(page, '#btnProximo');
      const p = await centro(page, `#categorias .categoria[data-cat="${cat}"]`);
      await page.touchscreen.tap(p.x, p.y);
      await page.waitForTimeout(150);
      await page.touchscreen.tap(p.x, p.y);
      await page.waitForTimeout(500);
      const aviso = await page.locator('#avisoTexto').textContent();
      checar((await gastos(page)).length === antes + 1, `W-02: toque duplo em ${cat} anota uma vez só`, (await gastos(page)).length - antes);
      checar(/Anotado/.test(aviso) && !/Digite primeiro/.test(aviso), `W-02: o "✔ Anotado" de ${cat} continua (sem "Digite primeiro quanto gastou.")`, aviso);
    }
    /* sem toque duplo, tocar no botão desligado continua dizendo o que fazer (V-16), mesmo logo depois de anotar */
    await page.waitForTimeout(2100);
    { const p = await centro(page, '#btnProximo'); await page.touchscreen.tap(p.x, p.y); }
    await page.waitForTimeout(200);
    checar(/Digite primeiro quanto gastou/.test(await page.locator('#avisoTexto').textContent()), 'W-02: um toque sozinho no "Foi com o quê?" desligado ainda mostra a dica', await page.locator('#avisoTexto').textContent());
    await ctx.close();
  }

  /* ---------- V-05: toque duplo em "✔ Já paguei" (conta fixa) ---------- */
  {
    const { ctx, page } = await abrir();
    await tocar(page, '.aba[data-aba="contas"]');
    await tocar(page, '#contasLista .conta.anterior .conta-meio');
    await duplo(page, `${ultima} .janela-botoes .botao-principal`);
    const g = (await gastos(page)).filter(x => x.contaId === 'luz');
    checar(g.length === 1 && g[0].mesConta === '2026-11', 'V-05: paga só a Luz de novembro', g.map(x => x.mesConta));
    checar(await page.locator('.janela-fundo').count() === 0, 'V-05: o 2º toque não abre o pagamento da conta de baixo', await page.locator(`${ultima}`).count() ? await page.locator(ultima).innerText() : '');

    /* toque duplo no "✔ Já paguei" do Jorjão não abre duas coisas */
    await page.evaluate(() => document.getElementById('avisoTexto').click());
    await ctx.close();
  }

  /* ---------- V-10: toque duplo no "✔ Entendi" do Como usar ---------- */
  {
    const { ctx, page } = await abrir();
    await tocar(page, '#btnAjuda');
    for (let i = 0; i < 4; i++) await tocar(page, '.ajuda-fundo:not([hidden]) button:has-text("Próximo")');
    await duplo(page, '.ajuda-fundo:not([hidden]) button:has-text("Entendi")');
    checar(await telaAtiva(page) === 'telaValor', 'V-10: toque duplo no "Entendi" fica em Anotar (não cai em Contas)', await telaAtiva(page));
    await ctx.close();
  }

  /* ---------- V-03 e V-09: letra grande do Android e paisagem ---------- */
  const casos = [
    { nome: 'zoom 130% em 360x640 (277x492)', w: 277, h: 492 },
    { nome: 'zoom 130% em 393x851 (302x655)', w: 302, h: 655 },
    { nome: 'texto 130% em 360x640', w: 360, h: 640, fonte: 1.3 },
    { nome: 'texto 130% + Muito grande em 360x640', w: 360, h: 640, fonte: 1.3, letra: 'muito' },
    { nome: 'paisagem 640x360', w: 640, h: 360 },
    { nome: 'paisagem 851x393', w: 851, h: 393 },
    { nome: 'retrato 360x640', w: 360, h: 640 }
  ];
  for (const c of casos) {
    const { ctx, page } = await abrir(c);
    await digitar(page, '25');
    const b = await page.evaluate(() => {
      const r = document.getElementById('btnProximo').getBoundingClientRect(), barra = document.querySelector('.barra').getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2, el = document.elementFromPoint(x, y);
      return { topo: Math.round(r.top), fim: Math.round(r.bottom), barra: Math.round(barra.top), alcanca: !!el && (el.id === 'btnProximo' || !!el.closest('#btnProximo')) };
    });
    checar(b.fim <= b.barra && b.topo >= 0 && b.alcanca, `V-03/V-09 ${c.nome}: "Foi com o quê?" à vista sem rolar e tocável`, b);
    await tocar(page, '#btnProximo');
    const t = await page.evaluate(() => {
      const limite = document.querySelector('.barra').getBoundingClientRect().top;
      const tipos = [...document.querySelectorAll('#categorias .categoria')];
      const inteiros = tipos.filter(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= limite; }).length;
      const m = document.querySelector('main');
      const colunas = getComputedStyle(document.getElementById('categorias')).gridTemplateColumns.split(' ').length;
      return { inteiros, colunas, total: tipos.length, rola: m.scrollHeight > m.clientHeight + 2 };
    });
    checar(t.inteiros >= t.colunas, `V-03/V-09 ${c.nome}: passo 2 mostra pelo menos uma linha de tipos`, t);
    await ctx.close();
  }
  checar(erros.length === 0, 'nenhum erro de JS', erros);
} finally {
  if (browser) await browser.close();
  srv.close();
}
console.log(`@@RESUMO ${JSON.stringify(resultado)}`);
process.exitCode = resultado.falhou ? 1 : 0;
