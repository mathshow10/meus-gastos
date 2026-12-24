const assert = require('assert');
const { teste, pendente } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(Object.assign({ agora: '2026-12-25' }, op)); try { await fn(a); } finally { a.fechar(); } }; }

/* ---------- Mensagem de Natal ---------- */
teste('primeira vez: aparece a mensagem de Natal com o nome, a mensagem e a assinatura do config.js', comApp({ presente: true }, a => {
  assert.strictEqual(a.$('presente').hidden, false);
  assert.strictEqual(a.texto('presenteTitulo'), 'Feliz Natal, ' + a.w.CONFIG.nomeDela + '!');
  assert.strictEqual(a.texto('presenteMensagem'), a.w.CONFIG.mensagem);
  assert.strictEqual(a.texto('presenteAssinatura'), a.w.CONFIG.assinatura);
  assert.strictEqual(a.d.querySelectorAll('.neve .floco').length, 28);
}));

teste('"Começar" fecha a mensagem e ela não aparece mais ao abrir de novo', comApp({ presente: true }, a => {
  a.$('btnComecar').click();
  assert.strictEqual(a.$('presente').hidden, true);
  assert.strictEqual(a.d.querySelectorAll('.neve .floco').length, 0, 'neve some (não fica gastando bateria)');
  assert.strictEqual(a.w.localStorage.getItem('meusGastos.presenteVisto'), '1');
  const b = a.recarregar();
  try { assert.strictEqual(b.$('presente').hidden, true); } finally { b.fechar(); }
}));

teste('se fechar o app sem tocar em "Começar", a mensagem aparece de novo', comApp({ presente: true }, a => {
  const b = a.recarregar();
  try { assert.strictEqual(b.$('presente').hidden, false); } finally { b.fechar(); }
}));

teste('teclado físico não digita valor por trás da mensagem', comApp({ presente: true }, a => {
  a.d.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: '5', bubbles: true }));
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '0');
}));

teste('"Ver a mensagem de novo" mostra outra vez', comApp({}, a => {
  assert.strictEqual(a.$('presente').hidden, true);
  a.aba('mes'); a.$('btnVerMensagem').click();
  assert.strictEqual(a.$('presente').hidden, false);
  a.$('btnComecar').click();
  assert.strictEqual(a.$('presente').hidden, true);
}));

teste('título do app vem do config.js', comApp({}, a => {
  assert.strictEqual(a.texto('tituloApp'), a.w.CONFIG.nomeDoApp);
  assert.strictEqual(a.d.title, a.w.CONFIG.nomeDoApp);
}));

/* ---------- Persistência ---------- */
teste('tudo continua depois de fechar e abrir: gastos, conta paga, lista, tipo novo, limite', comApp({}, a => {
  a.anotar('40', 'roupas');
  a.anotar('12,5', 'lanche', 'ontem');
  a.aba('contas'); a.d.querySelector('.conta-meio').click(); a.digitar('300'); a.clicarJanela('Marcar como paga');
  a.aba('lista'); a.$('campoItem').value = 'Pano de prato'; a.$('formLista').dispatchEvent(new a.w.Event('submit', { cancelable: true }));
  a.aba('mes'); a.$('btnLimite').click(); a.digitar('500'); a.clicarJanela('Guardar limite');
  a.$('btnTipos').click(); a.clicarJanela('Novo tipo'); a.janela().querySelector('.campo-texto').value = 'Netos'; a.clicarJanela('Salvar'); a.clicarJanela('Fechar');
  const b = a.recarregar();
  try {
    assert.strictEqual(b.texto('topoValor'), 'R$ 352,50');
    assert.strictEqual(b.gastos().length, 3);
    b.aba('contas');
    assert.match(b.texto('contasLista'), /Paga hoje/);
    assert.strictEqual(b.texto('seloLista'), '1');
    b.aba('mes');
    assert.match(b.texto('mesLimite'), /Limite R\$ 500,00/);
    assert.ok([...b.d.querySelectorAll('#categorias .categoria-nome')].some(x => x.textContent === 'Netos'));
    assert.strictEqual(b.$('presente').hidden, true);
  } finally { b.fechar(); }
}));

teste('valores ficam em centavos inteiros e datas em AAAA-MM-DD', comApp({}, a => {
  a.anotar('0,1', 'casa'); a.anotar('19,99', 'casa');
  for (const g of a.gastos()) {
    assert.ok(Number.isInteger(g.valor), 'valor inteiro: ' + g.valor);
    assert.match(g.data, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [10, 1999]);
}));

teste('data local: gasto às 23h50 fica no dia certo (não pula para o dia seguinte em UTC)', comApp({ agora: '2026-12-31T23:50' }, a => {
  a.anotar('10', 'casa');
  assert.strictEqual(a.gastos()[0].data, '2026-12-31');
}));

teste('armazenamento estragado (JSON ruim ou formato errado) não derruba o app', comApp({ storage: {
  'meusGastos.v1': '{quebrado', 'meusGastos.categorias': '{"a":1}', 'meusGastos.contas': '"x"', 'meusGastos.lista': '5', 'meusGastos.ajustes': '[]' } }, a => {
  assert.strictEqual(a.falhaAoAbrir, null);
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00');
  assert.ok(a.d.querySelectorAll('#categorias .categoria').length > 1);
  a.anotar('5', 'casa');
  assert.strictEqual(a.gastos().length, 1);
}));

pendente('um gasto estragado no armazenamento (sem data) não derruba o app inteiro',
  'BUG baixo (QA-10): totalDoMes()/gastosDoMes() fazem g.data.slice sem conferir (app.js 113-117); um item ruim quebra o app ao abrir',
  comApp({ storage: { 'meusGastos.v1': [{ id: 'x', valor: 100, cat: 'casa' }, gasto(500, 'casa', '2026-12-02')] } }, a => {
    assert.strictEqual(a.falhaAoAbrir, null, a.falhaAoAbrir && a.falhaAoAbrir.message);
    assert.strictEqual(a.texto('topoValor'), 'R$ 5,00');
  }));

pendente('se o celular estiver sem espaço, o aviso de erro não é escondido pelo "Anotado!"',
  'BUG médio (QA-04): anotar() chama salvarGastos() (que avisa "Não consegui guardar") e logo depois avisar("✔ Anotado!") por cima (app.js 381-384); ela acha que guardou e perde o gasto ao fechar',
  comApp({ antes: w => { w.Storage.prototype.setItem = function () { throw new w.DOMException('cheio', 'QuotaExceededError'); }; } }, a => {
    a.anotar('10', 'casa');
    assert.match(a.aviso(), /Não consegui guardar/);
  }));

teste('nenhum erro de JS no caminho todo', comApp({ presente: true }, a => {
  a.$('btnComecar').click();
  a.anotar('10', 'casa');
  for (const x of ['mes', 'contas', 'lista', 'anotar']) a.aba(x);
  assert.deepStrictEqual(a.erros, []);
}));
