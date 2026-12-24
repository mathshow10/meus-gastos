/* Cópia de segurança versão 3: pagamentos, forma, parcelas e anotação */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

const espera = ms => new Promise(r => setTimeout(r, ms));
function comApp(op, fn) { return async () => { const a = abrir(Object.assign({ agora: '2026-12-10' }, op)); try { await fn(a); } finally { a.fechar(); } }; }
async function recuperar(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const f = new a.w.File([JSON.stringify(conteudo)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}
async function guardar(a) {
  let blob = null;
  a.w.URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  a.$('btnCopia').click();
  const leitor = new a.w.FileReader();
  return JSON.parse(await new Promise(r => { leitor.onload = () => r(leitor.result); leitor.readAsText(blob); }));
}
const cartao = { id: 'k1', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 10, tipo: 'compras', criada: '2026-11-01' };
const DADOS = {
  'meusGastos.contas': [cartao, { id: 'k3', nome: 'Luz', emoji: '💡', valor: 15000, dia: 20, tipo: 'fixa' }],
  'meusGastos.v1': [
    gasto(3334, 'casa', '2026-12-05', { forma: 'k1', grupo: 'gg', parcela: 1, parcelas: 3, nota: 'geladeira' }),
    gasto(3333, 'casa', '2027-01-05', { forma: 'k1', grupo: 'gg', parcela: 2, parcelas: 3, nota: 'geladeira' }),
    gasto(3333, 'casa', '2027-02-05', { forma: 'k1', grupo: 'gg', parcela: 3, parcelas: 3, nota: 'geladeira' }),
    gasto(1500, 'conta:k1', '2026-12-08', { acerto: true, pagamentoId: 'p1', nomeConta: 'Cartão de crédito', emojiConta: '💳' }),
    gasto(1200, 'lanche', '2026-12-06', { nota: 'pão de queijo' })],
  'meusGastos.pagamentos': [{ id: 'p1', contaId: 'k1', mesConta: '2026-12', valor: 4834, data: '2026-12-08' }]
};
const dados = () => JSON.parse(JSON.stringify(DADOS)); // os ids de gasto() mudam a cada chamada

teste('cópia versão 3 leva pagamentos, forma, parcelas, anotação, acerto e o tipo da conta', comApp({ storage: dados() }, async a => {
  const c = await guardar(a);
  assert.strictEqual(c.versao, 3);
  assert.deepStrictEqual(c.pagamentos, dados()['meusGastos.pagamentos']);
  // a cópia leva a fatura de cada compra (calculada ao abrir: dezembro já estava pago do jeito antigo)
  const comFatura = dados()['meusGastos.v1'];
  ['2026-12', '2027-02', '2027-03'].forEach((f, i) => { comFatura[i].fatura = f; });
  assert.deepStrictEqual(c.gastos, comFatura);
  assert.deepStrictEqual(c.contas.map(x => [x.id, x.tipo, x.criada]), [['k1', 'compras', '2026-11-01'], ['k3', 'fixa', undefined]]);
}));

teste('guardar e recuperar em outro celular: tudo volta igual (parcelas, pago, quanto ainda devo)', comApp({ storage: dados() }, async a => {
  const c = await guardar(a);
  const b = abrir({ agora: '2026-12-10', storage: { 'meusGastos.contas': [] } });
  try {
    const msg = await recuperar(b, c);
    // o acerto não vem da cópia: é refeito pelo pagamento (R-12), com o mesmo valor
    assert.strictEqual(msg, 'Recuperei 4 gastos. E 1 pagamento de conta.');
    const porId = x => Object.fromEntries(x.filter(g => !g.acerto).map(g => [g.id, g]));
    assert.deepStrictEqual(porId(b.gastos()), porId(c.gastos));
    assert.deepStrictEqual(b.gastos().filter(g => g.acerto).map(g => [g.valor, g.data, g.pagamentoId]), [[1500, '2026-12-08', 'p1']]);
    assert.deepStrictEqual(b.ler('meusGastos.pagamentos'), dados()['meusGastos.pagamentos']);
    assert.deepStrictEqual(b.ler('meusGastos.contas').map(x => [x.id, x.tipo, x.criada]), [['k1', 'compras', '2026-11-01'], ['k3', 'fixa', undefined]]);
    assert.strictEqual(b.texto('topoValor'), a.texto('topoValor'));
    b.aba('contas'); a.aba('contas');
    assert.match(b.d.querySelector('#contasLista .conta.paga').textContent, /Cartão de crédito/);
    assert.strictEqual(b.texto('contasDevo'), a.texto('contasDevo'));
    assert.match(b.texto('contasDevo'), /R\$ 66,66/);
  } finally { b.fechar(); }
}));

teste('recuperar duas vezes não duplica pagamentos', comApp({ storage: dados() }, async a => {
  const c = await guardar(a);
  const b = abrir({ agora: '2026-12-10', storage: { 'meusGastos.contas': [] } });
  try {
    await recuperar(b, c);
    assert.strictEqual(await recuperar(b, c), 'Esses gastos já estavam aqui.');
    assert.strictEqual(b.ler('meusGastos.pagamentos').length, 1);
  } finally { b.fechar(); }
}));

teste('pagamentos estranhos na cópia são recusados', comApp({ storage: { 'meusGastos.contas': [cartao],
  'meusGastos.pagamentos': [{ id: 'aqui', contaId: 'k1', mesConta: '2026-10', valor: 500, data: '2026-10-05' }] } }, async a => {
  await recuperar(a, { gastos: [], pagamentos: [
    { id: 'a', contaId: 'k1', mesConta: '2026-13', valor: 100, data: '2026-12-01' },
    { id: 'b', contaId: 'k1', mesConta: '2026-12', valor: -5, data: '2026-12-01' },
    { id: 'c', contaId: 'k1', mesConta: '2026-12', valor: 100, data: '2026-02-30' },
    { id: 'd', contaId: '', mesConta: '2026-12', valor: 100, data: '2026-12-01' },
    null, 7,
    { id: 'e', contaId: 'k1', mesConta: '2026-11', valor: 100.4, data: '2026-11-03' },
    { id: 'f', contaId: 'k1', mesConta: '2026-11', valor: 300, data: '2026-11-04' },
    { id: 'g', contaId: 'k1', mesConta: '2026-10', valor: 500, data: '2026-10-05' }] });
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos').map(p => [p.id, p.valor]), [['aqui', 500], ['e', 100], ['f', 300]],
    '"e" arredondado; "e" e "f" são duas partes do mesmo mês; "g" é de um mês que já tem pagamento aqui');
}));

teste('campos novos inválidos nos gastos ficam de fora (o gasto entra)', comApp({ storage: { 'meusGastos.contas': [cartao] } }, async a => {
  await recuperar(a, { gastos: [
    { id: 'x1', valor: 100, cat: 'casa', data: '2026-12-01', forma: '<b>', nota: 5 },
    { id: 'x2', valor: 100, cat: 'casa', data: '2026-12-01', forma: 'k1', grupo: 'g', parcela: 4, parcelas: 3, nota: 'y'.repeat(60) },
    { id: 'x3', valor: 100, cat: 'casa', data: '2026-12-01', grupo: 'g', parcela: 1, parcelas: 3 },
    { id: 'x4', valor: 100, cat: 'conta:k1', data: '2026-12-01', acerto: 'sim' }] });
  const g = Object.fromEntries(a.gastos().map(x => [x.id, x]));
  assert.deepStrictEqual(Object.keys(g).sort(), ['x1', 'x2', 'x3', 'x4']);
  assert.strictEqual(g.x1.forma, undefined); assert.strictEqual(g.x1.nota, undefined);
  assert.strictEqual(g.x2.forma, 'k1'); assert.strictEqual(g.x2.grupo, undefined, 'parcela 4 de 3 não vale');
  assert.strictEqual(g.x2.nota.length, 40, 'anotação cortada em 40 letras');
  assert.strictEqual(g.x3.grupo, undefined, 'parcela sem forma não vale');
  assert.strictEqual(g.x4.acerto, undefined);
}));

teste('cópia antiga (versão 2, contas sem tipo): Cartão vira de compras, Carnê fica fixa', comApp({ storage: { 'meusGastos.contas': [] } }, async a => {
  await recuperar(a, { app: 'meus-gastos', versao: 2, gastos: [], contas: [
    { id: 'q1', nome: 'Cartão Nubank', emoji: '🏦', valor: 0, dia: 5 },
    { id: 'q2', nome: 'Carnê', emoji: '🧾', valor: 30000, dia: 5 },
    { id: 'q3', nome: 'Loja', emoji: '👕', valor: 0, dia: 0, tipo: 'estranho' }] });
  assert.deepStrictEqual(a.ler('meusGastos.contas').map(c => [c.id, c.tipo]), [['q1', 'compras'], ['q2', 'fixa'], ['q3', 'compras']]);
}));
