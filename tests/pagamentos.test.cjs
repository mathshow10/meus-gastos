/* Contas de compras (cartão, crediário): "Deve este mês", "Já paguei", acerto e "Quanto ainda devo" */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
// dia 0: a fatura é o mês da compra (a regra do vencimento está em cenarios-dinheiro.test.cjs)
const cartao = { id: 'k1', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 0, tipo: 'compras' };
const jorjao = { id: 'k2', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras' };
const luz = { id: 'k3', nome: 'Luz', emoji: '💡', valor: 15000, dia: 20, tipo: 'fixa' };
const st = (contas, gastos, extra) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [] }, extra || {});
function conta(a, nome) {
  // as que ficaram de meses anteriores (.anterior) aparecem em cima; aqui olha só as do mês
  const c = [...a.d.querySelectorAll('#contasLista .conta:not(.anterior)')].find(x => x.querySelector('.conta-nome').textContent.includes(nome));
  if (!c) throw new Error('conta não aparece: ' + nome);
  const acoes = c.nextElementSibling && c.nextElementSibling.classList.contains('conta-acoes') ? c.nextElementSibling : null;
  return { el: c, tipo: c.className.replace('conta ', ''), texto: c.textContent, acoes,
    botao: t => acoes && [...acoes.querySelectorAll('button')].find(b => b.textContent.replace(/\u00a0/g, ' ').includes(t)) };
}
const comprasDez = [
  gasto(4000, 'roupas', '2026-12-02', { forma: 'k1' }),
  gasto(2550, 'farmacia', '2026-12-05', { forma: 'k1', nota: 'remédio da pressão' }),
  gasto(9000, 'roupas', '2026-11-20', { forma: 'k1' }),
  gasto(1200, 'lanche', '2026-12-06'),
  gasto(7000, 'roupas', '2026-12-07', { forma: 'k2' })];

teste('conta de compras mostra "Deve" (só as compras da fatura do mês com essa forma)', comApp({ agora: '2026-12-08', storage: st([cartao, jorjao], comprasDez) }, a => {
  a.aba('contas');
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 65,50/);
  assert.match(conta(a, 'Jorjão').texto, /Falta pagar: R\$ 70,00/);
  assert.ok(conta(a, 'Cartão').botao('Já paguei'));
  assert.match(conta(a, 'Cartão').botao('Ver compras').textContent, /Ver compras \(2\)/);
  // U-04: o cartão de novembro (R$ 90) ficou sem pagar e entra no resumo
  // W-15: em palavras, sem "0 de 3 pagas" nem "Pago: R$ 0,00"; "mais ou menos" só quando falta valor
  assert.match(a.texto('contasResumo'), /^Falta pagar R\$ 225,503 contas/);
  assert.match(a.texto('contasResumo'), /3 contas: 1 atrasada$/); // X-06: o mesmo número da faixa
  assert.doesNotMatch(a.texto('contasResumo'), /Pago|mais ou menos/);
  a.$('contasAnterior').click();
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 90,00/);
}));

teste('"Ver compras" lista as compras do mês com o total; tocar abre "Mudar este gasto"', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').botao('Ver compras').click();
  const j = a.janela();
  assert.match(j.textContent, /💳 Cartão de crédito — dezembro/);
  const itens = [...j.querySelectorAll('.compra-item')].map(x => x.textContent);
  assert.deepStrictEqual(itens, ['👗R$ 40,00Roupas · dia 2', '💊R$ 25,50Farmácia · dia 5📝 remédio da pressão']);
  assert.match(j.textContent, /Total: R\$ 65,50/);
  j.querySelector('.compra-item').click();
  assert.match(a.janela().textContent, /Mudar este gasto/);
}));

teste('"Já paguei" com o valor anotado: grava em pagamentos e NÃO cria gasto (não conta duas vezes)', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  const antes = a.texto('topoValor');
  a.aba('contas');
  conta(a, 'Cartão').botao('Já paguei').click();
  assert.match(a.janela().textContent, /Cartão de crédito de dezembro: quanto você pagou\?/);
  assert.strictEqual(a.visor(), '65,5', 'sugere a soma do mês');
  a.clicarJanela('Já paguei');
  const p = a.ler('meusGastos.pagamentos');
  assert.strictEqual(p.length, 1);
  assert.deepStrictEqual([p[0].contaId, p[0].mesConta, p[0].valor, p[0].data], ['k1', '2026-12', 6550, '2026-12-08']);
  assert.ok(p[0].id);
  assert.strictEqual(a.gastos().length, comprasDez.length, 'nenhum gasto novo');
  assert.strictEqual(a.texto('topoValor'), antes);
  const c = conta(a, 'Cartão');
  assert.strictEqual(c.tipo, 'paga');
  assert.match(c.texto, /✔ Paga hoje/);
  assert.match(c.texto, /R\$ 65,50/);
  assert.doesNotMatch(c.texto, /Deve/);
  assert.strictEqual(c.botao('Já paguei'), undefined);
  // a de novembro continua sem pagar (U-04)
  assert.match(a.texto('contasResumo'), /^Falta pagar R\$ 90,001 conta: 1 atrasada$/);
  assert.match(a.aviso(), /Pagamento anotado: Cartão de crédito de dezembro, R\$ 65,50/);
}));

teste('pagou MAIS do que o anotado: só a diferença vira gasto de acerto', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').el.querySelector('.conta-meio').click();
  a.digitar('80'); a.clicarJanela('Já paguei');
  // W-01: novembro ficou sem pagar: o app pergunta se pagou os dois; aqui foi só dezembro
  assert.match(a.janela().textContent, /Isso paga Cartão de crédito de novembro \(R\$ 14,50, ainda falta R\$ 75,50\) e Cartão de crédito de dezembro \(R\$ 65,50\)/);
  a.clicarJanela('Não, foi só o de dezembro');
  const novos = a.gastos().filter(g => g.acerto);
  assert.strictEqual(novos.length, 1);
  const g = novos[0];
  assert.deepStrictEqual([g.valor, g.cat, g.data, g.acerto, g.nomeConta, g.emojiConta], [1450, 'conta:k1', '2026-12-08', true, 'Cartão de crédito', '💳']);
  assert.strictEqual(g.pagamentoId, a.ler('meusGastos.pagamentos')[0].id);
  assert.strictEqual(a.ler('meusGastos.pagamentos')[0].valor, 8000);
  assert.strictEqual(a.texto('topoValor'), 'R$ 162,00', '40 + 25,50 + 12 + 70 + acerto 14,50');
  assert.match(a.aviso(), /R\$ 14,50 que não estavam anotados entraram nos gastos/);
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  assert.match(a.texto('visaoDias'), /Cartão de crédito \(não anotado\) · pago além das compras anotadas/);
}));

teste('sem nenhuma compra anotada: "Nada pra pagar" e o pagamento inteiro entra nos gastos (como antes)', comApp({ agora: '2026-12-08', storage: st([jorjao]) }, a => {
  a.aba('contas');
  assert.match(conta(a, 'Jorjão').texto, /Nada pra pagar este mês/);
  assert.strictEqual(conta(a, 'Jorjão').tipo, 'nada');
  // U-08: sem compra anotada o botão é discreto, mas dá para pagar
  assert.ok(conta(a, 'Jorjão').botao('Chegou conta? Anotar pagamento'), 'dá para pagar mesmo sem compra anotada');
  assert.strictEqual(conta(a, 'Jorjão').botao('Já paguei'), undefined);
  assert.strictEqual(conta(a, 'Jorjão').botao('Ver compras'), undefined);
  conta(a, 'Jorjão').el.querySelector('.conta-marca').click();
  assert.strictEqual(a.botaoJanela('Já paguei').disabled, true);
  a.digitar('150'); a.clicarJanela('Já paguei');
  assert.deepStrictEqual(a.gastos().map(g => [g.valor, g.cat, g.acerto]), [[15000, 'conta:k2', true]]);
  assert.strictEqual(a.texto('topoValor'), 'R$ 150,00');
  assert.match(a.aviso(), /O valor entrou nos gastos do mês/);
}));

teste('pagou MENOS do que o anotado: não cria gasto e continua "Falta R$ X" (R-04)', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').botao('Já paguei').click();
  a.digitar('30'); a.clicarJanela('Já paguei');
  assert.strictEqual(a.gastos().length, comprasDez.length);
  const c = conta(a, 'Cartão');
  assert.notStrictEqual(c.tipo, 'paga');
  assert.match(c.texto, /Falta pagar: R\$ 35,50/);
  assert.match(c.texto, /Já pagou R\$ 30,00/);
  assert.match(a.aviso(), /Ainda falta R\$ 35,50/);
}));

teste('Desfazer logo depois de "Já paguei" tira o pagamento e o acerto', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').botao('Já paguei').click();
  a.digitar('80'); a.clicarJanela('Já paguei'); a.clicarJanela('Não, foi só o de dezembro');
  a.desfazer();
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos'), []);
  assert.strictEqual(a.gastos().length, comprasDez.length);
  assert.notStrictEqual(conta(a, 'Cartão').tipo, 'paga');
}));

teste('desmarcar apaga o pagamento e o acerto (com confirmação); Desfazer devolve os dois', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').botao('Já paguei').click();
  a.digitar('80'); a.clicarJanela('Já paguei'); a.clicarJanela('Não, foi só o de dezembro');
  conta(a, 'Cartão').el.querySelector('.conta-marca').click();
  assert.match(a.janela().textContent, /Desmarcar o pagamento de Cartão de crédito de dezembro \(R\$ 80,00\)\? Os R\$ 14,50 que não estavam anotados saem dos gastos\./);
  a.clicarJanela('Sim, desmarcar');
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos'), []);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 0);
  assert.match(conta(a, 'Cartão').texto, /Falta pagar: R\$ 65,50/);
  a.desfazer();
  assert.strictEqual(a.ler('meusGastos.pagamentos').length, 1);
  assert.strictEqual(a.gastos().filter(g => g.acerto).length, 1);
  assert.strictEqual(conta(a, 'Cartão').tipo, 'paga');
}));

teste('pagamento antigo (gasto com contaId/mesConta) continua contando como pago na conta de compras', comApp({ agora: '2026-12-15', storage: st([cartao],
  [gasto(64000, 'conta:k1', '2026-12-09', { contaId: 'k1', mesConta: '2026-12', nomeConta: 'Cartão de crédito', emojiConta: '💳' })]) }, a => {
  a.aba('contas');
  const c = conta(a, 'Cartão');
  assert.strictEqual(c.tipo, 'paga');
  assert.match(c.texto, /Paga dia 9\/12/);
  c.el.querySelector('.conta-marca').click();
  assert.match(a.janela().textContent, /Desmarcar o pagamento de Cartão de crédito de dezembro \(R\$ 640,00\)\? Os R\$ 640,00 saem dos gastos de dezembro\./);
  a.clicarJanela('Sim, desmarcar');
  assert.strictEqual(a.gastos().length, 0);
}));

teste('pagamento de um mês não vale para o outro; dá para pagar o mês que vem', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  a.$('contasAnterior').click();
  conta(a, 'Cartão').botao('Já paguei').click(); a.clicarJanela('Já paguei');
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos').map(p => [p.mesConta, p.valor]), [['2026-11', 9000]]);
  a.$('contasSeguinte').click();
  assert.notStrictEqual(conta(a, 'Cartão').tipo, 'paga');
}));

teste('conta fixa continua igual: pagar cria um gasto "conta:<id>"', comApp({ agora: '2026-12-08', storage: st([luz, cartao]) }, a => {
  a.aba('contas');
  conta(a, 'Luz').el.querySelector('.conta-meio').click();
  assert.strictEqual(a.visor(), '150');
  a.clicarJanela('Já paguei');
  assert.deepStrictEqual(a.gastos().map(g => [g.valor, g.cat, g.contaId, g.mesConta]), [[15000, 'conta:k3', 'k3', '2026-12']]);
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos') || [], []);
  assert.strictEqual(conta(a, 'Luz').acoes, null, 'conta fixa não tem "Já paguei" nem "Ver compras"');
}));

/* ---------- Quanto ainda devo ---------- */
const parcelado = st([cartao, jorjao], [
  gasto(10000, 'casa', '2026-12-05', { forma: 'k1', grupo: 'g', parcela: 1, parcelas: 3 }),
  gasto(10000, 'casa', '2027-01-05', { forma: 'k1', grupo: 'g', parcela: 2, parcelas: 3 }),
  gasto(10000, 'casa', '2027-02-05', { forma: 'k1', grupo: 'g', parcela: 3, parcelas: 3 }),
  gasto(5000, 'roupas', '2026-12-06', { forma: 'k2' })]);

teste('"Quanto ainda devo": a fatura deste mês (não paga) e as dos próximos meses, e quando termina (T-08)', comApp({ agora: '2026-12-10', storage: parcelado }, a => {
  a.aba('contas');
  assert.strictEqual(a.$('contasDevo').hidden, false);
  const t = a.texto('contasDevo');
  assert.match(t, /Quanto ainda devo/);
  assert.match(t, /💳 Cartão de créditoR\$ 300,00/);
  assert.match(t, /Termina em fevereiro de 2027/);
  // U-01: o Jorjão só tem a deste mês, e entra também
  assert.match(t, /👕 JorjãoR\$ 50,00/);
  assert.match(t, /Termina em dezembro/);
  assert.match(t, /TotalR\$ 350,00/);
  // pagando a deste mês, ficam as duas próximas
  conta(a, 'Cartão').botao('Já paguei').click(); a.clicarJanela('Já paguei');
  assert.match(a.texto('contasDevo'), /R\$ 200,00/);
}));

teste('"Quanto ainda devo": mês que vem já pago sai da conta', comApp({ agora: '2026-12-10', storage: parcelado }, a => {
  a.aba('contas');
  a.$('contasSeguinte').click();
  conta(a, 'Cartão').botao('Já paguei').click(); a.clicarJanela('Já paguei');
  assert.match(a.texto('contasDevo'), /R\$ 200,00/, 'dezembro (não paga) + fevereiro');
}));

const pagos = ['2026-12', '2027-01'].map((m, i) => ({ id: 'pg' + i, contaId: 'k1', mesConta: m, valor: 10000, data: m + '-10' }))
  .concat([{ id: 'pgj', contaId: 'k2', mesConta: '2026-12', valor: 5000, data: '2026-12-10' }]);
teste('"Quanto ainda devo" mostra a deste mês sozinha (U-01) e só some quando não deve nada', comApp({ agora: '2027-02-10', storage: Object.assign({}, parcelado, { 'meusGastos.pagamentos': pagos }) }, a => {
  a.aba('contas');
  assert.strictEqual(a.$('contasDevo').hidden, false);
  assert.match(a.texto('contasDevo'), /💳 Cartão de créditoR\$ 100,00Termina em fevereiro/);
  conta(a, 'Cartão').botao('Já paguei').click(); a.clicarJanela('Já paguei');
  assert.strictEqual(a.$('contasDevo').hidden, true);
}));

teste('"Quanto ainda devo" (U-01): conta fixa atrasada entra em vermelho, com o mês; paga, sai', comApp({ agora: '2027-03-06', storage: st([cartao, Object.assign({}, luz, { criada: '2027-02-01' })]) }, a => {
  a.aba('contas');
  assert.strictEqual(a.$('contasDevo').hidden, false);
  const t = a.texto('contasDevo');
  assert.match(t, /Contas atrasadas/);
  assert.match(t, /💡 LuzR\$ 150,00Atrasada \(fevereiro\)/);
  assert.ok(a.$('contasDevo').querySelector('.devo-atrasada'));
  // U-15: a linha de "Ficou sem pagar" já diz "Falta pagar R$ 150,00": o valor não se repete ao lado
  const anterior = a.d.querySelector('#contasLista .conta.anterior');
  assert.match(anterior.textContent, /Falta pagar: R\$ 150,00/);
  assert.strictEqual(anterior.querySelector('.conta-preco').textContent, '');
  // o resumo conta a luz de fevereiro (U-04)
  assert.match(a.texto('contasResumo'), /^Falta pagar R\$ 300,002 contas/);
  assert.match(a.texto('contasResumo'), /2 contas: 1 atrasada$/);
  a.d.querySelector('#contasLista .conta.anterior .conta-meio').click(); a.clicarJanela('Já paguei');
  assert.strictEqual(a.$('contasDevo').hidden, true);
  assert.strictEqual(a.texto('contasResumo'), 'Falta pagar R$ 150,001 conta');
  assert.doesNotMatch(a.texto('contasResumo'), /meses passados/);
}));

/* ---------- Cadastro da conta ---------- */
teste('nova conta: escolher "Lugar onde compro e pago depois" esconde o valor de costume e grava tipo e data', comApp({ agora: '2026-12-20', storage: st([]) }, a => {
  a.aba('contas'); a.$('btnNovaConta').click();
  const j = a.janela();
  const [fixa, compras] = j.querySelectorAll('.tipo-conta');
  assert.match(fixa.textContent, /Conta que chega todo mês \(luz, água…\)/);
  assert.match(compras.textContent, /Lugar onde compro e pago depois \(cartão, crediário\)/);
  assert.ok(fixa.classList.contains('escolhido'), 'começa em conta fixa');
  assert.strictEqual(j.querySelector('.campo-valor').hidden, false);
  compras.click();
  assert.strictEqual(j.querySelector('.campo-valor').hidden, true);
  j.querySelector('.campo-texto').value = 'Loja da Esquina';
  a.clicarJanela('Salvar');
  const c = a.ler('meusGastos.contas')[0];
  assert.deepStrictEqual([c.nome, c.tipo, c.criada, c.dia], ['Loja da Esquina', 'compras', '2026-12-20', 10]);
  a.aba('anotar'); a.digitar('5'); a.$('btnProximo').click();
  assert.match(a.texto('formas'), /Loja da Esquina/);
}));

teste('chip "Carnê" já marca como lugar de compras; "Luz" como conta fixa', comApp({ agora: '2026-12-20', storage: st([]) }, a => {
  a.aba('contas'); a.$('btnNovaConta').click();
  const chip = t => [...a.janela().querySelectorAll('.chip')].find(b => b.textContent.includes(t));
  chip('Carnê').click();
  assert.ok(a.janela().querySelectorAll('.tipo-conta')[1].classList.contains('escolhido'));
  chip('Luz').click();
  assert.ok(a.janela().querySelectorAll('.tipo-conta')[0].classList.contains('escolhido'));
}));

teste('mudar uma conta de fixa para compras', comApp({ agora: '2026-12-20', storage: st([luz]) }, a => {
  a.aba('contas'); a.d.querySelector('.conta-editar').click();
  a.janela().querySelectorAll('.tipo-conta')[1].click();
  a.clicarJanela('Salvar');
  assert.strictEqual(a.ler('meusGastos.contas')[0].tipo, 'compras');
  assert.match(conta(a, 'Luz').texto, /Nada pra pagar este mês/);
}));

teste('QA-05: conta cadastrada depois do vencimento não aparece atrasada naquele mês', comApp({ agora: '2026-12-20', storage: st([]) }, a => {
  a.aba('contas'); a.$('btnNovaConta').click();
  a.janela().querySelector('.campo-texto').value = 'Água';
  a.clicarJanela('Salvar'); // dia 10, cadastrada dia 20
  const c = conta(a, 'Água');
  assert.strictEqual(c.tipo, 'aberta fora'); // X-08: sem "Já paguei" (o mês em que ela nem existia)
  assert.strictEqual(c.acoes, null);
  assert.match(c.texto, /Primeiro vencimento: 10 de janeiro/);
  assert.strictEqual(a.$('seloContas').hidden, true);
  a.$('contasAnterior').click();
  assert.match(conta(a, 'Água').texto, /Ainda não estava cadastrada/);
  a.$('contasSeguinte').click(); a.$('contasSeguinte').click();
  assert.match(conta(a, 'Água').texto, /Vence dia 10/);
}));

teste('pagamentos continuam depois de fechar e abrir o app', comApp({ agora: '2026-12-08', storage: st([cartao], comprasDez) }, a => {
  a.aba('contas');
  conta(a, 'Cartão').botao('Já paguei').click(); a.clicarJanela('Já paguei');
  const b = a.recarregar();
  try { b.aba('contas'); assert.strictEqual(conta(b, 'Cartão').tipo, 'paga'); } finally { b.fechar(); }
}));

teste('U-07: faixa com todas as contas atrasadas diz "2 contas atrasadas"', comApp({ agora: '2027-03-06', storage: st([Object.assign({}, luz, { criada: '2027-02-01' }), { id: 'k4', nome: 'Água', emoji: '🚿', valor: 8000, dia: 25, tipo: 'fixa', criada: '2027-02-01' }]) }, a => {
  assert.strictEqual(a.texto('faixaContas'), '🧾 2 contas atrasadas ›');
}));
