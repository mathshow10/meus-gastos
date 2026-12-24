/* Dados guardados pela versão 3 (antes de feat/dados) abrem certo na versão nova */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }

/* Exatamente como a versão 3 gravava: contas sem "tipo", pagamento = gasto conta:<id> */
const v3 = () => ({
  'meusGastos.v1': [
    { id: 'a1', valor: 4500, cat: 'roupas', data: '2026-12-03', criado: 1 },
    { id: 'a2', valor: 1250, cat: 'lanche', data: '2026-12-05', criado: 2 },
    { id: 'a3', valor: 64000, cat: 'conta:cc', data: '2026-12-09', criado: 3, contaId: 'cc', mesConta: '2026-12', nomeConta: 'Cartão de crédito', emojiConta: '💳' },
    { id: 'a4', valor: 15000, cat: 'conta:jj', data: '2026-11-14', criado: 4, contaId: 'jj', mesConta: '2026-11', nomeConta: 'Jorjão', emojiConta: '👕' },
    { id: 'a5', valor: 18000, cat: 'conta:ll', data: '2026-12-08', criado: 5, contaId: 'll', mesConta: '2026-12', nomeConta: 'Luz', emojiConta: '💡' }
  ],
  'meusGastos.categorias': [
    { id: 'roupas', nome: 'Roupas', emoji: '👗', cor: '#EC407A' },
    { id: 'lanche', nome: 'Lanche', emoji: '🍰', cor: '#D4A056' },
    { id: 'velho', nome: 'Velho', emoji: '✨', cor: '#9E9E9E', oculta: true }
  ],
  'meusGastos.contas': [
    { id: 'cc', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 10 },
    { id: 'jj', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0 },
    { id: 'll', nome: 'Luz', emoji: '💡', valor: 18000, dia: 15 },
    { id: 'xx', nome: 'Loja da Bia', emoji: '💳', valor: 0, dia: 5 }
  ],
  'meusGastos.lista': [{ id: 'l1', texto: 'Pão', feito: false }],
  'meusGastos.ajustes': { limite: 200000 }
});

teste('dados da versão 3 abrem sem erro e com os mesmos totais', comApp({ agora: '2026-12-20', storage: v3() }, a => {
  assert.strictEqual(a.falhaAoAbrir, null);
  assert.deepStrictEqual(a.erros, []);
  assert.strictEqual(a.texto('topoValor'), 'R$ 877,50');
  a.aba('mes');
  assert.match(a.texto('visaoResumo'), /💳Cartão de crédito \(não anotado\)R\$ 640,00/);
}));

teste('migração: cartão e Jorjão (pelo nome ou 💳/👕) viram "compras"; as outras "fixa"; o resto fica igual', comApp({ agora: '2026-12-20', storage: v3() }, a => {
  const cs = a.ler('meusGastos.contas');
  assert.deepStrictEqual(cs.map(c => [c.id, c.tipo]), [['cc', 'compras'], ['jj', 'compras'], ['ll', 'fixa'], ['xx', 'compras']]);
  const antes = v3()['meusGastos.contas'];
  cs.forEach((c, i) => { const s = Object.assign({}, c); delete s.tipo; assert.deepStrictEqual(s, antes[i]); });
  assert.deepStrictEqual(a.gastos(), v3()['meusGastos.v1'], 'gastos não mudam');
  assert.deepStrictEqual(a.ler('meusGastos.categorias'), v3()['meusGastos.categorias']);
  assert.deepStrictEqual(a.ler('meusGastos.lista'), v3()['meusGastos.lista']);
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 200000);
}));

teste('migração: pagamentos antigos continuam pagos (cartão em dezembro, Jorjão em novembro, Luz)', comApp({ agora: '2026-12-20', storage: v3() }, a => {
  a.aba('contas');
  const sit = nome => [...a.d.querySelectorAll('#contasLista .conta:not(.anterior)')].find(x => x.textContent.includes(nome)).className;
  // a Luz de novembro (ela já usava o app) não foi marcada: aparece em cima, como esquecida (T-04)
  assert.deepStrictEqual([...a.d.querySelectorAll('#contasLista .conta.anterior')].map(x => x.querySelector('.conta-nome').textContent), ['💡Luz de novembro']);
  assert.match(sit('Cartão'), /paga/);
  assert.match(sit('Luz'), /paga/);
  assert.doesNotMatch(sit('Jorjão'), /paga/);
  a.$('contasAnterior').click();
  assert.match(sit('Jorjão'), /paga/);
}));

teste('migração roda uma vez só e a conta de compras já aparece no "Pagou como?"', comApp({ agora: '2026-12-20', storage: v3() }, a => {
  const b = a.recarregar();
  try {
    assert.deepStrictEqual(b.ler('meusGastos.contas').map(c => c.tipo), ['compras', 'compras', 'fixa', 'compras']);
    b.digitar('10'); b.$('btnProximo').click();
    assert.deepStrictEqual([...b.d.querySelectorAll('#formas .forma')].map(x => x.textContent.replace(/\u00a0/g, ' ')),
      ['💵 Dinheiro ou Pix', '💳 Cartão de crédito', '👕 Jorjão', '💳 Loja da Bia']);
  } finally { b.fechar(); }
}));

teste('conta já com tipo não é mexida (ela escolheu "fixa" para o cartão)', comApp({ agora: '2026-12-20', storage: { 'meusGastos.contas': [{ id: 'cc', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 10, tipo: 'fixa' }] } }, a => {
  assert.strictEqual(a.ler('meusGastos.contas')[0].tipo, 'fixa');
}));

teste('gasto estragado vai para meusGastos.estragados (nada se perde) e o app abre', comApp({ agora: '2026-12-20', storage: {
  'meusGastos.v1': [{ id: 'x', valor: 100, cat: 'casa' }, null, { id: 'y', valor: '5', cat: 'casa', data: '2026-12-01' }, gasto(500, 'casa', '2026-12-02')] } }, a => {
  assert.strictEqual(a.falhaAoAbrir, null);
  assert.strictEqual(a.texto('topoValor'), 'R$ 5,00');
  assert.strictEqual(a.gastos().length, 1);
  assert.deepStrictEqual(a.ler('meusGastos.estragados'), [{ id: 'x', valor: 100, cat: 'casa' }, null, { id: 'y', valor: '5', cat: 'casa', data: '2026-12-01' }]);
}));

teste('ajustes guardado como lista (estragado) vira ajustes vazio', comApp({ agora: '2026-12-20', storage: { 'meusGastos.ajustes': [] } }, a => {
  a.aba('mes'); a.$('btnLimite').click(); a.digitar('100'); a.clicarJanela('Guardar limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 10000);
}));

teste('pagamentos estragados no armazenamento são ignorados', comApp({ agora: '2026-12-20', storage: {
  'meusGastos.contas': [{ id: 'cc', nome: 'Cartão', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' }],
  'meusGastos.pagamentos': [null, 5, { contaId: 'cc' }, { id: 'p', contaId: 'cc', mesConta: '2026-12', valor: 100, data: '2026-12-02' }] } }, a => {
  assert.strictEqual(a.falhaAoAbrir, null);
  a.aba('contas');
  assert.match(a.d.querySelector('#contasLista .conta').className, /paga/);
}));
