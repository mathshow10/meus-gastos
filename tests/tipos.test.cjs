const assert = require('assert');
const { teste, pendente } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(Object.assign({ agora: '2026-12-24' }, op)); try { await fn(a); } finally { a.fechar(); } }; }
const doisTipos = { 'meusGastos.categorias': [
  { id: 'roupas', nome: 'Roupas', emoji: '👗', cor: '#EC407A' }, { id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }] };
const naTela = a => [...a.d.querySelectorAll('#categorias .categoria')].map(b => b.getAttribute('data-cat'));
function abrirTipos(a) { a.aba('mes'); a.$('btnTipos').click(); }
function editarTipoChamado(a, nome) {
  [...a.janela().querySelectorAll('.tipo-editar')].find(b => b.textContent.includes(nome)).click();
}

teste('janela "Tipos de gasto" lista os tipos visíveis', comApp({}, a => {
  abrirTipos(a);
  const nomes = [...a.janela().querySelectorAll('.tipo-editar .nome')].map(x => x.textContent);
  assert.deepStrictEqual(nomes, [...a.w.CONFIG.categorias].map(c => c.nome));
}));

teste('criar tipo com nome, desenho e cor: aparece no Anotar', comApp({ storage: doisTipos }, a => {
  abrirTipos(a);
  a.clicarJanela('Novo tipo');
  a.janela().querySelector('.campo-texto').value = '  Igreja ';
  [...a.janela().querySelectorAll('.emoji-opcao')].find(b => b.textContent === '⛪').click();
  a.janela().querySelectorAll('.cor')[4].click();
  a.clicarJanela('Salvar');
  const c = a.ler('meusGastos.categorias').pop();
  assert.deepStrictEqual([c.nome, c.emoji, c.cor], ['Igreja', '⛪', '#42A5F5']);
  assert.ok(/^c/.test(c.id));
  assert.deepStrictEqual(naTela(a), ['roupas', 'casa', c.id, '__novo']);
  assert.ok([...a.janela().querySelectorAll('.tipo-editar .nome')].some(x => x.textContent === 'Igreja'), 'janela de tipos atualiza');
  assert.match(a.aviso(), /Tipo criado: Igreja/);
}));

teste('nome do tipo tem no máximo 16 letras', comApp({}, a => {
  abrirTipos(a); a.clicarJanela('Novo tipo');
  assert.strictEqual(a.janela().querySelector('.campo-texto').maxLength, 16);
}));

teste('renomear tipo usado: os gastos antigos mostram o nome novo', comApp({ storage: Object.assign({ 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-03')] }, doisTipos) }, a => {
  abrirTipos(a); editarTipoChamado(a, 'Casa');
  assert.strictEqual(a.janela().querySelector('.campo-texto').value, 'Casa');
  a.janela().querySelector('.campo-texto').value = 'Mercado';
  [...a.janela().querySelectorAll('.emoji-opcao')].find(b => b.textContent === '🛒').click();
  a.clicarJanela('Salvar');
  a.clicarJanela('Fechar');
  assert.strictEqual(a.ler('meusGastos.categorias')[1].nome, 'Mercado');
  assert.match(a.texto('visaoResumo'), /🛒MercadoR\$ 10,00/);
  assert.strictEqual(a.d.querySelector('#categorias .categoria[data-cat="casa"]').textContent, '🛒Mercado');
}));

teste('tirar tipo que nunca foi usado: some de vez', comApp({ storage: doisTipos }, a => {
  abrirTipos(a); editarTipoChamado(a, 'Roupas');
  a.clicarJanela('Tirar este tipo');
  assert.match(a.janela().textContent, /Tirar Roupas\?/);
  a.clicarJanela('Sim, tirar');
  assert.deepStrictEqual(a.ler('meusGastos.categorias').map(c => c.id), ['casa']);
  assert.deepStrictEqual(naTela(a), ['casa', '__novo']);
  assert.match(a.aviso(), /Roupas tirado/);
}));

teste('tirar tipo usado: fica oculto, some do Anotar, gastos antigos continuam com o nome', comApp({ storage: Object.assign({ 'meusGastos.v1': [gasto(4500, 'roupas', '2026-12-03')] }, doisTipos) }, a => {
  abrirTipos(a); editarTipoChamado(a, 'Roupas');
  a.clicarJanela('Tirar este tipo'); a.clicarJanela('Sim, tirar');
  const r = a.ler('meusGastos.categorias').find(c => c.id === 'roupas');
  assert.strictEqual(r.oculta, true);
  assert.deepStrictEqual(naTela(a), ['casa', '__novo']);
  assert.ok(![...a.janela().querySelectorAll('.tipo-editar')].some(b => /Roupas/.test(b.textContent)), 'some da janela de tipos');
  a.clicarJanela('Fechar');
  assert.match(a.texto('visaoResumo'), /👗RoupasR\$ 45,00/);
}));

teste('tirar tipo: "Não" mantém', comApp({ storage: doisTipos }, a => {
  abrirTipos(a); editarTipoChamado(a, 'Roupas');
  a.clicarJanela('Tirar este tipo'); a.clicarJanela('Não');
  assert.strictEqual(a.ler('meusGastos.categorias').length, 2);
}));

teste('precisa ficar pelo menos um tipo', comApp({ storage: { 'meusGastos.categorias': [{ id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }] } }, a => {
  abrirTipos(a); editarTipoChamado(a, 'Casa');
  a.clicarJanela('Tirar este tipo');
  assert.match(a.aviso(), /Precisa ficar pelo menos um tipo/);
  assert.strictEqual(a.ler('meusGastos.categorias').length, 1);
  assert.match(a.janela().textContent, /Mudar o tipo/, 'não abriu a confirmação');
}));

teste('mínimo 1 conta só os visíveis (um oculto + um visível não deixa tirar o visível)', comApp({ storage: { 'meusGastos.categorias': [
  { id: 'velho', nome: 'Velho', emoji: '🥖', cor: '#D4A056', oculta: true }, { id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }] } }, a => {
  abrirTipos(a); editarTipoChamado(a, 'Casa');
  a.clicarJanela('Tirar este tipo');
  assert.match(a.aviso(), /Precisa ficar pelo menos um tipo/);
}));

teste('lista de tipos vazia no armazenamento volta para os do config.js', comApp({ storage: { 'meusGastos.categorias': [] } }, a => {
  assert.strictEqual(a.ler('meusGastos.categorias').length, a.w.CONFIG.categorias.length);
}));

teste('tipos mudados continuam depois de fechar e abrir', comApp({ storage: doisTipos }, a => {
  abrirTipos(a); a.clicarJanela('Novo tipo');
  a.janela().querySelector('.campo-texto').value = 'Netos';
  a.clicarJanela('Salvar');
  const b = a.recarregar();
  try { assert.ok([...b.d.querySelectorAll('#categorias .categoria-nome')].some(x => x.textContent === 'Netos')); } finally { b.fechar(); }
}));

pendente('criar tipo com o mesmo nome de um que já existe avisa ou junta',
  'USABILIDADE baixa (QA-12): editarTipo() aceita nome repetido ("Roupas" duas vezes) e os gastos se dividem em dois tipos iguais',
  comApp({ storage: doisTipos }, a => {
    abrirTipos(a); a.clicarJanela('Novo tipo');
    a.janela().querySelector('.campo-texto').value = 'roupas';
    a.clicarJanela('Salvar');
    assert.strictEqual(a.ler('meusGastos.categorias').filter(c => c.nome.toLowerCase() === 'roupas').length, 1);
  }));

pendente('tipo tirado por engano pode voltar (Desfazer ou mostrar de novo)',
  'USABILIDADE baixa (QA-13): "Tirar este tipo" não tem Desfazer nem jeito de mostrar um tipo oculto de novo',
  comApp({ storage: Object.assign({ 'meusGastos.v1': [gasto(4500, 'roupas', '2026-12-03')] }, doisTipos) }, a => {
    abrirTipos(a); editarTipoChamado(a, 'Roupas');
    a.clicarJanela('Tirar este tipo'); a.clicarJanela('Sim, tirar');
    assert.strictEqual(a.$('avisoDesfazer').hidden, false);
  }));
