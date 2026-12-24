const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(Object.assign({ agora: '2026-12-24' }, op)); try { await fn(a); } finally { a.fechar(); } }; }
function porLimite(a, valor) {
  a.aba('mes'); a.$('btnLimite').click();
  a.digitar(valor); a.clicarJanela('Guardar limite');
}

teste('sem limite, Meu mês oferece "Colocar um limite"', comApp({}, a => {
  a.aba('mes');
  assert.match(a.texto('mesLimite'), /Colocar um limite/);
  assert.strictEqual(a.$('mesLimite').querySelector('.limite-barra'), null);
}));

teste('pôr limite grava em centavos e mostra quanto sobra', comApp({ storage: { 'meusGastos.v1': [gasto(25000, 'casa', '2026-12-03')] } }, a => {
  porLimite(a, '1000');
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 100000);
  assert.match(a.texto('mesLimite'), /Limite R\$ 1\.000,00 · sobram R\$ 750,00/);
  assert.match(a.aviso(), /Limite do mês: R\$ 1\.000,00/);
  assert.strictEqual(a.$('mesLimite').querySelector('.limite-barra div').style.width, '25%');
}));

teste('botão "Guardar limite" fica desligado com 0', comApp({}, a => {
  a.aba('mes'); a.$('btnLimite').click();
  assert.strictEqual(a.botaoJanela('Guardar limite').disabled, true);
}));

teste('tocar na faixa do limite também abre a janela', comApp({}, a => {
  a.aba('mes'); a.d.querySelector('.limite-texto').click();
  assert.match(a.janela().textContent, /Quanto você quer gastar por mês/);
}));

teste('chegar a 80% avisa e deixa o topo amarelo', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 } } }, a => {
  a.anotar('79', 'casa');
  assert.doesNotMatch(a.aviso(), /limite/);
  assert.strictEqual(a.$('topoTotal').className.trim(), 'topo-total');
  a.anotar('1', 'casa');
  assert.match(a.aviso(), /Já usou 80% do limite do mês\. Sobram R\$ 20,00/);
  assert.ok(a.$('topoTotal').classList.contains('perto'));
  a.anotar('1', 'casa');
  assert.doesNotMatch(a.aviso(), /limite/, 'não repete o aviso de 80% a cada gasto');
}));

teste('passar do limite avisa, deixa o topo vermelho e mostra "passou"', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 } } }, a => {
  a.anotar('120', 'roupas');
  assert.match(a.aviso(), /Passou do limite do mês \(R\$ 100,00\)/);
  assert.ok(a.$('topoTotal').classList.contains('estourou'));
  assert.strictEqual(a.texto('topoRotulo'), 'Passou do limite');
  a.aba('mes');
  assert.match(a.texto('mesLimite'), /passou R\$ 20,00/);
  assert.ok(a.$('mesLimite').querySelector('.limite-barra').classList.contains('estourou'));
  assert.strictEqual(a.$('mesLimite').querySelector('.limite-barra div').style.width, '100%');
}));

teste('exatamente no limite conta como "passou"', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 } } }, a => {
  a.anotar('100', 'roupas');
  assert.match(a.aviso(), /Passou do limite/);
}));

teste('gasto de outro mês (anotado em "outro dia") não dispara aviso do limite deste mês', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 } } }, a => {
  a.anotar('500', 'roupas', '2026-11-20');
  assert.doesNotMatch(a.aviso(), /limite/);
  assert.strictEqual(a.$('topoTotal').className.trim(), 'topo-total');
}));

teste('pagar conta também avisa do limite', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 } } }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-meio').click();
  a.digitar('150'); a.clicarJanela('Já paguei');
  assert.match(a.aviso(), /Passou do limite/);
}));

teste('mudar o limite: o valor guardado aparece, e o primeiro número digitado troca ele (R-07)', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 } } }, a => {
  a.aba('mes'); a.$('btnLimite').click();
  assert.strictEqual(a.visor(), '100');
  a.digitar('1500'); a.clicarJanela('Guardar limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 150000);
  // com ⌫ primeiro, continua mexendo no que estava
  a.$('btnLimite').click();
  a.digitar('<<<2'); a.clicarJanela('Guardar limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 1200, '1500 → ⌫⌫⌫ → 1 → 12');
}));

teste('tirar o limite: some a barra, o topo volta ao normal', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 }, 'meusGastos.v1': [gasto(15000, 'casa', '2026-12-03')] } }, a => {
  assert.ok(a.$('topoTotal').classList.contains('estourou'));
  a.aba('mes'); a.$('btnLimite').click();
  a.clicarJanela('Tirar o limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, undefined);
  assert.match(a.texto('mesLimite'), /Colocar um limite/);
  assert.strictEqual(a.$('topoTotal').className.trim(), 'topo-total');
  assert.match(a.aviso(), /Limite tirado/);
}));

teste('sem limite não há botão "Tirar o limite"', comApp({}, a => {
  a.aba('mes'); a.$('btnLimite').click();
  assert.ok(![...a.janela().querySelectorAll('button')].some(b => /Tirar o limite/.test(b.textContent)));
}));

teste('mês anterior visto em Meu mês usa o limite com o total daquele mês', comApp({ storage: { 'meusGastos.ajustes': { limite: 10000 }, 'meusGastos.v1': [gasto(9000, 'casa', '2026-11-03')] } }, a => {
  a.aba('mes'); a.$('mesAnterior').click();
  assert.ok(a.$('mesLimite').querySelector('.limite-barra').classList.contains('perto'));
  assert.match(a.texto('mesLimite'), /sobram R\$ 10,00/);
}));

teste('U-12: o limite posto em janeiro não aparece em dezembro (vale a partir do mês em que foi posto)', comApp({ agora: '2027-01-10', storage: { 'meusGastos.v1': [gasto(5000, 'casa', '2026-12-03')] } }, a => {
  a.aba('mes'); a.$('btnLimite').click(); a.digitar('300'); a.clicarJanela('Guardar limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limiteDesde, '2027-01');
  assert.match(a.texto('mesLimite'), /Limite R\$ 300,00/);
  a.$('mesAnterior').click();
  assert.strictEqual(a.texto('mesLimite'), '', 'em dezembro não tem limite nem "Colocar um limite"');
  // mudar o valor depois não muda o mês em que começou
  a.$('mesSeguinte').click(); a.$('btnLimite').click(); a.digitar('400'); a.clicarJanela('Guardar limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limiteDesde, '2027-01');
  // tirar o limite tira a data junto
  a.$('btnLimite').click(); a.clicarJanela('Tirar o limite');
  assert.strictEqual(a.ler('meusGastos.ajustes').limiteDesde, undefined);
}));
