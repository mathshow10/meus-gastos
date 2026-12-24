/* Anotação opcional no gasto (até 40 letras) */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const cartao = { id: 'k1', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' };
function porNota(a, texto) {
  const c = a.janela().querySelector('.campo-texto');
  c.value = texto;
  a.clicarJanela('Pronto');
}

teste('"+ anotação" fica no passo do tipo e é opcional (sem ela anota como sempre)', comApp({ agora: '2026-12-10' }, a => {
  a.digitar('10'); a.$('btnProximo').click();
  assert.strictEqual(a.texto('btnNota'), '+ anotação');
  a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  assert.strictEqual('nota' in a.gastos()[0], false);
}));

teste('pôr anotação antes de tocar no tipo: grava no gasto e o botão volta ao normal', comApp({ agora: '2026-12-10' }, a => {
  a.digitar('35'); a.$('btnProximo').click();
  a.$('btnNota').click();
  assert.match(a.janela().textContent, /Anotação/);
  assert.strictEqual(a.janela().querySelector('.campo-texto').maxLength, 40);
  porNota(a, '  presente da Ana  ');
  assert.strictEqual(a.texto('btnNota'), '📝 presente da Ana');
  a.d.querySelector('#categorias .categoria[data-cat="presentes"]').click();
  assert.strictEqual(a.gastos()[0].nota, 'presente da Ana');
  a.digitar('5'); a.$('btnProximo').click();
  assert.strictEqual(a.texto('btnNota'), '+ anotação', 'o próximo gasto começa sem anotação');
}));

teste('Enter no campo da anotação também confirma', comApp({ agora: '2026-12-10' }, a => {
  a.digitar('5'); a.$('btnProximo').click(); a.$('btnNota').click();
  const c = a.janela().querySelector('.campo-texto');
  c.value = 'feira';
  c.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.strictEqual(a.janelas().length, 0);
  assert.strictEqual(a.texto('btnNota'), '📝 feira');
}));

teste('tirar a anotação e Cancelar', comApp({ agora: '2026-12-10' }, a => {
  a.digitar('5'); a.$('btnProximo').click();
  a.$('btnNota').click(); porNota(a, 'pão');
  a.$('btnNota').click(); a.clicarJanela('Cancelar');
  assert.strictEqual(a.texto('btnNota'), '📝 pão');
  a.$('btnNota').click(); a.clicarJanela('Tirar a anotação');
  assert.strictEqual(a.texto('btnNota'), '+ anotação');
}));

teste('voltar para o valor mantém a anotação escolhida', comApp({ agora: '2026-12-10' }, a => {
  a.digitar('5'); a.$('btnProximo').click();
  a.$('btnNota').click(); porNota(a, 'pão');
  a.$('btnVoltar').click(); a.digitar('0'); a.$('btnProximo').click();
  a.d.querySelector('#categorias .categoria[data-cat="lanche"]').click();
  assert.deepStrictEqual([a.gastos()[0].valor, a.gastos()[0].nota], [5000, 'pão']);
}));

teste('parcelado: a anotação vai em todas as parcelas', comApp({ agora: '2026-12-10', storage: { 'meusGastos.contas': [cartao] } }, a => {
  a.digitar('90'); a.$('btnProximo').click();
  a.$('btnNota').click(); porNota(a, 'geladeira');
  [...a.d.querySelectorAll('#formas .forma')].find(b => /Cartão/.test(b.textContent)).click();
  a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  a.janela().querySelector('.parcela-opcao[data-vezes="3"]').click();
  assert.deepStrictEqual(a.gastos().map(g => g.nota), ['geladeira', 'geladeira', 'geladeira']);
}));

teste('Meu mês, dia a dia: mostra a anotação como texto', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-02', { nota: '<b>feira</b>' })] } }, a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  const n = a.d.querySelector('#visaoDias .item-nota');
  assert.strictEqual(n.textContent, '📝 <b>feira</b>');
  assert.strictEqual(a.d.querySelectorAll('#visaoDias b').length, 0, 'não vira HTML');
}));

teste('Mudar este gasto: pôr, mudar e tirar a anotação (com Desfazer)', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-02')] } }, a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  const campo = a.janela().querySelector('.campo-nota');
  assert.strictEqual(campo.value, '');
  assert.strictEqual(campo.maxLength, 40);
  campo.value = ' gás do mês ';
  a.clicarJanela('Salvar');
  assert.strictEqual(a.gastos()[0].nota, 'gás do mês');
  a.desfazer();
  assert.strictEqual('nota' in a.gastos()[0], false);
  a.d.querySelector('#visaoDias .item-toque').click();
  a.janela().querySelector('.campo-nota').value = 'x';
  a.clicarJanela('Salvar');
  a.d.querySelector('#visaoDias .item-toque').click();
  assert.strictEqual(a.janela().querySelector('.campo-nota').value, 'x');
  a.janela().querySelector('.campo-nota').value = '   ';
  a.clicarJanela('Salvar');
  assert.strictEqual('nota' in a.gastos()[0], false);
}));
