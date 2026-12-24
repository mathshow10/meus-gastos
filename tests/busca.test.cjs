/* Procurar gastos de todos os meses (Meu mês → 🔎 Procurar) */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const base = () => ({
  'meusGastos.contas': [{ id: 'k1', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' },
    { id: 'k2', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras' }],
  'meusGastos.v1': [
    gasto(4500, 'farmacia', '2026-10-03', { nota: 'Remédio da PRESSÃO' }),
    gasto(1200, 'lanche', '2026-12-05'),
    gasto(8000, 'roupas', '2026-11-20', { forma: 'k2' }),
    gasto(3000, 'farmacia', '2026-12-01', { forma: 'k1' }),
    gasto(5000, 'presentes', '2025-12-20', { nota: 'neta' }),
    gasto(20000, 'conta:sumiu', '2026-12-09', { contaId: 'sumiu', mesConta: '2026-12', nomeConta: 'Água' })]
});
function procurar(a, texto) {
  a.aba('mes');
  if (!a.janela()) a.$('btnProcurar').click();
  const c = a.janela().querySelector('.campo-procurar');
  c.value = texto;
  c.dispatchEvent(new a.w.Event('input'));
  return {
    resumo: a.janela().querySelector('.procura-resumo').textContent,
    itens: [...a.janela().querySelectorAll('.procura-lista .compra-item')].map(x => x.textContent)
  };
}

teste('o botão "🔎 Procurar" fica em Meu mês e abre a caixa vazia com uma dica', comApp({ agora: '2026-12-10', storage: base() }, a => {
  a.aba('mes');
  assert.strictEqual(a.texto('btnProcurar'), '🔎 Procurar');
  a.$('btnProcurar').click();
  assert.match(a.janela().textContent, /Procurar gastos/);
  assert.match(a.janela().querySelector('.procura-resumo').textContent, /Escreva o tipo, a anotação ou o nome do cartão/);
}));

teste('acha pelo tipo, sem acento e sem maiúscula, em todos os meses, com o total', comApp({ agora: '2026-12-10', storage: base() }, a => {
  const r = procurar(a, 'FARMACIA');
  assert.strictEqual(r.resumo, '2 gastos · Total: R$ 75,00');
  assert.strictEqual(r.itens.length, 2);
  assert.match(r.itens[0], /R\$ 30,00Farmácia · 01\/12\/2026 · 💳 Cartão de crédito/, 'mais novo primeiro');
  assert.match(r.itens[1], /R\$ 45,00Farmácia · 03\/10\/2026📝 Remédio da PRESSÃO/);
}));

teste('acha pela anotação (sem acento) e pelo nome da conta', comApp({ agora: '2026-12-10', storage: base() }, a => {
  assert.strictEqual(procurar(a, 'pressao').resumo, '1 gasto · Total: R$ 45,00');
  assert.strictEqual(procurar(a, 'jorjao').resumo, '1 gasto · Total: R$ 80,00');
  assert.strictEqual(procurar(a, 'cartão').resumo, '1 gasto · Total: R$ 30,00');
  assert.strictEqual(procurar(a, 'água').resumo, '1 gasto · Total: R$ 200,00', 'pagamento de conta apagada, pelo nome guardado');
  assert.strictEqual(procurar(a, 'neta').resumo, '1 gasto · Total: R$ 50,00', 'ano passado também');
}));

teste('várias palavras: precisa ter todas', comApp({ agora: '2026-12-10', storage: base() }, a => {
  assert.strictEqual(procurar(a, 'farmácia cartão').resumo, '1 gasto · Total: R$ 30,00');
  assert.match(procurar(a, 'farmácia jorjão').resumo, /Não achei nenhum gasto com “farmácia jorjão”/);
}));

teste('tocar num resultado abre "Mudar este gasto"', comApp({ agora: '2026-12-10', storage: base() }, a => {
  procurar(a, 'lanche');
  a.janela().querySelector('.procura-lista .compra-item').click();
  assert.match(a.janela().textContent, /Mudar este gasto/);
  assert.strictEqual(a.janelas().length, 1);
}));

teste('texto com HTML é procurado e mostrado como texto', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(100, 'casa', '2026-12-01', { nota: '<img src=x onerror=alert(1)>' })] } }, a => {
  const r = procurar(a, '<img');
  assert.strictEqual(r.resumo, '1 gasto · Total: R$ 1,00');
  assert.strictEqual(a.janela().querySelectorAll('img').length, 0);
}));

teste('muitos resultados: mostra os 50 mais novos e o total conta todos', comApp({ agora: '2026-12-10', storage: {
  'meusGastos.v1': Array.from({ length: 60 }, (_, i) => gasto(100, 'lanche', '2026-11-' + String(1 + (i % 28)).padStart(2, '0'))) } }, a => {
  const r = procurar(a, 'lanche');
  assert.strictEqual(r.resumo, '60 gastos · Total: R$ 60,00');
  assert.strictEqual(r.itens.length, 50);
  assert.match(a.janela().textContent, /Mostrando os 50 mais novos/);
}));
