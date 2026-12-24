/* Tira as fotos das telas do app para o guia de papel (docs/guia/img/).
   Uso (de dentro da pasta do app, com o app servido em http://127.0.0.1:10250):
     npx http-server . -p 10250 -s -c-1 &
     node docs/guia/fazer-prints.mjs
   Grava as telas inteiras em /tmp/guia-raw/; o recorte é feito por docs/guia/recortar.py. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

const require = createRequire(import.meta.url);
const scMod = require('@sparticuz/chromium');
const sc = scMod.default || scMod;
const BASE = process.env.BASE || 'http://127.0.0.1:10250/';
const RAW = '/tmp/guia-raw';
fs.mkdirSync(RAW, { recursive: true });

/* Dados de exemplo (mesmo jeito de demo/demo.js, mas direto no localStorage do app). */
function semear() {
  if (localStorage.getItem('guia.semeado')) return;
  const pad = n => String(n).padStart(2, '0');
  const h = new Date();
  const data = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const noMes = n => data(new Date(h.getFullYear(), h.getMonth(), Math.max(1, Math.min(n, h.getDate()))));
  const dd = n => noMes(h.getDate() - n);
  const mesMais = (k, dia) => data(new Date(h.getFullYear(), h.getMonth() + k, dia));
  const ant = new Date(h.getFullYear(), h.getMonth() - 1, 1);
  const pk = ant.getFullYear() + '-' + pad(ant.getMonth() + 1);
  const daqui = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getDate(); };
  const g = []; let i = 0;
  const add = (v, c, d, extra) => { g.push(Object.assign({ id: 'ex' + (i++), valor: v, cat: c, data: d, criado: Date.now() - (1000 - i) * 60000 }, extra || {})); };
  add(1250, 'lanche', dd(0));
  add(4500, 'farmacia', dd(2), { nota: 'remédio da pressão' });
  add(6000, 'beleza', dd(4));
  add(12000, 'presentes', dd(5), { nota: 'presente da Ana' });
  add(2000, 'transporte', dd(7));
  add(1800, 'lanche', dd(8));
  add(8990, 'roupas', dd(1), { forma: 'cartao', nota: 'blusa azul' });
  add(3500, 'casa', dd(3), { forma: 'jorjao' });
  [0, 1, 2].forEach(k => add(k === 0 ? 6668 : 6666, 'casa', mesMais(k, Math.min(3, h.getDate())), { forma: 'cartao', grupo: 'exv', parcela: k + 1, parcelas: 3, nota: 'ventilador' }));
  [[12000, 'roupas', 6], [6000, 'farmacia', 11], [5000, 'presentes', 18], [7000, 'beleza', 20], [2400, 'lanche', 25]].forEach(x => add(x[0], x[1], pk + '-' + pad(x[2])));
  add(15990, 'roupas', pk + '-09', { forma: 'cartao' });
  add(9000, 'roupas', pk + '-14', { forma: 'jorjao', nota: 'calça' });
  add(11850, 'conta:luz', pk + '-15', { contaId: 'luz', mesConta: pk });
  localStorage.setItem('meusGastos.v1', JSON.stringify(g));
  localStorage.setItem('meusGastos.pagamentos', JSON.stringify([
    { id: 'exp1', contaId: 'cartao', mesConta: pk, valor: 15990, data: pk + '-10' },
    { id: 'exp2', contaId: 'jorjao', mesConta: pk, valor: 9000, data: pk + '-15' }
  ]));
  localStorage.setItem('meusGastos.contas', JSON.stringify([
    { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: daqui(4), tipo: 'compras' },
    { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 15, tipo: 'compras' },
    { id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: daqui(2), tipo: 'fixa' }
  ]));
  localStorage.setItem('meusGastos.lista', JSON.stringify([
    { id: 'l1', texto: 'Arroz', feito: false }, { id: 'l2', texto: 'Leite', feito: false },
    { id: 'l3', texto: 'Detergente', feito: true }, { id: 'l4', texto: 'Banana', feito: false }
  ]));
  // última cópia há 40 dias: assim aparece o lembrete de guardar a cópia
  const velha = new Date(); velha.setDate(velha.getDate() - 40);
  localStorage.setItem('meusGastos.ajustes', JSON.stringify({ limite: 150000, inicio: pk + '-01', ultimaCopia: data(velha) }));
  localStorage.setItem('meusGastos.aparencia', JSON.stringify({ ajudaVista: true }));
  localStorage.setItem('meusGastos.presenteVisto', '1');
  localStorage.setItem('guia.semeado', '1');
}

const browser = await chromium.launch({ executablePath: await sc.executablePath(), args: sc.args, headless: true });
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
await ctx.addInitScript(semear);
const page = await ctx.newPage();
page.on('pageerror', e => console.log('ERRO NA PÁGINA:', e.message));
const caixas = {};
/* guarda onde fica cada pedaço da tela (em px CSS) para recortar e numerar depois */
const marcar = async (foto, nome, sel, opc) => {
  const b = await page.locator(sel, opc).first().boundingBox();
  if (!b) { console.log('SEM CAIXA', foto, nome, sel); return; }
  (caixas[foto] = caixas[foto] || {})[nome] = b;
};
const foto = async (nome) => { await page.waitForTimeout(450); await page.screenshot({ path: `${RAW}/${nome}.png` }); console.log('foto', nome); };
// 450 ms entre os toques: o app ignora um toque no mesmo lugar logo depois de trocar de tela (js/toque.js)
const toque = async (sel, opc) => { await page.locator(sel, opc).first().click(); await page.waitForTimeout(450); };
const tecla = t => toque(`#tecladoPrincipal .tecla[data-tecla="${t}"]`);
const fecharJanela = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); };

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(800);

// 1) Anotar: valor digitado
await tecla('2'); await tecla('5'); await tecla(','); await tecla('9'); await tecla('0');
await marcar('01-valor', 'pergunta', '#telaValor *', { hasText: /^Quanto você gastou/ });
await marcar('01-valor', 'visor', '#tecladoPrincipal .visor-linha');
await marcar('01-valor', 'botao', '#btnProximo');
await foto('01-valor');
await toque('#btnProximo');
await marcar('02-tipos', 'categorias', '#categorias');
await marcar('02-tipos', 'farmacia', '#categorias .categoria[data-cat="farmacia"]');
await marcar('02-tipos', 'titulo', '#telaTipo', { hasText: 'Foi com o quê?' });
await foto('02-tipos');
// 2) Pagou como: cartão marcado
await toque('#formas .forma', { hasText: 'Cartão' });
await marcar('03-cartao', 'formas', '#formas');
await marcar('03-cartao', 'cartao', '#formas .forma', { hasText: 'Cartão' });
await marcar('03-cartao', 'jorjao', '#formas .forma', { hasText: 'Jorjão' });
await marcar('03-cartao', 'roupas', '#categorias .categoria[data-cat="roupas"]');
await foto('03-cartao');
await toque('#categorias .categoria[data-cat="roupas"]');
await marcar('04-vezes', 'janela', '.janela-fundo:last-of-type .janela');
await marcar('04-vezes', 'vezes3', '.janela-fundo:last-of-type .parcela-opcao[data-vezes="3"]');
await marcar('04-vezes', 'avista', '.janela-fundo:last-of-type .parcela-opcao[data-vezes="1"]');
await foto('04-vezes');
await toque('.janela-fundo:last-of-type .parcela-opcao[data-vezes="3"]');
await page.waitForTimeout(200);
await marcar('05-anotado', 'aviso', '#aviso');
await marcar('05-anotado', 'desfazer', '#avisoDesfazer');
await foto('05-anotado');

// 3) Meu mês
await toque('.aba[data-aba="mes"]');
await page.waitForTimeout(500);
await foto('06-mes');
await page.locator('#telaMes').evaluate(e => { const m = document.querySelector('main') || e; m.scrollTop = 0; });
// tocar num tipo (Roupas) para ver a lista e depois num gasto para mudar/apagar
await toque('#visaoResumo .tipo-linha', { hasText: 'Roupas' });
await foto('07-tipo-lista');
await toque('.janela-fundo:last-of-type .lista-janela button');
await marcar('08-mudar-gasto', 'janela', '.janela-fundo:last-of-type .janela');
await marcar('08-mudar-gasto', 'salvar', '.janela-fundo:last-of-type button', { hasText: 'Salvar' });
await marcar('08-mudar-gasto', 'apagar', '.janela-fundo:last-of-type button', { hasText: 'Apagar' });
await marcar('08-mudar-gasto', 'cancelar', '.janela-fundo:last-of-type button', { hasText: 'Cancelar' });
await marcar('08-mudar-gasto', 'valor', '.janela-fundo:last-of-type .janela', { hasText: 'Valor' });
await foto('08-mudar-gasto');
await fecharJanela(); await fecharJanela();

// 7) Mais opções: letra
await page.locator('details.mais summary').scrollIntoViewIfNeeded();
await toque('details.mais summary');
await page.locator('#blocoAparencia').scrollIntoViewIfNeeded();
await marcar('09-mais-opcoes', 'bloco', '#blocoAparencia');
await marcar('09-mais-opcoes', 'muito', '#blocoAparencia button', { hasText: 'Muito grande' });
await foto('09-mais-opcoes');
await page.locator('#btnCopia').scrollIntoViewIfNeeded();
await foto('10-copia-botao');
await page.evaluate(() => { const m = document.querySelector('main'); if (m) m.scrollTop = 0; });
await page.locator('#faixaCopia').evaluate(e => e.scrollIntoView({ block: 'center' })); // W-12: o lembrete fica depois do total
await marcar('11-mes-topo', 'faixa', '#faixaCopia');
await marcar('11-mes-topo', 'guardar', '#faixaCopia button', { hasText: 'Guardar' });
await foto('11-mes-topo');
await marcar('11-mes-topo', 'abas', 'nav, .abas');
await marcar('11-mes-topo', 'abaMes', '.aba[data-aba="mes"]');
// Meu mês sem o lembrete da cópia: total e gráfico
await toque('#faixaCopia button', { hasText: 'Depois' });
await page.evaluate(() => { const m = document.querySelector('main'); if (m) m.scrollTop = 0; });
await marcar('16-mes-total', 'total', '#telaMes .cartao-total');
await marcar('16-mes-total', 'mesNome', '#mesNome');
await marcar('16-mes-total', 'rosca', '#visaoResumo .rosca');
await marcar('16-mes-total', 'comparacao', '#mesComparacao');
await foto('16-mes-total');
await page.locator('#visaoResumo .rosca').scrollIntoViewIfNeeded();
await marcar('17-mes-rosca', 'rosca', '#visaoResumo .rosca');
await foto('17-mes-rosca');

// 4) Contas
await toque('.aba[data-aba="contas"]');
await page.waitForTimeout(500);
await page.locator('#contasLista').scrollIntoViewIfNeeded();
await page.evaluate(() => { const l = document.getElementById('contasLista'); const m = document.querySelector('main'); m.scrollTop += l.getBoundingClientRect().top - 140; });
await marcar('12-contas', 'lista', '#contasLista');
await marcar('12-contas', 'paguei', '#contasLista .conta:has-text("Luz") + .conta-acoes .conta-paguei');
await marcar('12-contas', 'cartao', '#contasLista .conta', { hasText: 'Cartão' });
await marcar('12-contas', 'luz', '#contasLista .conta', { hasText: 'Luz' });
await foto('12-contas');
// Luz (conta que chega todo mês): "✔ Já paguei o de <mês>" abre "Luz de <mês>: quanto você pagou?" com "✔ Já paguei"
await toque('#contasLista .conta:has-text("Luz") + .conta-acoes .conta-paguei');
await page.waitForTimeout(400);
await marcar('13-ja-paguei', 'janela', '.janela-fundo:last-of-type .janela');
await marcar('13-ja-paguei', 'titulo', '.janela-fundo:last-of-type .janela-titulo');
await marcar('13-ja-paguei', 'botao', '.janela-fundo:last-of-type button', { hasText: 'Já paguei' });
await foto('13-ja-paguei');
await fecharJanela();
// O dia que vence: lápis ✏️ da conta
await toque('#contasLista .conta:has-text("Luz") .conta-editar');
await page.waitForTimeout(400);
await page.locator('.janela-fundo:last-of-type .contador').scrollIntoViewIfNeeded();
await marcar('18-dia', 'janela', '.janela-fundo:last-of-type .janela');
await marcar('18-dia', 'dia', '.janela-fundo:last-of-type .contador-valor');
await marcar('18-dia', 'rotulo', '.janela-fundo:last-of-type .rotulo', { hasText: 'Dia que vence' });
await foto('18-dia');
await fecharJanela();

// 5) Lista
await toque('.aba[data-aba="lista"]');
await page.waitForTimeout(400);
await marcar('14-lista', 'campo', '#formLista');
await marcar('14-lista', 'itens', '#itensLista');
await marcar('14-lista', 'banana', '#itensLista .lista-item', { hasText: 'Banana' });
await marcar('14-lista', 'tirar', '#btnLimparLista');
await marcar('14-lista', 'sugestoes', '#sugestoes');
await foto('14-lista');

// Letra muito grande (para mostrar a diferença)
await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('meusGastos.aparencia') || '{}'); a.letra = 'muito'; localStorage.setItem('meusGastos.aparencia', JSON.stringify(a)); });
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(700);
await foto('15-anotar-muito');

await browser.close();
fs.writeFileSync(`${RAW}/caixas.json`, JSON.stringify(caixas, null, 1));
