const assert = require('assert');
const { teste, pendente } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(Object.assign({ agora: '2026-12-24' }, op)); try { await fn(a); } finally { a.fechar(); } }; }
const espera = ms => new Promise(r => setTimeout(r, ms));

/* Recuperar uma cópia: põe o arquivo no campo e espera o aviso */
async function recuperar(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const texto = typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo);
  const f = new a.w.File([texto], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}
/* Guardar uma cópia: pega o conteúdo que iria para o arquivo */
async function guardar(a) {
  let blob = null;
  a.w.URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  a.w.URL.revokeObjectURL = () => {};
  a.$('btnCopia').click();
  assert.ok(blob, 'gerou o arquivo');
  const leitor = new a.w.FileReader();
  const texto = await new Promise(r => { leitor.onload = () => r(leitor.result); leitor.readAsText(blob); });
  return JSON.parse(texto);
}

const COPIA = {
  app: 'meus-gastos', versao: 2,
  gastos: [
    { id: 'g1', valor: 1250, cat: 'roupas', data: '2026-12-01', criado: 1 },
    { id: 'g2', valor: 30000, cat: 'conta:k1', data: '2026-12-05', criado: 2, contaId: 'k1', mesConta: '2026-12', nomeConta: 'Carnê', emojiConta: '🧾' }],
  categorias: [{ id: 'cx', nome: 'Netos', emoji: '👶', cor: '#123456' }],
  contas: [{ id: 'k1', nome: 'Carnê', emoji: '🧾', valor: 30000, dia: 5 }],
  lista: [{ texto: 'Fermento', feito: false }],
  ajustes: { limite: 200000 }
};

teste('guardar cópia gera JSON com tudo (gastos, tipos, contas, lista, ajustes)', comApp({ storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-02')], 'meusGastos.lista': [{ id: 'l', texto: 'Pão', feito: false }], 'meusGastos.ajustes': { limite: 5000 } } }, async a => {
  const c = await guardar(a);
  assert.strictEqual(c.app, 'meus-gastos');
  assert.strictEqual(c.gastos.length, 1);
  assert.ok(Array.isArray(c.categorias) && c.categorias.length > 0);
  assert.ok(Array.isArray(c.contas));
  assert.strictEqual(c.lista[0].texto, 'Pão');
  assert.strictEqual(c.ajustes.limite, 5000);
  assert.match(a.aviso(), /Cópia guardada/);
}));

teste('cópia guardada e recuperada em outro celular traz tudo de volta', comApp({ storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-02'), gasto(2000, 'conta:k9', '2026-12-03', { contaId: 'k9', mesConta: '2026-12', nomeConta: 'Luz' })],
  'meusGastos.contas': [{ id: 'k9', nome: 'Luz', emoji: '💡', valor: 0, dia: 3 }], 'meusGastos.lista': [{ id: 'l', texto: 'Pão', feito: true }] } }, async a => {
  const c = await guardar(a);
  const b = abrir({ agora: '2026-12-24', storage: { 'meusGastos.contas': [] } });
  try {
    const msg = await recuperar(b, c);
    assert.strictEqual(msg, 'Recuperei 2 gastos.');
    assert.strictEqual(b.texto('topoValor'), 'R$ 30,00');
    assert.deepStrictEqual(b.ler('meusGastos.contas').map(x => x.nome), ['Luz']);
    b.aba('contas');
    assert.match(b.texto('contasLista'), /Paga dia 3\/12/);
    assert.strictEqual(b.ler('meusGastos.lista')[0].texto, 'Pão');
  } finally { b.fechar(); }
}));

teste('recuperar JSON válido: junta gastos, tipo novo, conta, lista e limite', comApp({ storage: { 'meusGastos.contas': [] } }, async a => {
  const msg = await recuperar(a, COPIA);
  assert.strictEqual(msg, 'Recuperei 2 gastos.');
  assert.strictEqual(a.gastos().length, 2);
  assert.ok(a.ler('meusGastos.categorias').some(c => c.id === 'cx' && c.nome === 'Netos' && c.cor === '#123456'));
  assert.ok(a.d.querySelector('#categorias .categoria[data-cat="cx"]'), 'tipo novo aparece no Anotar');
  assert.deepStrictEqual(a.ler('meusGastos.contas').map(c => [c.id, c.dia, c.valor]), [['k1', 5, 30000]]);
  assert.strictEqual(a.ler('meusGastos.lista')[0].texto, 'Fermento');
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 200000);
  assert.strictEqual(a.texto('topoValor'), 'R$ 312,50');
}));

teste('recuperar lista antiga (só um array de gastos)', comApp({}, async a => {
  const msg = await recuperar(a, [{ id: 'z1', valor: 500, cat: 'casa', data: '2026-12-01' }]);
  assert.strictEqual(msg, 'Recuperei 1 gasto.');
}));

teste('recuperar a mesma cópia duas vezes não duplica', comApp({ storage: { 'meusGastos.contas': [] } }, async a => {
  await recuperar(a, COPIA);
  const msg = await recuperar(a, COPIA);
  assert.strictEqual(msg, 'Esses gastos já estavam aqui.');
  assert.strictEqual(a.gastos().length, 2);
  assert.strictEqual(a.ler('meusGastos.contas').length, 1);
  assert.strictEqual(a.ler('meusGastos.categorias').filter(c => c.id === 'cx').length, 1);
  assert.strictEqual(a.ler('meusGastos.lista').length, 1);
}));

teste('recuperar não troca o limite que ela já tem', comApp({ storage: { 'meusGastos.ajustes': { limite: 7000 } } }, async a => {
  await recuperar(a, COPIA);
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 7000);
}));

teste('arquivo que não é JSON: avisa e não muda nada', comApp({ storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-02')] } }, async a => {
  const antes = a.storage();
  const msg = await recuperar(a, 'isto não é json {');
  assert.strictEqual(msg, 'Não consegui ler esse arquivo.');
  assert.deepStrictEqual(a.storage(), antes);
}));

teste('JSON sem gastos (objeto qualquer, null, número) avisa que não conseguiu ler', comApp({}, async a => {
  for (const c of ['{"oi":1}', 'null', '42', '"texto"', '{"gastos":"x"}']) {
    assert.strictEqual(await recuperar(a, c), 'Não consegui ler esse arquivo.', c);
  }
  assert.strictEqual(a.gastos().length, 0);
}));

teste('gastos inválidos são ignorados (valor zero/negativo/texto, data errada, sem id, sem tipo)', comApp({}, async a => {
  const msg = await recuperar(a, { gastos: [
    { id: 'a', valor: 0, cat: 'casa', data: '2026-12-01' },
    { id: 'b', valor: -5, cat: 'casa', data: '2026-12-01' },
    { id: 'c', valor: '100', cat: 'casa', data: '2026-12-01' },
    { id: 'd', valor: 100, cat: 'casa', data: '01/12/2026' },
    { valor: 100, cat: 'casa', data: '2026-12-01' },
    { id: 'f', valor: 100, data: '2026-12-01' },
    null, 5,
    { id: 'ok', valor: 99.6, cat: 'casa', data: '2026-12-01' }] });
  assert.strictEqual(msg, 'Recuperei 1 gasto.');
  assert.deepStrictEqual(a.gastos().map(g => [g.id, g.valor]), [['ok', 100]], 'valor arredondado para centavo inteiro');
}));

teste('campos maliciosos com HTML aparecem como texto, nunca viram HTML', comApp({ storage: { 'meusGastos.contas': [] } }, async a => {
  const mal = '<img src=x onerror=f()>'; // cabe nos 30 do limite
  const SEL = 'img, script, iframe, svg, b, i, u';
  const base = a.d.querySelectorAll(SEL).length; // o index.html já tem alguns <b>
  await recuperar(a, {
    gastos: [
      { id: 'm1', valor: 100, cat: 'cm', data: '2026-12-02' },
      { id: 'm2', valor: 100, cat: 'conta:km', data: '2026-12-02', contaId: 'km', mesConta: '2026-12', nomeConta: '<b>x</b>', emojiConta: '<i>e</i>' }],
    categorias: [{ id: 'cm', nome: mal, emoji: '<i>e</i>', cor: 'red;background:url(javascript:alert(1))' }],
    contas: [{ id: 'km', nome: '<script>f()</script>', emoji: '<u>', valor: 'abc', dia: '<b>' }],
    lista: [{ texto: '<iframe src="javascript:1">', feito: 'sim' }]
  });
  for (const aba of ['anotar', 'mes', 'contas', 'lista']) {
    a.aba(aba);
    if (aba === 'mes') { a.d.querySelector('.segmento[data-visao="dias"]').click(); a.d.querySelector('.segmento[data-visao="resumo"]').click(); }
    assert.strictEqual(a.d.querySelectorAll(SEL).length, base, 'nenhum elemento novo na aba ' + aba);
  }
  a.aba('mes'); a.$('btnTipos').click();
  assert.strictEqual(a.d.querySelectorAll('img, svg, iframe').length, 0, 'janela de tipos');
  assert.ok(a.d.body.textContent.includes(mal), 'nome do tipo aparece como texto');
  a.clicarJanela('Fechar');
  a.aba('lista');
  assert.ok(a.texto('itensLista').includes('<iframe src="javascript:1">'), 'item da lista aparece como texto');
  a.aba('contas');
  assert.ok(a.texto('contasLista').includes('<script>f()</script>'), 'nome da conta aparece como texto');
  assert.strictEqual(a.w.__xss, undefined);
  const cat = a.ler('meusGastos.categorias').find(c => c.id === 'cm');
  assert.strictEqual(cat.cor, '#9E9E9E', 'cor inválida trocada pela cinza');
  const conta = a.ler('meusGastos.contas').find(c => c.id === 'km');
  assert.deepStrictEqual([conta.valor, conta.dia], [0, 10], 'valor e dia inválidos viram padrão');
  assert.deepStrictEqual(a.erros, []);
}));

teste('textos grandes demais são recusados (nome de tipo > 30, item > 60)', comApp({}, async a => {
  await recuperar(a, { gastos: [], categorias: [{ id: 'l', nome: 'x'.repeat(31), emoji: '✨' }], lista: [{ texto: 'y'.repeat(61) }] });
  assert.ok(!a.ler('meusGastos.categorias').some(c => c.id === 'l'));
  assert.deepStrictEqual(a.ler('meusGastos.lista') || [], []);
}));

pendente('cópia com data impossível (2026-13-45) é recusada',
  'BUG baixo (QA-08): o import só confere o formato AAAA-MM-DD (app.js linha 1049); o gasto entra no total mas nunca aparece em nenhum mês',
  comApp({}, async a => {
    const msg = await recuperar(a, { gastos: [{ id: 'q', valor: 100, cat: 'casa', data: '2026-13-45' }] });
    assert.strictEqual(msg, 'Esses gastos já estavam aqui.');
  }));

pendente('cópia com dois gastos de mesmo id não cria gastos "grudados"',
  'BUG baixo (QA-08): o import só compara ids com os que já estavam (app.js linha 1046-1048); dois gastos com o mesmo id entram e apagar um apaga os dois',
  comApp({}, async a => {
    await recuperar(a, { gastos: [{ id: 'd', valor: 100, cat: 'casa', data: '2026-12-01' }, { id: 'd', valor: 200, cat: 'casa', data: '2026-12-02' }] });
    assert.strictEqual(a.gastos().length, 1);
  }));

pendente('tipo recuperado com id "__novo" não sequestra o botão "Novo tipo"',
  'BUG baixo (QA-08): o import aceita qualquer id de tipo; id "__novo" (ou "conta:...") faz o botão do tipo abrir "Novo tipo" em vez de anotar',
  comApp({}, async a => {
    await recuperar(a, { gastos: [], categorias: [{ id: '__novo', nome: 'Feira', emoji: '🥕' }] });
    assert.ok(!a.ler('meusGastos.categorias').some(c => c.id === '__novo'));
  }));

pendente('pagamento recuperado de conta que não existe mais mostra o nome guardado',
  'BUG médio (QA-03, mesma causa do nomesDeContasPagas): gasto de conta vindo da cópia aparece como "Conta" até reabrir o app',
  comApp({ storage: { 'meusGastos.contas': [] } }, async a => {
    await recuperar(a, { gastos: [{ id: 'p', valor: 100, cat: 'conta:zz', data: '2026-12-01', contaId: 'zz', mesConta: '2026-12', nomeConta: 'Luz' }] });
    a.aba('mes');
    assert.match(a.texto('visaoResumo'), /Luz/);
  }));
