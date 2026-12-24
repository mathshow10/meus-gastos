/* Usabilidade (relatório do testador): valor alto pede confirmação e "Limpar" no visor (T-09),
   tocar num tipo em "Por tipo" mostra os gastos dele (T-14) e o botão voltar do Android (T-15).
   Carrega os arquivos de visual como no index.html (rosca e acessibilidade antes; aparência, ajuda e voltar depois). */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { abrir, gasto } = require('./lib/app.cjs');
const { teste } = require('./lib/teste.cjs');

const DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, '..'));
const ler = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const ANTES = ['rosca.js', 'acessibilidade.js'].map(ler);
const DEPOIS = ['aparencia.js', 'ajuda.js', 'voltar.js'].map(ler);
const espera = ms => new Promise(r => setTimeout(r, ms));

function app(op = {}, completo = true) {
  const a = abrir(Object.assign({ agora: '2026-12-24' }, op, completo ? { antes: w => ANTES.forEach(s => w.eval(s)) } : {}));
  if (completo) DEPOIS.forEach(s => a.w.eval(s));
  return a;
}
const limpar = (raiz) => raiz.querySelector('.visor-limpar');
/* o botão Limpar acompanha o visor por MutationObserver: espera a rodada */
const rodada = () => espera(5);

/* ---------- T-09: valor alto e Limpar ---------- */
teste('valor de R$ 1.000,00 ou mais pergunta "Confirma?" antes de anotar; "Sim, anotar" anota', async () => {
  const a = app({}, false);
  a.anotar('3450', 'farmacia');
  assert.strictEqual(a.gastos().length, 0, 'ainda não anotou');
  assert.match(a.janela().textContent, /Confirma R\$\s3\.450,00\?/);
  a.clicarJanela('Sim, anotar');
  assert.strictEqual(a.janelas().length, 0);
  assert.strictEqual(a.gastos().length, 1);
  assert.strictEqual(a.gastos()[0].valor, 345000);
  assert.match(a.aviso(), /Anotado: R\$ 3\.450,00 em Farmácia/);
  assert.deepStrictEqual(a.erros, []);
});

teste('"Corrigir" volta para o valor; "Limpar" zera de um toque e some', async () => {
  const a = app({}, false);
  a.anotar('3450', 'farmacia');
  a.clicarJanela('Corrigir');
  assert.strictEqual(a.gastos().length, 0);
  assert.ok(a.$('telaValor').classList.contains('ativa'));
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '3.450');
  await rodada();
  const b = limpar(a.$('tecladoPrincipal'));
  assert.ok(b && !b.hidden, 'Limpar aparece com valor');
  b.click();
  await rodada();
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '0');
  assert.strictEqual(a.$('btnProximo').disabled, true);
  assert.ok(b.hidden, 'Limpar some sem valor');
  a.anotar('34,50', 'farmacia');
  assert.strictEqual(a.janelas().length, 0, 'valor normal não pergunta');
  assert.strictEqual(a.gastos()[0].valor, 3450);
});

teste('V-07: até R$ 499,99 não pergunta; R$ 500,00 pergunta', async () => {
  const a = app({}, false);
  a.anotar('499,99', 'casa');
  assert.strictEqual(a.janelas().length, 0);
  a.anotar('500', 'casa');
  assert.strictEqual(a.janelas().length, 1);
  assert.match(a.janela().textContent, /Confirma R\$\s500,00\?/);
  a.clicarJanela('Sim');
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [49999, 50000]);
});

teste('V-07: "590" pergunta "Confirma R$ 590,00?"', async () => {
  const a = app({}, false);
  a.anotar('590', 'lanche');
  assert.strictEqual(a.gastos().length, 0);
  assert.match(a.janela().textContent, /Confirma R\$\s590,00\?/);
  a.clicarJanela('Corrigir');
  assert.strictEqual(a.gastos().length, 0);
});

teste('V-07: o visor mostra os centavos que faltam em cinza (590 → R$ 590,00)', async () => {
  const a = app({}, false);
  const t = a.$('tecladoPrincipal');
  const cent = () => t.querySelector('.visor-centavos').textContent;
  assert.strictEqual(cent(), ',00', 'sem valor: 0,00');
  a.digitar('590', t);
  assert.strictEqual(a.visor(t), '590');
  assert.strictEqual(cent(), ',00');
  a.digitar(',', t); assert.strictEqual(cent(), '00');
  a.digitar('9', t); assert.strictEqual(cent(), '0');
  a.digitar('5', t); assert.strictEqual(cent(), '');
  { const v = t.querySelector('.visor').cloneNode(true); v.querySelectorAll('.visor-fala').forEach(e => e.remove()); assert.strictEqual(v.textContent.replace(/\s/g, ''), 'R$590,95'); }
  a.digitar('<<<', t); assert.strictEqual(cent(), ',00');
});

teste('valor alto num tipo novo criado na hora também pergunta', async () => {
  const a = app({}, false);
  a.digitar('5000', a.$('tecladoPrincipal'));
  a.$('btnProximo').click();
  a.d.querySelector('#categorias .categoria[data-cat="__novo"]').click();
  a.janela().querySelector('.campo-texto').value = 'Igreja';
  a.clicarJanela('Salvar');
  assert.match(a.janela().textContent, /Confirma R\$\s5\.000,00\?/);
  a.clicarJanela('Sim, anotar');
  assert.strictEqual(a.gastos()[0].valor, 500000);
});

teste('"Limpar" também nas janelas de valor (ex.: Qual o valor certo?)', async () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(345000, 'farmacia', '2026-12-20')] } }, false);
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  [...a.janela().querySelectorAll('button')].find(b => /3\.450/.test(b.textContent)).click();
  const j = a.janela();
  assert.strictEqual(a.visor(j), '3.450');
  await rodada();
  assert.ok(!limpar(j).hidden);
  limpar(j).click();
  a.digitar('34,5', j);
  assert.strictEqual(a.visor(j), '34,5');
});

teste('Limpar tem nome para leitor de tela e o número comprido encolhe (data-tamanho)', async () => {
  const a = app({}, false);
  const t = a.$('tecladoPrincipal');
  assert.strictEqual(limpar(t).getAttribute('aria-label'), 'Limpar o valor');
  a.digitar('123456,78', t);
  await rodada();
  assert.strictEqual(t.querySelector('.visor').getAttribute('data-tamanho'), '3');
  limpar(t).click(); await rodada();
  assert.strictEqual(t.querySelector('.visor').getAttribute('data-tamanho'), '0');
});

/* ---------- T-13: o aviso sai da frente quando ela começa o próximo gasto ---------- */
teste('aviso: marca a página (com-aviso) e sai ao tocar no teclado ou nele mesmo; o Desfazer continua funcionando', async () => {
  const a = app({}, false);
  a.anotar('12', 'lanche');
  assert.ok(a.avisoVisivel());
  assert.ok(a.d.documentElement.classList.contains('com-aviso'));
  a.tecla('5', a.$('tecladoPrincipal'));
  assert.ok(!a.avisoVisivel(), 'tocar numa tecla tira o aviso');
  assert.ok(!a.d.documentElement.classList.contains('com-aviso'));
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '5', 'e a tecla vale');
  a.$('btnProximo').click(); a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  a.$('avisoTexto').click();
  assert.ok(!a.avisoVisivel(), 'tocar no texto do aviso também tira');
  a.anotar('7', 'casa');
  a.desfazer();
  assert.strictEqual(a.gastos().length, 2, 'Desfazer tirou só o último');
  a.aba('mes');
  assert.ok(!a.d.documentElement.classList.contains('com-aviso'), 'trocar de aba tira o aviso');
});

/* ---------- T-14: Por tipo abre os gastos do tipo ---------- */
const doMes = () => ({ 'meusGastos.v1': [
  gasto(1250, 'farmacia', '2026-12-03', { nota: 'pressão' }), gasto(4000, 'farmacia', '2026-12-20', { forma: 'cartao' }),
  gasto(999, 'farmacia', '2026-11-28'), gasto(700, 'lanche', '2026-12-21')],
  'meusGastos.contas': [{ id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' }] });

teste('Por tipo: tocar no tipo mostra os gastos dele no mês, com total (sem a rosca também)', () => {
  const a = app({ storage: doMes() }, false);
  a.aba('mes');
  const linha = [...a.d.querySelectorAll('.tipo-linha')].find(l => /Farmácia/.test(l.textContent));
  assert.strictEqual(linha.getAttribute('role'), 'button');
  linha.click();
  const j = a.janela();
  assert.match(j.querySelector('.janela-titulo').textContent, /💊 Farmácia — dezembro/);
  assert.match(j.textContent, /2 gastos · Total: R\$ 52,50/);
  const itens = [...j.querySelectorAll('.compra-item')];
  assert.strictEqual(itens.length, 2, 'só os de dezembro');
  assert.match(itens[0].textContent, /R\$ 40,00.*💳 Cartão de crédito/);
  assert.match(itens[1].textContent, /R\$ 12,50.*📝 pressão/);
  itens[1].click();
  assert.match(a.janela().textContent, /Mudar este gasto/);
  assert.strictEqual(a.janelas().length, 1, 'a lista fecha e abre o Mudar este gasto');
});

teste('Por tipo: Enter no tipo também abre a lista; mês anterior mostra os gastos daquele mês', () => {
  const a = app({ storage: doMes() }, false);
  a.aba('mes'); a.$('mesAnterior').click();
  const linha = a.d.querySelector('.tipo-linha');
  linha.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.match(a.janela().textContent, /Farmácia — novembro.*1 gasto · Total: R\$ 9,99/);
});

/* ---------- T-15: botão voltar do Android ---------- */
const voltar = async (a) => { a.w.history.back(); await espera(30); };

teste('voltar com janela aberta fecha a janela (e não sai do app)', async () => {
  const a = app();
  a.aba('mes'); await rodada();
  a.$('btnProcurar').click(); await rodada();
  assert.strictEqual(a.janelas().length, 1);
  await voltar(a);
  assert.strictEqual(a.janelas().length, 0);
  assert.ok(a.$('telaMes').classList.contains('ativa'), 'continua em Meu mês');
  await voltar(a);
  assert.ok(a.$('telaValor').classList.contains('ativa'), 'o voltar seguinte leva para Anotar');
});

teste('voltar fecha só a janela de cima quando há duas', async () => {
  const a = app();
  a.aba('mes'); a.$('btnTipos').click(); a.clicarJanela('Novo tipo'); await rodada();
  assert.strictEqual(a.janelas().length, 2);
  await voltar(a);
  assert.strictEqual(a.janelas().length, 1);
  assert.match(a.janela().textContent, /Mudar os tipos|Tipos de gasto|tipo/i);
  await voltar(a);
  assert.strictEqual(a.janelas().length, 0);
});

teste('voltar fecha o "Como usar" e a mensagem de Natal', async () => {
  const a = app();
  a.$('btnAjuda').click(); await rodada();
  assert.ok(!a.d.querySelector('.ajuda-fundo').hidden);
  await voltar(a);
  assert.ok(a.d.querySelector('.ajuda-fundo').hidden);
  a.$('btnVerMensagem').click(); await rodada();
  assert.ok(!a.$('presente').hidden);
  await voltar(a);
  assert.ok(a.$('presente').hidden);
});

teste('voltar no "Foi com o quê?" volta para o valor; em outra aba volta para Anotar', async () => {
  const a = app();
  a.digitar('15', a.$('tecladoPrincipal')); a.$('btnProximo').click(); await rodada();
  assert.ok(a.$('telaTipo').classList.contains('ativa'));
  await voltar(a);
  assert.ok(a.$('telaValor').classList.contains('ativa'));
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '15', 'o valor continua');
  a.aba('contas'); await rodada();
  a.aba('lista'); await rodada();
  await voltar(a);
  assert.ok(a.$('telaValor').classList.contains('ativa'), 'de Lista (passando por Contas) vai direto para Anotar');
});

teste('em Anotar sem nada aberto não fica passo extra no histórico (o voltar sai do app)', async () => {
  const a = app();
  await rodada();
  const inicio = a.w.history.length;
  assert.ok(!(a.w.history.state && a.w.history.state.meusGastos));
  a.aba('mes'); await rodada();
  assert.strictEqual(a.w.history.state && a.w.history.state.meusGastos, 'voltar');
  a.aba('anotar'); await espera(40);
  assert.ok(!(a.w.history.state && a.w.history.state.meusGastos), 'o passo extra sai ao voltar para Anotar pela barra');
  assert.ok(a.w.history.length >= inicio);
  assert.deepStrictEqual(a.erros, []);
});
