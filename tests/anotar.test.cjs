const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const DEZ = { agora: '2026-12-24' };

teste('anotar hoje: grava o gasto, mostra aviso e soma no topo', comApp(DEZ, a => {
  a.anotar('25,9', 'farmacia');
  const g = a.gastos();
  assert.strictEqual(g.length, 1);
  assert.deepStrictEqual([g[0].valor, g[0].cat, g[0].data], [2590, 'farmacia', '2026-12-24']);
  assert.match(a.aviso(), /^✔ Anotado: R\$ 25,90 em Farmácia$/);
  assert.ok(a.avisoVisivel());
  assert.ok(!a.$('avisoDesfazer').hidden, 'tem botão Desfazer');
  assert.strictEqual(a.texto('topoValor'), 'R$ 25,90');
}));

teste('"Hoje" vem marcado ao entrar em "Foi com o quê?"', comApp(DEZ, a => {
  a.digitar('5'); a.$('btnProximo').click();
  assert.ok(a.d.querySelector('.dia[data-dia="0"]').classList.contains('ativo'));
}));

teste('anotar ontem grava a data de ontem e o aviso diz "ontem" na linha de baixo', comApp(DEZ, a => {
  a.anotar('10', 'lanche', 'ontem');
  assert.strictEqual(a.gastos()[0].data, '2026-12-23');
  assert.match(a.aviso(), /\nontem$/);
}));

teste('outro dia: escolhe 05/12 e o botão mostra 05/12', comApp(DEZ, a => {
  a.digitar('40'); a.$('btnProximo').click();
  a.escolherOutroDia('2026-12-05');
  assert.strictEqual(a.texto('btnOutroDia'), '05/12');
  assert.ok(a.$('btnOutroDia').classList.contains('ativo'));
  a.d.querySelector('#categorias .categoria[data-cat="roupas"]').click();
  assert.strictEqual(a.gastos()[0].data, '2026-12-05');
  assert.match(a.aviso(), /\nsábado, 5 de dezembro$/);
}));

teste('outro dia no futuro vira hoje', comApp(DEZ, a => {
  a.anotar('7', 'casa', '2027-01-10');
  assert.strictEqual(a.gastos()[0].data, '2026-12-24');
}));

teste('outro dia = ontem marca o botão "Ontem"', comApp(DEZ, a => {
  a.digitar('7'); a.$('btnProximo').click();
  a.escolherOutroDia('2026-12-23');
  assert.ok(a.d.querySelector('.dia[data-dia="1"]').classList.contains('ativo'));
  assert.strictEqual(a.texto('btnOutroDia'), 'Outro dia');
}));

teste('depois de anotar em outro dia, o próximo gasto volta para "Hoje"', comApp(DEZ, a => {
  a.anotar('7', 'casa', '2026-12-01');
  a.anotar('8', 'casa');
  assert.strictEqual(a.gastos()[1].data, '2026-12-24');
}));

teste('ontem no dia 1º de janeiro cai em 31 de dezembro do ano anterior (e não soma no topo de janeiro)', comApp({ agora: '2027-01-01' }, a => {
  a.anotar('50', 'presentes', 'ontem');
  assert.strictEqual(a.gastos()[0].data, '2026-12-31');
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00');
  a.aba('mes'); a.$('mesAnterior').click();
  assert.strictEqual(a.texto('mesNome'), 'Dezembro de 2026');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 50,00');
}));

teste('Desfazer tira o gasto que acabou de anotar', comApp(DEZ, a => {
  a.anotar('15', 'transporte');
  a.desfazer();
  assert.strictEqual(a.gastos().length, 0);
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00');
  assert.match(a.aviso(), /tirei esse gasto/);
}));

teste('Desfazer só tira o último, não os outros', comApp(DEZ, a => {
  a.anotar('15', 'transporte');
  a.anotar('20', 'lanche');
  a.desfazer();
  assert.deepStrictEqual(a.gastos().map(g => g.valor), [1500]);
}));

teste('voltar (⬅) mantém o valor digitado', comApp(DEZ, a => {
  a.digitar('33'); a.$('btnProximo').click();
  a.$('btnVoltar').click();
  assert.strictEqual(a.visor(), '33');
  assert.ok(a.$('telaValor').classList.contains('ativa'));
}));

teste('mostra todos os tipos de config.js + "Novo tipo"', comApp(DEZ, a => {
  const n = a.w.CONFIG.categorias.length;
  assert.strictEqual(a.d.querySelectorAll('#categorias .categoria').length, n + 1);
  assert.ok(a.d.querySelector('#categorias .categoria[data-cat="__novo"]'));
}));

teste('"Novo tipo" na tela de anotar cria o tipo e já anota nele', comApp(DEZ, a => {
  a.digitar('12'); a.$('btnProximo').click();
  a.d.querySelector('.categoria[data-cat="__novo"]').click();
  a.janela().querySelector('.campo-texto').value = 'Igreja';
  a.clicarJanela('Salvar');
  const g = a.gastos()[0];
  assert.ok(g && g.valor === 1200);
  const cat = a.ler('meusGastos.categorias').find(c => c.id === g.cat);
  assert.strictEqual(cat.nome, 'Igreja');
  assert.match(a.aviso(), /R\$ 12,00 em Igreja/);
}));

teste('"Novo tipo" sem nome não salva e marca o campo', comApp(DEZ, a => {
  a.digitar('12'); a.$('btnProximo').click();
  a.d.querySelector('.categoria[data-cat="__novo"]').click();
  a.clicarJanela('Salvar');
  assert.ok(a.janela(), 'janela continua aberta');
  assert.ok(a.janela().querySelector('.campo-texto').classList.contains('erro'));
  assert.strictEqual(a.gastos().length, 0);
}));

teste('aviso do topo leva para Meu mês', comApp({ agora: '2026-12-24', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-02')] } }, a => {
  a.$('topoTotal').click();
  assert.ok(a.$('telaMes').classList.contains('ativa'));
}));

teste('nenhum erro de JS ao anotar', comApp(DEZ, a => {
  a.anotar('1', 'outros');
  assert.deepStrictEqual(a.erros, []);
}));

/* U-03: na tela do valor o aviso fica em cima (longe do teclado) e é curto: uma linha e, menor, o detalhe */
const espera = (ms) => new Promise(r => setTimeout(r, ms));
teste('U-03: depois de anotar o aviso vai para cima da tela do valor; nas outras abas continua embaixo', comApp(DEZ, async a => {
  a.anotar('25,9', 'farmacia');
  await espera(60);
  assert.ok(a.$('telaValor').classList.contains('ativa'));
  assert.ok(a.$('aviso').classList.contains('aviso-topo'), 'aviso em cima na tela do valor');
  assert.ok(!a.$('aviso').classList.contains('com-detalhe'), 'sem detalhe: uma linha só com o Desfazer');
  assert.strictEqual(a.aviso(), '✔ Anotado: R$ 25,90 em Farmácia');
  a.aba('lista');
  a.w.MG.aviso.avisar('Tirei Arroz.');
  await espera(60);
  assert.ok(!a.$('aviso').classList.contains('aviso-topo'), 'fora da tela do valor o aviso fica embaixo');
}));

teste('U-03: no Jorjão em 3x, ontem: a linha principal é curta e o resto vai na linha de baixo', comApp({ agora: '2026-12-24', storage: { 'meusGastos.contas': [{ id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 0, tipo: 'compras' }] } }, async a => {
  a.digitar('150'); a.$('btnProximo').click();
  a.d.querySelector('.dia[data-dia="1"]').click();
  a.d.querySelector('#formas .forma[data-forma="jorjao"]').click();
  a.d.querySelector('#categorias .categoria[data-cat="roupas"]').click();
  a.d.querySelector('.janela-fundo:last-of-type .parcela-opcao[data-vezes="3"]').click();
  await espera(60);
  assert.strictEqual(a.aviso(), '✔ Anotado: R$ 150,00 em Roupas\n👕 Jorjão em 3x de R$ 50,00 · este mês entra R$ 50,00 · ontem');
  assert.ok(a.$('aviso').classList.contains('com-detalhe'));
  assert.ok(a.$('aviso').classList.contains('aviso-topo'));
}));
