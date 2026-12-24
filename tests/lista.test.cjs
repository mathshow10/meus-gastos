const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(Object.assign({ agora: '2026-12-24' }, op)); try { await fn(a); } finally { a.fechar(); } }; }
function escrever(a, texto) {
  a.$('campoItem').value = texto;
  a.$('formLista').dispatchEvent(new a.w.Event('submit', { cancelable: true, bubbles: true }));
}
const itens = a => [...a.d.querySelectorAll('#itensLista .lista-item')].map(x => (x.classList.contains('feito') ? '✔' : '') + x.querySelector('.lista-texto').textContent);
const chip = (a, txt) => [...a.d.querySelectorAll('#sugestoes .chip')].find(b => b.textContent === '+ ' + txt);

teste('lista vazia mostra explicação e sem selo', comApp({}, a => {
  a.aba('lista');
  assert.match(a.texto('itensLista'), /A lista está vazia/);
  assert.strictEqual(a.$('seloLista').hidden, true);
  assert.strictEqual(a.$('btnLimparLista').hidden, true);
}));

teste('adicionar escrevendo: primeira letra maiúscula, campo limpa, selo conta', comApp({}, a => {
  a.aba('lista');
  escrever(a, '  leite condensado ');
  assert.deepStrictEqual(itens(a), ['Leite condensado']);
  assert.strictEqual(a.$('campoItem').value, '');
  assert.strictEqual(a.texto('seloLista'), '1');
  assert.strictEqual(a.ler('meusGastos.lista')[0].texto, 'Leite condensado');
}));

teste('texto vazio não adiciona', comApp({}, a => {
  a.aba('lista'); escrever(a, '   ');
  assert.deepStrictEqual(itens(a), []);
}));

teste('adicionar pela sugestão: o botão some da lista de sugestões', comApp({}, a => {
  a.aba('lista');
  chip(a, 'Perfume').click();
  assert.deepStrictEqual(itens(a), ['Perfume']);
  assert.strictEqual(chip(a, 'Perfume'), undefined);
}));

teste('duplicado (maiúscula/minúscula) não repete o item', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'Blusa'); escrever(a, 'blusa'); escrever(a, 'BLUSA');
  assert.deepStrictEqual(itens(a), ['Blusa']);
}));

teste('duplicado de um item já comprado volta a ficar por comprar', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'Toalha');
  a.d.querySelector('.lista-marca').click();
  assert.deepStrictEqual(itens(a), ['✔Toalha']);
  escrever(a, 'toalha');
  assert.deepStrictEqual(itens(a), ['Toalha']);
}));

teste('marcar como comprado: risca, vai pro fim, selo só conta os que faltam', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'Sapato'); escrever(a, 'Creme'); escrever(a, 'Panela');
  a.d.querySelector('.lista-marca').click(); // Sapato
  assert.deepStrictEqual(itens(a), ['Creme', 'Panela', '✔Sapato']);
  assert.strictEqual(a.texto('seloLista'), '2');
  assert.strictEqual(a.$('btnLimparLista').hidden, false);
  assert.strictEqual(a.texto('btnLimparLista'), 'Tirar os já comprados (1)');
  // desmarcar
  [...a.d.querySelectorAll('.lista-marca')].pop().click();
  assert.deepStrictEqual(itens(a), ['Sapato', 'Creme', 'Panela'], 'volta para a posição original');
}));

teste('limpar os comprados e Desfazer', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'A1'); escrever(a, 'B2'); escrever(a, 'C3');
  const m = [...a.d.querySelectorAll('.lista-marca')];
  m[0].click();
  [...a.d.querySelectorAll('.lista-marca')][0].click(); // B2
  assert.deepStrictEqual(itens(a), ['C3', '✔A1', '✔B2']);
  a.$('btnLimparLista').click();
  assert.deepStrictEqual(itens(a), ['C3']);
  assert.strictEqual(a.ler('meusGastos.lista').length, 1);
  a.desfazer();
  assert.deepStrictEqual(itens(a), ['C3', '✔A1', '✔B2']);
  assert.strictEqual(a.ler('meusGastos.lista').length, 3);
}));

teste('tirar um item (✕) e Desfazer volta no mesmo lugar', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'Um'); escrever(a, 'Dois'); escrever(a, 'Tres');
  a.d.querySelectorAll('.lista-tirar')[1].click();
  assert.deepStrictEqual(itens(a), ['Um', 'Tres']);
  assert.match(a.aviso(), /Tirei Dois\./);
  a.desfazer();
  assert.deepStrictEqual(itens(a), ['Um', 'Dois', 'Tres']);
}));

teste('no máximo 12 sugestões aparecem', comApp({}, a => {
  a.aba('lista');
  assert.ok(a.d.querySelectorAll('#sugestoes .chip').length <= 12);
}));

teste('campo da lista aceita até 60 letras', comApp({}, a => {
  assert.strictEqual(a.$('campoItem').maxLength, 60);
}));

teste('selo da lista aparece mesmo estando em outra aba (ao abrir)', comApp({ storage: { 'meusGastos.lista': [{ id: 'x', texto: 'Pão', feito: false }, { id: 'y', texto: 'Ovo', feito: true }] } }, a => {
  assert.strictEqual(a.$('seloLista').hidden, false);
  assert.strictEqual(a.texto('seloLista'), '1');
}));
