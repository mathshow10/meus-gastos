/* "Pagou como?" e compra parcelada (feat/dados) */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const cartao = { id: 'k1', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 10, tipo: 'compras' };
const jorjao = { id: 'k2', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras' };
const luz = { id: 'k3', nome: 'Luz', emoji: '💡', valor: 0, dia: 20, tipo: 'fixa' };
const st = (contas, gastos, extra) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [] }, extra || {});
const formas = a => [...a.d.querySelectorAll('#formas .forma')].map(b => b.textContent.replace(/\u00a0/g, ' ') + (b.classList.contains('ativo') ? ' *' : ''));
const forma = (a, nome) => [...a.d.querySelectorAll('#formas .forma')].find(b => b.textContent.includes(nome)).click();
/* valor -> Foi com o quê -> (forma) -> tipo; devolve a janela de parcelas, se abriu */
function ate(a, valor, cat, nomeForma, quando) {
  a.aba('anotar');
  if (a.$('telaTipo').classList.contains('ativa')) a.$('btnVoltar').click();
  a.digitar(valor, a.$('tecladoPrincipal'));
  a.$('btnProximo').click();
  if (quando) a.escolherOutroDia(quando);
  if (nomeForma) forma(a, nomeForma);
  a.d.querySelector(`#categorias .categoria[data-cat="${cat}"]`).click();
}
const vezes = (a, n) => a.janela().querySelector(`.parcela-opcao[data-vezes="${n}"]`).click();

teste('sem conta de compras: não aparece "Pagou como?" e continua com 2 toques', comApp({ agora: '2026-12-10', storage: st([luz]) }, a => {
  a.digitar('10'); a.$('btnProximo').click();
  assert.strictEqual(a.$('formas').hidden, true);
  a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  assert.strictEqual(a.janelas().length, 0);
  const g = a.gastos()[0];
  assert.strictEqual(g.valor, 1000);
  assert.strictEqual('forma' in g, false);
}));

teste('com cartão e Jorjão: "Pagou como?" aparece com "Dinheiro ou Pix" já marcado', comApp({ agora: '2026-12-10' }, a => {
  a.digitar('10'); a.$('btnProximo').click();
  assert.strictEqual(a.$('formas').hidden, false);
  assert.deepStrictEqual(formas(a), ['💵 Dinheiro ou Pix *', '💳 Cartão de crédito', '👕 Jorjão']);
  assert.match(a.texto('formas'), /Pagou como\?/);
  a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  assert.strictEqual(a.janelas().length, 0, 'dinheiro anota direto');
  assert.strictEqual('forma' in a.gastos()[0], false);
}));

teste('no cartão pergunta "Em quantas vezes?" (À vista a 12x, com o valor de cada)', comApp({ agora: '2026-12-10', storage: st([cartao, jorjao]) }, a => {
  ate(a, '120', 'roupas', 'Cartão');
  assert.match(a.janela().textContent, /Em quantas vezes\?/);
  assert.match(a.janela().textContent, /R\$ 120,00 em Roupas · 💳 Cartão de crédito/);
  const ops = [...a.janela().querySelectorAll('.parcela-opcao')].map(b => b.textContent);
  assert.strictEqual(ops.length, 12);
  assert.strictEqual(ops[0], 'À vistaR$ 120,00');
  assert.strictEqual(ops[2], '3xR$ 40,00');
  assert.strictEqual(ops[11], '12xR$ 10,00');
  assert.strictEqual(a.gastos().length, 0, 'ainda não anotou');
}));

teste('À vista no cartão: um gasto com forma, sem parcelas', comApp({ agora: '2026-12-10', storage: st([cartao, jorjao]) }, a => {
  ate(a, '50', 'beleza', 'Jorjão'); vezes(a, 1);
  const gs = a.gastos();
  assert.strictEqual(gs.length, 1);
  assert.deepStrictEqual([gs[0].valor, gs[0].cat, gs[0].forma, gs[0].data, gs[0].grupo], [5000, 'beleza', 'k2', '2026-12-10', undefined]);
  assert.match(a.aviso(), /Anotado: R\$ 50,00 em Beleza\n👕 Jorjão$/);
  assert.strictEqual(a.texto('topoValor'), 'R$ 50,00');
}));

teste('3x de R$ 100,00 em 31/01: uma parcela por mês, dia 31 vira 28/02, centavos na 1ª', comApp({ agora: '2027-01-31', storage: st([cartao]) }, a => {
  ate(a, '100', 'casa', 'Cartão'); vezes(a, 3);
  const gs = a.gastos();
  assert.deepStrictEqual(gs.map(g => [g.valor, g.data, g.parcela, g.parcelas, g.forma]),
    [[3334, '2027-01-31', 1, 3, 'k1'], [3333, '2027-02-28', 2, 3, 'k1'], [3333, '2027-03-31', 3, 3, 'k1']]);
  assert.ok(gs[0].grupo && gs.every(g => g.grupo === gs[0].grupo), 'mesmo grupo');
  assert.strictEqual(new Set(gs.map(g => g.id)).size, 3, 'ids diferentes');
  assert.strictEqual(gs.reduce((s, g) => s + g.valor, 0), 10000);
  assert.match(a.aviso(), /R\$ 100,00 em Casa\n💳 Cartão de crédito em 3x de R\$ 33,33 · (este mês|em \w+) entra R\$ 33,34/);
  assert.strictEqual(a.texto('topoValor'), 'R$ 33,34', 'o mês só conta a parcela dele');
}));

teste('parcelado em "outro dia": começa no mês da compra', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  ate(a, '90', 'casa', 'Cartão', '2026-11-15'); vezes(a, 3);
  assert.deepStrictEqual(a.gastos().map(g => g.data), ['2026-11-15', '2026-12-15', '2027-01-15']);
  // R-10: a parcela de 15/12 só conta no topo quando o dia 15 chegar
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00');
}));

teste('Desfazer tira a compra e todas as parcelas', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  ate(a, '300', 'casa', 'Cartão'); vezes(a, 6);
  assert.strictEqual(a.gastos().length, 6);
  a.desfazer();
  assert.strictEqual(a.gastos().length, 0);
  assert.match(a.aviso(), /tirei a compra e as parcelas/);
}));

/* T-26: parcela de pelo menos R$ 5,00 */
const opcoes = a => [...a.janela().querySelectorAll('.parcela-opcao')].map(b => +b.getAttribute('data-vezes'));
teste('T-26: só mostra as vezes com parcela de R$ 5,00 ou mais', async () => {
  for (const [valor, esperado] of [['30', [1, 2, 3, 4, 5, 6]], ['10', [1, 2]], ['150', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]]]) {
    await comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
      ate(a, valor, 'casa', 'Cartão');
      assert.deepStrictEqual(opcoes(a), esperado, 'R$ ' + valor);
      a.clicarJanela('Cancelar');
      assert.strictEqual(a.gastos().length, 0);
    })();
  }
});

teste('T-26: abaixo de R$ 10,00 no cartão anota à vista sem perguntar as vezes', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  ate(a, '9,99', 'casa', 'Cartão');
  assert.strictEqual(a.janelas().length, 0, 'sem "Em quantas vezes?"');
  const g = a.gastos();
  assert.strictEqual(g.length, 1);
  assert.strictEqual(g[0].valor, 999);
  assert.strictEqual(g[0].forma, 'k1');
  assert.strictEqual('parcelas' in g[0], false);
  assert.match(a.aviso(), /Anotado: R\$ 9,99 em .*\n💳 Cartão de crédito$/);
}));

teste('Cancelar no "Em quantas vezes?" não anota nada', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  ate(a, '30', 'casa', 'Cartão');
  a.clicarJanela('Cancelar');
  assert.strictEqual(a.gastos().length, 0);
  assert.ok(a.$('telaTipo').classList.contains('ativa'), 'continua no passo do tipo');
}));

teste('R-08: depois de anotar no cartão, o próximo gasto volta para "Dinheiro ou Pix" (também depois de fechar e abrir)', comApp({ agora: '2026-12-10', storage: st([cartao, jorjao], [], { 'meusGastos.ajustes': { ultimaForma: 'k2' } }) }, a => {
  a.digitar('5'); a.$('btnProximo').click();
  assert.deepStrictEqual(formas(a), ['💵 Dinheiro ou Pix *', '💳 Cartão de crédito', '👕 Jorjão'], 'a escolha antiga guardada não vale mais');
  a.$('btnVoltar').click(); a.digitar('<');
  ate(a, '30', 'casa', 'Jorjão'); vezes(a, 1);
  a.digitar('5'); a.$('btnProximo').click();
  assert.deepStrictEqual(formas(a), ['💵 Dinheiro ou Pix *', '💳 Cartão de crédito', '👕 Jorjão']);
  a.d.querySelector('#categorias .categoria[data-cat="lanche"]').click();
  assert.strictEqual(a.janelas().length, 0, 'R$ 5 em dinheiro não pergunta as vezes');
  assert.strictEqual(a.gastos().filter(g => !g.forma).length, 1);
  assert.strictEqual(a.ler('meusGastos.ajustes').ultimaForma, undefined);
  const b = a.recarregar();
  try {
    b.digitar('5'); b.$('btnProximo').click();
    assert.deepStrictEqual(formas(b), ['💵 Dinheiro ou Pix *', '💳 Cartão de crédito', '👕 Jorjão']);
  } finally { b.fechar(); }
}));

teste('conta de compras apagada: volta para "Dinheiro ou Pix" e some do "Pagou como?"', comApp({ agora: '2026-12-10', storage: st([cartao, luz], [], { 'meusGastos.ajustes': { ultimaForma: 'k1' } }) }, a => {
  a.aba('contas');
  [...a.d.querySelectorAll('.conta')].find(c => /Cartão/.test(c.textContent)).querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta'); a.clicarJanela('Sim, apagar');
  a.aba('anotar'); a.digitar('5'); a.$('btnProximo').click();
  assert.strictEqual(a.$('formas').hidden, true);
  a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  assert.strictEqual('forma' in a.gastos()[0], false);
}));

teste('"Novo tipo" com cartão escolhido também pergunta as vezes', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  ate(a, '40', '__novo', 'Cartão');
  a.janela().querySelector('.campo-texto').value = 'Igreja';
  a.clicarJanela('Salvar');
  assert.match(a.janela().textContent, /Em quantas vezes\?/);
  vezes(a, 2);
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [2000, 2000]);
}));

teste('Meu mês, dia a dia: mostra a forma e a parcela', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  ate(a, '90', 'casa', 'Cartão'); vezes(a, 3);
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  assert.match(a.texto('visaoDias'), /Casa · 💳 Cartão de crédito · parcela 1 de 3/);
  assert.strictEqual(a.texto('mesTotal'), 'R$ 30,00');
}));

/* ---------- Mudar e apagar parcela ---------- */
function compra3x(extra) {
  return st([cartao], [
    gasto(3334, 'casa', '2026-11-10', Object.assign({ forma: 'k1', grupo: 'gg', parcela: 1, parcelas: 3 }, extra)),
    gasto(3333, 'casa', '2026-12-10', { forma: 'k1', grupo: 'gg', parcela: 2, parcelas: 3 }),
    gasto(3333, 'casa', '2027-01-10', { forma: 'k1', grupo: 'gg', parcela: 3, parcelas: 3 })]);
}
function editarItem(a, texto) {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  const it = [...a.d.querySelectorAll('#visaoDias .item')].find(x => x.textContent.includes(texto));
  if (!it) throw new Error('item não aparece: ' + texto + ' em ' + a.texto('visaoDias'));
  return it;
}

teste('mudar o valor de uma parcela pergunta "Só esta" / "Esta e as próximas" / "Cancelar"', comApp({ agora: '2026-12-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 2 de 3').querySelector('.item-toque').click();
  assert.match(a.janela().textContent, /Parcela 2 de 3 · 💳 Cartão de crédito/);
  a.janela().querySelector('.campo-valor').click();
  a.digitar('<<<<<<40'); a.clicarJanela('Usar este valor');
  a.clicarJanela('Salvar');
  assert.match(a.janela().textContent, /Mudar só esta parcela ou todas as que faltam\?/);
  assert.ok(a.botaoJanela('Só esta parcela') && a.botaoJanela('Esta e as próximas (2 parcelas, R$ 66,66)') && a.botaoJanela('Cancelar'));
  a.clicarJanela('Esta e as próximas');
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [3334, 4000, 4000]);
  assert.match(a.aviso(), /2 parcelas mudadas/);
  a.desfazer();
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [3334, 3333, 3333]);
}));

teste('mudar o tipo só desta parcela', comApp({ agora: '2026-12-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 2 de 3').querySelector('.item-toque').click();
  a.janela().querySelector('.categoria[data-cat="roupas"]').click();
  a.clicarJanela('Salvar'); a.clicarJanela('Só esta parcela');
  assert.deepStrictEqual(a.gastos().map(g => g.cat), ['casa', 'roupas', 'casa']);
}));

teste('Cancelar na pergunta da parcela não muda nada', comApp({ agora: '2026-12-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 2 de 3').querySelector('.item-toque').click();
  a.janela().querySelector('.categoria[data-cat="roupas"]').click();
  a.clicarJanela('Salvar'); a.clicarJanela('Cancelar');
  assert.deepStrictEqual(a.gastos().map(g => g.cat), ['casa', 'casa', 'casa']);
  assert.strictEqual(a.janelas().length, 0);
}));

teste('mudar só o dia de uma parcela não pergunta (o dia é só desta)', comApp({ agora: '2026-12-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 2 de 3').querySelector('.item-toque').click();
  const campo = a.janela().querySelector('input[type="date"]');
  campo.value = '2026-12-12'; campo.dispatchEvent(new a.w.Event('change'));
  a.clicarJanela('Salvar');
  assert.strictEqual(a.janelas().length, 0);
  assert.deepStrictEqual(a.gastos().map(g => g.data), ['2026-11-10', '2026-12-12', '2027-01-10']);
}));

teste('trocar a forma no "Mudar este gasto" (cartão → dinheiro)', comApp({ agora: '2026-12-15', storage: st([cartao], [gasto(5000, 'casa', '2026-12-02', { forma: 'k1' })]) }, a => {
  editarItem(a, 'R$ 50,00').querySelector('.item-toque').click();
  assert.match(a.janela().textContent, /Pagou como\?/);
  [...a.janela().querySelectorAll('.forma')].find(b => /Dinheiro/.test(b.textContent)).click();
  a.clicarJanela('Salvar');
  assert.strictEqual('forma' in a.gastos()[0], false);
}));

teste('apagar parcela: "Esta e as próximas" apaga desta em diante; Desfazer volta', comApp({ agora: '2026-12-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 2 de 3').querySelector('.item-apagar').click();
  assert.match(a.janela().textContent, /Apagar R\$ 33,33 de Casa\?/);
  a.clicarJanela('Esta e as próximas');
  assert.deepStrictEqual(a.gastos().map(g => g.parcela), [1]);
  assert.match(a.aviso(), /2 parcelas apagadas/);
  a.desfazer();
  assert.deepStrictEqual(a.gastos().map(g => g.parcela).sort(), [1, 2, 3]);
}));

teste('apagar parcela: "Só esta parcela"', comApp({ agora: '2026-12-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 2 de 3').querySelector('.item-apagar').click();
  a.clicarJanela('Só esta parcela');
  assert.deepStrictEqual(a.gastos().map(g => g.parcela), [1, 3]);
}));

teste('a última parcela apaga com a pergunta de sempre', comApp({ agora: '2027-01-15', storage: compra3x() }, a => {
  editarItem(a, 'parcela 3 de 3').querySelector('.item-apagar').click();
  a.clicarJanela('Sim, apagar');
  assert.deepStrictEqual(a.gastos().map(g => g.parcela), [1, 2]);
}));
