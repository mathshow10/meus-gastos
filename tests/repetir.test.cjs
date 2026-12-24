/* Atalhos "Repetir" na tela do valor */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const botoes = a => [...a.d.querySelectorAll('#repetir .repetir-botao')].map(b => b.textContent);
const cartao = { id: 'k1', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' };

teste('sem repetição não aparece nada', comApp({ agora: '2026-12-20', storage: { 'meusGastos.v1': [gasto(1200, 'lanche', '2026-12-10'), gasto(1300, 'lanche', '2026-12-11')] } }, a => {
  assert.strictEqual(a.$('repetir').hidden, true);
}));

teste('mostra até 3, os mais repetidos primeiro (mesmo tipo e valor, 2 vezes ou mais em 60 dias)', comApp({ agora: '2026-12-20', storage: { 'meusGastos.v1': [
  gasto(1200, 'lanche', '2026-12-10'), gasto(1200, 'lanche', '2026-12-11'), gasto(1200, 'lanche', '2026-12-12'),
  gasto(450, 'transporte', '2026-12-01'), gasto(450, 'transporte', '2026-12-02'),
  gasto(3000, 'beleza', '2026-11-01'), gasto(3000, 'beleza', '2026-11-25'),
  gasto(999, 'casa', '2026-12-03'), gasto(999, 'casa', '2026-12-04'),
  gasto(5000, 'roupas', '2026-09-01'), gasto(5000, 'roupas', '2026-09-02') // mais de 60 dias
] } }, a => {
  assert.strictEqual(a.$('repetir').hidden, false);
  assert.match(a.texto('repetir'), /Repetir com um toque:/);
  const b = botoes(a);
  assert.strictEqual(b.length, 3);
  assert.strictEqual(b[0], '🍰 Lanche R$ 12,00');
  assert.ok(!b.some(t => /Roupas/.test(t)), 'gasto de mais de 60 dias não conta');
}));

teste('um toque anota hoje direto, com Desfazer', comApp({ agora: '2026-12-20', storage: { 'meusGastos.v1': [gasto(1200, 'lanche', '2026-12-10'), gasto(1200, 'lanche', '2026-12-11')] } }, a => {
  a.d.querySelector('#repetir .repetir-botao').click();
  const g = a.gastos().pop();
  assert.deepStrictEqual([g.valor, g.cat, g.data], [1200, 'lanche', '2026-12-20']);
  assert.match(a.aviso(), /Anotado: R\$ 12,00 em Lanche/);
  assert.strictEqual(a.texto('topoValor'), 'R$ 36,00');
  assert.ok(a.$('telaValor').classList.contains('ativa'));
  a.desfazer();
  assert.strictEqual(a.gastos().length, 2);
}));

teste('somem quando ela começa a digitar e voltam ao apagar', comApp({ agora: '2026-12-20', storage: { 'meusGastos.v1': [gasto(1200, 'lanche', '2026-12-10'), gasto(1200, 'lanche', '2026-12-11')] } }, a => {
  a.digitar('5');
  assert.strictEqual(a.$('repetir').hidden, true);
  a.digitar('<');
  assert.strictEqual(a.$('repetir').hidden, false);
}));

teste('aparece depois de anotar a segunda vez igual', comApp({ agora: '2026-12-20' }, a => {
  a.anotar('8', 'transporte');
  assert.strictEqual(a.$('repetir').hidden, true);
  a.anotar('8', 'transporte');
  assert.deepStrictEqual(botoes(a), ['🚌 Transporte R$ 8,00']);
}));

teste('no cartão: o atalho guarda a forma e mostra o desenho do cartão', comApp({ agora: '2026-12-20', storage: { 'meusGastos.contas': [cartao],
  'meusGastos.v1': [gasto(2500, 'farmacia', '2026-12-10', { forma: 'k1' }), gasto(2500, 'farmacia', '2026-12-11', { forma: 'k1' }), gasto(2500, 'farmacia', '2026-12-12')] } }, a => {
  assert.deepStrictEqual(botoes(a), ['💊 Farmácia R$ 25,00 · 💳']);
  a.d.querySelector('#repetir .repetir-botao').click();
  assert.strictEqual(a.gastos().pop().forma, 'k1');
}));

teste('não conta parcelas, pagamentos de conta nem tipos tirados', comApp({ agora: '2026-12-20', storage: {
  'meusGastos.categorias': [{ id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }, { id: 'velho', nome: 'Velho', emoji: '✨', cor: '#9E9E9E', oculta: true }],
  'meusGastos.v1': [
    gasto(1000, 'casa', '2026-11-25', { forma: 'k1', grupo: 'g', parcela: 1, parcelas: 2 }), gasto(1000, 'casa', '2026-12-25', { forma: 'k1', grupo: 'g', parcela: 2, parcelas: 2 }),
    gasto(9000, 'conta:x', '2026-11-05', { contaId: 'x', mesConta: '2026-11' }), gasto(9000, 'conta:x', '2026-12-05', { contaId: 'x', mesConta: '2026-12' }),
    gasto(300, 'velho', '2026-12-01'), gasto(300, 'velho', '2026-12-02')] } }, a => {
  assert.strictEqual(a.$('repetir').hidden, true, botoes(a).join(','));
}));
