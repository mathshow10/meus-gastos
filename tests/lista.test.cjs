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
  chip(a, 'Arroz').click();
  assert.deepStrictEqual(itens(a), ['Arroz']);
  assert.strictEqual(chip(a, 'Arroz'), undefined);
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

/* ---------- Lista do mercado: setores ---------- */
const grupos = a => {
  const r = []; let atual = null;
  [...a.d.querySelectorAll('#itensLista > *')].forEach(n => {
    if (n.classList.contains('lista-setor')) { atual = { setor: n.lastChild.textContent.trim(), itens: [] }; r.push(atual); }
    else if (n.classList.contains('lista-item')) atual.itens.push(n.querySelector('.lista-texto').textContent);
  });
  return r;
};
const setor = (a, nome) => [...a.d.querySelectorAll('#setoresLista .setor-botao')].find(b => b.querySelector('.setor-nome').textContent === nome);

teste('mercado: o que falta comprar aparece separado por setor, na ordem dos corredores', comApp({}, a => {
  a.aba('lista');
  ['Detergente', '2 leite', 'Bananas', 'arroz', 'Pilha', 'Leite condensado', 'Papel higiênico', 'Carne moida'].forEach(t => escrever(a, t));
  assert.deepStrictEqual(grupos(a).map(g => [g.setor, g.itens]), [
    ['Mercearia', ['Arroz', 'Leite condensado']],
    ['Frutas e verduras', ['Bananas']],
    ['Carnes', ['Carne moida']],
    ['Padaria, frios e leite', ['2 leite']],
    ['Limpeza', ['Detergente']],
    ['Higiene', ['Papel higiênico']],
    ['Outras coisas', ['Pilha']]
  ]);
}));

teste('mercado: o comprado vai para "Já está no carrinho", no fim', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'Arroz'); escrever(a, 'Sabonete');
  a.d.querySelector('.lista-marca').click(); // Arroz
  const g = grupos(a);
  assert.deepStrictEqual(g.map(x => x.setor), ['Higiene', 'Já está no carrinho']);
  assert.deepStrictEqual(g[1].itens, ['Arroz']);
}));

teste('mercado: tocar num setor mostra os itens dele; o que já está na lista some', comApp({}, a => {
  a.aba('lista');
  assert.strictEqual(setor(a, 'Mercearia').getAttribute('aria-pressed'), 'true');
  assert.ok(chip(a, 'Arroz'));
  setor(a, 'Limpeza').click();
  assert.strictEqual(setor(a, 'Limpeza').getAttribute('aria-pressed'), 'true');
  assert.strictEqual(setor(a, 'Mercearia').getAttribute('aria-pressed'), 'false');
  assert.strictEqual(chip(a, 'Arroz'), undefined);
  chip(a, 'Detergente').click();
  assert.deepStrictEqual(itens(a), ['Detergente']);
  assert.strictEqual(chip(a, 'Detergente'), undefined);
  assert.strictEqual(setor(a, 'Limpeza').getAttribute('aria-pressed'), 'true', 'continua no mesmo setor depois de pôr um item');
  assert.match(a.$('sugestoes').getAttribute('aria-label'), /Limpeza/);
}));

teste('mercado: escrever "feijao" (sem acento) tira o botão Feijão e não repete', comApp({}, a => {
  a.aba('lista');
  escrever(a, 'feijão');
  assert.strictEqual(chip(a, 'Feijão'), undefined);
  chip(a, 'Café').click();
  assert.deepStrictEqual(itens(a), ['Feijão', 'Café']);
}));

teste('mercado: lista antiga (sem setor guardado) também fica separada; nada novo é guardado', comApp({ storage: { 'meusGastos.lista': [{ id: 'x', texto: 'Ovos', feito: false }, { id: 'y', texto: 'Blusa', feito: false }] } }, a => {
  a.aba('lista');
  assert.deepStrictEqual(grupos(a).map(g => g.setor), ['Padaria, frios e leite', 'Outras coisas']);
  assert.deepStrictEqual(Object.keys(a.ler('meusGastos.lista')[0]).sort(), ['feito', 'id', 'texto']);
}));
