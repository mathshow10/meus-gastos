/* Mais testes das correções do relatório de QA (QA-08, 09, 11, 12, 13) */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const espera = ms => new Promise(r => setTimeout(r, ms));
const doisTipos = { 'meusGastos.categorias': [{ id: 'roupas', nome: 'Roupas', emoji: '👗', cor: '#EC407A' }, { id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }, { id: 'lanche', nome: 'Lanche', emoji: '🍰', cor: '#D4A056' }] };
function abrirTipos(a) { a.aba('mes'); a.$('btnTipos').click(); }
function editarTipo(a, nome) { [...a.janela().querySelectorAll('.tipo-editar')].find(b => b.textContent.includes(nome)).click(); }
async function recuperar(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const f = new a.w.File([JSON.stringify(conteudo)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}

/* QA-12 */
teste('QA-12: renomear para o nome de outro tipo mostra o erro na janela e não salva', comApp({ storage: doisTipos }, a => {
  abrirTipos(a); editarTipo(a, 'Casa');
  a.janela().querySelector('.campo-texto').value = 'ROUPAS';
  a.clicarJanela('Salvar');
  const erro = a.janela().querySelector('.campo-erro');
  assert.strictEqual(erro.hidden, false);
  assert.match(erro.textContent, /Já existe o tipo Roupas\. Escolha outro nome\./);
  assert.ok(a.janela().querySelector('.campo-texto').classList.contains('erro'));
  assert.deepStrictEqual(a.ler('meusGastos.categorias').map(c => c.nome), ['Roupas', 'Casa', 'Lanche']);
}));

teste('QA-12: criar um tipo com o nome de um tirado traz o tirado de volta (sem duplicar)', comApp({ storage: Object.assign({}, doisTipos, {
  'meusGastos.categorias': doisTipos['meusGastos.categorias'].map(c => c.id === 'roupas' ? Object.assign({ oculta: true }, c) : c) }) }, a => {
  abrirTipos(a); a.clicarJanela('Novo tipo');
  a.janela().querySelector('.campo-texto').value = 'roupas';
  a.clicarJanela('Salvar');
  const cs = a.ler('meusGastos.categorias');
  assert.strictEqual(cs.length, 3);
  assert.strictEqual(cs.find(c => c.id === 'roupas').oculta, undefined);
}));

teste('QA-12: "Novo tipo" na tela de anotar com nome repetido de tirado já anota nele', comApp({ storage: Object.assign({}, doisTipos, {
  'meusGastos.categorias': doisTipos['meusGastos.categorias'].map(c => c.id === 'roupas' ? Object.assign({ oculta: true }, c) : c) }) }, a => {
  a.digitar('20'); a.$('btnProximo').click();
  a.d.querySelector('#categorias .categoria[data-cat="__novo"]').click();
  a.janela().querySelector('.campo-texto').value = 'Roupas';
  a.clicarJanela('Salvar');
  assert.deepStrictEqual(a.gastos().map(g => [g.valor, g.cat]), [[2000, 'roupas']]);
}));

/* QA-13 */
teste('QA-13: "Tipos tirados" aparece na lista com "Mostrar de novo"', comApp({ storage: Object.assign({ 'meusGastos.v1': [gasto(4500, 'roupas', '2026-12-03')] }, doisTipos) }, a => {
  abrirTipos(a); editarTipo(a, 'Roupas');
  a.clicarJanela('Tirar este tipo'); a.clicarJanela('Sim, tirar');
  assert.match(a.janela().textContent, /Tipos tirados/);
  const b = a.janela().querySelector('.tipo-mostrar');
  assert.strictEqual(b.textContent, 'Mostrar de novo');
  assert.ok(!a.d.querySelector('#categorias .categoria[data-cat="roupas"]'));
  b.click();
  assert.ok(a.d.querySelector('#categorias .categoria[data-cat="roupas"]'), 'voltou para a tela de anotar');
  assert.doesNotMatch(a.janela().textContent, /Tipos tirados/);
  assert.strictEqual(a.ler('meusGastos.categorias').find(c => c.id === 'roupas').oculta, undefined);
}));

teste('QA-13: Desfazer de tipo não usado volta na mesma posição', comApp({ storage: doisTipos }, a => {
  abrirTipos(a); editarTipo(a, 'Casa');
  a.clicarJanela('Tirar este tipo'); a.clicarJanela('Sim, tirar');
  assert.deepStrictEqual(a.ler('meusGastos.categorias').map(c => c.id), ['roupas', 'lanche']);
  a.desfazer();
  assert.deepStrictEqual(a.ler('meusGastos.categorias').map(c => c.id), ['roupas', 'casa', 'lanche']);
  assert.deepStrictEqual([...a.janela().querySelectorAll('.tipo-editar .nome')].map(x => x.textContent), ['Roupas', 'Casa', 'Lanche'], 'a lista aberta se atualiza');
}));

/* QA-11 */
teste('QA-11: tocar na faixa de conta do mês que vem abre as contas do mês que vem', comApp({ agora: '2026-12-30', storage: {
  'meusGastos.contas': [{ id: 'c1', nome: 'Internet', emoji: '🌐', valor: 9900, dia: 1, tipo: 'fixa' }],
  'meusGastos.v1': [gasto(9900, 'conta:c1', '2026-12-01', { contaId: 'c1', mesConta: '2026-12' })] } }, a => {
  assert.strictEqual(a.texto('faixaContas'), '🧾 Conta de Internet: vence em 2 dias ›');
  a.$('faixaContas').click();
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de janeiro de 2027');
}));

teste('QA-11: em 27/12 a conta do dia 1º ainda não avisa (só a 3 dias)', comApp({ agora: '2026-12-27', storage: {
  'meusGastos.contas': [{ id: 'c1', nome: 'Internet', emoji: '🌐', valor: 9900, dia: 1, tipo: 'fixa' }],
  'meusGastos.v1': [gasto(9900, 'conta:c1', '2026-12-01', { contaId: 'c1', mesConta: '2026-12' })] } }, a => {
  assert.strictEqual(a.$('seloContas').hidden, true);
}));

/* QA-09 (o teste de celular confere no Chromium) */
teste('QA-09: Enter no teclado físico não deixa o navegador "apertar" a tecla com foco', comApp({}, a => {
  a.digitar('4');
  const ev = new a.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  a.d.dispatchEvent(ev);
  assert.strictEqual(ev.defaultPrevented, true);
  assert.ok(a.$('telaTipo').classList.contains('ativa'));
}));

/* QA-08 */
teste('QA-08: tipo com id "conta:x" ou "__proto__" não entra pela cópia; id normal entra', comApp({}, async a => {
  await recuperar(a, { gastos: [], categorias: [{ id: 'conta:x', nome: 'A', emoji: '✨' }, { id: '__proto__', nome: 'B', emoji: '✨' }, { id: 'c-ok_1', nome: 'C', emoji: '✨' }] });
  const ids = a.ler('meusGastos.categorias').map(c => c.id);
  assert.ok(!ids.includes('conta:x') && !ids.includes('__proto__'));
  assert.ok(ids.includes('c-ok_1'));
}));

teste('QA-08: 29/02 só vale em ano bissexto', comApp({}, async a => {
  const msg = await recuperar(a, { gastos: [{ id: 'b1', valor: 100, cat: 'casa', data: '2027-02-29' }, { id: 'b2', valor: 100, cat: 'casa', data: '2028-02-29' }] });
  assert.strictEqual(msg, 'Recuperei 1 gasto.');
  assert.strictEqual(a.gastos()[0].id, 'b2');
}));
