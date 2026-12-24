/* Regras de dinheiro de js/contas.js testadas direto, sem tela e sem armazenamento:
   carrega só js/util.js e js/contas.js num contexto vazio (sem document e sem localStorage),
   assim também fica garantido que essas funções não dependem da tela nem do celular.
   Datas: sempre com "hoje" explícito. Valores em centavos. */
process.env.TZ = process.env.TZ || 'America/Sao_Paulo';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');

const DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, '..'));
const ctx = vm.createContext({ window: {} });
for (const f of ['js/util.js', 'js/contas.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
const C = ctx.window.MG.contas;
const U = ctx.window.MG.util;
// objetos do contexto do vm têm outro Object.prototype: compara pelo JSON
const igual = (a, b, msg) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, msg);

const cartao = (dia, extra) => Object.assign({ id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia, tipo: 'compras', criada: '2026-01-01' }, extra || {});
const luz = (dia, extra) => Object.assign({ id: 'luz', nome: 'Luz', emoji: '💡', valor: 15000, dia, tipo: 'fixa', criada: '2026-01-01' }, extra || {});
let seq = 0;
const g = (valor, data, extra) => Object.assign({ id: 'g' + (++seq), valor, cat: 'mercado', data, criado: seq }, extra || {});
const compra = (valor, data, fatura, extra) => g(valor, data, Object.assign({ forma: 'cartao', fatura }, extra || {}));
const pag = (valor, mesConta, data, extra) => Object.assign({ id: 'p' + (++seq), contaId: 'cartao', mesConta, valor, data }, extra || {});
const dados = (o) => Object.assign({ gastos: [], contas: [cartao(10)], pagamentos: [], ajustes: { inicio: '2026-01-01' } }, o || {});
const ids = () => { let n = 0; return () => 'id' + (++n); };

teste('carrega sem tela: util.js e contas.js não usam document nem localStorage ao abrir', () => {
  assert.strictEqual(typeof C.situacaoConta, 'function');
  assert.strictEqual(typeof C.recalcularAcertos, 'function');
  assert.strictEqual(U.formatarReais(123456), 'R$ 1.234,56');
});

teste('faturaDe: vence dia 5, compra até 7 dias antes fica nesse mês; depois, no mês seguinte', () => {
  const c = cartao(5);
  assert.strictEqual(C.faturaDe('2026-11-28', c), '2026-12');
  assert.strictEqual(C.faturaDe('2026-11-29', c), '2027-01');
  assert.strictEqual(C.faturaDe('2026-12-01', c), '2027-01');
  assert.strictEqual(C.faturaDe('2026-12-03', cartao(10)), '2026-12');
  assert.strictEqual(C.faturaDe('2026-12-04', cartao(10)), '2027-01');
});

teste('faturaDe: sem dia certo é o mês da compra; dia 31 em fevereiro vence no último dia', () => {
  assert.strictEqual(C.faturaDe('2026-12-20', cartao(0)), '2026-12');
  assert.strictEqual(C.faturaDe('2026-12-20', null), '2026-12');
  // vence 28/02: compra em 21/02 (7 dias antes) ainda entra em fevereiro; 22/02 já vai para março
  assert.strictEqual(C.faturaDe('2026-02-21', cartao(31)), '2026-02');
  assert.strictEqual(C.faturaDe('2026-02-22', cartao(31)), '2026-03');
});

teste('faturaDoGasto: usa o campo fatura quando é um mês válido; senão, o mês da data', () => {
  assert.strictEqual(C.faturaDoGasto({ data: '2026-12-20', fatura: '2027-01' }), '2027-01');
  assert.strictEqual(C.faturaDoGasto({ data: '2026-12-20', fatura: '2027-13' }), '2026-12');
  assert.strictEqual(C.faturaDoGasto({ data: '2026-12-20' }), '2026-12');
});

teste('criarGastos: à vista em dinheiro não tem forma nem fatura', () => {
  const r = C.criarGastos(1250, 'mercado', '2026-12-24', null, 1, { novoId: ids(), agora: 7 });
  igual(r, [{ id: 'id1', valor: 1250, cat: 'mercado', data: '2026-12-24', criado: 7 }]);
});

teste('criarGastos: parcelado no cartão, centavos a mais na 1ª, dia 31 vira o último dia, fatura de mês em mês', () => {
  const r = C.criarGastos(10000, 'roupas', '2026-01-31', cartao(10), 3, { novoId: ids(), agora: 7 });
  igual(r.map(x => x.valor), [3334, 3333, 3333]);
  igual(r.map(x => x.data), ['2026-01-31', '2026-02-28', '2026-03-31']);
  igual(r.map(x => x.fatura), ['2026-02', '2026-03', '2026-04']);
  igual(r.map(x => x.parcela + '/' + x.parcelas), ['1/3', '2/3', '3/3']);
  assert.ok(r.every(x => x.grupo === 'id1' && x.forma === 'cartao'));
  assert.strictEqual(r.reduce((s, x) => s + x.valor, 0), 10000);
});

teste('vezesPossiveis: parcela mínima de R$ 5,00, no máximo 12', () => {
  assert.strictEqual(C.PARCELA_MINIMA, 500);
  assert.strictEqual(C.vezesPossiveis(999), 1);
  assert.strictEqual(C.vezesPossiveis(1000), 2);
  assert.strictEqual(C.vezesPossiveis(2599), 5);
  assert.strictEqual(C.vezesPossiveis(100000), 12);
});

teste('recalcularAcertos: pagou mais que as compras anotadas, só a diferença vira gasto (com o nome da conta)', () => {
  const d = dados({ gastos: [compra(30000, '2026-12-01', '2026-12')], pagamentos: [pag(50000, '2026-12', '2026-12-10')] });
  const antes = d.gastos.slice();
  const r = C.recalcularAcertos(d, null, { novoId: ids(), agora: 5 });
  assert.strictEqual(r.mudou, true);
  const acerto = r.gastos.find(x => x.acerto);
  igual(acerto, { id: 'id1', valor: 20000, cat: 'conta:cartao', data: '2026-12-10', criado: 5, acerto: true, pagamentoId: d.pagamentos[0].id, nomeConta: 'Cartão de crédito', emojiConta: '💳' });
  assert.deepStrictEqual(d.gastos, antes, 'a lista que veio não muda');
  assert.strictEqual(r.gastos.reduce((s, x) => s + x.valor, 0), 50000, 'o mês conta o que saiu do bolso uma vez só');
});

teste('recalcularAcertos: compra esquecida anotada depois diminui o acerto (no mesmo objeto) e ele some quando cobre tudo', () => {
  const d = dados({ gastos: [compra(30000, '2026-12-01', '2026-12')], pagamentos: [pag(50000, '2026-12', '2026-12-10')] });
  d.gastos = C.recalcularAcertos(d, null, { novoId: ids() }).gastos;
  const acerto = d.gastos.find(x => x.acerto);
  d.gastos = d.gastos.concat([compra(5000, '2026-12-02', '2026-12')]);
  let r = C.recalcularAcertos(d);
  assert.strictEqual(r.mudou, true);
  assert.strictEqual(acerto.valor, 15000);
  assert.strictEqual(r.gastos.filter(x => x.acerto).length, 1);
  d.gastos = r.gastos.concat([compra(15000, '2026-12-03', '2026-12')]);
  r = C.recalcularAcertos(d);
  assert.strictEqual(r.gastos.filter(x => x.acerto).length, 0);
  assert.strictEqual(r.gastos.reduce((s, x) => s + x.valor, 0), 50000);
});

teste('recalcularAcertos: pagou menos que as compras não cria acerto; sem mudança devolve a mesma lista', () => {
  const d = dados({ gastos: [compra(30000, '2026-12-01', '2026-12')], pagamentos: [pag(10000, '2026-12', '2026-12-10')] });
  const r = C.recalcularAcertos(d);
  assert.strictEqual(r.mudou, false);
  assert.strictEqual(r.gastos, d.gastos);
});

teste('recalcularAcertos: acerto sem o seu pagamento (desmarcado) sai; conta apagada usa o nome guardado', () => {
  const solto = g(2000, '2026-12-10', { cat: 'conta:cartao', acerto: true, pagamentoId: 'naoExiste' });
  let r = C.recalcularAcertos(dados({ gastos: [solto] }));
  assert.strictEqual(r.mudou, true);
  igual(r.gastos, []);
  const d = dados({ contas: [], pagamentos: [pag(4000, '2026-12', '2026-12-10')] });
  r = C.recalcularAcertos(d, { cartao: { nome: 'Cartão velho', emoji: '💳' } }, { novoId: ids() });
  assert.strictEqual(r.gastos[0].nomeConta, 'Cartão velho');
});

teste('darFaturas: compra antiga vai pela regra, mas fica no mês da compra se esse mês tem pagamento não coberto', () => {
  const d = dados({ contas: [cartao(5)] });
  const a = compra(1000, '2026-11-29'); delete a.fatura;
  assert.strictEqual(C.darFaturas([a], [a], d), true);
  assert.strictEqual(a.fatura, '2027-01');
  const b = compra(1000, '2026-11-29'); delete b.fatura;
  const d2 = dados({ contas: [cartao(5)], pagamentos: [pag(1000, '2026-11', '2026-11-30')] });
  C.darFaturas([b], [b], d2);
  assert.strictEqual(b.fatura, '2026-11');
  assert.strictEqual(C.darFaturas([b], [b], d2), false, 'quem já tem fatura não muda');
});

teste('situacaoConta (cartão): nada pra pagar, deve, pagou uma parte e paga', () => {
  const m = { ano: 2026, mes: 11 };
  const hoje = '2026-12-08';
  igual(C.situacaoConta(dados(), cartao(10), m, hoje).tipo, 'nada');
  const d = dados({ gastos: [compra(30000, '2026-12-01', '2026-12'), compra(9999, '2026-12-05', '2027-01')] });
  let s = C.situacaoConta(d, cartao(10), m, hoje);
  igual([s.tipo, s.devido, s.falta, s.texto], ['logo', 30000, 30000, 'Vence em 2 dias']);
  d.pagamentos.push(pag(10000, '2026-12', '2026-12-08'));
  s = C.situacaoConta(d, cartao(10), m, hoje);
  igual([s.tipo, s.parte, s.falta, s.texto], ['logo', true, 20000, 'Já pagou R$ 100,00 · vence em 2 dias']);
  d.pagamentos.push(pag(20000, '2026-12', '2026-12-08'));
  s = C.situacaoConta(d, cartao(10), m, hoje);
  igual([s.tipo, s.falta, s.valorPago, s.texto], ['paga', 0, 30000, '✔ Paga hoje']);
});

teste('situacaoConta (conta do mês): atrasada, vence amanhã, paga do jeito antigo e cadastrada depois do vencimento', () => {
  const m = { ano: 2026, mes: 11 };
  const d = dados({ contas: [luz(10)] });
  let s = C.situacaoConta(d, luz(10), m, '2026-12-24');
  igual([s.tipo, s.texto, s.falta], ['atrasada', 'Venceu há 14 dias (dia 10)', 15000]);
  s = C.situacaoConta(d, luz(25), m, '2026-12-24');
  igual([s.tipo, s.texto], ['logo', 'Vence amanhã']);
  d.gastos.push(g(14000, '2026-12-11', { cat: 'conta:luz', contaId: 'luz', mesConta: '2026-12' }));
  s = C.situacaoConta(d, luz(10), m, '2026-12-24');
  igual([s.tipo, s.texto, s.valorPago], ['paga', '✔ Paga dia 11/12', 14000]);
  s = C.situacaoConta(dados(), luz(10, { criada: '2026-12-20' }), m, '2026-12-24');
  igual([s.tipo, s.fora, s.texto], ['aberta', true, 'Primeiro vencimento: 10 de janeiro']);
});

teste('contasEsquecidas e contasPreocupantes: conta de meses atrás sem pagar e conta do dia 1º do mês que vem (QA-11)', () => {
  const d = dados({ contas: [luz(10, { criada: '2026-10-01' })] });
  const esquecidas = C.contasEsquecidas(d, '2026-12-24');
  igual(esquecidas.map(x => x.chave), ['2026-10', '2026-11']);
  assert.match(esquecidas[0].s.texto, /^Venceu dia 10\/10$/);
  const d2 = dados({ contas: [luz(1, { criada: '2026-12-01' })], gastos: [g(15000, '2026-12-01', { cat: 'conta:luz', contaId: 'luz', mesConta: '2026-12' })] });
  const p = C.contasPreocupantes(d2, '2026-12-30');
  igual(p.map(x => [x.conta.id, x.mesQueVem, x.s.texto]), [['luz', true, 'Vence em 2 dias']]);
});

teste('quantoAindaDevo: soma as parcelas que faltam e diz quando termina', () => {
  const parcelas = C.criarGastos(30000, 'roupas', '2026-12-01', cartao(10), 3, { novoId: ids() });
  const d = dados({ gastos: parcelas });
  const r = C.quantoAindaDevo(d, '2026-12-02');
  igual(r.map(x => [x.conta.id, x.total, x.ultimo]), [['cartao', 30000, '2027-02']]);
  // nada devendo: lista vazia
  igual(C.quantoAindaDevo(dados(), '2026-12-02'), []);
});

teste('quantoAindaDevo (U-01): a conta só deste mês, não paga, também entra; paga, sai', () => {
  const jorj = { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras', criada: '2026-12-01' };
  const c50 = g(5000, '2027-02-08', { forma: 'jorjao', fatura: '2027-02' });
  const d = dados({ contas: [cartao(5), jorj], gastos: [c50] });
  igual(C.quantoAindaDevo(d, '2027-02-08').map(x => [x.conta.id, x.total, x.ultimo, !!x.atrasada]), [['jorjao', 5000, '2027-02', false]]);
  d.pagamentos.push(pag(5000, '2027-02', '2027-02-09', { contaId: 'jorjao' }));
  igual(C.quantoAindaDevo(d, '2027-02-09'), [], 'paga: não deve nada, o quadro some');
  // pagou só uma parte: entra o que falta
  d.pagamentos[0].valor = 2000;
  igual(C.quantoAindaDevo(d, '2027-02-09').map(x => x.total), [3000]);
});

teste('quantoAindaDevo (U-01): conta fixa atrasada (deste mês e dos meses de antes) entra com o valor; sem valor, marca semValor', () => {
  const d = dados({ contas: [cartao(5), luz(15, { valor: 12000, criada: '2026-12-24' })],
    gastos: [g(12000, '2027-01-15', { cat: 'conta:luz', contaId: 'luz', mesConta: '2027-01' })] });
  // 06/03: a luz de fevereiro venceu (15/02) e não foi paga; a de março ainda não venceu
  igual(C.quantoAindaDevo(d, '2027-03-06').map(x => [x.conta.id, x.total, x.meses, x.atrasada, x.semValor]), [['luz', 12000, ['2027-02'], true, false]]);
  // 20/03: a de março também venceu
  igual(C.quantoAindaDevo(d, '2027-03-20').map(x => [x.conta.id, x.total, x.meses]), [['luz', 24000, ['2027-02', '2027-03']]]);
  // pagando a de fevereiro, fica só a de março
  d.gastos.push(g(12000, '2027-03-20', { cat: 'conta:luz', contaId: 'luz', mesConta: '2027-02' }));
  igual(C.quantoAindaDevo(d, '2027-03-20').map(x => [x.total, x.meses]), [[12000, ['2027-03']]]);
  // conta sem valor de costume: entra, mas sem somar
  const d2 = dados({ contas: [luz(15, { valor: 0, criada: '2027-01-01' })] });
  igual(C.quantoAindaDevo(d2, '2027-01-20').map(x => [x.total, x.meses, x.semValor]), [[0, ['2027-01'], true]]);
  // conta cadastrada depois do vencimento não fica atrasada (QA-05)
  igual(C.quantoAindaDevo(dados({ contas: [luz(15, { criada: '2027-01-20' })] }), '2027-01-20'), []);
});

teste('quantoAindaDevo (U-01): cartão (deste mês + próximos) e luz atrasada juntos, na ordem: compras e depois fixas', () => {
  const parcelas = C.criarGastos(18000, 'beleza', '2027-01-20', cartao(5), 3, { novoId: ids() });
  const d = dados({ contas: [luz(15, { valor: 12000, criada: '2027-01-20' }), cartao(5)], gastos: parcelas });
  const r = C.quantoAindaDevo(d, '2027-02-20');
  igual(r.map(x => [x.conta.id, x.total, x.ultimo || x.meses]), [['cartao', 18000, '2027-04'], ['luz', 12000, ['2027-02']]]);
});

teste('resumoDoMes (U-04): conta as de "Ficou sem pagar" junto com as do mês', () => {
  const d = dados({ contas: [cartao(5), luz(15, { valor: 12000, criada: '2027-02-01' })],
    gastos: [compra(10500, '2027-01-20', '2027-02'), compra(6000, '2027-02-20', '2027-03')] });
  // 06/03: cartão de março (60) aberto, luz de março aberta (120); cartão (105) e luz (120) de fevereiro sem pagar
  igual(C.resumoDoMes(d, { ano: 2027, mes: 2 }, '2027-03-06'), { pagas: 0, contas: 4, pago: 0, falta: 40500, atrasadas: 2, faltaAtrasadas: 22500, semValor: false });
  // outro mês (não é o de hoje): sem as esquecidas
  igual(C.resumoDoMes(d, { ano: 2027, mes: 3 }, '2027-03-06'), { pagas: 0, contas: 1, pago: 0, falta: 12000, atrasadas: 0, faltaAtrasadas: 0, semValor: false });
  // pagou o cartão de fevereiro em parte (50): o resto fica no Falta; o "pago" é só das contas de março (X-05)
  d.pagamentos.push(pag(5000, '2027-02', '2027-03-06'));
  igual(C.resumoDoMes(d, { ano: 2027, mes: 2 }, '2027-03-06'), { pagas: 0, contas: 4, pago: 0, falta: 35500, atrasadas: 2, faltaAtrasadas: 17500, semValor: false });
  // pagou tudo: 2 de 2 e nada atrasado
  d.pagamentos.push(pag(5500, '2027-02', '2027-03-06'), pag(6000, '2027-03', '2027-03-06'));
  d.gastos.push(g(12000, '2027-03-06', { cat: 'conta:luz', contaId: 'luz', mesConta: '2027-02' }), g(12000, '2027-03-06', { cat: 'conta:luz', contaId: 'luz', mesConta: '2027-03' }));
  igual(C.resumoDoMes(d, { ano: 2027, mes: 2 }, '2027-03-06'), { pagas: 2, contas: 2, pago: 18000, falta: 0, atrasadas: 0, faltaAtrasadas: 0, semValor: false });
});

teste('totalDoMes e gastosDoMes: parcela com data mais adiante só conta quando o dia chega (R-10); ateDia', () => {
  const gastos = [g(1000, '2026-12-01'), g(2000, '2026-12-10'), g(4000, '2026-12-28'), g(8000, '2026-11-30')];
  assert.strictEqual(C.totalDoMes(gastos, '2026-12', 0, '2026-12-10'), 3000);
  assert.strictEqual(C.totalDoMes(gastos, '2026-12', 5, '2026-12-10'), 1000);
  assert.strictEqual(C.gastosDoMes(gastos, '2026-12', '2026-12-28').length, 3);
});

teste('nivelLimite e avisoDeLimite: avisa ao passar de 80% e de 100%, só no mês de hoje', () => {
  assert.strictEqual(C.nivelLimite(7999, 10000), '');
  assert.strictEqual(C.nivelLimite(8000, 10000), 'perto');
  assert.strictEqual(C.nivelLimite(10000, 10000), 'estourou');
  assert.strictEqual(C.nivelLimite(10000, 0), '');
  assert.strictEqual(C.avisoDeLimite(10000, 7000, 8500, '2026-12', '2026-12-24'), '\n⚠️\u00a0Já usou 85% do limite do mês. Sobram R$\u00a015,00.');
  assert.strictEqual(C.avisoDeLimite(10000, 9000, 10500, '2026-12', '2026-12-24'), '\n⚠️\u00a0Passou do limite do mês (R$ 100,00).');
  assert.strictEqual(C.avisoDeLimite(10000, 9000, 10500, '2026-11', '2026-12-24'), '');
  assert.strictEqual(C.avisoDeLimite(10000, 8500, 8600, '2026-12', '2026-12-24'), '');
});

teste('tipo e id das contas: cartão, Jorjão e crediário sem valor fixo são de compras; ids fixos', () => {
  assert.strictEqual(C.tipoPeloNome({ nome: 'Cartão Nubank' }), 'compras');
  assert.strictEqual(C.tipoPeloNome({ nome: 'Jorjão' }), 'compras');
  assert.strictEqual(C.tipoPeloNome({ nome: 'Crediário da loja' }), 'compras');
  assert.strictEqual(C.tipoPeloNome({ nome: 'Carnê', valor: 50 }), 'fixa');
  assert.strictEqual(C.tipoPeloNome({ nome: 'Água' }), 'fixa');
  assert.strictEqual(C.tipoDeConta({ nome: 'Cartão', tipo: 'fixa' }), 'fixa');
  assert.strictEqual(C.idFixo({ nome: 'Cartão de crédito' }), 'cartao');
  assert.strictEqual(C.idFixo({ nome: 'jorjao' }), 'jorjao');
  assert.strictEqual(C.idFixo({ id: 'luz', nome: 'Luz' }), 'luz');
  assert.strictEqual(C.idFixo({ nome: 'Luz' }), '');
});

teste('pagamentos: da fatura, do jeito antigo, último pagamento e jaTemPagamento', () => {
  const antigo = g(9000, '2026-11-12', { cat: 'conta:luz', contaId: 'luz', mesConta: '2026-11' });
  const d = dados({ gastos: [antigo, g(8000, '2026-10-12', { cat: 'conta:luz', contaId: 'luz', mesConta: '2026-10' })], pagamentos: [pag(500, '2026-12', '2026-12-01')] });
  assert.strictEqual(C.pagamentosDaFatura(d, 'cartao', '2026-12').length, 1);
  assert.strictEqual(C.pagamentoAntigo(d, 'luz', '2026-11'), antigo);
  assert.strictEqual(C.ultimoPagamento(d.gastos, 'luz', '2026-12'), antigo);
  assert.strictEqual(C.jaTemPagamento(d, 'cartao', '2026-12'), true);
  assert.strictEqual(C.jaTemPagamento(d, 'luz', '2026-10'), true);
  assert.strictEqual(C.jaTemPagamento(d, 'luz', '2026-12'), false);
});

/* ---------- V-06: apagar e cadastrar de novo uma conta ---------- */
teste('V-06: dividaDaConta diz quanto falta e até quando', () => {
  const d = dados({ contas: [cartao(10)], gastos: [compra(5000, '2026-11-20', '2026-12', { grupo: 'x', parcela: 1, parcelas: 3 }),
    compra(5000, '2026-12-20', '2027-01', { grupo: 'x', parcela: 2, parcelas: 3 }), compra(5000, '2027-01-20', '2027-02', { grupo: 'x', parcela: 3, parcelas: 3 })] });
  igual(C.dividaDaConta(d, 'cartao', '2026-12-24'), { conta: cartao(10), total: 15000, ultimo: '2027-02', primeiro: '2026-12' });
  d.pagamentos.push(pag(5000, '2026-12', '2026-12-10'));
  assert.strictEqual(C.dividaDaConta(d, 'cartao', '2026-12-24').total, 10000);
  assert.strictEqual(C.dividaDaConta(dados(), 'cartao', '2026-12-24'), null);
});

teste('V-06: contaApagadaComNome acha a conta apagada pelo nome (sem acento) e só do mesmo tipo', () => {
  const d = dados({ contas: [], gastos: [compra(5000, '2026-11-20', '2026-12', { forma: 'jorjao', nomeConta: 'Jorjão' }),
    g(12000, '2026-11-15', { cat: 'conta:luz', contaId: 'luz', mesConta: '2026-11', nomeConta: 'Luz' })] });
  assert.strictEqual(C.contaApagadaComNome(d, 'jorjao', 'compras'), 'jorjao');
  assert.strictEqual(C.contaApagadaComNome(d, '  JORJÃO ', 'compras'), 'jorjao');
  assert.strictEqual(C.contaApagadaComNome(d, 'Jorjão', 'fixa'), '', 'tipo diferente: não liga');
  assert.strictEqual(C.contaApagadaComNome(d, 'Luz', 'fixa'), 'luz');
  assert.strictEqual(C.contaApagadaComNome(d, 'Água', 'fixa'), '');
  d.contas.push({ id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras' });
  assert.strictEqual(C.contaApagadaComNome(d, 'Jorjão', 'compras'), '', 'id já em uso por uma conta: não liga de novo');
});

teste('V-06: com duas contas apagadas de mesmo nome, vale a usada por último; pagamento sozinho também conta', () => {
  const d = dados({ contas: [], gastos: [compra(100, '2025-01-10', '2025-01', { forma: 'velha', nomeConta: 'Cartão' }),
    compra(100, '2026-10-10', '2026-10', { forma: 'nova', nomeConta: 'Cartão' })] });
  assert.strictEqual(C.contaApagadaComNome(d, 'cartão', 'compras'), 'nova');
  d.pagamentos.push(pag(100, '2026-12', '2026-12-05', { contaId: 'velha' }));
  assert.strictEqual(C.contaApagadaComNome(d, 'cartão', 'compras'), 'velha');
});

/* ---------- V-08: devolução ou compra cancelada ---------- */
function compra3x(fatura1) {
  return [1, 2, 3].map(k => compra(5000, U.somarMesesData('2026-11-20', k - 1), U.somarMesChave(fatura1, k - 1), { grupo: 'gr', parcela: k, parcelas: 3 }));
}
teste('V-08: devolver compra em 3x sem nada pago tira as 3', () => {
  const d = dados({ gastos: compra3x('2026-12') });
  const r = C.devolverCompra(d, d.gastos[1], 0);
  igual([r.tirar.length, r.ficam.length, r.valorTirado, r.valorFica], [3, 0, 15000, 0]);
});

teste('V-08: parcela de fatura já paga fica (sem "não anotado"); as outras saem', () => {
  const d = dados({ gastos: compra3x('2026-12'), pagamentos: [pag(5000, '2026-12', '2026-12-10')] });
  const info = C.devolucao(d, d.gastos[0], '2026-12-24');
  igual([info.lista.length, info.cobertas, info.podePerguntar, info.dinheiro], [3, 1, 0, false]);
  const r = C.devolverCompra(d, d.gastos[0], 0);
  igual(r.ficam.map(x => x.parcela), [1]);
  igual(r.tirar.map(x => x.parcela), [2, 3]);
  // depois de tirar, o pagamento continua coberto pelas compras: nenhum acerto
  d.gastos = d.gastos.filter(x => r.tirar.indexOf(x) < 0);
  const ac = C.recalcularAcertos(d, {}, { novoId: ids(), agora: 1 });
  assert.strictEqual(ac.gastos.filter(x => x.acerto).length, 0);
});

teste('V-08: parcela que já venceu e não está anotada como paga: pergunta; "já paguei a 1ª" mantém a 1ª', () => {
  const d = dados({ gastos: compra3x('2026-11') }); // faturas nov, dez, jan
  const info = C.devolucao(d, d.gastos[2], '2026-12-24');
  igual([info.cobertas, info.podePerguntar], [0, 2]);
  igual(C.devolverCompra(d, d.gastos[2], 1).tirar.map(x => x.parcela), [2, 3]);
  igual(C.devolverCompra(d, d.gastos[2], 2).tirar.map(x => x.parcela), [3]);
  igual(C.devolverCompra(d, d.gastos[2], 0).tirar.map(x => x.parcela), [1, 2, 3]);
});

teste('V-08: compra em dinheiro: só sai; à vista no cartão com fatura paga fica', () => {
  const din = g(3000, '2026-12-20');
  const d = dados({ gastos: [din, compra(4000, '2026-11-25', '2026-12')], pagamentos: [pag(4000, '2026-12', '2026-12-10')] });
  const r = C.devolverCompra(d, din, 0);
  igual([r.tirar.length, r.ficam.length, C.devolucao(d, din).dinheiro], [1, 0, true]);
  const r2 = C.devolverCompra(d, d.gastos[1], 0);
  igual([r2.tirar.length, r2.ficam.length], [0, 1]);
});

teste('V-13: valorNovoDaConta: mesmo valor diferente no mês de antes e neste', () => {
  const l = luz(15, { valor: 12000 });
  const pagto = (valor, mes) => g(valor, mes + '-15', { cat: 'conta:luz', contaId: 'luz', mesConta: mes });
  assert.strictEqual(C.valorNovoDaConta([pagto(13540, '2026-11')], l, '2026-12', 13540), true);
  assert.strictEqual(C.valorNovoDaConta([pagto(12000, '2026-11')], l, '2026-12', 13540), false);
  assert.strictEqual(C.valorNovoDaConta([pagto(13540, '2026-10')], l, '2026-12', 13540), false, 'mês de antes sem pagamento');
  assert.strictEqual(C.valorNovoDaConta([pagto(12000, '2026-11')], l, '2026-12', 12000), false, 'igual ao de costume');
  assert.strictEqual(C.valorNovoDaConta([pagto(13540, '2026-11')], luz(15, { valor: 0 }), '2026-12', 13540), false, 'sem valor de costume');
});

/* ---------- W-01: pagar dois meses juntos (docs/revisao/teste-usuaria-4.md) ---------- */
const jorjao = () => ({ id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras', criada: '2026-12-01' });
// Roupas R$ 189,90 em 3x no Jorjão (sem dia certo): dez, jan, fev de R$ 63,30
const jorjao3x = () => [11, 12, 13].map((n, k) => g(6330, ['2026-12-26', '2027-01-26', '2027-02-26'][k], { forma: 'jorjao', fatura: ['2026-12', '2027-01', '2027-02'][k], grupo: 'r', parcela: k + 1, parcelas: 3 }));
const pagJ = (valor, mesConta, data) => pag(valor, mesConta, data, { contaId: 'jorjao' });
const dJ = (o) => dados(Object.assign({ contas: [jorjao()], gastos: jorjao3x() }, o || {}));

teste('W-01: repartirPagamento: R$ 126,60 no de fevereiro com janeiro sem pagar paga os dois, nada sobra', () => {
  const d = dJ({ pagamentos: [pagJ(6330, '2026-12', '2027-01-05')] });
  igual(C.faturasAtrasadas(d, d.contas[0], '2027-02', '2027-02-06'), [{ chave: '2027-01', falta: 6330 }]);
  const r = C.repartirPagamento(d, d.contas[0], '2027-02', 12660, '2027-02-06');
  igual(r, { partes: [{ chave: '2027-01', valor: 6330, falta: 6330 }, { chave: '2027-02', valor: 6330, falta: 6330 }], antes: 1, sobra: 0 });
  assert.strictEqual(C.descreverPartes('Jorjão', r.partes), 'Isso paga Jorjão de janeiro (R$ 63,30) e Jorjão de fevereiro (R$ 63,30).');
});

teste('W-01: repartirPagamento: só o que falta, sem fatura de antes ou conta fixa: uma parte só', () => {
  const d = dJ({ pagamentos: [pagJ(6330, '2026-12', '2027-01-05')] });
  igual(C.repartirPagamento(d, d.contas[0], '2027-02', 6330, '2027-02-06'), { partes: [{ chave: '2027-02', valor: 6330, falta: 6330 }], antes: 0, sobra: 0 });
  igual(C.repartirPagamento(d, d.contas[0], '2027-02', 3000, '2027-02-06').partes, [{ chave: '2027-02', valor: 3000, falta: 6330 }], 'menos que o devido: só nesta');
  const pagos = dJ({ pagamentos: [pagJ(6330, '2026-12', '2027-01-05'), pagJ(6330, '2027-01', '2027-01-20')] });
  igual(C.repartirPagamento(pagos, pagos.contas[0], '2027-02', 10000, '2027-02-06'), { partes: [{ chave: '2027-02', valor: 10000, falta: 6330 }], antes: 0, sobra: 3670 }, 'janeiro pago: o que passa é "não anotado"');
  const l = luz(10, { valor: 13000 });
  const dl = dados({ contas: [l] });
  igual(C.faturasAtrasadas(dl, l, '2027-02', '2027-02-12'), [], 'conta fixa não reparte');
  igual(C.repartirPagamento(dl, l, '2027-02', 26000, '2027-02-12').partes.length, 1);
});

teste('W-01: repartirPagamento: três meses, da mais antiga para a mais nova; parte de uma; o que sobra fica na desta', () => {
  const d = dJ(); // nada pago: dez e jan atrasados em fevereiro
  const r = C.repartirPagamento(d, d.contas[0], '2027-02', 10000, '2027-02-06');
  igual(r.partes, [{ chave: '2026-12', valor: 3670, falta: 6330 }, { chave: '2027-02', valor: 6330, falta: 6330 }], 'o que passa vai primeiro para dezembro');
  assert.strictEqual(C.descreverPartes('Jorjão', r.partes), 'Isso paga Jorjão de dezembro (R$ 36,70, ainda falta R$ 26,60) e Jorjão de fevereiro (R$ 63,30).');
  const tudo = C.repartirPagamento(d, d.contas[0], '2027-02', 20000, '2027-02-06');
  igual(tudo, { partes: [{ chave: '2026-12', valor: 6330, falta: 6330 }, { chave: '2027-01', valor: 6330, falta: 6330 }, { chave: '2027-02', valor: 7340, falta: 6330 }], antes: 2, sobra: 1010 });
  assert.strictEqual(C.descreverPartes('Jorjão', tudo.partes.slice(0, 3)).split(', ').length, 2, '"a, b e c"');
  // pagando a de janeiro (Ficou sem pagar) com o dobro: só dezembro vem antes
  igual(C.repartirPagamento(d, d.contas[0], '2027-01', 12660, '2027-02-06').partes.map(x => x.chave), ['2026-12', '2027-01']);
  // X-02: mais de 3 meses atrás continua contando (a dívida não some sozinha)
  igual(C.faturasAtrasadas(d, d.contas[0], '2027-06', '2027-06-06').map(x => x.chave), ['2026-12', '2027-01', '2027-02']);
});

teste('W-01: gravar as partes acerta tudo: janeiro e fevereiro pagos, nenhum "não anotado", nada a mais em Quanto ainda devo', () => {
  const d = dJ({ pagamentos: [pagJ(6330, '2026-12', '2027-01-05')] });
  const hoje = '2027-02-06';
  C.repartirPagamento(d, d.contas[0], '2027-02', 12660, hoje).partes.forEach(x => d.pagamentos.push(pagJ(x.valor, x.chave, hoje)));
  const ac = C.recalcularAcertos(d, null, { novoId: ids(), agora: 1 });
  igual(ac.gastos.filter(x => x.acerto).length, 0, 'nada vira "não anotado"');
  assert.strictEqual(C.situacaoConta(d, d.contas[0], { ano: 2027, mes: 0 }, hoje).tipo, 'paga');
  assert.strictEqual(C.situacaoConta(d, d.contas[0], { ano: 2027, mes: 1 }, hoje).tipo, 'paga');
  igual(C.contasEsquecidas(d, hoje).length, 0, '"Ficou sem pagar" sai');
  igual(C.quantoAindaDevo(d, hoje).length, 0);
  assert.strictEqual(C.totalDoMes(ac.gastos, '2027-02', null, '2027-02-27'), 6330, 'fevereiro só com a parcela de fevereiro');
  // desmarcar fevereiro (tirar os pagamentos dessa fatura): janeiro continua pago
  d.pagamentos = d.pagamentos.filter(p => p.mesConta !== '2027-02');
  assert.strictEqual(C.situacaoConta(d, d.contas[0], { ano: 2027, mes: 0 }, hoje).tipo, 'paga');
  assert.strictEqual(C.situacaoConta(d, d.contas[0], { ano: 2027, mes: 1 }, hoje).falta, 6330);
  // desmarcar janeiro: volta ao "Ficou sem pagar"
  d.pagamentos = d.pagamentos.filter(p => p.mesConta !== '2027-01');
  igual(C.contasEsquecidas(d, hoje).map(x => x.chave), ['2027-01']);
});

teste('W-01: marcar janeiro depois (cada mês na sua linha) dá o mesmo que pagar os dois juntos', () => {
  const hoje = '2027-02-07';
  const a = dJ({ pagamentos: [pagJ(6330, '2026-12', '2027-01-05')] });
  C.repartirPagamento(a, a.contas[0], '2027-02', 6330, hoje).partes.forEach(x => a.pagamentos.push(pagJ(x.valor, x.chave, hoje)));
  igual(C.contasEsquecidas(a, hoje).map(x => x.chave), ['2027-01'], 'pagou só fevereiro: janeiro continua sem pagar');
  C.repartirPagamento(a, a.contas[0], '2027-01', 6330, hoje).partes.forEach(x => a.pagamentos.push(pagJ(x.valor, x.chave, hoje)));
  igual(C.contasEsquecidas(a, hoje).length, 0);
  igual(C.recalcularAcertos(a, null, { novoId: ids(), agora: 1 }).gastos.filter(x => x.acerto).length, 0);
  igual(C.somar(a.pagamentos), 6330 * 3, 'pagos ao Jorjão = o que saiu do bolso');
});

teste('W-09/W-15: quantoAindaDevo diz a primeira fatura com falta; resumoDoMes avisa quando falta valor', () => {
  const d = dJ({ pagamentos: [pagJ(6330, '2026-12', '2027-01-05')] });
  const x = C.quantoAindaDevo(d, '2027-02-06')[0];
  igual([x.primeiro, x.ultimo, x.total], ['2027-01', '2027-02', 12660]);
  const semValor = dados({ contas: [luz(10, { valor: 0 })] });
  assert.strictEqual(C.resumoDoMes(semValor, { ano: 2027, mes: 1 }, '2027-02-12').semValor, true);
  assert.strictEqual(C.resumoDoMes(dados({ contas: [luz(10)] }), { ano: 2027, mes: 1 }, '2027-02-12').semValor, false);
});
