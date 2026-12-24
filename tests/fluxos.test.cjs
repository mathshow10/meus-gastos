/* Fluxos do 3º teste como usuária (docs/revisao/teste-usuaria-3.md): apagar e cadastrar de novo uma conta com
   dívida (V-06), devolução ou compra cancelada (V-08) e os pequenos (V-11 a V-17). */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const jorjao = { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: '2026-10-01' };
const cartao = { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-10-01' };
const luz = { id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: 15, tipo: 'fixa', criada: '2026-10-01' };
const st = (contas, gastos, mais) => Object.assign({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [] }, mais || {});
/* compra de R$ 150 em 3x no Jorjão, de 20/11 (faturas dezembro, janeiro e fevereiro) */
function compras3x() {
  const datas = ['2026-11-20', '2026-12-20', '2027-01-20'], faturas = ['2026-12', '2027-01', '2027-02'];
  return [0, 1, 2].map(i => gasto(5000, 'roupas', datas[i], { forma: 'jorjao', fatura: faturas[i], grupo: 'gr1', parcela: i + 1, parcelas: 3 }));
}
const linhaConta = (a, nome) => [...a.d.querySelectorAll('#contasLista .conta')].find(c => c.textContent.includes(nome));
const devo = a => a.$('contasDevo').hidden ? '' : a.texto('contasDevo');

/* ---------- V-06 ---------- */
teste('V-06: apagar o Jorjão com dívida avisa quanto falta antes', comApp({ agora: '2026-12-24', storage: st([cartao, jorjao], compras3x()) }, a => {
  a.aba('contas');
  linhaConta(a, 'Jorjão').querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta');
  assert.match(a.janela().textContent, /Jorjão ainda tem R\$ 150,00 pra pagar \(até fevereiro de 2027\)\. Apagar mesmo assim\?/);
  assert.match(a.janela().textContent, /Se cadastrar Jorjão de novo, tudo volta/);
  a.clicarJanela('Não');
  assert.strictEqual(a.ler('meusGastos.contas').length, 2, '"Não" não apaga');
  a.clicarJanela('Apagar esta conta');
  a.clicarJanela('Sim, apagar mesmo assim');
  assert.strictEqual(a.ler('meusGastos.contas').length, 1);
  assert.doesNotMatch(devo(a), /Jorjão/);
}));

teste('V-06: conta sem dívida continua com a pergunta de sempre', comApp({ agora: '2026-12-24', storage: st([cartao, jorjao]) }, a => {
  a.aba('contas');
  linhaConta(a, 'Jorjão').querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta');
  assert.match(a.janela().textContent, /^Apagar a conta de Jorjão\?/);
}));

teste('V-06: cadastrar o Jorjão de novo traz a dívida de volta na hora (sem fechar o app)', comApp({ agora: '2026-12-24', storage: st([cartao, jorjao], compras3x()) }, a => {
  a.aba('contas');
  linhaConta(a, 'Jorjão').querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta'); a.clicarJanela('Sim, apagar mesmo assim');
  a.$('btnNovaConta').click();
  [...a.janela().querySelectorAll('.chip')].find(b => b.textContent.includes('Jorjão')).click();
  a.clicarJanela('Salvar');
  const c = a.ler('meusGastos.contas').find(x => x.nome === 'Jorjão');
  assert.strictEqual(c.id, 'jorjao', 'usa o id da conta apagada');
  assert.match(a.aviso(), /Conta cadastrada: Jorjão\nO que já estava anotado nela voltou \(falta pagar R\$ 150,00\)\./);
  assert.match(devo(a), /Jorjão.*R\$ 150,00/);
  assert.match(linhaConta(a, 'Jorjão').textContent, /Deve: R\$ 50,00/);
  // e continua igual depois de fechar e abrir
  const b = a.recarregar();
  try {
    b.aba('contas');
    assert.match(devo(b), /Jorjão.*R\$ 150,00/);
    assert.strictEqual(b.ler('meusGastos.contas').filter(x => /Jorj/.test(x.nome)).length, 1);
  } finally { b.fechar(); }
}));

teste('V-06: conta nova com outro nome não pega as compras de uma apagada', comApp({ agora: '2026-12-24', storage: st([cartao, jorjao], compras3x()) }, a => {
  a.aba('contas');
  linhaConta(a, 'Jorjão').querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta'); a.clicarJanela('Sim, apagar mesmo assim');
  a.$('btnNovaConta').click();
  a.janela().querySelector('.campo-texto').value = 'Loja da Ana';
  a.janela().querySelector('.tipo-conta[data-tipo="compras"]').click();
  a.clicarJanela('Salvar');
  const c = a.ler('meusGastos.contas').find(x => x.nome === 'Loja da Ana');
  assert.notStrictEqual(c.id, 'jorjao');
  assert.doesNotMatch(a.aviso(), /voltou/);
}));


/* ---------- V-08 ---------- */
const editar = (a, id) => a.w.MG.gasto.editarGasto(a.w.MG.dados.gastos.find(g => g.id === id));
teste('V-08: "Mudar este gasto" de uma compra tem "↩ Devolvi / cancelei" ao lado do Apagar; pagamento de conta não', comApp({ agora: '2026-12-24', storage: st([jorjao, luz], [
  gasto(3000, 'lanche', '2026-12-20'), gasto(12000, 'conta:luz', '2026-12-15', { contaId: 'luz', mesConta: '2026-12' })]) }, a => {
  editar(a, a.gastos()[0].id);
  const linha = a.janela().querySelector('.janela-botoes-linha');
  assert.ok(linha && /Devolvi \/ cancelei/.test(linha.textContent) && /Apagar este gasto/.test(linha.textContent));
  a.clicarJanela('Cancelar');
  editar(a, a.gastos()[1].id);
  assert.ok(!/Devolvi/.test(a.janela().textContent));
}));

teste('V-08: compra em dinheiro devolvida: só sai (com Desfazer)', comApp({ agora: '2026-12-24', storage: st([jorjao], [gasto(3000, 'roupas', '2026-12-20')]) }, a => {
  editar(a, a.gastos()[0].id);
  a.clicarJanela('Devolvi');
  assert.match(a.janela().textContent, /Devolveu ou cancelou\? O gasto de R\$ 30,00 em Roupas sai dos gastos\./);
  a.clicarJanela('Sim, tirar');
  assert.strictEqual(a.gastos().length, 0);
  assert.match(a.aviso(), /Saiu R\$ 30,00/);
  a.desfazer();
  assert.strictEqual(a.gastos().length, 1);
}));

teste('V-08: Jorjão em 3x com a 1ª parcela paga: saem só as 2 que faltam, sem "não anotado"', comApp({ agora: '2026-12-24', storage: st([jorjao], compras3x(), {
  'meusGastos.pagamentos': [{ id: 'p1', contaId: 'jorjao', mesConta: '2026-12', valor: 5000, data: '2026-12-10' }] }) }, a => {
  editar(a, a.gastos()[0].id);
  a.clicarJanela('Devolvi');
  assert.match(a.janela().textContent, /Compra de R\$ 150,00 em Roupas · 👕 Jorjão em 3x/);
  assert.match(a.janela().textContent, /Tirar as 2 parcelas que faltam \(R\$ 100,00\)\?/);
  assert.match(a.janela().textContent, /O que já foi pago \(R\$ 50,00\) fica nos gastos/);
  a.clicarJanela('Sim, tirar');
  const g = a.gastos();
  assert.deepStrictEqual(g.map(x => [x.parcela, x.valor]), [[1, 5000]]);
  assert.strictEqual(g.filter(x => x.acerto).length, 0, 'nenhum "Jorjão (não anotado)"');
  assert.match(a.aviso(), /Saíram 2 parcelas \(R\$ 100,00\)\.\nO que já foi pago \(R\$ 50,00\) continua nos gastos\./);
  a.aba('contas');
  assert.doesNotMatch(a.$('contasDevo').hidden ? '' : a.texto('contasDevo'), /Jorjão/);
}));

teste('V-08: parcela que já venceu sem pagamento anotado: pergunta "Já pagou alguma parcela?"', comApp({ agora: '2027-01-15', storage: st([jorjao], compras3x()) }, a => {
  editar(a, a.gastos()[2].id);
  a.clicarJanela('Devolvi');
  assert.match(a.janela().textContent, /Já pagou alguma parcela\?/);
  const botoes = [...a.janela().querySelectorAll('.janela-botoes button')].map(b => b.textContent);
  assert.deepStrictEqual(botoes, ['Não, nenhuma', 'Já paguei a 1ª parcela', 'Já paguei até a 2ª parcela', 'Cancelar']);
  a.clicarJanela('Já paguei a 1ª parcela');
  assert.deepStrictEqual(a.gastos().map(x => x.parcela), [1]);
}));

teste('V-08: "Não, nenhuma" tira a compra inteira; nunca fica valor negativo', comApp({ agora: '2027-01-15', storage: st([jorjao], compras3x()) }, a => {
  editar(a, a.gastos()[0].id);
  a.clicarJanela('Devolvi');
  a.clicarJanela('Não, nenhuma');
  assert.deepStrictEqual(a.gastos(), []);
  assert.strictEqual(a.texto('topoValor'), 'R$ 0,00');
}));
