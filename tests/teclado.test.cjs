const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir } = require('./lib/app.cjs');

const AGORA = '2026-12-24';
function comApp(fn) { return async () => { const a = abrir({ agora: AGORA }); try { await fn(a); } finally { a.fechar(); } }; }

teste('teclado começa em 0 e o botão "Foi com o quê?" fica desligado', comApp(a => {
  assert.strictEqual(a.visor(), '0');
  assert.strictEqual(a.$('btnProximo').disabled, true);
}));

teste('digitar 1, 2, 5 mostra 125 e liga o botão', comApp(a => {
  a.digitar('125');
  assert.strictEqual(a.visor(), '125');
  assert.strictEqual(a.$('btnProximo').disabled, false);
  a.$('btnProximo').click();
  assert.strictEqual(a.texto('passo2Valor'), 'R$ 125,00');
}));

teste('vírgula: 12,5 vale R$ 12,50', comApp(a => {
  a.digitar('12,5');
  assert.strictEqual(a.visor(), '12,5');
  a.$('btnProximo').click();
  assert.strictEqual(a.texto('passo2Valor'), 'R$ 12,50');
}));

teste('vírgula primeiro vira "0," e 0,05 vale 5 centavos', comApp(a => {
  a.digitar(',');
  assert.strictEqual(a.visor(), '0,');
  assert.strictEqual(a.$('btnProximo').disabled, true, 'só "0," ainda é zero');
  a.digitar('05');
  assert.strictEqual(a.visor(), '0,05');
  a.$('btnProximo').click();
  assert.strictEqual(a.texto('passo2Valor'), 'R$ 0,05');
}));

teste('segunda vírgula é ignorada', comApp(a => {
  a.digitar('3,5,');
  assert.strictEqual(a.visor(), '3,5');
}));

teste('só 2 casas depois da vírgula (a 3ª é ignorada)', comApp(a => {
  a.digitar('9,999');
  assert.strictEqual(a.visor(), '9,99');
  a.$('btnProximo').click();
  assert.strictEqual(a.texto('passo2Valor'), 'R$ 9,99');
}));

teste('limite de 6 dígitos antes da vírgula (até R$ 999.999)', comApp(a => {
  a.digitar('1234567');
  assert.strictEqual(a.visor(), '123.456');
  a.digitar(',99');
  a.$('btnProximo').click();
  assert.strictEqual(a.texto('passo2Valor'), 'R$ 123.456,99');
}));

teste('milhar aparece com ponto (1.500)', comApp(a => {
  a.digitar('1500');
  assert.strictEqual(a.visor(), '1.500');
}));

teste('zeros à esquerda não ficam: 0, 0, 7 mostra 7', comApp(a => {
  a.digitar('00');
  assert.strictEqual(a.visor(), '0');
  assert.strictEqual(a.$('btnProximo').disabled, true);
  a.digitar('7');
  assert.strictEqual(a.visor(), '7');
}));

teste('apagar tira o último número; apagar tudo volta a 0 e desliga o botão', comApp(a => {
  a.digitar('45,6');
  a.digitar('<');
  assert.strictEqual(a.visor(), '45,');
  a.digitar('<<<');
  assert.strictEqual(a.visor(), '0');
  assert.strictEqual(a.$('btnProximo').disabled, true);
  a.digitar('<'); // apagar com nada não quebra
  assert.strictEqual(a.visor(), '0');
}));

teste('teclado físico: números, ponto como vírgula, Backspace e Enter', comApp(a => {
  const k = key => a.d.dispatchEvent(new a.w.KeyboardEvent('keydown', { key, bubbles: true }));
  ['2', '0', '.', '5'].forEach(k);
  assert.strictEqual(a.visor(), '20,5');
  k('Backspace');
  assert.strictEqual(a.visor(), '20,');
  k('Enter');
  assert.ok(a.$('telaTipo').classList.contains('ativa'), 'Enter leva para "Foi com o quê?"');
  assert.strictEqual(a.texto('passo2Valor'), 'R$ 20,00');
}));

teste('teclado físico não mexe no valor quando há janela aberta', comApp(a => {
  a.aba('mes'); a.$('btnLimite').click();
  a.d.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: '9', bubbles: true }));
  a.aba('anotar');
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '0');
}));

teste('depois de anotar, o teclado volta a 0', comApp(a => {
  a.anotar('30', 'lanche');
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '0');
  assert.ok(a.$('telaValor').classList.contains('ativa'));
}));

teste('teclado das janelas mostra o valor de antes certo (50,5 / 0,01 / 1.000)', comApp(a => {
  for (const [c, esperado] of [[5050, '50,5'], [1, '0,01'], [100000, '1.000'], [5005, '50,05']]) {
    a.w.localStorage.setItem('meusGastos.ajustes', JSON.stringify({ limite: c }));
    const b = abrir({ agora: AGORA, storage: a.storage() });
    b.aba('mes'); b.$('btnLimite').click();
    assert.strictEqual(b.visor(), esperado, 'valor ' + c);
    b.fechar();
  }
}));
