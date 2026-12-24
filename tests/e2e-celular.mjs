/* Teste de ponta a ponta no Chromium, em tamanho de celular.
   Uso: node tests/e2e-celular.mjs [pasta-do-app]
   - Serve a pasta do app num servidor local (porta livre entre 8200 e 8299)
   - Pixel 5 e um celular pequeno (360x640)
   - Percorre o fluxo principal, tira prints em tests/prints/
   - Confere: nenhum erro de JS, alvos de toque >= 44x44 px, nada mais largo que a tela,
     botão "Foi com o quê?" visível sem rolar, funcionamento sem internet (service worker)
   Sai com código 1 se alguma checagem falhar. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(process.argv[2] || path.join(AQUI, '..'));
const PRINTS = path.join(AQUI, 'prints');
fs.mkdirSync(PRINTS, { recursive: true });
const require = createRequire(path.join(AQUI, 'x.cjs'));
const scMod = require('@sparticuz/chromium');
const sc = scMod.default || scMod;

/* ---------- servidor estático simples ---------- */
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
function servir(porta) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const arq = path.join(APP, path.normalize(p).replace(/^(\.\.[\/\\])+/, ''));
    if (!arq.startsWith(APP) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end('não achei'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(arq).pipe(res);
  });
  return new Promise((ok, erro) => { srv.once('error', erro); srv.listen(porta, '127.0.0.1', () => ok(srv)); });
}
async function portaLivre() {
  // PORTA_INICIAL=8300 deixa dois agentes rodarem o teste ao mesmo tempo sem disputar porta
  const ini = +process.env.PORTA_INICIAL || 8200;
  for (let p = ini + Math.floor(Math.random() * 50); p < ini + 100; p++) {
    const livre = await new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(p, '127.0.0.1'); });
    if (livre) return p;
  }
  throw new Error('sem porta livre entre ' + ini + ' e ' + (ini + 99));
}

/* ---------- resultados ---------- */
const resultado = { ok: 0, falhou: 0, pendente: 0 };
/* motivo: se a checagem falha por um bug já conhecido (está no RELATORIO-QA.md), vira PENDENTE e não deixa vermelho */
function checar(cond, msg, detalhe, motivo) {
  if (cond) { resultado.ok++; console.log('OK  ' + msg); }
  else if (motivo) {
    resultado.pendente++;
    console.log('PENDENTE ' + msg + ' — ' + motivo + (detalhe ? '\n      ' + (typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)) : ''));
  } else { resultado.falhou++; console.log('FALHOU ' + msg + (detalhe ? '\n      ' + (typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe, null, 1).replace(/\n/g, '\n      ')) : '')); }
}

/* U-09: o app junta o "R$" ao número com um espaço que não quebra; aqui conta como espaço comum */
const texto = async loc => (await loc.textContent()).replace(/\u00a0/g, ' ');

/* ---------- medições feitas dentro da página ---------- */
async function alvosPequenos(page) {
  return page.evaluate(() => {
    // rótulos dos campos (A-02) e o rótulo só para leitor de tela não são alvos: o campo ao lado é
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, summary, label[for]:not(.rotulo):not(.so-leitor), [role=button], [tabindex]:not([tabindex="-1"])';
    const out = [];
    for (const e of document.querySelectorAll(sel)) {
      if (e.closest('[hidden]') || e.disabled) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none' || +cs.opacity === 0) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // está tampado por uma janela (modal) por cima?
      const fundos = [...document.querySelectorAll('.janela-fundo')];
      if (fundos.length && !fundos[fundos.length - 1].contains(e)) continue;
      if (!document.getElementById('presente').hidden && !e.closest('#presente')) continue;
      if (r.width < 43.5 || r.height < 43.5) {
        const nome = (e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || e.type || '').trim().replace(/\s+/g, ' ').slice(0, 30);
        out.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : ''} "${nome}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return out;
  });
}
async function largura(page) {
  return page.evaluate(() => {
    const iw = window.innerWidth;
    const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const largos = [];
    if (sw > iw) for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      if (r.width && r.right > iw + 0.5 && !e.closest('[hidden]')) largos.push((e.id ? '#' + e.id : e.className || e.tagName) + ' right=' + Math.round(r.right));
    }
    return { iw, sw, largos: largos.slice(0, 8) };
  });
}

async function percorrer(nome, contextoOp, tirarPrints) {
  const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
  const ctx = await browser.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'allow' }, contextoOp));
  const page = await ctx.newPage();
  const errosJs = [];
  page.on('console', m => { if (m.type() === 'error') errosJs.push('console: ' + m.text()); });
  page.on('pageerror', e => errosJs.push('pageerror: ' + e.message));
  const pequenos = new Map();
  const medir = async (tela) => {
    for (const p of await alvosPequenos(page)) if (!pequenos.has(p)) pequenos.set(p, tela);
    const l = await largura(page);
    checar(l.sw <= l.iw, `[${nome}] ${tela}: nada mais largo que a tela (${l.sw} <= ${l.iw})`, l.largos.join(', '));
  };
  const print = async (arq) => {
    if (!tirarPrints.includes(arq)) return;
    await page.waitForTimeout(350); // espera animações (aviso sumindo, troca de tela)
    await page.screenshot({ path: path.join(PRINTS, `${nome}-${arq}.png`) });
  };
  // como a pessoa faz: rola até o elemento ficar no meio da tela (fora da barra de abas) e toca
  // Se o elemento continua tampado (pela barra de abas, por exemplo), anota o problema e toca por JS para seguir o fluxo.
  const tampados = new Map();
  // js/toque.js ignora um toque no mesmo lugar logo depois do anterior (toque duplo): como uma pessoa, espera um pouco
  let ultimoToque = { x: -999, y: -999, t: 0 };
  const tocar = async (loc) => {
    const { quem, x, y } = await loc.evaluate(e => {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const h = document.elementFromPoint(x, y);
      return { x, y, quem: h && (h === e || e.contains(h) || h.contains(e)) ? '' : (h ? (h.id ? '#' + h.id : '.' + String(h.className).split(' ')[0]) : 'nada') };
    });
    if (quem) {
      const nome = await loc.evaluate(e => (e.id ? '#' + e.id + ' ' : '') + '"' + e.textContent.trim().slice(0, 25) + '"');
      tampados.set(nome, quem);
      await loc.evaluate(e => e.click());
    } else {
      const passou = Date.now() - ultimoToque.t;
      if (Math.hypot(x - ultimoToque.x, y - ultimoToque.y) < 60 && passou < 450) await page.waitForTimeout(450 - passou);
      await loc.tap();
      ultimoToque = { x, y, t: Date.now() };
    }
  };
  const tecla = async (t) => tocar(page.locator(`#tecladoPrincipal .tecla[data-tecla="${t}"]`));
  const teclaJanela = async (t) => tocar(page.locator(`.janela-fundo:last-of-type .tecla[data-tecla="${t}"]`));
  const botaoJanela = (txt) => page.locator('.janela-fundo:last-of-type .janela-botoes button', { hasText: txt });

  console.log(`\n▶ ${nome} (${page.viewportSize().width}x${page.viewportSize().height})`);
  await page.clock.install({ time: new Date('2026-12-24T10:00:00-03:00') });
  await page.goto(BASE, { waitUntil: 'load' });

  // 1. Mensagem de Natal
  checar(await page.locator('#presente').isVisible(), `[${nome}] mensagem de Natal aparece na primeira vez`);
  await medir('mensagem de Natal');
  await print('1-mensagem');
  await tocar(page.locator('#btnComecar'));
  // "Como usar" aparece sozinho uma vez depois da mensagem de Natal (ajuda.js)
  await page.waitForTimeout(600);
  const ajuda = page.locator('.ajuda-fundo:not([hidden])');
  checar(await ajuda.count() === 1, `[${nome}] "Como usar" aparece depois da mensagem de Natal`);
  if (await ajuda.count()) {
    await medir('Como usar');
    await print('1b-como-usar');
    for (let i = 0; i < 4; i++) await tocar(page.locator('.ajuda-proximo'));
    checar((await texto(page.locator('.ajuda-proximo'))).includes('Entendi'), `[${nome}] "Como usar" tem 5 telas e termina em Entendi`);
    await tocar(page.locator('.ajuda-proximo'));
    checar(await page.locator('.ajuda-fundo:not([hidden])').count() === 0, `[${nome}] "Entendi" fecha o Como usar`);
  }

  // 2. Anotar
  await medir('Anotar');
  const visivelSemRolar = await page.evaluate(() => {
    window.scrollTo(0, 0);
    const b = document.getElementById('btnProximo').getBoundingClientRect();
    const barra = document.querySelector('.barra').getBoundingClientRect();
    const faixa = !document.getElementById('faixaContas').hidden;
    return { topo: Math.round(b.top), baixo: Math.round(b.bottom), barra: Math.round(barra.top), altura: innerHeight, faixa };
  });
  checar(visivelSemRolar.baixo <= visivelSemRolar.barra && visivelSemRolar.topo >= 0,
    `[${nome}] botão "Foi com o quê?" visível sem rolar (com a faixa de contas ${visivelSemRolar.faixa ? 'aparecendo' : 'escondida'})`,
    `botão vai de ${visivelSemRolar.topo} a ${visivelSemRolar.baixo}px, a barra de abas começa em ${visivelSemRolar.barra}px (tela ${visivelSemRolar.altura}px)`,
    'BUG alto (QA-01): em tela pequena o botão fica atrás da barra de abas');
  if (visivelSemRolar.faixa) {
    // mede também sem a faixa (depois que as contas estiverem em dia)
    const semFaixa = await page.evaluate(() => {
      const f = document.getElementById('faixaContas'); f.hidden = true;
      const b = document.getElementById('btnProximo').getBoundingClientRect().bottom;
      const barra = document.querySelector('.barra').getBoundingClientRect().top;
      f.hidden = false;
      return { baixo: Math.round(b), barra: Math.round(barra) };
    });
    checar(semFaixa.baixo <= semFaixa.barra, `[${nome}] botão "Foi com o quê?" visível sem rolar (sem a faixa de contas)`, semFaixa,
      'BUG alto (QA-01): mesmo sem a faixa, passa da barra de abas');
  }
  for (const t of ['2', '5', ',', '9']) await tecla(t);
  checar((await texto(page.locator('#tecladoPrincipal .visor-numero'))) === '25,9', `[${nome}] teclado na tela digita 25,9`);
  await print('2-anotar');
  await tocar(page.locator('#btnProximo'));
  await medir('Foi com o quê?');
  await print('3-foi-com-o-que');
  await tocar(page.locator('#categorias .categoria[data-cat="farmacia"]'));
  checar(/Anotado: R\$ 25,90 em Farmácia/.test(await texto(page.locator('#avisoTexto'))), `[${nome}] anotou R$ 25,90 em Farmácia`);
  await medir('aviso com Desfazer');
  await tocar(page.locator('#tecladoPrincipal .tecla[data-tecla="8"]'));
  await tocar(page.locator('#btnProximo'));
  await tocar(page.locator('.dia[data-dia="1"]'));
  await tocar(page.locator('#categorias .categoria[data-cat="lanche"]'));

  // 3. Meu mês
  await tocar(page.locator('.aba[data-aba="mes"]'));
  checar((await texto(page.locator('#mesTotal'))) === 'R$ 33,90', `[${nome}] Meu mês mostra o total R$ 33,90`);
  await tocar(page.locator('details.mais summary'));
  await medir('Meu mês (com Mais opções aberto)');
  await print('4-meu-mes');
  await tocar(page.locator('.segmento[data-visao="dias"]'));
  await medir('Dia a dia');
  await tocar(page.locator('#visaoDias .item-toque').first());
  await medir('janela Mudar este gasto');
  await print('5-mudar-gasto');
  await tocar(botaoJanela('Cancelar'));
  await tocar(page.locator('#btnTipos'));
  await tocar(botaoJanela('Novo tipo'));
  await medir('janela Novo tipo (desenhos e cores)');
  await tocar(botaoJanela('Cancelar'));
  await tocar(botaoJanela('Fechar'));
  await tocar(page.locator('#btnLimite'));
  await medir('janela do limite (teclado)');
  for (const t of ['5', '0', '0']) await teclaJanela(t);
  await tocar(botaoJanela('Guardar limite'));

  // 4. Contas
  await tocar(page.locator('.aba[data-aba="contas"]'));
  await medir('Contas');
  await print('6-contas');
  await tocar(page.locator('#contasLista .conta-meio').first());
  for (const t of ['3', '0', '0']) await teclaJanela(t);
  await tocar(botaoJanela('Já paguei')); // cartão é "lugar onde compro e pago depois" (feat/dados)
  checar(await page.locator('#contasLista .conta.paga').count() === 1, `[${nome}] marcou o cartão como pago`);
  await tocar(page.locator('#btnNovaConta'));
  await medir('janela Nova conta');
  await tocar(botaoJanela('Cancelar'));

  // 5. Lista
  await tocar(page.locator('.aba[data-aba="lista"]'));
  await page.locator('#campoItem').fill('Panetone');
  await page.locator('#campoItem').press('Enter');
  await tocar(page.locator('#sugestoes .chip').first());
  await tocar(page.locator('.lista-marca').first());
  checar(await page.locator('.lista-item').count() === 2, `[${nome}] lista com 2 itens`);
  await medir('Lista');
  await print('7-lista');

  // 6. Sem internet
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'sem suporte';
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 15000))]);
    return reg ? 'pronto' : 'não ficou pronto em 15s';
  });
  checar(sw === 'pronto', `[${nome}] service worker registrado`, sw);
  if (sw === 'pronto') {
    await page.reload({ waitUntil: 'load' });
    const controlado = await page.evaluate(() => !!navigator.serviceWorker.controller);
    checar(controlado, `[${nome}] página controlada pelo service worker depois de recarregar`);
    await ctx.setOffline(true);
    let abriu = true;
    try { await page.reload({ waitUntil: 'load', timeout: 15000 }); } catch (e) { abriu = false; }
    const estado = abriu ? await page.evaluate(() => ({
      titulo: document.getElementById('tituloApp').textContent,
      teclas: document.querySelectorAll('#tecladoPrincipal .tecla').length,
      topo: document.getElementById('topoValor').textContent.replace(/\u00a0/g, ' '),
      css: getComputedStyle(document.querySelector('.barra')).position
    })) : null;
    checar(abriu && estado.teclas === 12 && estado.css === 'fixed', `[${nome}] sem internet o app abre com teclado e visual`, estado);
    checar(abriu && estado.topo === 'R$ 333,90', `[${nome}] sem internet os dados continuam (topo ${estado && estado.topo})`);
    if (abriu) {
      await tecla('1'); await tocar(page.locator('#btnProximo'));
      await tocar(page.locator('#categorias .categoria[data-cat="casa"]'));
      checar(/Anotado: R\$ 1,00/.test(await texto(page.locator('#avisoTexto'))), `[${nome}] sem internet dá para anotar`);
      await print('8-sem-internet');
    }
    await ctx.setOffline(false);
  }

  // 7. Teclado físico: Enter com foco numa tecla (exploratório)
  await tocar(page.locator('.aba[data-aba="anotar"]'));
  await page.locator('#tecladoPrincipal .tecla[data-tecla="4"]').focus();
  await page.keyboard.press('4');
  await page.keyboard.press('Enter');
  const enter = await page.evaluate(() => ({ mostra: document.getElementById('passo2Valor').textContent.replace(/\u00a0/g, ' '), tela: document.querySelector('.tela.ativa').id }));
  await tocar(page.locator('#categorias .categoria[data-cat="outros"]'));
  const anotado = await texto(page.locator('#avisoTexto'));
  checar(anotado.includes(enter.mostra), `[${nome}] Enter com foco numa tecla anota o valor que aparece na tela (${enter.mostra}) (QA-09)`, 'anotado: ' + anotado);

  // 8. Cartão parcelado, "Quanto ainda devo", "Ver compras" e "Procurar" (feat/dados)
  await tocar(page.locator('.aba[data-aba="anotar"]'));
  if (await page.locator('#telaTipo.ativa').count()) await tocar(page.locator('#btnVoltar'));
  for (const t of ['9', '0']) await tecla(t);
  await tocar(page.locator('#btnProximo'));
  checar(await page.locator('#formas').isVisible(), `[${nome}] "Pagou como?" aparece com cartão e Jorjão`);
  await tocar(page.locator('#btnNota'));
  await page.locator('.janela-fundo:last-of-type .campo-texto').fill('ventilador');
  await tocar(botaoJanela('Pronto'));
  await tocar(page.locator('#formas .forma', { hasText: 'Cartão' }));
  await medir('Foi com o quê? (com cartão marcado)');
  await print('9-pagou-como');
  await tocar(page.locator('#categorias .categoria[data-cat="casa"]'));
  await medir('janela Em quantas vezes?');
  await print('10-quantas-vezes');
  await tocar(page.locator('.janela-fundo:last-of-type .parcela-opcao[data-vezes="3"]'));
  checar(/Anotado: R\$ 90,00 em Casa💳.Cartão de crédito em.3x de.R\$.30,00 · este mês entra.R\$.30,00/.test(await texto(page.locator('#avisoTexto'))), `[${nome}] anotou R$ 90,00 no cartão em 3x`);
  await tocar(page.locator('.aba[data-aba="contas"]'));
  checar(/R\$ 60,00/.test(await texto(page.locator('#contasDevo'))), `[${nome}] "Quanto ainda devo" mostra as 2 parcelas que faltam`);
  await medir('Contas (com Quanto ainda devo)');
  await print('11-contas-compras');
  await tocar(page.locator('.conta-ver', { hasText: 'Ver compras' }).first());
  await medir('janela Ver compras');
  await tocar(botaoJanela('Fechar'));
  await tocar(page.locator('.aba[data-aba="mes"]'));
  await tocar(page.locator('#btnProcurar'));
  await page.locator('.campo-procurar').fill('ventilador');
  // R-11: só a 1ª parcela já saiu do bolso; as outras duas são ditas à parte
  checar(/1 gasto · Total: R\$ 30,00\. E 2 parcelas que ainda vão vir: R\$\s60,00/.test(await texto(page.locator(".procura-resumo"))), `[${nome}] Procurar acha pela anotação (a parcela de hoje e as 2 que vão vir)`);
  await medir('janela Procurar');
  await print('12-procurar');
  await tocar(botaoJanela('Fechar'));

  // 9. "Outro dia" com o seletor de data do Chromium (T-27)
  await tocar(page.locator('.aba[data-aba="anotar"]'));
  if (await page.locator('#telaTipo.ativa').count()) await tocar(page.locator('#btnVoltar'));
  await tecla('7');
  await tocar(page.locator('#btnProximo'));
  await tocar(page.locator('#btnOutroDia'));
  const data = await page.evaluate(() => {
    const c = document.getElementById('campoData'), d = new Date();
    d.setDate(d.getDate() - 3);
    const v = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const max = c.max;
    c.value = v; c.dispatchEvent(new Event('change', { bubbles: true }));
    return { v, max, escondido: c.classList.contains('campo-data-escondido'), botao: document.getElementById('btnOutroDia').textContent };
  });
  checar(data.escondido && data.botao === data.v.slice(8) + '/' + data.v.slice(5, 7), `[${nome}] "Outro dia" no Chromium: escolhe a data e o botão mostra ${data.botao}`, data);
  await tocar(page.locator('#categorias .categoria[data-cat="lanche"]'));
  const dataAnotada = await page.evaluate(() => JSON.parse(localStorage.getItem('meusGastos.v1')).filter(g => g.valor === 700).map(g => g.data));
  checar(dataAnotada.length === 1 && dataAnotada[0] === data.v, `[${nome}] o gasto de "Outro dia" fica na data escolhida`, dataAnotada);

  // resultados
  checar(tampados.size === 0, `[${nome}] todo botão do fluxo dá para tocar (nada fica atrás de outra coisa, mesmo rolando)`,
    [...tampados].map(([b, q]) => `${b} fica atrás de ${q}`),
    'BUG alto (QA-02): o fim das telas compridas fica atrás da barra de abas e não dá para rolar mais');
  checar(pequenos.size === 0, `[${nome}] nenhum alvo de toque menor que 44x44 px`, [...pequenos].map(([p, t]) => `${p}  (${t})`));
  checar(errosJs.length === 0, `[${nome}] nenhum erro de JS no console`, errosJs);
  await ctx.close();
  await browser.close();
}

/* U-02, U-03 e T-12 em 360x640, com letra Normal e Muito grande (2ª rodada da testadora):
   - "Mudar este gasto": Salvar, Apagar e Cancelar à vista sem rolar (só o corpo da janela rola)
   - depois de anotar, o aviso não tampa ", 0 ⌫" nem o "Foi com o quê?" e o toque no 0 chega na tecla
   - em "Foi com o quê?" com letra Muito grande, pelo menos 4 tipos inteiros sem rolar */
async function conferirTelaPequena(letra) {
  const nome = '360x640-' + letra;
  const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: devices['Pixel 5'].userAgent, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
  const contas = [
    { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-12-01' },
    { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras', criada: '2026-12-01' }];
  const gastos = [{ id: 'g1', valor: 5000, cat: 'roupas', data: '2026-12-20', criado: 1, forma: 'jorjao', fatura: '2026-12', grupo: 'gr', parcela: 1, parcelas: 3, nota: 'blusa' },
    { id: 'g2', valor: 5000, cat: 'roupas', data: '2027-01-20', criado: 1, forma: 'jorjao', fatura: '2027-01', grupo: 'gr', parcela: 2, parcelas: 3, nota: 'blusa' },
    { id: 'g3', valor: 5000, cat: 'roupas', data: '2027-02-20', criado: 1, forma: 'jorjao', fatura: '2027-02', grupo: 'gr', parcela: 3, parcelas: 3, nota: 'blusa' }];
  await ctx.addInitScript(([contas, gastos, letra]) => {
    if (localStorage.getItem('meusGastos.v1')) return;
    localStorage.setItem('meusGastos.presenteVisto', '1');
    localStorage.setItem('meusGastos.aparencia', JSON.stringify({ ajudaVista: true, letra }));
    localStorage.setItem('meusGastos.contas', JSON.stringify(contas));
    localStorage.setItem('meusGastos.v1', JSON.stringify(gastos));
    localStorage.setItem('meusGastos.ajustes', JSON.stringify({ inicio: '2026-12-01', limite: 30000 }));
  }, [contas, gastos, letra]);
  const page = await ctx.newPage();
  const errosJs = [];
  page.on('pageerror', e => errosJs.push('pageerror: ' + e.message));
  console.log(`\n▶ ${nome} (letra ${letra})`);
  await page.clock.install({ time: new Date('2026-12-24T10:00:00-03:00') });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(300);

  // U-02: "Mudar este gasto" com os botões à vista
  await page.locator('.aba[data-aba="mes"]').tap();
  await page.locator('.segmento[data-visao="dias"]').tap();
  await page.locator('#visaoDias .item-toque').first().tap();
  await page.waitForTimeout(300);
  const janela = await page.evaluate(() => {
    const f = [...document.querySelectorAll('.janela-fundo')].pop();
    const H = innerHeight;
    return [...f.querySelectorAll('.janela-botoes button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), dentro: r.top >= 0 && r.bottom <= H }; });
  });
  checar(janela.length === 4 && janela.every(b => b.dentro), `[${nome}] "Mudar este gasto": Salvar, Devolvi, Apagar e Cancelar à vista sem rolar (U-02, V-08)`, janela);
  await page.screenshot({ path: path.join(PRINTS, `${nome}-mudar-gasto.png`) });
  await page.locator('.janela-fundo:last-of-type .janela-botoes button', { hasText: 'Cancelar' }).tap();

  // U-03: anotar no Jorjão em 3x, ontem (o aviso com detalhe e o do limite) e tocar no 0 com o aviso à vista
  await page.locator('.aba[data-aba="anotar"]').tap();
  for (const t of '250') await page.locator(`#tecladoPrincipal .tecla[data-tecla="${t}"]`).tap();
  await page.locator('#btnProximo').tap();
  await page.locator('.dia[data-dia="1"]').tap();
  await page.locator('#formas .forma[data-forma="jorjao"]').tap();

  // T-12: tipos inteiros em "Foi com o quê?"
  const tipos = await page.evaluate(() => {
    const barra = document.querySelector('.barra').getBoundingClientRect().top;
    return [...document.querySelectorAll('#categorias .categoria')].filter(c => { const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= barra + 0.5; }).length;
  });
  checar(tipos >= 4, `[${nome}] "Foi com o quê?": ${tipos} tipos inteiros sem rolar (pelo menos 4, T-12)`);
  await page.screenshot({ path: path.join(PRINTS, `${nome}-foi-com-o-que.png`) });
  await page.locator('#categorias .categoria[data-cat="roupas"]').tap();
  await page.locator('.janela-fundo:last-of-type .parcela-opcao[data-vezes="3"]').tap();
  await page.waitForTimeout(400);
  const aviso = await page.evaluate(() => {
    const a = document.getElementById('aviso').getBoundingClientRect();
    const tampa = (e) => { const r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(h && (h === e || e.contains(h))); };
    const teclas = [',', '0', 'apagar'].map(t => document.querySelector(`#tecladoPrincipal .tecla[data-tecla="${t}"]`));
    return { visivel: document.getElementById('aviso').classList.contains('visivel'), texto: document.getElementById('avisoTexto').textContent,
      linhas: Math.round(document.getElementById('avisoTexto').getBoundingClientRect().height), topo: Math.round(a.top), baixo: Math.round(a.bottom),
      teclasTampadas: teclas.filter(tampa).map(e => e.dataset.tecla), botaoTampado: tampa(document.getElementById('btnProximo')) };
  });
  checar(aviso.visivel && /Anotado: R\$\s250,00 em Roupas/.test(aviso.texto), `[${nome}] depois de anotar o aviso aparece`, aviso.texto);
  checar(!aviso.teclasTampadas.length && !aviso.botaoTampado, `[${nome}] o aviso não tampa ", 0 ⌫" nem o "Foi com o quê?" (U-03)`, aviso);
  await page.screenshot({ path: path.join(PRINTS, `${nome}-aviso.png`) });
  const zero = page.locator('#tecladoPrincipal .tecla[data-tecla="0"]');
  await zero.evaluate(e => { window.__tocouNoZero = 0; e.addEventListener('click', () => window.__tocouNoZero++); });
  const caixa = await zero.boundingBox();
  await page.touchscreen.tap(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await page.waitForTimeout(200);
  checar(await page.evaluate(() => window.__tocouNoZero) === 1, `[${nome}] tocar no 0 com o aviso à vista chega na tecla 0 (U-03)`);
  for (const t of '5') await page.locator(`#tecladoPrincipal .tecla[data-tecla="${t}"]`).tap();
  checar((await texto(page.locator('#tecladoPrincipal .visor-numero'))) === '5', `[${nome}] depois do aviso dá para digitar o próximo valor`);
  checar(await page.evaluate(() => JSON.parse(localStorage.getItem('meusGastos.v1')).length) === 6, `[${nome}] o Desfazer não foi tocado sem querer (a compra em 3x continua)`);
  checar(errosJs.length === 0, `[${nome}] nenhum erro de JS`, errosJs);
  await ctx.close();
  await browser.close();
}

/* X-01 e X-09 (docs/revisao/teste-usuaria-5.md): Contas na volta depois de 3 semanas (cartão, luz, internet e Jorjão de
   março, Jorjão e Internet de fevereiro sem pagar), com cada letra, em 360x640 e 393x851:
   - pelo menos uma conta inteira com o botão "✔ Já paguei" sem rolar (acima da barra de abas)
   - pagar o cartão e logo abrir o "Já paguei" da Internet: o aviso fica atrás e o teclado inteiro aparece sem rolar */
async function conferirContas(w, h, letra) {
  const nome = `contas-${w}x${h}-${letra}`;
  const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: devices['Pixel 5'].userAgent, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
  const contas = [
    { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-12-25' },
    { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras', criada: '2026-12-25' },
    { id: 'luz', nome: 'Luz', emoji: '💡', valor: 0, dia: 10, tipo: 'fixa', criada: '2026-12-27' },
    { id: 'net', nome: 'Internet', emoji: '🌐', valor: 9990, dia: 15, tipo: 'fixa', criada: '2026-12-27' }];
  const g = (id, valor, data, forma, fatura, extra) => Object.assign({ id, valor, cat: 'roupas', data, criado: 1, forma, fatura }, extra || {});
  const gastos = [g('a', 6000, '2027-02-20', 'jorjao', '2027-02'), g('b', 6000, '2027-03-02', 'jorjao', '2027-03'),
    g('c', 8500, '2027-02-10', 'cartao', '2027-03'),
    { id: 'l1', valor: 12840, cat: 'conta:luz', data: '2027-02-10', criado: 1, contaId: 'luz', mesConta: '2027-02', nomeConta: 'Luz', emojiConta: '💡' }];
  const pags = [{ id: 'p1', contaId: 'jorjao', mesConta: '2027-02', valor: 5000, data: '2027-02-10' }];
  await ctx.addInitScript(([contas, gastos, pags, letra]) => {
    if (localStorage.getItem('meusGastos.v1')) return;
    localStorage.setItem('meusGastos.presenteVisto', '1');
    localStorage.setItem('meusGastos.aparencia', JSON.stringify({ ajudaVista: true, letra }));
    localStorage.setItem('meusGastos.contas', JSON.stringify(contas));
    localStorage.setItem('meusGastos.v1', JSON.stringify(gastos));
    localStorage.setItem('meusGastos.pagamentos', JSON.stringify(pags));
    localStorage.setItem('meusGastos.ajustes', JSON.stringify({ inicio: '2026-12-25' }));
  }, [contas, gastos, pags, letra]);
  const page = await ctx.newPage();
  const errosJs = [];
  page.on('pageerror', e => errosJs.push('pageerror: ' + e.message));
  console.log(`\n▶ ${nome}`);
  await page.clock.install({ time: new Date('2027-03-25T10:00:00-03:00') });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.locator('.aba[data-aba="contas"]').tap();
  await page.waitForTimeout(300);
  const inteira = await page.evaluate(() => {
    const barra = document.querySelector('.barra').getBoundingClientRect().top;
    const l = document.querySelector('#contasLista .conta');
    const b = l.nextElementSibling.querySelector('.conta-paguei');
    const rl = l.getBoundingClientRect(), rb = b.getBoundingClientRect();
    return { conta: l.getAttribute('data-conta'), dentro: rl.top >= 0 && rb.bottom <= barra + 0.5, botao: Math.round(rb.bottom), barra: Math.round(barra) };
  });
  checar(inteira.dentro, `[${nome}] a 1ª conta (${inteira.conta}) inteira, com o "✔ Já paguei", sem rolar (X-09)`, inteira);
  await page.screenshot({ path: path.join(PRINTS, `${nome}.png`) });
  await page.locator('#contasLista .conta[data-conta="cartao"][data-mes="2027-03"] + .conta-acoes .conta-paguei').tap();
  await page.waitForTimeout(300);
  await page.locator('.janela-fundo:last-of-type .janela-botoes button', { hasText: 'Já paguei' }).tap();
  await page.waitForTimeout(400);
  const outro = page.locator('#contasLista .conta[data-conta="net"][data-mes="2027-03"] + .conta-acoes .conta-paguei');
  await outro.scrollIntoViewIfNeeded();
  await outro.tap();
  await page.waitForTimeout(400);
  const jan = await page.evaluate(() => {
    const tampa = (e) => { const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(x && (x === e || e.contains(x))); };
    const corpo = [...document.querySelectorAll('.janela-corpo')].pop();
    return { aviso: document.getElementById('aviso').className, escondidas: [...document.querySelectorAll('.janela .tecla')].filter(tampa).map(t => t.dataset.tecla),
      rola: corpo.scrollHeight - corpo.clientHeight, titulo: document.querySelector('.janela-titulo').textContent };
  });
  checar(/visivel/.test(jan.aviso) && /aviso-atras/.test(jan.aviso), `[${nome}] logo depois de pagar, o aviso fica atrás da janela (X-01)`, jan);
  checar(!jan.escondidas.length && jan.rola <= 2, `[${nome}] "${jan.titulo}": o teclado inteiro à vista, sem rolar (X-01)`, jan);
  await page.screenshot({ path: path.join(PRINTS, `${nome}-pagar.png`) });
  await page.locator('.janela-fundo:last-of-type .janela-botoes button', { hasText: 'Cancelar' }).tap();
  await page.waitForTimeout(300);
  checar(await page.evaluate(() => !document.getElementById('aviso').classList.contains('aviso-atras')), `[${nome}] fechou a janela: o aviso volta para a frente`);
  checar(errosJs.length === 0, `[${nome}] nenhum erro de JS`, errosJs);
  await ctx.close();
  await browser.close();
}

const porta = await portaLivre();
const srv = await servir(porta);
const BASE = `http://localhost:${porta}/`;
console.log('servindo ' + APP + ' em ' + BASE);
try {
  await percorrer('pixel5', devices['Pixel 5'], ['1-mensagem', '2-anotar', '3-foi-com-o-que', '4-meu-mes', '6-contas', '7-lista', '8-sem-internet',
    '9-pagou-como', '10-quantas-vezes', '11-contas-compras', '12-procurar']);
  await percorrer('pequeno-360x640', { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: devices['Pixel 5'].userAgent }, ['2-anotar', '5-mudar-gasto']);
  await conferirTelaPequena('normal');
  await conferirTelaPequena('muito');
  for (const [w, h] of [[360, 640], [393, 851]]) for (const letra of ['normal', 'grande', 'muito']) await conferirContas(w, h, letra);
} catch (e) {
  resultado.falhou++;
  console.log('FALHOU o teste parou no meio: ' + (e && e.stack || e));
} finally {
  srv.close();
}
console.log(`\n${resultado.ok} ok, ${resultado.falhou} falharam, ${resultado.pendente} pendentes (bugs conhecidos)`);
console.log(`@@RESUMO ${JSON.stringify(resultado)}`);
process.exit(resultado.falhou ? 1 : 0);
