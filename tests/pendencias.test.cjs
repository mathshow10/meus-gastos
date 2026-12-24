/* Rodada de pendências (branch feat/pendencias): o que sobrou da revisão de código (R-xx)
   e do teste como usuária (T-xx), mais as melhorias pequenas da pesquisa. */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto, textoCru } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const cartao = { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-10-01' };
const jorjao = { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: '2026-10-01' };
const st = (contas, gastos, extra) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [] }, extra || {});
const espera = ms => new Promise(r => setTimeout(r, ms));
async function recuperar(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const f = new a.w.File([JSON.stringify(conteudo)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 100 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}
async function guardar(a) {
  let blob = null;
  a.w.URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  a.$('btnCopia').click();
  const leitor = new a.w.FileReader();
  return JSON.parse(await new Promise(r => { leitor.onload = () => r(leitor.result); leitor.readAsText(blob); }));
}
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
  gasto(5000, 'lanche', '2026-12-05'),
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
  assert.strictEqual(textoCru(a.janela().querySelector('.procura-resumo')), '1 gasto · Total: R$\u00a025,00. E 3 parcelas que ainda vão vir: R$\u00a075,00', 'U-09: o R$ não quebra da linha do número');
  assert.strictEqual(r.itens.length, 4, 'as futuras continuam na lista');
  assert.strictEqual(r.itens.filter(t => /ainda vai vir/.test(t)).length, 3);
}));

teste('R-11: só parcelas futuras: "Nenhum gasto até hoje"', comApp({ agora: '2026-12-10', storage: st([jorjao], [
  gasto(2500, 'roupas', '2027-01-10', { forma: 'jorjao', grupo: 'g3', parcela: 2, parcelas: 2 })
]) }, a => {
  assert.strictEqual(procurar(a, 'roupas').resumo, 'Nenhum gasto até hoje. E 1 parcela que ainda vai vir: R$ 25,00');
}));


/* ---------- R-13: sem espaço no celular, o gasto não fica só na memória ---------- */
const cheio = w => {
  const original = w.Storage.prototype.setItem;
  w.__cheio = false;
  w.Storage.prototype.setItem = function (k, v) {
    if (w.__cheio) throw new w.DOMException('cheio', 'QuotaExceededError');
    return original.call(this, k, v);
  };
};
teste('R-13: não deu para guardar o gasto: ele não entra nos totais e o aviso de erro fica', comApp({ agora: '2026-12-10', antes: cheio, storage: st([jorjao], [gasto(1000, 'casa', '2026-12-01')]) }, a => {
  a.w.__cheio = true;
  a.anotar('20', 'lanche');
  assert.match(a.aviso(), /Não consegui guardar/);
  assert.strictEqual(a.texto('topoValor'), 'R$ 10,00', 'o gasto que não foi guardado não conta');
  a.aba('mes');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 10,00');
  // o espaço voltou: anota normalmente
  a.w.__cheio = false;
  a.anotar('20', 'lanche');
  assert.strictEqual(a.texto('topoValor'), 'R$ 30,00');
  assert.strictEqual(a.gastos().length, 2);
  assert.deepStrictEqual(a.erros, []);
}));

teste('R-13: não deu para guardar o pagamento: a conta continua aberta', comApp({ agora: '2026-12-10', antes: cheio, storage: st([jorjao], [gasto(5000, 'roupas', '2026-11-20', { forma: 'jorjao', fatura: '2026-12' })]) }, a => {
  a.aba('contas');
  a.w.__cheio = true;
  a.d.querySelector('.conta-paguei').click();
  a.digitar('80');
  a.clicarJanela('Já paguei');
  assert.match(a.aviso(), /Não consegui guardar/);
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00', 'sem o pagamento, nada de diferença nos gastos');
  assert.ok(a.d.querySelector('.conta-paguei'), 'continua com "Já paguei"');
  assert.deepStrictEqual(a.erros, []);
}));

/* ---------- R-14: chave "__proto__" vinda do arquivo ---------- */
teste('R-14: cópia com contaId "__proto__" não entra e não estraga o app', comApp({ agora: '2026-12-10', storage: st([jorjao]) }, async a => {
  const msg = await recuperar(a, { app: 'meus-gastos', versao: 3, gastos: [
    gasto(1000, 'conta:__proto__', '2026-12-02', { id: 'x1', contaId: '__proto__', mesConta: '2026-12', nomeConta: 'Água' }),
    gasto(500, 'lanche', '2026-12-03', { id: 'x2' })
  ], pagamentos: [{ id: 'p1', contaId: '__proto__', mesConta: '2026-12', valor: 1000, data: '2026-12-02' }] });
  assert.match(msg, /Recuperei 2 gastos\./);
  const g = a.gastos().find(x => x.id === 'x1');
  assert.strictEqual('contaId' in g, false, 'contaId fora do padrão não é guardado');
  assert.deepStrictEqual(a.ler('meusGastos.pagamentos') || [], []);
  assert.strictEqual(Object.getPrototypeOf({}).nome, undefined);
  a.aba('mes'); a.aba('contas');
  assert.deepStrictEqual(a.erros, []);
}));

/* ---------- R-17: conta antiga "Carnê" (sem tipo) vira de compras ---------- */
teste('R-17: contas antigas sem tipo e sem valor fixo: Carnê, Crediário e Loja viram de compras; com valor fixo e Luz continuam fixas', comApp({ agora: '2026-12-10', storage: st([
  { id: 'a1', nome: 'Carnê', emoji: '🧾', valor: 0, dia: 15 },
  { id: 'a2', nome: 'Crediário da Maria', emoji: '🧾', valor: 0, dia: 15 },
  { id: 'a3', nome: 'Loja do bairro', emoji: '🧾', valor: 0, dia: 15 },
  { id: 'a4', nome: 'Luz', emoji: '💡', valor: 9000, dia: 15 },
  { id: 'a5', nome: 'Carnê da TV', emoji: '🧾', valor: 15000, dia: 15 }
]) }, a => {
  const tipos = Object.fromEntries(a.ler('meusGastos.contas').map(c => [c.nome, c.tipo]));
  assert.deepStrictEqual(tipos, { 'Carnê': 'compras', 'Crediário da Maria': 'compras', 'Loja do bairro': 'compras', 'Luz': 'fixa', 'Carnê da TV': 'fixa' });
  a.digitar('10'); a.$('btnProximo').click();
  assert.match(a.texto('formas'), /Carnê/);
}));

/* ---------- R-18: apagar uma conta de compras ---------- */
teste('R-18: apagar o cartão sem pagamento: as compras continuam com o nome depois de reabrir', comApp({ agora: '2026-12-10', storage: st([cartao], [gasto(3000, 'roupas', '2026-12-02', { forma: 'cartao', fatura: '2027-01' })]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta');
  // V-06: com compra a pagar, a pergunta diz quanto falta; as compras continuam nos gastos
  assert.match(a.janela().textContent, /ainda tem R\$ 30,00 pra pagar.*as compras continuam nos gastos/);
  a.clicarJanela('Sim, apagar');
  const b = a.recarregar();
  try {
    b.aba('mes');
    b.d.querySelector('.segmento[data-visao="dias"]').click();
    assert.match(b.texto('visaoDias'), /Roupas · 💳 Cartão de crédito/);
    assert.strictEqual(b.texto('topoValor'), 'R$ 30,00');
    assert.deepStrictEqual(b.erros, []);
  } finally { b.fechar(); }
}));

teste('R-18: o nome da conta apagada vai junto na cópia', comApp({ agora: '2026-12-10', storage: st([cartao], [gasto(3000, 'roupas', '2026-12-02', { id: 'c1', forma: 'cartao', fatura: '2027-01' })]) }, async a => {
  a.aba('contas');
  a.d.querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta');
  a.clicarJanela('Sim, apagar');
  const copia = await guardar(a);
  const b = abrir({ agora: '2026-12-10', storage: st([]) });
  try {
    await recuperar(b, copia);
    assert.strictEqual(b.gastos().find(g => g.id === 'c1').nomeConta, 'Cartão de crédito');
    b.aba('mes');
    b.d.querySelector('.segmento[data-visao="dias"]').click();
    assert.match(b.texto('visaoDias'), /Cartão de crédito/);
  } finally { b.fechar(); }
}));

/* ---------- R-16: cartão com compras não vira conta fixa ---------- */
teste('R-16: cartão com compras anotadas não troca para "conta que chega todo mês"', comApp({ agora: '2026-12-10', storage: st([cartao], [gasto(3000, 'roupas', '2026-12-02', { forma: 'cartao', fatura: '2027-01' })]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-editar').click();
  const aviso = a.janela().querySelector('.aviso-tipo');
  assert.strictEqual(aviso.hidden, true);
  a.janela().querySelector('.tipo-conta[data-tipo="fixa"]').click();
  assert.strictEqual(aviso.hidden, false);
  assert.match(aviso.textContent, /já tem compras anotadas/);
  assert.strictEqual(a.janela().querySelector('.tipo-conta[data-tipo="compras"]').getAttribute('aria-pressed'), 'true');
  a.clicarJanela('Salvar');
  assert.strictEqual(a.ler('meusGastos.contas')[0].tipo, 'compras');
}));

teste('R-16: cartão sem compras pode virar conta fixa', comApp({ agora: '2026-12-10', storage: st([cartao]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-editar').click();
  a.janela().querySelector('.tipo-conta[data-tipo="fixa"]').click();
  assert.strictEqual(a.janela().querySelector('.aviso-tipo').hidden, true);
  a.clicarJanela('Salvar');
  assert.strictEqual(a.ler('meusGastos.contas')[0].tipo, 'fixa');
}));

/* ---------- R-21: a cópia leva a letra e o contraste ---------- */
const APARENCIA = require('fs').readFileSync(require('path').join(__dirname, '..', 'aparencia.js'), 'utf8');
const comAparencia = op => { const a = abrir(op); a.w.eval(APARENCIA); return a; };
teste('R-21: guardar e recuperar num celular novo traz a letra e o contraste', async () => {
  const a = comAparencia({ agora: '2026-12-10', storage: st([jorjao], [gasto(1000, 'casa', '2026-12-01')], { 'meusGastos.aparencia': { letra: 'muito', contraste: true, ajudaVista: true, lixo: '<b>' } }) });
  let copia;
  try { copia = await guardar(a); } finally { a.fechar(); }
  assert.deepStrictEqual(copia.aparencia, { letra: 'muito', contraste: true, ajudaVista: true });
  const b = comAparencia({ agora: '2026-12-10', storage: st([]) });
  try {
    assert.strictEqual(b.d.documentElement.classList.contains('letra-muito-grande'), false);
    await recuperar(b, copia);
    assert.deepStrictEqual(b.ler('meusGastos.aparencia'), { letra: 'muito', contraste: true, ajudaVista: true });
    assert.ok(b.d.documentElement.classList.contains('letra-muito-grande'), 'letra aplicada na hora');
    assert.ok(b.d.documentElement.classList.contains('contraste'));
    assert.deepStrictEqual(b.erros, []);
  } finally { b.fechar(); }
});

teste('R-21: o que já foi escolhido no celular novo fica; valor estranho na cópia é ignorado', comApp({ agora: '2026-12-10', storage: st([], [], { 'meusGastos.aparencia': { letra: 'grande' } }) }, async a => {
  await recuperar(a, { app: 'meus-gastos', versao: 3, gastos: [gasto(500, 'lanche', '2026-12-02')], aparencia: { letra: 'muito', contraste: 'sim', ajudaVista: true } });
  assert.deepStrictEqual(a.ler('meusGastos.aparencia'), { letra: 'grande', ajudaVista: true });
  assert.deepStrictEqual(a.erros, []);
}));

/* ---------- Ver compras monta o gasto como o Dia a dia e o Procurar ---------- */
teste('Ver compras: cada compra com desenho, valor, tipo, dia e anotação; tocar abre "Mudar este gasto"', comApp({ agora: '2026-12-10', storage: st([jorjao], [
  gasto(15000, 'roupas', '2026-12-02', { forma: 'jorjao', fatura: '2026-12', nota: 'blusa da Ana' }),
  gasto(5000, 'presentes', '2026-11-29', { forma: 'jorjao', fatura: '2026-12', grupo: 'gp', parcela: 1, parcelas: 2 })
]) }, a => {
  a.aba('contas');
  [...a.d.querySelectorAll('.conta-ver')].find(b => /Ver compras/.test(b.textContent)).click();
  const itens = [...a.janela().querySelectorAll('.compra-item')];
  assert.strictEqual(itens.length, 2);
  assert.strictEqual(itens[0].querySelector('.item-emoji').textContent, '🎁');
  assert.strictEqual(itens[0].querySelector('.item-meio small').textContent, 'Presentes · dia 29/11 · parcela 1 de 2');
  assert.strictEqual(itens[1].querySelector('.item-meio strong').textContent, 'R$ 150,00');
  assert.strictEqual(itens[1].querySelector('.item-nota').textContent, '📝 blusa da Ana');
  assert.match(a.janela().textContent, /Total: R\$ 200,00/);
  itens[1].click();
  assert.match(a.janela().textContent, /Mudar este gasto/);
  assert.strictEqual(a.janelas().length, 1);
}));

/* ---------- T-19: escolher o dia de vencimento numa grade ---------- */
teste('T-19: tocar no dia abre a grade 1–31 com "Sem dia certo"; escolher 25 é um toque', comApp({ agora: '2026-12-10', storage: st([]) }, a => {
  a.aba('contas');
  a.$('btnNovaConta').click();
  a.janela().querySelector('.campo-texto').value = 'Água';
  assert.match(a.janela().textContent, /Dia que vence \(toque no dia para escolher\)/);
  assert.doesNotMatch(a.janela().textContent, /no − antes do 1/);
  a.janela().querySelector('button.contador-valor').click();
  assert.match(a.janela().textContent, /Que dia vence\?/);
  const dias = [...a.janela().querySelectorAll('.dia-opcao')];
  assert.strictEqual(dias.length, 32);
  assert.strictEqual(a.janela().querySelector('.dia-opcao.escolhido').textContent, '10');
  assert.strictEqual(dias[31].textContent, 'Sem dia certo');
  a.janela().querySelector('.dia-opcao[data-dia="25"]').click();
  assert.strictEqual(a.janelas().length, 1, 'volta para a conta');
  assert.strictEqual(a.janela().querySelector('.contador-valor').textContent, 'Dia 25');
  a.clicarJanela('Salvar');
  assert.strictEqual(a.ler('meusGastos.contas')[0].dia, 25);
}));

teste('T-19: "Sem dia certo" na grade e Cancelar não muda', comApp({ agora: '2026-12-10', storage: st([jorjao]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-editar').click();
  a.janela().querySelector('button.contador-valor').click();
  a.clicarJanela('Cancelar');
  assert.strictEqual(a.janela().querySelector('.contador-valor').textContent, 'Dia 10');
  a.janela().querySelector('button.contador-valor').click();
  a.janela().querySelector('.dia-opcao[data-dia="0"]').click();
  assert.strictEqual(a.janela().querySelector('.contador-valor').textContent, 'Sem dia certo');
  a.clicarJanela('Salvar');
  assert.strictEqual(a.ler('meusGastos.contas')[0].dia, 0);
}));

/* ---------- T-20: a conta paga não pula para o fim enquanto ela está na tela ---------- */
const nomesContas = a => [...a.d.querySelectorAll('#contasLista .conta .conta-nome')].map(x => x.lastChild.textContent);
teste('T-20: pagar a primeira conta deixa ela no lugar; ao voltar para Contas, as pagas vão para baixo', comApp({ agora: '2026-12-10', storage: st([
  { id: 'luz', nome: 'Luz', emoji: '💡', valor: 9000, dia: 5, tipo: 'fixa', criada: '2026-11-30' },
  { id: 'agua', nome: 'Água', emoji: '🚿', valor: 6000, dia: 12, tipo: 'fixa', criada: '2026-11-30' },
  { id: 'net', nome: 'Internet', emoji: '🌐', valor: 10000, dia: 25, tipo: 'fixa', criada: '2026-11-30' }
]) }, a => {
  a.aba('contas');
  assert.deepStrictEqual(nomesContas(a), ['Luz', 'Água', 'Internet']);
  a.d.querySelector('#contasLista .conta .conta-meio').click();
  a.clicarJanela('Já paguei');
  assert.deepStrictEqual(nomesContas(a), ['Luz', 'Água', 'Internet'], 'Luz continua em cima, agora paga');
  assert.ok(a.d.querySelector('#contasLista .conta').classList.contains('paga'));
  a.aba('anotar'); a.aba('contas');
  assert.deepStrictEqual(nomesContas(a), ['Água', 'Internet', 'Luz']);
}));

/* ---------- T-17 e T-18: frases certas e sem "acerto" ---------- */
teste('T-17/T-18: pagar a mais e desmarcar falam de "Pagamento de …" e nunca de "acerto"', comApp({ agora: '2026-12-10', storage: st([jorjao], [gasto(5000, 'roupas', '2026-11-20', { forma: 'jorjao', fatura: '2026-12' })]) }, a => {
  const textos = [];
  const olhar = () => { textos.push(a.d.body.textContent); };
  a.aba('contas');
  a.d.querySelector('.conta-paguei').click();
  olhar();
  a.digitar('60');
  a.clicarJanela('Já paguei');
  assert.match(a.aviso(), /^✔ Pagamento anotado: Jorjão de dezembro, R\$ 60,00/);
  assert.match(a.aviso(), /R\$ 10,00 que não estavam anotados entraram nos gastos/);
  olhar();
  a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  olhar();
  [...a.d.querySelectorAll('#visaoDias .item-toque')].find(b => /pago além das compras anotadas/.test(b.textContent)).click();
  olhar();
  a.clicarJanela('Cancelar');
  a.aba('contas');
  a.d.querySelector('.conta-meio').click();
  assert.match(a.janela().textContent, /Desmarcar o pagamento de Jorjão de dezembro \(R\$ 60,00\)\? Os R\$ 10,00 que não estavam anotados saem dos gastos\./);
  olhar();
  a.clicarJanela('Sim, desmarcar');
  assert.strictEqual(a.aviso(), 'Pagamento de Jorjão de dezembro desmarcado.');
  olhar();
  for (const t of textos) {
    assert.doesNotMatch(t, /acerto/i);
    assert.doesNotMatch(t, /Jorjão (paga|desmarcada)\b/);
  }
}));

/* ---------- T-27: seletor de data do "Outro dia" e vibração ---------- */
const comPicker = modo => w => {
  w.__picker = [];
  if (modo === 'ok') w.HTMLInputElement.prototype.showPicker = function () { w.__picker.push({ max: this.max, value: this.value }); };
  else if (modo === 'erro') w.HTMLInputElement.prototype.showPicker = function () { throw new w.DOMException('sem gesto', 'NotAllowedError'); };
  else delete w.HTMLInputElement.prototype.showPicker;
};
const ateTipo = (a, valor) => { a.digitar(valor); a.$('btnProximo').click(); };
teste('T-27: com o seletor do sistema, "Outro dia" abre ele (até hoje) e o campo fica escondido', comApp({ agora: '2026-12-10', antes: comPicker('ok') }, a => {
  ateTipo(a, '12');
  a.$('btnOutroDia').click();
  assert.strictEqual(JSON.stringify(a.w.__picker), JSON.stringify([{ max: '2026-12-10', value: '2026-12-10' }]));
  assert.ok(a.$('campoData').classList.contains('campo-data-escondido'));
  a.$('campoData').value = '2026-12-05';
  a.$('campoData').dispatchEvent(new a.w.Event('change', { bubbles: true }));
  assert.strictEqual(a.texto('btnOutroDia'), '05/12');
  assert.ok(a.$('btnOutroDia').classList.contains('ativo'));
  a.d.querySelector('#categorias .categoria[data-cat="lanche"]').click();
  assert.strictEqual(a.gastos()[0].data, '2026-12-05');
  assert.match(a.aviso(), /\nsábado, 5 de dezembro$/);
}));

for (const modo of ['erro', 'sem']) {
  teste('T-27: ' + (modo === 'erro' ? 'seletor que falha' : 'sem seletor') + ': o campo de data aparece, recebe o foco e some depois', comApp({ agora: '2026-12-10', antes: comPicker(modo) }, a => {
    ateTipo(a, '12');
    a.$('btnOutroDia').click();
    const c = a.$('campoData');
    assert.strictEqual(c.classList.contains('campo-data-escondido'), false, 'campo à mostra');
    assert.strictEqual(a.d.activeElement, c);
    c.value = '2027-01-03'; // data futura vira hoje
    c.dispatchEvent(new a.w.Event('change', { bubbles: true }));
    assert.ok(c.classList.contains('campo-data-escondido'));
    assert.strictEqual(a.texto('btnOutroDia'), 'Outro dia');
    assert.ok(a.d.querySelector('.dia[data-dia="0"]').classList.contains('ativo'), 'voltou para Hoje');
    a.$('btnOutroDia').click();
    c.dispatchEvent(new a.w.Event('blur'));
    assert.ok(c.classList.contains('campo-data-escondido'), 'saiu sem escolher: some de novo');
    assert.deepStrictEqual(a.erros, []);
  }));
}

teste('T-27: o celular vibra ao anotar e ao escolher o dia (quando tem vibração)', comApp({ agora: '2026-12-10', storage: st([jorjao]), antes: w => { w.__vib = []; w.navigator.vibrate = p => { w.__vib.push(p); return true; }; } }, a => {
  a.anotar('12', 'lanche');
  assert.strictEqual(JSON.stringify(a.w.__vib.pop()), '[20,40,20]');
  a.aba('contas');
  a.d.querySelector('.conta-editar').click();
  a.janela().querySelector('button.contador-valor').click();
  a.janela().querySelector('.dia-opcao[data-dia="7"]').click();
  assert.strictEqual(a.w.__vib.pop(), 10);
  assert.deepStrictEqual(a.erros, []);
}));

teste('T-27: sem vibração no aparelho nada quebra', comApp({ agora: '2026-12-10', antes: w => { w.navigator.vibrate = () => { throw new Error('não tem'); }; } }, a => {
  a.anotar('12', 'lanche');
  assert.strictEqual(a.gastos().length, 1);
  assert.deepStrictEqual(a.erros, []);
}));

/* ---------- Pesquisa (a): conta sem valor fixo sugere o que pagou da última vez ---------- */
const agua = { id: 'agua', nome: 'Água', emoji: '🚿', valor: 0, dia: 20, tipo: 'fixa', criada: '2026-10-01' };
const pagouAgua = (valor, mes, data) => gasto(valor, 'conta:agua', data, { contaId: 'agua', mesConta: mes, nomeConta: 'Água', emojiConta: '🚿' });
teste('Pesquisa (a): "Já paguei" da Água sem valor fixo vem com o valor do mês passado', comApp({ agora: '2026-12-15', storage: st([agua], [
  pagouAgua(7350, '2026-10', '2026-10-18'), pagouAgua(8120, '2026-11', '2026-11-19')
]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-meio').click();
  assert.match(a.janela().textContent, /Da última vez \(novembro\) você pagou R\$ 81,20\./);
  assert.strictEqual(a.visor(a.janela()), '81,2');
  // o primeiro número digitado troca a sugestão
  a.digitar('9');
  assert.strictEqual(a.visor(a.janela()), '9');
  a.digitar('0');
  a.clicarJanela('Já paguei');
  assert.strictEqual(a.gastos().find(g => g.mesConta === '2026-12').valor, 9000);
}));

teste('Pesquisa (a): sem pagamento antes e com valor fixo, nada muda', comApp({ agora: '2026-12-15', storage: st([agua, { id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: 25, tipo: 'fixa', criada: '2026-10-01' }], [
  gasto(9900, 'conta:luz', '2026-11-20', { contaId: 'luz', mesConta: '2026-11' })
]) }, a => {
  a.aba('contas');
  const linha = nome => [...a.d.querySelectorAll('#contasLista .conta')].find(x => x.textContent.includes(nome));
  linha('Água').querySelector('.conta-meio').click();
  assert.strictEqual(a.visor(a.janela()), '0');
  assert.doesNotMatch(a.janela().textContent, /Da última vez/);
  a.clicarJanela('Cancelar');
  linha('Luz').querySelector('.conta-meio').click();
  assert.strictEqual(a.visor(a.janela()), '120');
  assert.doesNotMatch(a.janela().textContent, /Da última vez/);
}));

/* ---------- Pesquisa (c): texto do botão da cópia ---------- */
teste('Pesquisa (c): quando dá para compartilhar arquivo, o botão fala do WhatsApp', comApp({ agora: '2026-12-10', antes: w => { w.navigator.canShare = d => !!(d && d.files && d.files.length); w.navigator.share = () => Promise.resolve(); } }, a => {
  assert.strictEqual(a.texto('btnCopia'), '💾 Guardar uma cópia (mandar pelo WhatsApp ou salvar)');
}));
teste('Pesquisa (c): sem compartilhar arquivo, o botão continua "Guardar uma cópia de tudo"', comApp({ agora: '2026-12-10', antes: w => { w.navigator.canShare = () => false; } }, a => {
  assert.strictEqual(a.texto('btnCopia'), '💾 Guardar uma cópia de tudo');
}));
