const assert = require('assert');
const { teste, pendente } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const st = gastos => ({ 'meusGastos.v1': gastos, 'meusGastos.contas': [] });

/* ---------- Comparação com o mês passado ---------- */
teste('comparação no mês atual: só conta o mês passado até o mesmo dia', comApp({ agora: '2026-12-10', storage: st([
  gasto(30000, 'roupas', '2026-11-03'), gasto(20000, 'farmacia', '2026-11-28'), gasto(10000, 'roupas', '2026-12-05')]) }, a => {
  a.aba('mes');
  const t = a.texto('mesComparacao');
  assert.match(t, /R\$ 200,00 a menos que em novembro/, t);
  assert.match(t, /Até o dia 10 de novembro: R\$ 300,00\. Novembro inteiro: R\$ 500,00\./, t);
  assert.ok(a.$('mesComparacao').querySelector('.comparacao-linha.menos'));
}));

teste('comparação: gastou mais que no mês passado', comApp({ agora: '2026-12-10', storage: st([
  gasto(1000, 'roupas', '2026-11-03'), gasto(5000, 'roupas', '2026-12-05')]) }, a => {
  a.aba('mes');
  assert.match(a.texto('mesComparacao'), /R\$ 40,00 a mais que em novembro/);
  assert.ok(a.$('mesComparacao').querySelector('.comparacao-linha.mais'));
}));

teste('comparação: igual ao mês passado', comApp({ agora: '2026-12-10', storage: st([
  gasto(1000, 'roupas', '2026-11-03'), gasto(1000, 'casa', '2026-12-05')]) }, a => {
  a.aba('mes');
  assert.match(a.texto('mesComparacao'), /Igual ao mês passado/);
}));

teste('comparação de um mês já fechado usa o mês anterior inteiro', comApp({ agora: '2026-12-10', storage: st([
  gasto(30000, 'roupas', '2026-10-25'), gasto(10000, 'roupas', '2026-11-05')]) }, a => {
  a.aba('mes'); a.$('mesAnterior').click();
  assert.strictEqual(a.texto('mesNome'), 'Novembro de 2026');
  assert.match(a.texto('mesComparacao'), /R\$ 200,00 a menos que em outubro/);
  assert.match(a.texto('mesComparacao'), /Em outubro inteiro: R\$ 300,00/);
}));

teste('virada de ano: janeiro compara com dezembro do ano anterior', comApp({ agora: '2027-01-15', storage: st([
  gasto(40000, 'presentes', '2026-12-10'), gasto(9000, 'presentes', '2026-12-24'), gasto(5000, 'casa', '2027-01-02')]) }, a => {
  a.aba('mes');
  assert.strictEqual(a.texto('mesNome'), 'Janeiro de 2027');
  const t = a.texto('mesComparacao');
  assert.match(t, /R\$ 350,00 a menos que em dezembro/, t);
  assert.match(t, /Até o dia 15 de dezembro: R\$ 400,00\. Dezembro inteiro: R\$ 490,00\./, t);
  assert.match(a.texto('visaoResumo'), /^(?!.*Mês passado)/s, 'tipo casa não existia em dezembro');
}));

teste('virada de ano: janeiro visto mais tarde compara com dezembro inteiro do ano anterior', comApp({ agora: '2027-03-05', storage: st([
  gasto(40000, 'presentes', '2026-12-10'), gasto(10000, 'presentes', '2027-01-02')]) }, a => {
  a.aba('mes'); a.$('mesAnterior').click(); a.$('mesAnterior').click();
  assert.strictEqual(a.texto('mesNome'), 'Janeiro de 2027');
  assert.match(a.texto('mesComparacao'), /R\$ 300,00 a menos que em dezembro/);
  assert.match(a.texto('visaoResumo'), /Mês passado: R\$ 400,00 · ▼ R\$ 300,00 a menos/);
}));

teste('dezembro compara com novembro do mesmo ano (não pega dezembro do ano anterior)', comApp({ agora: '2026-12-31', storage: st([
  gasto(99900, 'casa', '2025-12-10'), gasto(1000, 'casa', '2026-11-10'), gasto(2000, 'casa', '2026-12-10')]) }, a => {
  a.aba('mes');
  assert.match(a.texto('mesComparacao'), /R\$ 10,00 a mais que em novembro/);
}));

pendente('no dia 31, a frase da comparação não fala de um dia que não existe ("31 de novembro")',
  'BUG baixo (QA-06): desenharMes() usa o dia de hoje sem limitar aos dias do mês anterior (app.js ~linha 501-503)',
  comApp({ agora: '2026-12-31', storage: st([gasto(1000, 'casa', '2026-11-10'), gasto(2000, 'casa', '2026-12-10')]) }, a => {
    a.aba('mes');
    assert.doesNotMatch(a.texto('mesComparacao'), /31 de novembro/);
  }));

pendente('em 30 de março, a frase não fala em "30 de fevereiro"',
  'BUG baixo (QA-06): mesmo caso do dia 31 (fevereiro tem 28/29 dias)',
  comApp({ agora: '2027-03-30', storage: st([gasto(1000, 'casa', '2027-02-10'), gasto(2000, 'casa', '2027-03-10')]) }, a => {
    a.aba('mes');
    assert.doesNotMatch(a.texto('mesComparacao'), /(29|30|31) de fevereiro/);
  }));

teste('sem nada no mês passado: só diz quantos gastos tem', comApp({ agora: '2026-12-10', storage: st([gasto(1000, 'casa', '2026-12-02')]) }, a => {
  a.aba('mes');
  assert.match(a.texto('mesComparacao'), /1 gasto anotado\. No mês que vem dá pra comparar\./);
}));

teste('navegar pelos meses: não deixa ir para o futuro; volta de janeiro para dezembro do ano anterior', comApp({ agora: '2027-01-15', storage: st([]) }, a => {
  a.aba('mes');
  assert.strictEqual(a.$('mesSeguinte').disabled, true);
  a.$('mesAnterior').click();
  assert.strictEqual(a.texto('mesNome'), 'Dezembro de 2026');
  assert.strictEqual(a.$('mesSeguinte').disabled, false);
  a.$('mesSeguinte').click();
  assert.strictEqual(a.texto('mesNome'), 'Janeiro de 2027');
  assert.match(a.texto('visaoResumo'), /Nada anotado ainda este mês/);
}));

/* ---------- Por tipo ---------- */
teste('Por tipo: soma por tipo, do maior para o menor, com comparação por tipo', comApp({ agora: '2026-12-20', storage: st([
  gasto(1000, 'lanche', '2026-12-01'), gasto(3000, 'roupas', '2026-12-02'), gasto(500, 'lanche', '2026-12-03'), gasto(2000, 'roupas', '2026-11-03')]) }, a => {
  a.aba('mes');
  const linhas = [...a.d.querySelectorAll('#visaoResumo .tipo-linha')];
  assert.deepStrictEqual(linhas.map(l => l.querySelector('.nome').textContent), ['Roupas', 'Lanche']);
  assert.deepStrictEqual(linhas.map(l => l.querySelector('.valor').textContent), ['R$ 30,00', 'R$ 15,00']);
  assert.match(linhas[0].textContent, /Mês passado: R\$ 20,00 · ▲ R\$ 10,00 a mais/);
  assert.strictEqual(a.texto('mesTotal'), 'R$ 45,00');
}));

/* ---------- Dia a dia ---------- */
teste('Dia a dia: dias do mais novo ao mais velho, total por dia e média pelos dias até hoje', comApp({ agora: '2026-12-10', storage: st([
  gasto(1000, 'lanche', '2026-12-01'), gasto(2000, 'roupas', '2026-12-10'), gasto(500, 'casa', '2026-12-10'), gasto(1500, 'casa', '2026-12-09')]) }, a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  assert.strictEqual(a.$('visaoDias').hidden, false);
  assert.strictEqual(a.$('visaoResumo').hidden, true);
  const dias = [...a.d.querySelectorAll('#visaoDias .dia-cabeca')].map(x => x.textContent);
  assert.deepStrictEqual(dias, ['HojeR$ 25,00', 'OntemR$ 15,00', 'Terça-feira, 1 de dezembroR$ 10,00']);
  // total 50,00 / 10 dias = 5,00
  assert.match(a.texto('visaoDias'), /Média de R\$ 5,00 por dia/);
  assert.strictEqual(a.d.querySelectorAll('#visaoDias .item').length, 4);
}));

teste('Dia a dia de mês fechado: média pelos dias do mês (30 em novembro)', comApp({ agora: '2026-12-10', storage: st([gasto(3000, 'casa', '2026-11-05')]) }, a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.$('mesAnterior').click();
  assert.match(a.texto('visaoDias'), /Média de R\$ 1,00 por dia/);
}));

teste('Dia a dia de fevereiro: média por 28 dias', comApp({ agora: '2027-03-10', storage: st([gasto(2800, 'casa', '2027-02-05')]) }, a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.$('mesAnterior').click();
  assert.match(a.texto('visaoDias'), /Média de R\$ 1,00 por dia/);
}));

teste('média arredonda centavos (R$ 10,00 em 3 dias = R$ 3,33)', comApp({ agora: '2026-12-03', storage: st([gasto(1000, 'casa', '2026-12-01')]) }, a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  assert.match(a.texto('visaoDias'), /Média de R\$ 3,33 por dia/);
}));

/* ---------- Editar e apagar ---------- */
const base = () => ({ agora: '2026-12-10', storage: st([gasto(8500, 'roupas', '2026-12-08'), gasto(2000, 'beleza', '2026-12-09')]) });
function abrirEditar(a, texto) {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  const item = [...a.d.querySelectorAll('#visaoDias .item')].find(i => i.textContent.includes(texto));
  item.querySelector('.item-toque').click();
}

teste('editar gasto: muda valor, tipo e dia', comApp(base(), a => {
  abrirEditar(a, 'R$ 85,00');
  assert.match(a.janela().textContent, /Mudar este gasto/);
  assert.ok(a.janela().querySelector('.categoria[data-cat="roupas"]').classList.contains('escolhida'));
  a.janela().querySelector('.campo-valor').click();
  assert.strictEqual(a.visor(), '85');
  a.digitar('<<50'); a.clicarJanela('Usar este valor');
  a.janela().querySelector('.categoria[data-cat="lanche"]').click();
  const dia = a.janela().querySelector('input[type=date]');
  dia.value = '2026-12-01'; dia.dispatchEvent(new a.w.Event('change'));
  a.clicarJanela('Salvar');
  const g = a.gastos().find(x => x.valor === 5000);
  assert.ok(g, 'valor mudou');
  assert.strictEqual(g.cat, 'lanche');
  assert.strictEqual(g.data, '2026-12-01');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 70,00');
  assert.match(a.aviso(), /Gasto mudado/);
}));

teste('editar gasto: Desfazer volta como era', comApp(base(), a => {
  abrirEditar(a, 'R$ 85,00');
  a.janela().querySelector('.categoria[data-cat="casa"]').click();
  a.clicarJanela('Salvar');
  a.desfazer();
  assert.strictEqual(a.gastos().find(x => x.valor === 8500).cat, 'roupas');
}));

teste('editar gasto: Cancelar não muda nada', comApp(base(), a => {
  abrirEditar(a, 'R$ 85,00');
  a.janela().querySelector('.categoria[data-cat="casa"]').click();
  a.clicarJanela('Cancelar');
  assert.strictEqual(a.gastos().find(x => x.valor === 8500).cat, 'roupas');
  assert.strictEqual(a.janela(), null);
}));

teste('editar gasto: dia no futuro vira hoje', comApp(base(), a => {
  abrirEditar(a, 'R$ 85,00');
  const dia = a.janela().querySelector('input[type=date]');
  dia.value = '2027-05-01'; dia.dispatchEvent(new a.w.Event('change'));
  a.clicarJanela('Salvar');
  assert.strictEqual(a.gastos().find(x => x.valor === 8500).data, '2026-12-10');
}));

teste('editar gasto de um tipo já tirado mostra o tipo antigo na lista', comApp({ agora: '2026-12-10', storage: Object.assign(st([gasto(1000, 'velho', '2026-12-02')]), {
  'meusGastos.categorias': [{ id: 'velho', nome: 'Padaria', emoji: '🥖', cor: '#D4A056', oculta: true }, { id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }] }) }, a => {
  abrirEditar(a, 'R$ 10,00');
  const b = a.janela().querySelector('.categoria[data-cat="velho"]');
  assert.ok(b && b.classList.contains('escolhida'));
}));

teste('apagar pelo lixinho pede confirmação e apaga; Desfazer devolve', comApp(base(), a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-apagar').click();
  assert.match(a.janela().textContent, /Apagar R\$ 20,00 de Beleza\?/);
  a.clicarJanela('Sim, apagar');
  assert.strictEqual(a.gastos().length, 1);
  assert.strictEqual(a.texto('mesTotal'), 'R$ 85,00');
  a.desfazer();
  assert.strictEqual(a.gastos().length, 2);
  assert.strictEqual(a.texto('mesTotal'), 'R$ 105,00');
}));

teste('apagar: "Não" mantém o gasto', comApp(base(), a => {
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-apagar').click();
  a.clicarJanela('Não');
  assert.strictEqual(a.gastos().length, 2);
}));

teste('apagar pela janela de editar', comApp(base(), a => {
  abrirEditar(a, 'R$ 85,00');
  a.clicarJanela('Apagar este gasto');
  a.clicarJanela('Sim, apagar');
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [2000]);
}));

pendente('editar um gasto e passar do limite avisa (como ao anotar)',
  'BUG baixo (QA-07): editarGasto() não chama avisoDeLimite(); o topo muda de cor mas não há aviso',
  comApp({ agora: '2026-12-10', storage: Object.assign(st([gasto(1000, 'casa', '2026-12-02')]), { 'meusGastos.ajustes': { limite: 10000 } }) }, a => {
    abrirEditar(a, 'R$ 10,00');
    a.janela().querySelector('.campo-valor').click();
    a.digitar('0'); a.clicarJanela('Usar este valor');
    a.clicarJanela('Salvar');
    assert.match(a.aviso(), /limite/);
  }));
