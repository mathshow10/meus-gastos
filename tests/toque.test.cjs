/* Trava de toque duplo (js/toque.js, V-01, V-02, V-04, V-05, V-10): um toque logo depois do anterior, no mesmo
   lugar, não vale quando a tela mudou (outro botão debaixo do dedo) ou quando o 1º toque anotou, trocou de tela
   ou abriu/fechou janela. No jsdom o toque é um MouseEvent com posição; o relógio é de mentira (MG.toque.relogio).
   No Chromium de verdade: tests/e2e-fluxos.mjs. */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) {
  return async () => {
    const a = abrir(Object.assign({ agora: '2026-12-20' }, op));
    let ms = 1000;
    a.w.MG.toque.contarTodos = true;
    a.w.MG.toque.relogio = () => ms;
    a.passar = n => { ms += n; };
    /* toque no ponto (x, y) em cima do elemento */
    a.tocar = (e, x = 100, y = 400) => e.dispatchEvent(new a.w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
    a.tecla = k => a.d.querySelector(`#tecladoPrincipal .tecla[data-tecla="${k}"]`);
    try { await fn(a); } finally { a.fechar(); }
  };
}
const repetidos = { 'meusGastos.v1': [gasto(1200, 'lanche', '2026-12-10'), gasto(1200, 'lanche', '2026-12-11')] };

teste('V-01: o 2º toque em "Foi com o quê?" não anota no tipo que aparece no mesmo lugar', comApp({}, a => {
  a.tocar(a.tecla('2'), 50, 300); a.passar(500);
  a.tocar(a.$('btnProximo')); a.passar(80);
  a.tocar(a.d.querySelector('#categorias .categoria[data-cat="lanche"]'));
  assert.ok(a.$('telaTipo').classList.contains('ativa'), 'continua no passo 2');
  assert.strictEqual(a.gastos().length, 0, 'nada anotado');
  assert.strictEqual(a.w.MG.toque.ignorados, 1);
  // depois de 400 ms o toque no mesmo lugar vale
  a.passar(400);
  a.tocar(a.d.querySelector('#categorias .categoria[data-cat="lanche"]'));
  assert.strictEqual(a.gastos().length, 1);
}));

teste('outro lugar da tela, logo em seguida, vale (não é toque duplo)', comApp({}, a => {
  a.tocar(a.tecla('2'), 50, 300); a.passar(500);
  a.tocar(a.$('btnProximo'), 100, 400); a.passar(80);
  a.tocar(a.d.querySelector('#categorias .categoria[data-cat="casa"]'), 300, 250);
  assert.strictEqual(a.gastos().length, 1);
  assert.strictEqual(a.gastos()[0].cat, 'casa');
}));

teste('V-02: toque duplo no "Repetir" anota uma vez só', comApp({ storage: repetidos }, a => {
  const b = () => a.d.querySelector('#repetir .repetir-botao');
  a.tocar(b()); a.passar(80); a.tocar(b());
  assert.strictEqual(a.gastos().length, 3);
  a.passar(600); a.tocar(b());
  assert.strictEqual(a.gastos().length, 4, 'tocar de novo depois de um tempo anota outra vez');
}));

teste('V-04: o 2º toque depois de anotar não vira número no teclado nem tira o aviso', comApp({}, a => {
  a.tocar(a.tecla('9'), 50, 300); a.passar(500);
  a.tocar(a.$('btnProximo'), 200, 500); a.passar(500);
  a.tocar(a.d.querySelector('#categorias .categoria[data-cat="beleza"]'), 150, 350); a.passar(80);
  a.tocar(a.tecla('5'), 150, 350);
  assert.strictEqual(a.visor(), '0');
  assert.ok(a.avisoVisivel(), 'o aviso "Anotado" continua');
  assert.strictEqual(a.gastos().length, 1);
}));

teste('a mesma tecla duas vezes rápido continua valendo ("55")', comApp({}, a => {
  a.tocar(a.tecla('1'), 50, 300); a.passar(500);
  a.tocar(a.tecla('5')); a.passar(80); a.tocar(a.tecla('5'));
  assert.strictEqual(a.visor(), '155');
}));

teste('V-05: toque duplo no "Marcar como paga" não abre o pagamento da conta de baixo', comApp({ storage: {
  'meusGastos.contas': [{ id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: 15, tipo: 'fixa', criada: '2026-10-01' },
    { id: 'agua', nome: 'Água', emoji: '🚿', valor: 8000, dia: 25, tipo: 'fixa', criada: '2026-10-01' }]
} }, a => {
  a.aba('contas'); a.passar(500);
  a.tocar(a.d.querySelector('#contasLista .conta .conta-meio'), 100, 200); a.passar(500);
  a.tocar(a.botaoJanela('Marcar como paga'), 100, 300); a.passar(80);
  a.tocar(a.d.querySelectorAll('#contasLista .conta .conta-meio')[1], 100, 300);
  assert.strictEqual(a.janelas().length, 0, 'nenhuma janela aberta');
  assert.strictEqual(a.gastos().length, 1);
}));

teste('clique pelo teclado do computador ou leitor de tela (sem dedo) não é travado', comApp({}, a => {
  a.w.MG.toque.contarTodos = false; // como no navegador: só toque de verdade conta
  a.tocar(a.tecla('2')); a.$('btnProximo').click();
  a.d.querySelector('#categorias .categoria[data-cat="lanche"]').click();
  assert.strictEqual(a.gastos().length, 1);
}));
