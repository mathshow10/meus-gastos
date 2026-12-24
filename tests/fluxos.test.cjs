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

