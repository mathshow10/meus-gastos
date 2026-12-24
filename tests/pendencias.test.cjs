/* Rodada de pendências (branch feat/pendencias): o que sobrou da revisão de código (R-xx)
   e do teste como usuária (T-xx), mais as melhorias pequenas da pesquisa. */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const cartao = { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-10-01' };
const jorjao = { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: '2026-10-01' };
const st = (contas, gastos, extra) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [] }, extra || {});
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

/* ---------- R-10: parcela com data mais adiante no mês atual ---------- */
const parcelada = () => [
  gasto(5000, 'mercado', '2026-12-05'),
  gasto(20000, 'roupas', '2026-11-28', { forma: 'jorjao', fatura: '2026-12', grupo: 'g1', parcela: 1, parcelas: 2 }),
  gasto(20000, 'roupas', '2026-12-28', { forma: 'jorjao', fatura: '2027-01', grupo: 'g1', parcela: 2, parcelas: 2 })
];
teste('R-10: parcela de 28/12 vista no dia 10 não entra no topo, no Meu mês nem no limite', comApp({ agora: '2026-12-10', storage: st([jorjao], parcelada(), { 'meusGastos.ajustes': { limite: 10000, inicio: '2026-10-01' } }) }, a => {
  assert.strictEqual(a.texto('topoValor'), 'R$ 50,00');
  assert.strictEqual(a.texto('topoRotulo'), 'Este mês');
  a.aba('mes');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 50,00');
  assert.match(a.texto('mesLimite'), /sobram R\$ 50,00/);
  // novembro inteiro tem a 1ª parcela (200); até o dia 10 de novembro, nada
  assert.match(a.texto('mesComparacao'), /R\$ 50,00 a mais que até o dia 10 de novembro/);
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  assert.doesNotMatch(a.texto('visaoDias'), /28 de dezembro/);
  assert.doesNotMatch(a.texto('visaoResumo'), /Roupas/);
  assert.deepStrictEqual(a.erros, []);
}));

teste('R-10: no dia 28 a parcela passa a contar; Contas continua mostrando a fatura', comApp({ agora: '2026-12-28', storage: st([jorjao], parcelada()) }, a => {
  assert.strictEqual(a.texto('topoValor'), 'R$ 250,00');
  a.aba('mes');
  assert.match(a.texto('visaoResumo'), /Roupas/);
  a.aba('contas');
  a.$('contasSeguinte').click();
  assert.match(a.texto('contasLista'), /Jorjão[\s\S]*R\$ 200,00/, 'a 2ª parcela continua na fatura de janeiro');
}));

/* ---------- R-11: Procurar não soma o que ainda não chegou ---------- */
teste('R-11: Procurar diz à parte as parcelas que ainda vão vir', comApp({ agora: '2026-12-10', storage: st([jorjao], [
  gasto(2500, 'roupas', '2026-12-10', { forma: 'jorjao', grupo: 'g2', parcela: 1, parcelas: 4 }),
  gasto(2500, 'roupas', '2027-01-10', { forma: 'jorjao', grupo: 'g2', parcela: 2, parcelas: 4 }),
  gasto(2500, 'roupas', '2027-02-10', { forma: 'jorjao', grupo: 'g2', parcela: 3, parcelas: 4 }),
  gasto(2500, 'roupas', '2027-03-10', { forma: 'jorjao', grupo: 'g2', parcela: 4, parcelas: 4 })
]) }, a => {
  const r = procurar(a, 'roupas');
  assert.strictEqual(r.resumo, '1 gasto · Total: R$ 25,00. E 3 parcelas que ainda vão vir: R$ 75,00');
  assert.strictEqual(r.itens.length, 4, 'as futuras continuam na lista');
  assert.strictEqual(r.itens.filter(t => /ainda vai vir/.test(t)).length, 3);
}));

teste('R-11: só parcelas futuras: "Nenhum gasto até hoje"', comApp({ agora: '2026-12-10', storage: st([jorjao], [
  gasto(2500, 'roupas', '2027-01-10', { forma: 'jorjao', grupo: 'g3', parcela: 2, parcelas: 2 })
]) }, a => {
  assert.strictEqual(procurar(a, 'roupas').resumo, 'Nenhum gasto até hoje. E 1 parcela que ainda vai vir: R$ 25,00');
}));

