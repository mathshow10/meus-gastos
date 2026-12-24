/* Cenários de dinheiro de um mês inteiro (ou mais), com a data controlada.
   Invariantes: cada real que saiu do bolso entra uma vez só nos gastos; pagar a
   fatura nunca cria gasto do que já foi anotado; o que falta pagar não some. */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

const espera = ms => new Promise(r => setTimeout(r, ms));
function comApp(op, fn) { return async () => { let a = abrir(op); const troca = b => { a = b; }; try { await fn(a, troca); } finally { a.fechar(); } }; }
const cartao = (dia, extra) => Object.assign({ id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia, tipo: 'compras', criada: '2026-11-01' }, extra || {});
const jorjao = (dia) => ({ id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: dia || 0, tipo: 'compras', criada: '2026-11-01' });
const st = (contas, gastos, extra) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [], 'meusGastos.ajustes': { inicio: '2026-11-01' } }, extra || {});
const reais = c => 'R$ ' + Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + String(c % 100).padStart(2, '0');

/* Anota pelo caminho da tela: valor → (outro dia) → (forma) → tipo → (vezes) */
function compra(a, valor, cat, op = {}) {
  a.aba('anotar');
  if (a.$('telaTipo').classList.contains('ativa')) a.$('btnVoltar').click();
  a.digitar(valor, a.$('tecladoPrincipal'));
  a.$('btnProximo').click();
  if (op.dia && op.dia !== a.hoje) a.escolherOutroDia(op.dia);
  if (op.em) [...a.d.querySelectorAll('#formas .forma')].find(b => b.textContent.includes(op.em)).click();
  a.d.querySelector(`#categorias .categoria[data-cat="${cat}"]`).click();
  if (op.em) a.janela().querySelector(`.parcela-opcao[data-vezes="${op.vezes || 1}"]`).click();
}
/* Linha da conta no mês que está na tela (sem as que ficaram de meses anteriores) */
function conta(a, nome, anterior) {
  const linhas = [...a.d.querySelectorAll('#contasLista .conta' + (anterior ? '.anterior' : ':not(.anterior)'))];
  const c = linhas.find(x => x.querySelector('.conta-nome').textContent.includes(nome));
  if (!c) throw new Error('conta não aparece: ' + nome + ' em ' + a.texto('contasLista'));
  const acoes = c.nextElementSibling && c.nextElementSibling.classList.contains('conta-acoes') ? c.nextElementSibling : null;
  return { el: c, classe: c.className, texto: c.textContent, situacao: c.querySelector('.conta-situacao').textContent,
    botao: t => acoes && [...acoes.querySelectorAll('button')].find(b => b.textContent.replace(/\u00a0/g, ' ').includes(t)) };
}
function pagar(a, nome, valor, anterior) {
  const c = conta(a, nome, anterior);
  (c.botao('Já paguei') || c.botao('Paguei o resto')).click();
  if (valor != null) a.digitar(valor);
  a.clicarJanela('Já paguei');
}
const totalMes = (a, chave) => a.gastos().filter(g => g.data.slice(0, 7) === chave).reduce((s, g) => s + g.valor, 0);
const totalTudo = a => a.gastos().reduce((s, g) => s + g.valor, 0);
const faturas = a => a.gastos().filter(g => g.forma).map(g => [g.data, g.fatura]);
const selo = a => a.$('seloContas').hidden ? '' : a.texto('seloContas');
const faixa = a => a.$('faixaContas').hidden ? '' : a.texto('faixaContas');

/* ---------- Regra da fatura ---------- */
teste('fatura do cartão que vence dia 5: até 7 dias antes do vencimento entra na conta desse mês, depois na do mês seguinte', comApp({ agora: '2026-12-31', storage: st([cartao(5)]) }, a => {
  ['2026-11-25', '2026-11-28', '2026-11-29', '2026-12-02', '2026-12-29', '2026-12-30'].forEach(d => compra(a, '10', 'casa', { dia: d, em: 'Cartão' }));
  assert.deepStrictEqual(faturas(a), [
    ['2026-11-25', '2026-12'], ['2026-11-28', '2026-12'], ['2026-11-29', '2027-01'],
    ['2026-12-02', '2027-01'], ['2026-12-29', '2027-01'], ['2026-12-30', '2027-02']]);
}));

teste('fatura: dia 31 em fevereiro vence dia 28; dia 3 com compra no fim do mês pula dois meses; sem dia certo é o mês da compra', comApp({ agora: '2027-02-28', storage: st([cartao(31), jorjao(0), { id: 'loja', nome: 'Loja', emoji: '🧾', valor: 0, dia: 3, tipo: 'compras', criada: '2026-11-01' }]) }, a => {
  compra(a, '10', 'casa', { dia: '2027-02-21', em: 'Cartão' }); // 28/02 − 7 = 21/02: ainda fevereiro
  compra(a, '10', 'casa', { dia: '2027-02-22', em: 'Cartão' });
  compra(a, '10', 'casa', { dia: '2027-01-30', em: 'Loja' }); // 03/02 é só 4 dias depois: vai para 03/03
  compra(a, '10', 'casa', { dia: '2027-02-28', em: 'Jorjão' });
  assert.deepStrictEqual(faturas(a), [['2027-02-21', '2027-02'], ['2027-02-22', '2027-03'], ['2027-01-30', '2027-03'], ['2027-02-28', '2027-02']]);
}));

teste('parcelado no cartão: a 1ª parcela na fatura da regra, as outras nos meses seguintes', comApp({ agora: '2026-12-20', storage: st([cartao(5)]) }, a => {
  compra(a, '300', 'casa', { em: 'Cartão', vezes: 3 });
  assert.deepStrictEqual(faturas(a), [['2026-12-20', '2027-01'], ['2027-01-20', '2027-02'], ['2027-02-20', '2027-03']]);
  a.aba('mes');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 100,00', 'o gasto conta no mês da compra, não no da fatura');
}));

/* ---------- O mês inteiro do cartão ---------- */
const DEZ = [['2026-12-02', '45'], ['2026-12-08', '120'], ['2026-12-15', '89,9'], ['2026-12-23', '60'], ['2026-12-29', '35,1']]; // R$ 350,00
function dezembroNoCartao(a) {
  DEZ.forEach(([d, v]) => compra(a, v, 'roupas', { dia: d, em: 'Cartão' }));
  compra(a, '12', 'lanche', { dia: '2026-12-10' }); // em dinheiro
}

teste('mês inteiro: compras de dezembro no cartão (vence dia 5) vão na conta de janeiro; dezembro não fica atrasado', comApp({ agora: '2026-12-31', storage: st([cartao(5)]) }, a => {
  dezembroNoCartao(a);
  assert.strictEqual(totalMes(a, '2026-12'), 36200);
  a.aba('contas');
  const c = conta(a, 'Cartão');
  assert.match(c.classe, /nada/);
  assert.strictEqual(c.situacao, 'Nada pra pagar este mês. Em janeiro: R$ 350,00');
  assert.strictEqual(selo(a), '');
  assert.strictEqual(faixa(a), '');
  a.$('contasSeguinte').click();
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 350,00/);
  assert.match(conta(a, 'Cartão').texto, /Vence dia 5/);
}));

teste('05/01: paga o valor certo (o sugerido) → nada vira gasto; dezembro R$ 362, janeiro R$ 0 (R-01)', comApp({ agora: '2026-12-31', storage: st([cartao(5)]) }, (a0, troca) => {
  dezembroNoCartao(a0);
  const a = a0.recarregar({ agora: '2027-01-05' }); troca(a);
  assert.strictEqual(faixa(a), '🧾 Cartão de crédito vence hoje ›');
  a.aba('contas');
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 350,00/);
  conta(a, 'Cartão').botao('Já paguei').click();
  assert.strictEqual(a.visor(), '350');
  assert.match(a.janela().textContent, /Compras anotadas no Cartão de crédito para janeiro: R\$ 350,00/);
  a.clicarJanela('Já paguei');
  assert.match(conta(a, 'Cartão').classe, /paga/);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
  assert.strictEqual(totalMes(a, '2026-12'), 36200);
  assert.strictEqual(totalMes(a, '2027-01'), 0);
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00');
  assert.strictEqual(selo(a), '');
  assert.strictEqual(a.$('contasDevo').hidden, true);
}));

teste('05/01: paga a mais (R$ 400) → R$ 50 de acerto; a compra esquecida anotada depois diminui o acerto (R-03)', comApp({ agora: '2026-12-31', storage: st([cartao(5)]) }, (a0, troca) => {
  dezembroNoCartao(a0);
  const a = a0.recarregar({ agora: '2027-01-05' }); troca(a);
  a.aba('contas');
  pagar(a, 'Cartão', '400');
  const acerto = () => a.gastos().filter(g => g.acerto).map(g => [g.valor, g.data]);
  assert.deepStrictEqual(acerto(), [[5000, '2027-01-05']]);
  assert.match(a.aviso(), /R\$ 50,00 que não estavam anotados entraram nos gastos/);
  assert.strictEqual(totalTudo(a), 12 * 100 + 40000, 'saiu do bolso: 12 em dinheiro + 400 do boleto');
  // lembrou de uma compra de R$ 30 em 20/12 no cartão
  compra(a, '30', 'casa', { dia: '2026-12-20', em: 'Cartão' });
  assert.match(a.aviso(), /R\$ 30,00 já estavam no que você pagou do Cartão de crédito \(janeiro\)/);
  assert.deepStrictEqual(acerto(), [[2000, '2027-01-05']]);
  assert.strictEqual(totalTudo(a), 41200, 'o total não muda: ela não gastou mais nada');
  assert.strictEqual(totalMes(a, '2026-12'), 39200);
  // e mais uma de R$ 40: agora as compras passam do que pagou
  compra(a, '40', 'casa', { dia: '2026-12-21', em: 'Cartão' });
  assert.deepStrictEqual(acerto(), [], 'acerto chega a zero e sai');
  assert.strictEqual(totalTudo(a), 41200 + 2000);
  a.aba('contas');
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 20,00/);
  // apagar a compra de 40 volta o acerto
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.$('mesAnterior').click(); a.d.querySelector('.segmento[data-visao="dias"]').click();
  const item = [...a.d.querySelectorAll('#visaoDias .item')].find(x => x.textContent.includes('R$ 40,00'));
  item.querySelector('.item-apagar').click(); a.clicarJanela('Sim, apagar');
  assert.deepStrictEqual(acerto(), [[2000, '2027-01-05']]);
  assert.strictEqual(totalTudo(a), 41200);
}));

teste('05/01: paga a menos (R$ 100 de R$ 350) → continua "Falta R$ 250"; pagar o resto quita (R-04, T-07)', comApp({ agora: '2026-12-31', storage: st([cartao(5)]) }, (a0, troca) => {
  dezembroNoCartao(a0);
  const a = a0.recarregar({ agora: '2027-01-05' }); troca(a);
  a.aba('contas');
  pagar(a, 'Cartão', '100');
  let c = conta(a, 'Cartão');
  assert.doesNotMatch(c.classe, /paga/);
  assert.match(c.classe, /parte/);
  assert.match(c.texto, /Falta pagar: R\$ 250,00/);
  assert.match(c.situacao, /Já pagou R\$ 100,00 · vence hoje/);
  assert.ok(c.botao('Paguei o resto'));
  assert.ok(c.botao('Desmarcar'));
  assert.strictEqual(selo(a), '1', 'continua avisando');
  assert.doesNotMatch(a.texto('contasResumo'), /Todas pagas/);
  assert.match(a.texto('contasResumo'), /^Falta pagar R\$ 250,001 conta: 1 vence logo$/);
  assert.match(a.texto('contasLista'), /Das contas de janeiro, já pagou R\$ 100,00\./);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
  // no dia 08 ainda falta: vermelho
  const b = a.recarregar({ agora: '2027-01-08' }); troca(b);
  b.aba('contas');
  c = conta(b, 'Cartão');
  assert.match(c.classe, /atrasada/);
  assert.match(c.situacao, /Já pagou R\$ 100,00 · venceu há 3 dias/);
  c.botao('Paguei o resto').click();
  assert.strictEqual(b.visor(), '250', 'sugere o que falta');
  b.clicarJanela('Já paguei');
  c = conta(b, 'Cartão');
  assert.match(c.classe, /paga/);
  assert.match(c.texto, /R\$ 350,00/);
  assert.deepStrictEqual(b.ler('meusGastos.pagamentos').map(p => [p.mesConta, p.valor, p.data]), [['2027-01', 10000, '2027-01-05'], ['2027-01', 25000, '2027-01-08']]);
  assert.strictEqual(b.gastos().filter(g => g.acerto).length, 0);
  assert.strictEqual(selo(b), '');
}));

teste('desmarcar um pagamento em partes tira as duas partes; Desfazer devolve', comApp({ agora: '2027-01-05', storage: st([cartao(5)], [gasto(30000, 'casa', '2026-12-10', { forma: 'cartao', fatura: '2027-01' })]) }, a => {
  a.aba('contas');
  pagar(a, 'Cartão', '100');
  conta(a, 'Cartão').botao('Desmarcar').click();
  assert.match(a.janela().textContent, /Desmarcar o pagamento de Cartão de crédito de janeiro \(R\$ 100,00\)\?/);
  a.clicarJanela('Sim, desmarcar');
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos'), []);
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 300,00/);
  a.desfazer();
  assert.strictEqual(a.ler('meusGastos.pagamentos').length, 1);
}));

teste('pagou a mais e desmarcou: o acerto sai dos gastos', comApp({ agora: '2027-01-05', storage: st([cartao(5)], [gasto(30000, 'casa', '2026-12-10', { forma: 'cartao', fatura: '2027-01' })]) }, a => {
  a.aba('contas');
  pagar(a, 'Cartão', '320');
  assert.strictEqual(totalTudo(a), 32000);
  conta(a, 'Cartão').el.querySelector('.conta-marca').click();
  assert.match(a.janela().textContent, /Os R\$ 20,00 que não estavam anotados saem dos gastos/);
  a.clicarJanela('Sim, desmarcar');
  assert.strictEqual(totalTudo(a), 30000);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
}));

/* ---------- Depois do vencimento e meses depois ---------- */
teste('esqueceu de pagar: em fevereiro o cartão de janeiro continua na faixa, no selo e em "Ficou sem pagar" até pagar (T-04)', comApp({ agora: '2026-12-31', storage: st([cartao(5)]) }, (a0, troca) => {
  dezembroNoCartao(a0);
  let a = a0.recarregar({ agora: '2027-01-08' }); troca(a);
  a.aba('contas');
  assert.match(conta(a, 'Cartão').situacao, /Venceu há 3 dias \(dia 5\)/);
  a = a.recarregar({ agora: '2027-02-02' }); troca(a);
  assert.strictEqual(faixa(a), '🧾 Cartão de crédito de janeiro: falta pagar R$ 350,00 ›');
  assert.strictEqual(selo(a), '1');
  assert.ok(a.$('faixaContas').classList.contains('atrasada'));
  a.$('faixaContas').click();
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de fevereiro');
  const velha = conta(a, 'Cartão', true);
  assert.match(velha.texto, /Cartão de crédito de janeiro/);
  assert.match(velha.texto, /Falta pagar: R\$ 350,00/);
  assert.match(velha.situacao, /Venceu dia 5\/01/);
  assert.match(a.texto('contasLista'), /Ficou sem pagar/);
  assert.match(a.texto('contasDevo'), /R\$ 350,00/, '"Quanto ainda devo" conta o que ficou para trás');
  pagar(a, 'Cartão', null, true);
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos').map(p => [p.mesConta, p.valor, p.data]), [['2027-01', 35000, '2027-02-02']]);
  assert.strictEqual(faixa(a), '');
  assert.strictEqual(selo(a), '');
  assert.doesNotMatch(a.texto('contasLista'), /Ficou sem pagar/);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
}));

teste('esquecidas (X-02): a dívida do cartão não some depois de 3 meses', comApp({ agora: '2027-04-02', storage: st([cartao(5)], [gasto(5000, 'casa', '2026-12-10', { forma: 'cartao', fatura: '2027-01' })]) }, (a, troca) => {
  assert.strictEqual(faixa(a), '🧾 Cartão de crédito de janeiro: falta pagar R$ 50,00 ›');
  // em maio (4 meses depois) e em outubro continua lá, até ser paga
  for (const quando of ['2027-05-02', '2027-10-02']) {
    const b = a.recarregar({ agora: quando }); troca(b); a = b;
    assert.strictEqual(faixa(b), '🧾 Cartão de crédito de janeiro: falta pagar R$ 50,00 ›', quando);
    b.aba('contas');
    assert.match(conta(b, 'Cartão', true).texto, /Falta pagar: R\$ 50,00/);
    assert.match(b.texto('contasDevo'), /R\$ 50,00/);
  }
}));

teste('conta fixa esquecida (Luz de novembro) aparece em dezembro e pagar grava o mês certo', comApp({ agora: '2026-12-02', storage: st([
  { id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: 15, tipo: 'fixa', criada: '2026-11-01' }]) }, a => {
  assert.strictEqual(faixa(a), '🧾 Luz de novembro: falta pagar R$ 120,00 ›');
  a.aba('contas');
  const velha = conta(a, 'Luz', true);
  assert.match(velha.situacao, /^Venceu dia 15\/11$/);
  assert.match(velha.texto, /Falta pagar: R\$ 120,00/);
  velha.el.querySelector('.conta-meio').click();
  a.clicarJanela('Já paguei');
  assert.deepStrictEqual(a.gastos().map(g => [g.valor, g.cat, g.mesConta, g.data]), [[12000, 'conta:luz', '2026-11', '2026-12-02']]);
  assert.strictEqual(faixa(a), '');
}));

teste('conta de compras sem nada anotado, com dia, nunca fica atrasada (R-02, T-05)', comApp({ agora: '2026-12-24', storage: st([cartao(5), jorjao(10)]) }, a => {
  assert.strictEqual(selo(a), '');
  assert.strictEqual(faixa(a), '');
  a.aba('contas');
  assert.strictEqual(conta(a, 'Jorjão').situacao, 'Nada pra pagar este mês');
  assert.match(a.texto('contasResumo'), /Nada pra pagar este mês/);
}));

/* ---------- Jorjão 3x ---------- */
teste('Jorjão em 3x (sem dia certo): uma parcela por mês; "Quanto ainda devo" soma a deste mês e as próximas (T-08)', comApp({ agora: '2026-12-10', storage: st([cartao(5), jorjao(0)]) }, (a, troca) => {
  compra(a, '150', 'roupas', { em: 'Jorjão', vezes: 3 });
  assert.deepStrictEqual(faturas(a), [['2026-12-10', '2026-12'], ['2027-01-10', '2027-01'], ['2027-02-10', '2027-02']]);
  a.aba('contas');
  assert.match(conta(a, 'Jorjão').texto, /Falta pagar: R\$ 50,00/);
  assert.match(a.texto('contasDevo'), /👕 JorjãoR\$ 150,00/);
  assert.match(a.texto('contasDevo'), /Termina em fevereiro de 2027/);
  pagar(a, 'Jorjão');
  assert.match(a.texto('contasDevo'), /R\$ 100,00/);
  const b = a.recarregar({ agora: '2027-01-12' }); troca(b);
  b.aba('contas');
  assert.match(conta(b, 'Jorjão').texto, /Falta pagar: R\$ 50,00/);
  assert.match(b.texto('contasDevo'), /R\$ 100,00/, 'janeiro (não pago) + fevereiro');
  assert.strictEqual(totalTudo(b), 15000);
}));

teste('Jorjão com dia 10 em 3x comprado em 05/12: começa na conta de janeiro', comApp({ agora: '2026-12-05', storage: st([jorjao(10)]) }, a => {
  compra(a, '150', 'roupas', { em: 'Jorjão', vezes: 3 });
  assert.deepStrictEqual(faturas(a).map(x => x[1]), ['2027-01', '2027-02', '2027-03']);
  a.aba('mes');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 50,00');
}));

/* ---------- Mudar compra, forma e dia ---------- */
teste('mudar o dia da compra refaz a fatura; trocar para dinheiro tira a fatura', comApp({ agora: '2026-12-20', storage: st([cartao(5)]) }, a => {
  compra(a, '50', 'casa', { em: 'Cartão' });
  assert.strictEqual(a.gastos()[0].fatura, '2027-01');
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  const campoDia = [...a.janela().querySelectorAll('input[type="date"]')][0];
  campoDia.value = '2026-11-25'; campoDia.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  a.clicarJanela('Salvar');
  assert.strictEqual(a.gastos()[0].fatura, '2026-12');
  a.$('mesAnterior').click(); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  [...a.janela().querySelectorAll('.forma')].find(b => b.textContent.includes('Dinheiro')).click();
  a.clicarJanela('Salvar');
  assert.strictEqual(a.gastos()[0].forma, undefined);
  assert.strictEqual(a.gastos()[0].fatura, undefined);
}));

teste('pôr o dia de vencimento depois: as compras das contas não pagas mudam de mês; as pagas ficam', comApp({ agora: '2026-12-20', storage: st([cartao(0)], [
  gasto(4000, 'casa', '2026-11-20', { forma: 'cartao', fatura: '2026-11' }),
  gasto(6000, 'casa', '2026-12-18', { forma: 'cartao', fatura: '2026-12' })],
  { 'meusGastos.pagamentos': [{ id: 'p', contaId: 'cartao', mesConta: '2026-11', valor: 4000, data: '2026-11-30' }] }) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').el.querySelector('.conta-editar').click();
  const mais = a.janela().querySelectorAll('.contador-botao')[1];
  for (let i = 0; i < 5; i++) mais.click();
  a.clicarJanela('Salvar');
  assert.deepStrictEqual(faturas(a), [['2026-11-20', '2026-11'], ['2026-12-18', '2027-01']]);
  assert.strictEqual(conta(a, 'Cartão').situacao, 'Nada pra pagar este mês. Em janeiro: R$ 60,00');
}));

teste('R-05: 100,11 em 12x, mudar só o tipo de todas as parcelas não muda o valor da compra', comApp({ agora: '2026-12-10', storage: st([cartao(0)]) }, a => {
  compra(a, '100,11', 'casa', { em: 'Cartão', vezes: 12 });
  const soma = () => a.gastos().reduce((s, g) => s + g.valor, 0);
  assert.strictEqual(soma(), 10011);
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  a.janela().querySelector('.categoria[data-cat="roupas"]').click();
  a.clicarJanela('Salvar');
  a.clicarJanela('Esta e as próximas');
  assert.strictEqual(soma(), 10011);
  assert.ok(a.gastos().every(g => g.cat === 'roupas'));
  assert.deepStrictEqual([...new Set(a.gastos().map(g => g.valor))], [837, 834]);
}));

/* ---------- "Pagou como?" e teclado ---------- */
teste('R-08/R-07: depois da compra no cartão, o lanche vai em dinheiro; no "Já paguei" o primeiro número troca o sugerido', comApp({ agora: '2026-12-10', storage: st([cartao(0)]) }, a => {
  compra(a, '65,5', 'roupas', { em: 'Cartão' });
  compra(a, '7', 'lanche');
  assert.deepStrictEqual(a.gastos().map(g => [g.cat, g.forma]), [['roupas', 'cartao'], ['lanche', undefined]]);
  a.aba('contas');
  conta(a, 'Cartão').botao('Já paguei').click();
  assert.strictEqual(a.visor(), '65,5');
  assert.ok(a.janela().querySelector('.visor').classList.contains('visor-sugerido'));
  a.digitar('800');
  assert.strictEqual(a.visor(), '800');
  assert.ok(!a.janela().querySelector('.visor').classList.contains('visor-sugerido'));
  a.clicarJanela('Já paguei');
  assert.strictEqual(a.ler('meusGastos.pagamentos')[0].valor, 80000);
}));

/* ---------- Cópia num celular novo ---------- */
async function guardar(a) {
  let blob = null;
  a.w.URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  a.$('btnCopia').click();
  const leitor = new a.w.FileReader();
  return JSON.parse(await new Promise(r => { leitor.onload = () => r(leitor.result); leitor.readAsText(blob); }));
}
async function recuperar(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const f = new a.w.File([JSON.stringify(conteudo)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}
const nomesContas = a => a.ler('meusGastos.contas').map(c => [c.id, c.nome, c.dia]);

teste('cópia num celular novo: Cartão e Jorjão não duplicam e as compras e pagamentos ficam neles (R-06, T-03)', comApp({ agora: '2026-12-10' }, async a => {
  // celular dela: contas que vieram prontas, com o dia do cartão posto
  a.aba('contas');
  conta(a, 'Cartão').el.querySelector('.conta-editar').click();
  const mais = a.janela().querySelectorAll('.contador-botao')[1];
  for (let i = 0; i < 5; i++) mais.click();
  a.clicarJanela('Salvar');
  compra(a, '100', 'roupas', { dia: '2026-11-20', em: 'Cartão' });
  compra(a, '90', 'roupas', { em: 'Jorjão', vezes: 3 });
  a.aba('contas'); a.$('contasAnterior').click(); a.$('contasSeguinte').click();
  pagar(a, 'Jorjão');
  const copia = await guardar(a);
  const b = abrir({ agora: '2027-01-03' });
  try {
    assert.deepStrictEqual(nomesContas(b), [['cartao', 'Cartão de crédito', 0], ['jorjao', 'Jorjão', 0]]);
    assert.match(await recuperar(b, copia), /Recuperei 4 gastos\. E 1 pagamento de conta\./);
    assert.deepStrictEqual(nomesContas(b), [['cartao', 'Cartão de crédito', 5], ['jorjao', 'Jorjão', 0]], 'sem duplicar, com o dia da cópia');
    b.digitar('5'); b.$('btnProximo').click();
    assert.deepStrictEqual([...b.d.querySelectorAll('#formas .forma')].map(x => x.textContent.replace(/\u00a0/g, ' ')), ['💵 Dinheiro ou Pix', '💳 Cartão de crédito', '👕 Jorjão']);
    assert.deepStrictEqual(b.ler('meusGastos.pagamentos').map(p => [p.contaId, p.mesConta]), [['jorjao', '2026-12']]);
    assert.strictEqual(totalTudo(b), totalTudo(a));
  } finally { b.fechar(); }
}));

teste('cópia de um celular com ids antigos (aleatórios) num celular novo: junta pelo nome e troca os ids', comApp({ agora: '2026-12-10' }, async a => {
  const copia = { app: 'meus-gastos', versao: 3, gastos: [
    { id: 'g1', valor: 8000, cat: 'roupas', data: '2026-12-02', criado: 1, forma: 'mj1a2b3c4d5e6' },
    { id: 'g2', valor: 3000, cat: 'conta:mj1a2b3c4d5e6', data: '2026-12-08', criado: 2, acerto: true, pagamentoId: 'p1', nomeConta: 'Cartão de crédito' }],
    contas: [{ id: 'mj1a2b3c4d5e6', nome: 'cartao de credito', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' }],
    pagamentos: [{ id: 'p1', contaId: 'mj1a2b3c4d5e6', mesConta: '2026-12', valor: 11000, data: '2026-12-08' }] };
  await recuperar(a, copia);
  assert.deepStrictEqual(nomesContas(a), [['cartao', 'Cartão de crédito', 0], ['jorjao', 'Jorjão', 0]]);
  assert.deepStrictEqual(a.gastos().filter(g => !g.acerto).map(g => [g.id, g.forma, g.fatura]), [['g1', 'cartao', '2026-12']]);
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos').map(p => p.contaId), ['cartao']);
  assert.deepStrictEqual(a.gastos().filter(g => g.acerto).map(g => [g.valor, g.cat]), [[3000, 'conta:cartao']], 'acerto refeito: 110 − 80');
  assert.strictEqual(totalTudo(a), 11000);
}));

/* ---------- Dados no formato da branch integra ---------- */
const INTEGRA = () => ({
  'meusGastos.contas': [
    { id: 'mj1aaaa0bbbbb', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-11-20' },
    { id: 'mj1aaaa1ccccc', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: '2026-11-20' }],
  'meusGastos.v1': [
    // cartão: R$ 800 em dezembro; em 05/01 ela pagou R$ 800 em "Contas de janeiro" e o app antigo criou acerto de R$ 770
    { id: 'c1', valor: 50000, cat: 'roupas', data: '2026-12-03', criado: 1, forma: 'mj1aaaa0bbbbb' },
    { id: 'c2', valor: 30000, cat: 'casa', data: '2026-12-18', criado: 2, forma: 'mj1aaaa0bbbbb' },
    { id: 'c3', valor: 3000, cat: 'lanche', data: '2027-01-02', criado: 3, forma: 'mj1aaaa0bbbbb' },
    { id: 'ac', valor: 77000, cat: 'conta:mj1aaaa0bbbbb', data: '2027-01-05', criado: 4, acerto: true, pagamentoId: 'pc', nomeConta: 'Cartão de crédito', emojiConta: '💳' },
    // Jorjão: compra de 02/12 paga em dezembro (do jeito antigo, pelo mês da compra)
    { id: 'j1', valor: 6000, cat: 'roupas', data: '2026-12-02', criado: 5, forma: 'mj1aaaa1ccccc' },
    { id: 'j2', valor: 4000, cat: 'roupas', data: '2026-12-08', criado: 6, forma: 'mj1aaaa1ccccc' }],
  'meusGastos.pagamentos': [
    { id: 'pc', contaId: 'mj1aaaa0bbbbb', mesConta: '2027-01', valor: 80000, data: '2027-01-05' },
    { id: 'pj', contaId: 'mj1aaaa1ccccc', mesConta: '2026-12', valor: 10000, data: '2026-12-10' }],
  'meusGastos.ajustes': { inicio: '2026-11-20', ultimaForma: 'mj1aaaa0bbbbb' }
});

teste('migração dos dados da branch integra: ids fixos, fatura, acerto antigo refeito e nada contado duas vezes', comApp({ agora: '2027-01-06', storage: INTEGRA() }, (a, troca) => {
  assert.deepStrictEqual(a.erros, []);
  assert.deepStrictEqual(nomesContas(a), [['cartao', 'Cartão de crédito', 5], ['jorjao', 'Jorjão', 10]]);
  const g = Object.fromEntries(a.gastos().map(x => [x.id, x]));
  assert.deepStrictEqual([g.c1.forma, g.c1.fatura, g.c2.fatura, g.c3.fatura], ['cartao', '2027-01', '2027-01', '2027-02']);
  assert.deepStrictEqual([g.j1.fatura, g.j2.fatura], ['2026-12', '2026-12'], 'dezembro já pago do jeito antigo: ficam em dezembro');
  assert.strictEqual(g.ac, undefined, 'o acerto de R$ 770 sai: as compras de dezembro já cobrem o pagamento');
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos').map(p => p.contaId), ['cartao', 'jorjao']);
  assert.strictEqual(totalMes(a, '2026-12'), 90000);
  assert.strictEqual(totalMes(a, '2027-01'), 3000);
  assert.strictEqual(totalTudo(a), 93000, 'saiu do bolso: 800 do cartão + 30 do lanche (ainda não pago) + 100 do Jorjão');
  a.aba('contas');
  assert.match(conta(a, 'Cartão').classe, /paga/);
  assert.match(conta(a, 'Jorjão').classe, /nada/);
  a.$('contasAnterior').click();
  assert.match(conta(a, 'Jorjão').classe, /paga/);
  // "Pagou como?" começa em dinheiro, mesmo com a escolha antiga guardada
  a.aba('anotar'); a.digitar('5'); a.$('btnProximo').click();
  assert.match(a.d.querySelector('#formas .forma.ativo').textContent, /Dinheiro/);
  // abrir de novo não muda nada
  const antes = a.storage();
  const b = a.recarregar(); troca(b);
  assert.deepStrictEqual(b.gastos(), JSON.parse(antes['meusGastos.v1']));
}));

teste('apagar o acerto pelo lixinho é desmarcar o pagamento (senão ele voltaria sozinho); o valor dele não se muda à mão', comApp({ agora: '2027-01-05', storage: st([cartao(5)], [gasto(30000, 'casa', '2026-12-10', { forma: 'cartao', fatura: '2027-01' })]) }, a => {
  a.aba('contas');
  pagar(a, 'Cartão', '320');
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  assert.strictEqual(a.janela().querySelector('.campo-valor').disabled, true);
  a.clicarJanela('Cancelar');
  a.d.querySelector('#visaoDias .item-apagar').click();
  assert.match(a.janela().textContent, /Desmarcar o pagamento de Cartão de crédito de janeiro \(R\$ 320,00\)\? Os R\$ 20,00 que não estavam anotados saem dos gastos/);
  a.clicarJanela('Sim, desmarcar');
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos'), []);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
}));

/* ---------- W-01: pagou dois meses juntos no balcão (docs/revisao/teste-usuaria-4.md) ---------- */
async function guardarCopia(a) {
  let blob = null;
  a.w.URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  a.$('btnCopia').click();
  const leitor = new a.w.FileReader();
  return JSON.parse(await new Promise(r => { leitor.onload = () => r(leitor.result); leitor.readAsText(blob); }));
}
async function recuperarCopia(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const f = new a.w.File([JSON.stringify(conteudo)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}
// Roupas R$ 189,90 em 3x no Jorjão (sem dia certo) em 26/12; dezembro pago em 05/01
const roupas3x = () => [['2026-12-26', '2026-12'], ['2027-01-26', '2027-01'], ['2027-02-26', '2027-02']].map(([d, f], k) =>
  gasto(6330, 'roupas', d, { forma: 'jorjao', fatura: f, grupo: 'r3', parcela: k + 1, parcelas: 3 }));
const stJ = () => st([jorjao(0)], roupas3x(), { 'meusGastos.pagamentos': [{ id: 'pd', contaId: 'jorjao', mesConta: '2026-12', valor: 6330, data: '2027-01-05' }] });
const pagosJ = a => (a.ler('meusGastos.pagamentos') || []).map(p => [p.mesConta, p.valor]);

teste('W-01: R$ 126,60 no "Já paguei" do Jorjão de fevereiro, com janeiro sem pagar: pergunta e paga os dois; nada a mais nos gastos', comApp({ agora: '2027-02-06', storage: stJ() }, a => {
  a.aba('contas');
  // W-03: o botão diz o mês; o de janeiro tem o seu, em "Ficou sem pagar", depois das contas deste mês
  assert.ok(conta(a, 'Jorjão').botao('Já paguei o de fevereiro'));
  assert.ok(conta(a, 'Jorjão', true).botao('Já paguei o de janeiro'));
  const lista = a.texto('contasLista');
  assert.ok(lista.indexOf('Ficou sem pagar') > lista.indexOf('Jorjão'), 'as contas deste mês vêm primeiro');
  conta(a, 'Jorjão').botao('Já paguei').click();
  assert.match(a.janela().textContent, /Jorjão de fevereiro: quanto você pagou\?/);
  assert.match(a.janela().textContent, /Jorjão de janeiro \(R\$ 63,30\) também está sem pagar/);
  a.digitar('126,6'); a.clicarJanela('Já paguei');
  assert.match(a.janela().textContent, /Você pagou R\$ 126,60\. Isso paga Jorjão de janeiro \(R\$ 63,30\) e Jorjão de fevereiro \(R\$ 63,30\)\./);
  a.clicarJanela('Sim, paguei os dois');
  assert.deepStrictEqual(pagosJ(a), [['2026-12', 6330], ['2027-01', 6330], ['2027-02', 6330]]);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0, 'nenhum "não anotado"');
  assert.strictEqual(totalMes(a, '2027-02'), 6330, 'fevereiro só com a parcela de fevereiro');
  assert.match(a.aviso(), /^✔ Pagamento anotado: Jorjão de janeiro e de fevereiro, R\$ 126,60$/);
  assert.strictEqual(faixa(a), '', '"Ficou sem pagar" sai da faixa');
  assert.strictEqual(selo(a), '');
  assert.strictEqual(a.$('contasDevo').hidden, true, 'nada em "Quanto ainda devo"');
  assert.doesNotMatch(a.texto('contasLista'), /Ficou sem pagar/);
  // Desfazer tira os dois pagamentos
  a.desfazer();
  assert.deepStrictEqual(pagosJ(a), [['2026-12', 6330]]);
  assert.match(a.texto('contasLista'), /Ficou sem pagar/);
}));

teste('W-01: "Não, foi só o de fevereiro" faz como antes (o que passa é "não anotado"); desmarcar fevereiro não mexe em janeiro', comApp({ agora: '2027-02-06', storage: stJ() }, a => {
  a.aba('contas');
  conta(a, 'Jorjão').botao('Já paguei').click();
  a.digitar('126,6'); a.clicarJanela('Já paguei'); a.clicarJanela('Não, foi só o de fevereiro');
  assert.deepStrictEqual(pagosJ(a), [['2026-12', 6330], ['2027-02', 12660]]);
  assert.deepStrictEqual(a.gastos().filter(g => g.acerto).map(g => g.valor), [6330]);
  a.desfazer();
  // pagando os dois e desmarcando só fevereiro, janeiro continua pago
  conta(a, 'Jorjão').botao('Já paguei').click();
  a.digitar('126,6'); a.clicarJanela('Já paguei'); a.clicarJanela('Sim, paguei os dois');
  conta(a, 'Jorjão').el.querySelector('.conta-marca').click();
  assert.match(a.janela().textContent, /Desmarcar o pagamento de Jorjão de fevereiro \(R\$ 63,30\)\?/);
  a.clicarJanela('Sim, desmarcar');
  assert.deepStrictEqual(pagosJ(a), [['2026-12', 6330], ['2027-01', 6330]]);
  assert.doesNotMatch(a.texto('contasLista'), /Ficou sem pagar/);
  assert.match(conta(a, 'Jorjão').texto, /Falta pagar: R\$ 63,30/);
}));

teste('W-01: marcar cada mês na sua linha (fevereiro e depois janeiro em "Ficou sem pagar") dá o mesmo; a cópia leva tudo', comApp({ agora: '2027-02-07', storage: stJ() }, async a => {
  a.aba('contas');
  pagar(a, 'Jorjão', null);
  assert.match(a.texto('contasLista'), /Ficou sem pagar/);
  conta(a, 'Jorjão', true).botao('Já paguei o de janeiro').click();
  assert.match(a.janela().textContent, /Jorjão de janeiro: quanto você pagou\?/);
  a.clicarJanela('Já paguei'); // sem fatura de antes: não pergunta nada
  assert.strictEqual(a.janela(), null);
  assert.deepStrictEqual(pagosJ(a), [['2026-12', 6330], ['2027-02', 6330], ['2027-01', 6330]]);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
  assert.strictEqual(faixa(a), '');
  const c = await guardarCopia(a);
  const b = abrir({ agora: '2027-02-07', storage: { 'meusGastos.contas': [] } });
  try {
    await recuperarCopia(b, c);
    assert.deepStrictEqual(pagosJ(b).sort(), pagosJ(a).sort());
    assert.strictEqual(b.gastos().filter(g => g.acerto).length, 0);
    b.aba('contas');
    assert.doesNotMatch(b.texto('contasLista'), /Ficou sem pagar/);
    assert.strictEqual(b.$('contasDevo').hidden, true);
  } finally { b.fechar(); }
}));
