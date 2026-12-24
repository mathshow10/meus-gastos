/* Correções do 5º teste como usuária (docs/revisao/teste-usuaria-5.md): X-01 a X-22.
   O que depende de tamanho de tela (X-01 no Chromium, X-09) está em tests/e2e-celular.mjs. */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { let a = abrir(op); const troca = b => { a = b; }; try { await fn(a, troca); } finally { a.fechar(); } }; }
const cartao = (dia) => ({ id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia, tipo: 'compras', criada: '2026-11-01' });
const jorjao = () => ({ id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras', criada: '2026-11-01' });
const fixa = (id, nome, dia, valor, extra) => Object.assign({ id, nome, emoji: '🧾', valor: valor || 0, dia, tipo: 'fixa', criada: '2026-11-01' }, extra || {});
const st = (contas, gastos, extra) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [], 'meusGastos.ajustes': { inicio: '2026-11-01' } }, extra || {});
const pag = (contaId, mesConta, valor, data) => ({ id: 'p' + contaId + mesConta + valor, contaId, mesConta, valor, data });
const faixa = a => a.$('faixaContas').hidden ? '' : a.texto('faixaContas');
const selo = a => a.$('seloContas').hidden ? '' : a.texto('seloContas');
function linhas(a) { return [...a.d.querySelectorAll('#contasLista .conta')]; }
function linha(a, id, mes) { return a.d.querySelector(`#contasLista .conta[data-conta="${id}"][data-mes="${mes}"]`); }
function botaoDe(l, texto) {
  const acoes = l && l.nextElementSibling && l.nextElementSibling.classList.contains('conta-acoes') ? l.nextElementSibling : null;
  return acoes && [...acoes.querySelectorAll('button')].find(b => b.textContent.replace(/\u00a0/g, ' ').includes(texto));
}

/* ---------- X-01: janela aberta logo depois do aviso ---------- */
teste('X-01: pagar uma conta e logo abrir o "Já paguei" de outra: o aviso fica atrás da janela (sem espremer); fechando, volta com o Desfazer', comApp({ agora: '2027-01-12', storage: st([fixa('luz', 'Luz', 10, 15000), fixa('net', 'Internet', 15, 9990)]) }, a => {
  a.aba('contas');
  botaoDe(linha(a, 'luz', '2027-01'), 'Já paguei').click();
  a.clicarJanela('Já paguei');
  assert.ok(a.avisoVisivel(), 'aviso do pagamento');
  const html = a.d.documentElement, aviso = a.$('aviso');
  assert.ok(html.classList.contains('com-aviso'));
  assert.ok(!aviso.classList.contains('aviso-atras'));
  botaoDe(linha(a, 'net', '2027-01'), 'Já paguei').click();
  assert.ok(a.janela(), 'a janela da Internet abriu');
  assert.ok(aviso.classList.contains('aviso-atras'), 'o aviso vai para trás da janela');
  assert.ok(html.classList.contains('aviso-atras'), 'a janela não reserva o espaço do aviso (estilo.css)');
  // o CSS que reservava o espaço só vale sem o aviso atrás
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'estilo.css'), 'utf8');
  assert.match(css, /html\.com-aviso:not\(\.aviso-atras\) \.janela-fundo \{ padding-bottom/);
  assert.match(css, /\.aviso\.aviso-atras \{ z-index: 29;/);
  a.clicarJanela('Cancelar');
  assert.ok(!aviso.classList.contains('aviso-atras'), 'fechou a janela: o aviso volta para a frente');
  assert.ok(a.avisoVisivel());
  a.desfazer();
  assert.strictEqual(a.gastos().length, 0, 'o Desfazer ainda funciona');
}));

teste('X-01: aviso dado com a janela aberta fica na frente dela', comApp({ agora: '2027-01-12', storage: st([fixa('luz', 'Luz', 10, 15000)]) }, a => {
  a.aba('contas');
  botaoDe(linha(a, 'luz', '2027-01'), 'Já paguei').click();
  a.d.defaultView.MG.aviso.avisar('Teste com a janela aberta');
  assert.ok(!a.$('aviso').classList.contains('aviso-atras'));
  a.clicarJanela('Cancelar');
}));

/* ---------- X-02: dívida não some sozinha ---------- */
const jorjaoDezembro = () => st([jorjao(), fixa('agua', 'Água', 10, 8000, { criada: '2026-11-20' })], [gasto(10000, 'roupas', '2026-12-01', { forma: 'jorjao', fatura: '2026-12' })]);

teste('X-02: Jorjão de dezembro (R$ 100) nunca pago continua em "Ficou sem pagar", na faixa, no resumo e em "Quanto ainda devo" em abril e em maio', comApp({ agora: '2027-01-20', storage: jorjaoDezembro() }, (a0, troca) => {
  let a = a0;
  for (const quando of ['2027-03-15', '2027-04-15', '2027-05-15']) {
    a = a.recarregar({ agora: quando }); troca(a);
    a.aba('contas');
    const l = linha(a, 'jorjao', '2026-12');
    assert.ok(l, quando + ': Jorjão de dezembro aparece');
    assert.match(l.textContent, /Falta pagar: R\$ 100,00/);
    assert.match(a.texto('contasDevo'), /Jorjão/);
    assert.match(a.texto('contasDevo'), /R\$ 100,00/);
    assert.match(a.texto('contasDevo'), /Atrasada desde dezembro/);
  }
  // a Água (com valor) também não perde meses: de dezembro a maio, 6 meses
  const devo = a.d.querySelectorAll('#contasDevo .devo-linha');
  assert.ok([...devo].some(x => /Água/.test(x.textContent) && /R\$ 480,00/.test(x.textContent)), a.texto('contasDevo'));
  assert.match(a.texto('contasDevo'), /Atrasada desde dezembro de 2026 \(6 meses\)/);
}));

teste('X-02: 5 meses sem pagar o Jorjão: um cartão só ("5 meses sem pagar", total) com "Ver os 5 meses"; abrindo, cada mês com o seu "Já paguei"', comApp({ agora: '2027-06-10', storage: st([jorjao()],
  ['2027-01-05', '2027-02-05', '2027-03-05', '2027-04-05', '2027-05-05'].map(d => gasto(4000, 'roupas', d, { forma: 'jorjao', fatura: d.slice(0, 7) }))) }, a => {
  a.aba('contas');
  const grupo = a.d.querySelector('#contasLista .conta-grupo[data-grupo="jorjao"]');
  assert.ok(grupo, 'cartão do grupo');
  assert.match(grupo.textContent, /Jorjão: 5 meses sem pagar/);
  assert.match(grupo.textContent, /Falta pagar: R\$ 200,00/);
  assert.match(grupo.textContent, /Desde janeiro/);
  assert.strictEqual(a.d.querySelectorAll('#contasLista .conta.anterior[data-mes]').length, 0, 'fechado: os meses não aparecem um por um');
  const ver = botaoDe(grupo, 'Ver os 5 meses');
  assert.strictEqual(ver.getAttribute('aria-expanded'), 'false');
  ver.click();
  assert.strictEqual(a.d.querySelectorAll('#contasLista .conta.anterior[data-mes]').length, 5);
  assert.ok(botaoDe(linha(a, 'jorjao', '2027-01'), 'Já paguei o de janeiro'));
  assert.strictEqual(botaoDe(a.d.querySelector('#contasLista .conta-grupo'), 'Esconder').getAttribute('aria-expanded'), 'true');
  // faixa, número vermelho e resumo dizem o mesmo número
  assert.strictEqual(faixa(a), '🧾 5 contas atrasadas ›');
  assert.strictEqual(selo(a), '5');
  assert.match(a.texto('contasResumo'), /5 contas: 5 atrasadas$/);
  // pagar o de janeiro: sobram 4 meses (ainda agrupados) e o total cai
  botaoDe(linha(a, 'jorjao', '2027-01'), 'Já paguei').click();
  a.clicarJanela('Já paguei');
  assert.match(a.d.querySelector('#contasLista .conta-grupo').textContent, /4 meses sem pagar.*R\$ 160,00/);
  // pagando o mais novo com o total de tudo: os de antes são pagos primeiro (W-01)
  a.texto('contasLista');
  const maio = linha(a, 'jorjao', '2027-05');
  botaoDe(maio, 'Já paguei').click();
  a.digitar('160');
  a.clicarJanela('Já paguei');
  a.clicarJanela('Sim, paguei os 4');
  assert.strictEqual(a.d.querySelector('#contasLista .conta-grupo'), null);
  assert.strictEqual(faixa(a), '');
  assert.strictEqual(a.$('contasDevo').hidden, true);
}));

teste('X-02: conta fixa sem valor (só lembrete) continua olhando só 3 meses para trás', comApp({ agora: '2027-06-20', storage: st([fixa('luz', 'Luz', 10, 0, { criada: '2026-11-01' })]) }, a => {
  a.aba('contas');
  const meses = [...a.d.querySelectorAll('#contasLista .conta.anterior[data-mes], #contasLista .conta-grupo')];
  assert.strictEqual(a.d.querySelector('#contasLista .conta-grupo').textContent.includes('3 meses sem pagar'), true, meses.map(x => x.textContent).join(' | '));
}));

/* ---------- X-04, X-05, X-06, X-10, X-13 ---------- */
teste('X-04/X-05: "Já pagou … falta o resto" (nunca "já pagou … ainda não foi paga"); o "Já pagou" do mês não soma o pagamento de um mês passado', comApp({ agora: '2027-02-03',
  storage: st([jorjao()], [gasto(13990, 'roupas', '2027-01-20', { forma: 'jorjao', fatura: '2027-01' })], { 'meusGastos.pagamentos': [pag('jorjao', '2027-01', 10000, '2027-01-27')] }) }, a => {
  a.aba('contas');
  const l = linha(a, 'jorjao', '2027-01');
  assert.match(l.textContent, /Falta pagar: R\$ 39,90/);
  assert.match(l.querySelector('.conta-situacao').textContent, /^Já pagou R\$ 100,00 · falta o resto$/);
  assert.doesNotMatch(a.texto('contasLista'), /ainda não foi paga/);
  assert.doesNotMatch(a.texto('contasLista') + a.texto('contasResumo'), /já pagou R\$ 100,00\./i, 'nada pago em fevereiro: sem "Já pagou" do mês');
  assert.doesNotMatch(a.texto('contasLista'), /Das contas de fevereiro/);
}));

teste('X-06/X-13: a faixa, o número vermelho e o resumo usam os mesmos números; faixa sem "Conta de"', comApp({ agora: '2027-01-12',
  storage: st([fixa('luz', 'Luz', 10, 15000, { criada: '2027-01-01' }), fixa('net', 'Internet', 15, 9990, { criada: '2027-01-01' }), jorjao()], [gasto(5000, 'roupas', '2027-01-05', { forma: 'jorjao', fatura: '2027-01' })]) }, a => {
  assert.strictEqual(faixa(a), '🧾 1 conta atrasada e 1 vence logo ›');
  assert.strictEqual(selo(a), '2');
  a.aba('contas');
  assert.strictEqual(a.texto('contasResumo'), 'Falta pagar R$ 299,903 contas: 1 atrasada e 1 vence logo');
  botaoDe(linha(a, 'luz', '2027-01'), 'Já paguei').click();
  a.clicarJanela('Já paguei');
  assert.strictEqual(faixa(a), '🧾 Internet vence em 3 dias ›');
  assert.match(a.texto('contasLista'), /Das contas de janeiro, já pagou R\$ 150,00\./);
}));

/* ---------- X-07: compra nova depois de pagar o mês ---------- */
teste('X-07: Jorjão de fevereiro pago em 10/02; compra em 20/02 em 4x vai para março (não reabre fevereiro nem vira atrasada)', comApp({ agora: '2027-02-10',
  storage: st([jorjao()], [gasto(5000, 'roupas', '2027-02-02', { forma: 'jorjao', fatura: '2027-02' })]) }, (a0, troca) => {
  let a = a0;
  a.aba('contas');
  botaoDe(linha(a, 'jorjao', '2027-02'), 'Já paguei').click();
  a.clicarJanela('Já paguei');
  a = a.recarregar({ agora: '2027-02-20' }); troca(a);
  a.aba('anotar');
  a.digitar('240', a.$('tecladoPrincipal'));
  a.$('btnProximo').click();
  [...a.d.querySelectorAll('#formas .forma')].find(b => b.textContent.includes('Jorjão')).click();
  a.d.querySelector('#categorias .categoria[data-cat="roupas"]').click();
  a.janela().querySelector('.parcela-opcao[data-vezes="4"]').click();
  assert.deepStrictEqual(a.gastos().filter(g => g.grupo).map(g => g.fatura), ['2027-03', '2027-04', '2027-05', '2027-06']);
  a.aba('contas');
  assert.strictEqual(linha(a, 'jorjao', '2027-02').className.includes('paga'), true, 'fevereiro continua pago');
  a = a.recarregar({ agora: '2027-03-05' }); troca(a);
  a.aba('contas');
  assert.doesNotMatch(a.texto('contasLista'), /Ficou sem pagar/);
  assert.doesNotMatch(a.texto('contasDevo'), /tracad|Atrasada/);
  // compra anotada depois, mas feita antes do pagamento (esquecida): fica no mês dela (R-03)
  const C = a.d.defaultView.MG.contas, D = a.d.defaultView.MG.dados;
  assert.strictEqual(C.faturaParaCompra(D, '2027-02-05', D.contas[0]), '2027-02');
}));

teste('X-07: mês com dia certo pago adiantado e compra nova depois: "Falta R$ X da compra nova"; já vencido, continua dizendo isso em "Ficou sem pagar"', comApp({ agora: '2027-02-20',
  storage: st([cartao(10)], [gasto(5000, 'casa', '2027-02-01', { forma: 'cartao', fatura: '2027-03', criado: new Date(2027, 1, 1, 12).getTime() })],
    { 'meusGastos.pagamentos': [pag('cartao', '2027-03', 5000, '2027-02-15')] }) }, (a0, troca) => {
  let a = a0;
  a.aba('anotar');
  a.digitar('30', a.$('tecladoPrincipal'));
  a.$('btnProximo').click();
  [...a.d.querySelectorAll('#formas .forma')].find(b => b.textContent.includes('Cartão')).click();
  a.d.querySelector('#categorias .categoria[data-cat="casa"]').click();
  a.janela().querySelector('.parcela-opcao[data-vezes="1"]').click();
  assert.strictEqual(a.gastos().slice(-1)[0].fatura, '2027-03');
  a.aba('contas'); a.$('contasSeguinte').click();
  const l = linha(a, 'cartao', '2027-03');
  assert.strictEqual(l.querySelector('.conta-deve').textContent, 'Falta R$ 30,00 da compra nova');
  assert.strictEqual(l.querySelector('.conta-situacao').textContent, 'Já pagou R$ 50,00 · vence dia 10');
  assert.ok(!l.classList.contains('atrasada'));
  a = a.recarregar({ agora: '2027-04-02' }); troca(a);
  a.aba('contas');
  const v = linha(a, 'cartao', '2027-03');
  assert.strictEqual(v.querySelector('.conta-deve').textContent, 'Falta R$ 30,00 da compra nova');
  assert.strictEqual(v.querySelector('.conta-situacao').textContent, 'Já pagou R$ 50,00 · venceu dia 10/03');
}));

/* ---------- X-08: conta nova ---------- */
teste('X-08: conta cadastrada em 27/12 (vence dia 10) não tem "Já paguei o de dezembro" e fica por último', comApp({ agora: '2026-12-27', storage: st([jorjao()], [gasto(5000, 'roupas', '2026-12-26', { forma: 'jorjao', fatura: '2026-12' })]) }, (a0, troca) => {
  let a = a0;
  a.aba('contas');
  a.$('btnNovaConta').click();
  assert.match(a.janela().textContent, /^Nova conta/); // X-19
  a.janela().querySelector('.campo-texto').value = 'Luz';
  a.clicarJanela('Salvar');
  a = a.recarregar({ agora: '2026-12-31' }); troca(a);
  a.aba('contas');
  const ls = linhas(a);
  assert.strictEqual(ls[ls.length - 1].querySelector('.conta-nome').lastChild.textContent, 'Luz', 'a Luz vem por último');
  const luz = ls[ls.length - 1];
  assert.match(luz.textContent, /Primeiro vencimento: 10 de janeiro/);
  assert.ok(!botaoDe(luz, 'Já paguei'));
  assert.strictEqual(luz.querySelector('.conta-marca').getAttribute('aria-hidden'), 'true');
  luz.querySelector('.conta-meio').click();
  assert.strictEqual(a.janela(), null, 'tocar na linha não abre o pagamento');
  // Jorjão (cadastrado em novembro) visto em outubro: sem "Chegou conta? Anotar pagamento"
  a.$('contasAnterior').click(); a.$('contasAnterior').click();
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de outubro');
  const jo = linha(a, 'jorjao', '2026-10');
  assert.match(jo.textContent, /Ainda não estava cadastrada/);
  assert.ok(!botaoDe(jo, 'Chegou conta'));
}));

/* ---------- X-11, X-12 ---------- */
teste('X-11/X-12: "Atrasada desde" (feminino) no "Quanto ainda devo"; o título da janela e o aviso sem o ano do mês passado', comApp({ agora: '2027-01-08', storage: st([jorjao()], [gasto(5000, 'roupas', '2026-12-01', { forma: 'jorjao', fatura: '2026-12' })]) }, a => {
  a.aba('contas');
  assert.match(a.texto('contasDevo'), /Atrasada desde dezembro/);
  assert.doesNotMatch(a.texto('contasDevo'), /Atrasado/);
  botaoDe(linha(a, 'jorjao', '2026-12'), 'Já paguei o de dezembro').click();
  assert.match(a.janela().textContent, /^Jorjão de dezembro: quanto você pagou\?/);
  a.clicarJanela('Já paguei');
  assert.match(a.aviso(), /Pagamento anotado: Jorjão de dezembro, R\$ 50,00/);
  assert.doesNotMatch(a.aviso(), /2026/);
}));

/* ---------- X-03, X-14, X-15, X-20, X-21 ---------- */
teste('X-03/X-14: o "Como usar" ensina "Cartão ou Jorjão: digite o total no mês mais novo" e "Luz, água: cada mês no seu botão"; nomes como no app', () => {
  const ajuda = require('fs').readFileSync(require('path').join(__dirname, '..', 'ajuda.js'), 'utf8');
  assert.match(ajuda, /Cartão ou Jorjão: pagou dois meses juntos\? Digite o total no mês mais novo\. Luz, água: cada mês no seu “✔ Já paguei”\./);
  assert.doesNotMatch(ajuda, /A conta fica verde, com ✔\. Pagou dois meses juntos\?/);
  assert.match(ajuda, /💵 Dinheiro ou Pix/);
  assert.match(ajuda, /💳 Cartão de crédito/);
});

teste('X-15: o cartão verde do Meu mês diz "Total do mês" (como a rosca e o Como usar)', comApp({ agora: '2027-01-10', storage: st([]) }, a => {
  assert.match(a.d.querySelector('.cartao-total').textContent, /Total do mês/);
}));

teste('X-20: o leitor de tela não fala ".." ("Tirei os já comprados. Para voltar atrás…")', async () => {
  const a = abrir({ agora: '2027-01-10', completo: true, storage: { 'meusGastos.lista': [{ id: 'l1', texto: 'Perfume', feito: true }] } });
  try {
    await new Promise(r => setTimeout(r, 0)); // o acessibilidade.js começa a observar depois de abrir
    a.aba('lista');
    a.$('btnLimparLista').click();
    await new Promise(r => setTimeout(r, 200));
    const fala = a.$('falaLeitor').textContent;
    assert.match(fala, /Tirei os já comprados\. Para voltar atrás, toque em Desfazer\./, fala);
    assert.doesNotMatch(fala, /\.\./);
  } finally { a.fechar(); }
});

teste('X-21: começou a anotar em 25/12: em 20/01 não compara com "até o dia 20 de dezembro" (R$ 0,00); diz quando começou', comApp({ agora: '2027-01-20',
  storage: Object.assign(st([], [gasto(17340, 'roupas', '2026-12-26'), gasto(41657, 'casa', '2027-01-08')]), { 'meusGastos.ajustes': { inicio: '2026-12-25' } }) }, a => {
  a.aba('mes');
  const t = a.texto('mesComparacao');
  assert.doesNotMatch(t, /tinha gasto R\$ 0,00|a mais que até o dia 20/);
  assert.match(t, /Você começou a anotar no dia 25 de dezembro\. Dezembro inteiro: R\$ 173,40\./);
}));
