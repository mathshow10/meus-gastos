const assert = require('assert');
const { teste, pendente } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const conta = (id, nome, dia, valor, emoji) => ({ id, nome, emoji: emoji || '🧾', valor: valor || 0, dia });
const st = (contas, gastos) => ({ 'meusGastos.contas': contas, 'meusGastos.v1': gastos || [] });
const situacao = (a, nome) => {
  const c = [...a.d.querySelectorAll('#contasLista .conta')].find(x => x.querySelector('.conta-nome').textContent.includes(nome));
  if (!c) throw new Error('conta não aparece: ' + nome);
  return { el: c, texto: c.querySelector('.conta-situacao').textContent, tipo: c.className.replace('conta ', '') };
};
function situacaoEm(agora, dia, nome = 'Luz') {
  const a = abrir({ agora, storage: st([conta('c1', nome, dia, 18000)]) });
  a.aba('contas');
  const s = situacao(a, nome);
  const extra = { selo: a.$('seloContas').hidden ? '' : a.texto('seloContas'), faixa: a.$('faixaContas').hidden ? '' : a.texto('faixaContas') };
  a.fechar();
  return Object.assign(s, extra);
}

/* ---------- Situação de cada conta ---------- */
teste('contas iniciais do config.js: Cartão de crédito (dia 10) e Jorjão (sem dia certo)', comApp({ agora: '2026-12-05' }, a => {
  const cs = a.ler('meusGastos.contas');
  assert.deepStrictEqual(cs.map(c => [c.nome, c.dia, c.valor]), [['Cartão de crédito', 10, 0], ['Jorjão', 0, 0]]);
  a.aba('contas');
  assert.strictEqual(situacao(a, 'Cartão').texto, 'Vence dia 10');
  assert.strictEqual(situacao(a, 'Jorjão').texto, 'Sem dia certo');
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de dezembro');
}));

teste('atrasada: venceu ontem', () => {
  const s = situacaoEm('2026-12-11', 10);
  assert.strictEqual(s.tipo, 'atrasada');
  assert.strictEqual(s.texto, 'Venceu ontem (dia 10)');
  assert.strictEqual(s.selo, '1');
  assert.strictEqual(s.faixa, '🧾 Conta de Luz: venceu ontem ›');
});

teste('atrasada: venceu há 5 dias', () => {
  const s = situacaoEm('2026-12-15', 10);
  assert.strictEqual(s.tipo, 'atrasada');
  assert.strictEqual(s.texto, 'Venceu há 5 dias (dia 10)');
});

teste('vence hoje', () => {
  const s = situacaoEm('2026-12-10', 10);
  assert.strictEqual(s.tipo, 'logo');
  assert.strictEqual(s.texto, 'Vence hoje');
  assert.strictEqual(s.faixa, '🧾 Conta de Luz: vence hoje ›');
});

teste('vence amanhã, em 2 e em 3 dias (com aviso); em 4 dias só "Vence dia"', () => {
  assert.strictEqual(situacaoEm('2026-12-09', 10).texto, 'Vence amanhã');
  assert.strictEqual(situacaoEm('2026-12-08', 10).texto, 'Vence em 2 dias');
  const tres = situacaoEm('2026-12-07', 10);
  assert.strictEqual(tres.texto, 'Vence em 3 dias');
  assert.strictEqual(tres.selo, '1');
  const quatro = situacaoEm('2026-12-06', 10);
  assert.strictEqual(quatro.tipo, 'aberta');
  assert.strictEqual(quatro.texto, 'Vence dia 10');
  assert.strictEqual(quatro.selo, '');
  assert.strictEqual(quatro.faixa, '');
});

teste('sem dia certo: nunca fica atrasada nem dá aviso', () => {
  const s = situacaoEm('2026-12-31', 0, 'Jorjão');
  assert.strictEqual(s.tipo, 'aberta');
  assert.strictEqual(s.texto, 'Sem dia certo');
  assert.strictEqual(s.selo, '');
});

teste('dia 31 em mês de 30 dias vence no dia 30', () => {
  assert.strictEqual(situacaoEm('2027-04-30', 31).texto, 'Vence hoje');
  assert.strictEqual(situacaoEm('2027-04-20', 31).texto, 'Vence dia 30');
  assert.strictEqual(situacaoEm('2027-05-01', 31, 'Luz').texto, 'Vence dia 31', 'em maio volta a ser 31');
});

teste('dia 31 em fevereiro vence no dia 28 (e 29 em ano bissexto)', () => {
  assert.strictEqual(situacaoEm('2027-02-10', 31).texto, 'Vence dia 28');
  assert.strictEqual(situacaoEm('2027-02-28', 31).texto, 'Vence hoje');
  assert.strictEqual(situacaoEm('2028-02-28', 31).texto, 'Vence amanhã');
  assert.strictEqual(situacaoEm('2028-02-10', 30).texto, 'Vence dia 29');
});

teste('dia 30 em fevereiro, já em março: atrasada conta a partir de 28/02', () => {
  // olhando fevereiro a partir de março
  const a = abrir({ agora: '2027-03-02', storage: st([conta('c1', 'Luz', 30)]) });
  a.aba('contas'); a.$('contasAnterior').click();
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de fevereiro');
  assert.strictEqual(situacao(a, 'Luz').texto, 'Venceu há 2 dias (dia 28)');
  a.fechar();
});

teste('ordem: atrasadas primeiro, depois as que vencem logo, abertas e pagas', comApp({ agora: '2026-12-15', storage: st(
  [conta('a', 'Água', 20), conta('b', 'Luz', 5), conta('c', 'Gás', 16), conta('d', 'Internet', 1)],
  [gasto(5000, 'conta:d', '2026-12-01', { contaId: 'd', mesConta: '2026-12' })]) }, a => {
  a.aba('contas');
  const nomes = [...a.d.querySelectorAll('#contasLista .conta-nome')].map(x => x.lastChild.textContent);
  assert.deepStrictEqual(nomes, ['Luz', 'Gás', 'Água', 'Internet']);
  assert.strictEqual(a.texto('faixaContas'), '🧾 2 contas pra pagar logo (tem atrasada) ›');
  assert.ok(a.$('faixaContas').classList.contains('atrasada'));
}));

teste('faixa no Anotar leva para Contas', comApp({ agora: '2026-12-10', storage: st([conta('c1', 'Luz', 10)]) }, a => {
  assert.strictEqual(a.$('faixaContas').hidden, false);
  a.$('faixaContas').click();
  assert.ok(a.$('telaContas').classList.contains('ativa'));
}));

/* ---------- Pagar e desmarcar ---------- */
teste('pagar: pede o valor (já com o de costume), cria gasto "conta:<id>" e marca paga', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10, 18000, '💡'), conta('c2', 'Água', 20, 9000)]) }, a => {
  a.aba('contas');
  situacao(a, 'Luz').el.querySelector('.conta-meio').click();
  assert.match(a.janela().textContent, /Quanto você pagou de Luz\?/);
  assert.strictEqual(a.visor(), '180');
  a.digitar('<<<175,3'); a.clicarJanela('Marcar como paga');
  const g = a.gastos()[0];
  assert.deepStrictEqual([g.valor, g.cat, g.data, g.contaId, g.mesConta, g.nomeConta, g.emojiConta], [17530, 'conta:c1', '2026-12-09', 'c1', '2026-12', 'Luz', '💡']);
  const s = situacao(a, 'Luz');
  assert.strictEqual(s.tipo, 'paga');
  assert.strictEqual(s.texto, '✔ Paga hoje');
  assert.match(s.el.textContent, /R\$ 175,30/);
  assert.strictEqual(a.texto('topoValor'), 'R$ 175,30');
  assert.strictEqual(a.$('seloContas').hidden, true);
  assert.match(a.texto('contasResumo'), /1 de 2 pagas/);
  assert.match(a.texto('contasResumo'), /Pago: R\$ 175,30 · Falta mais ou menos R\$ 90,00/);
  assert.match(a.aviso(), /Luz paga: R\$ 175,30/);
}));

teste('pagar a última: "Todas pagas!"', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10, 18000)]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-marca').click();
  a.clicarJanela('Marcar como paga');
  assert.match(a.texto('contasResumo'), /Todas pagas!/);
}));

teste('conta paga aparece em Meu mês com o nome da conta', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Cartão de crédito', 10, 0, '💳')]) }, a => {
  a.aba('contas');
  a.d.querySelector('.conta-meio').click();
  a.digitar('640'); a.clicarJanela('Marcar como paga');
  a.aba('mes');
  assert.match(a.texto('visaoResumo'), /💳Cartão de créditoR\$ 640,00/);
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  assert.match(a.texto('visaoDias'), /Cartão de crédito · conta paga/);
}));

teste('pagar sem valor não deixa confirmar', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Jorjão', 0)]) }, a => {
  a.aba('contas'); a.d.querySelector('.conta-meio').click();
  assert.strictEqual(a.botaoJanela('Marcar como paga').disabled, true);
}));

teste('Desfazer depois de pagar desmarca', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10, 18000)]) }, a => {
  a.aba('contas'); a.d.querySelector('.conta-meio').click(); a.clicarJanela('Marcar como paga');
  a.desfazer();
  assert.strictEqual(a.gastos().length, 0);
  assert.strictEqual(situacao(a, 'Luz').tipo, 'logo');
}));

teste('desmarcar pede confirmação, tira o gasto; Desfazer devolve', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10)],
  [gasto(18000, 'conta:c1', '2026-12-05', { contaId: 'c1', mesConta: '2026-12', nomeConta: 'Luz' })]) }, a => {
  a.aba('contas');
  assert.strictEqual(situacao(a, 'Luz').texto, '✔ Paga dia 5/12');
  a.d.querySelector('.conta-marca').click();
  assert.match(a.janela().textContent, /Desmarcar a conta de Luz\? O gasto de R\$ 180,00 sai da lista\./);
  a.clicarJanela('Sim, desmarcar');
  assert.strictEqual(a.gastos().length, 0);
  assert.strictEqual(situacao(a, 'Luz').tipo, 'logo');
  a.desfazer();
  assert.strictEqual(a.gastos().length, 1);
  assert.strictEqual(situacao(a, 'Luz').tipo, 'paga');
}));

teste('desmarcar: "Não" mantém paga', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10)],
  [gasto(18000, 'conta:c1', '2026-12-05', { contaId: 'c1', mesConta: '2026-12' })]) }, a => {
  a.aba('contas'); a.d.querySelector('.conta-marca').click(); a.clicarJanela('Não');
  assert.strictEqual(a.gastos().length, 1);
}));

teste('pagamento de um mês não vale para o outro', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10)],
  [gasto(18000, 'conta:c1', '2026-11-08', { contaId: 'c1', mesConta: '2026-11' })]) }, a => {
  a.aba('contas');
  assert.strictEqual(situacao(a, 'Luz').tipo, 'logo');
  a.$('contasAnterior').click();
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de novembro');
  assert.strictEqual(situacao(a, 'Luz').texto, '✔ Paga dia 8/11');
}));

teste('pagar conta de um mês passado grava mesConta daquele mês e data de hoje', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10, 100)]) }, a => {
  a.aba('contas'); a.$('contasAnterior').click();
  a.d.querySelector('.conta-meio').click(); a.clicarJanela('Marcar como paga');
  const g = a.gastos()[0];
  assert.deepStrictEqual([g.mesConta, g.data], ['2026-11', '2026-12-09']);
  assert.strictEqual(situacao(a, 'Luz').tipo, 'paga');
}));

teste('Contas: dá para ver só até o mês que vem; virada dezembro → janeiro mostra o ano', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10)]) }, a => {
  a.aba('contas');
  assert.strictEqual(a.$('contasSeguinte').disabled, false);
  a.$('contasSeguinte').click();
  assert.strictEqual(a.texto('contasMesNome'), 'Contas de janeiro de 2027');
  assert.strictEqual(a.$('contasSeguinte').disabled, true);
  assert.strictEqual(situacao(a, 'Luz').texto, 'Vence dia 10');
}));

/* ---------- Cadastrar, mudar, apagar ---------- */
teste('nova conta pelos botões rápidos (chip) com dia e valor', comApp({ agora: '2026-12-01', storage: st([]) }, a => {
  a.aba('contas');
  assert.match(a.texto('contasLista'), /Nenhuma conta ainda/);
  a.$('btnNovaConta').click();
  [...a.janela().querySelectorAll('.chip')].find(b => /Luz/.test(b.textContent)).click();
  assert.strictEqual(a.janela().querySelector('.campo-texto').value, 'Luz');
  const [menos, mais] = a.janela().querySelectorAll('.contador-botao');
  mais.click(); mais.click(); // 10 -> 12
  assert.strictEqual(a.janela().querySelector('.contador-valor').textContent, 'Dia 12');
  a.janela().querySelector('.campo-valor').click();
  a.digitar('95'); a.clicarJanela('Usar este valor');
  a.clicarJanela('Salvar');
  const c = a.ler('meusGastos.contas')[0];
  assert.deepStrictEqual([c.nome, c.emoji, c.dia, c.valor], ['Luz', '💡', 12, 9500]);
  assert.match(a.aviso(), /Conta cadastrada: Luz/);
}));

teste('chip de conta que já existe não aparece', comApp({ agora: '2026-12-01' }, a => {
  a.aba('contas'); a.$('btnNovaConta').click();
  const chips = [...a.janela().querySelectorAll('.chip')].map(b => b.textContent);
  assert.ok(!chips.some(t => /Jorjão|Cartão/.test(t)), chips.join(','));
  assert.ok(chips.some(t => /Luz/.test(t)));
}));

teste('contador do dia: − no 1 vira "Sem dia certo", depois 31; + no 31 vira "Sem dia certo", depois 1', comApp({ agora: '2026-12-01', storage: st([]) }, a => {
  a.aba('contas'); a.$('btnNovaConta').click();
  const [menos, mais] = a.janela().querySelectorAll('.contador-botao');
  const v = () => a.janela().querySelector('.contador-valor').textContent;
  for (let i = 0; i < 9; i++) menos.click();
  assert.strictEqual(v(), 'Dia 1');
  menos.click(); assert.strictEqual(v(), 'Sem dia certo');
  menos.click(); assert.strictEqual(v(), 'Dia 31');
  mais.click(); assert.strictEqual(v(), 'Sem dia certo');
  mais.click(); assert.strictEqual(v(), 'Dia 1');
}));

teste('conta sem nome não salva', comApp({ agora: '2026-12-01', storage: st([]) }, a => {
  a.aba('contas'); a.$('btnNovaConta').click();
  a.janela().querySelector('.campo-texto').value = '   ';
  a.clicarJanela('Salvar');
  assert.ok(a.janela().querySelector('.campo-texto').classList.contains('erro'));
  assert.deepStrictEqual(a.ler('meusGastos.contas'), []);
}));

teste('mudar conta (lápis): nome, dia "sem dia certo" e tirar valor fixo', comApp({ agora: '2026-12-01', storage: st([conta('c1', 'Carnê', 5, 12000)]) }, a => {
  a.aba('contas'); a.d.querySelector('.conta-editar').click();
  assert.match(a.janela().textContent, /Mudar a conta/);
  a.janela().querySelector('.campo-texto').value = 'Carnê Casas Bahia';
  const [menos] = a.janela().querySelectorAll('.contador-botao');
  for (let i = 0; i < 5; i++) menos.click();
  a.janela().querySelector('.campo-valor').click();
  a.clicarJanela('Sem valor fixo');
  assert.strictEqual(a.janela().querySelector('.campo-valor').textContent, 'Sem valor fixo');
  a.clicarJanela('Salvar');
  const c = a.ler('meusGastos.contas')[0];
  assert.deepStrictEqual([c.nome, c.dia, c.valor], ['Carnê Casas Bahia', 0, 0]);
  assert.strictEqual(situacao(a, 'Carnê').texto, 'Sem dia certo');
}));

teste('apagar conta pede confirmação; pagamentos continuam nos gastos', comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10, 18000, '💡')]) }, a => {
  a.aba('contas'); a.d.querySelector('.conta-meio').click(); a.clicarJanela('Marcar como paga');
  a.d.querySelector('.conta-editar').click();
  a.clicarJanela('Apagar esta conta');
  assert.match(a.janela().textContent, /Apagar a conta de Luz\?/);
  a.clicarJanela('Sim, apagar');
  assert.deepStrictEqual(a.ler('meusGastos.contas'), []);
  assert.strictEqual(a.gastos().length, 1);
  assert.strictEqual(a.texto('topoValor'), 'R$ 180,00');
  assert.strictEqual(a.janelas().length, 0, 'fecha as duas janelas');
}));

teste('conta apagada ainda mostra o nome no gasto (depois de abrir o app de novo)', comApp({ agora: '2026-12-09', storage: st([],
  [gasto(18000, 'conta:sumiu', '2026-12-05', { contaId: 'sumiu', mesConta: '2026-12', nomeConta: 'Luz', emojiConta: '💡' })]) }, a => {
  a.aba('mes');
  assert.match(a.texto('visaoResumo'), /💡LuzR\$ 180,00/);
}));

pendente('conta apagada ainda mostra o nome no gasto (sem fechar o app)',
  'BUG médio (QA-03): nomesDeContasPagas só é montado ao abrir (app.js linha 111); depois de apagar a conta o gasto vira "🧾 Conta" até reabrir',
  comApp({ agora: '2026-12-09', storage: st([conta('c1', 'Luz', 10, 18000, '💡')]) }, a => {
    a.aba('contas'); a.d.querySelector('.conta-meio').click(); a.clicarJanela('Marcar como paga');
    a.d.querySelector('.conta-editar').click();
    a.clicarJanela('Apagar esta conta'); a.clicarJanela('Sim, apagar');
    a.aba('mes');
    assert.match(a.texto('visaoResumo'), /Luz/);
  }));

teste('pagamento de conta sem nome guardado e conta apagada aparece como "Conta"', comApp({ agora: '2026-12-09', storage: st([],
  [gasto(500, 'conta:x', '2026-12-05', { contaId: 'x', mesConta: '2026-12' })]) }, a => {
  a.aba('mes');
  assert.match(a.texto('visaoResumo'), /🧾ContaR\$ 5,00/);
}));

pendente('na primeira vez que abre, o cartão não aparece como atrasado de um mês em que o app nem existia',
  'USABILIDADE média (QA-05): instalado em 24/12, o Cartão (dia 10) já abre como "Venceu há 14 dias", com selo vermelho e faixa no Anotar',
  comApp({ agora: '2026-12-24' }, a => {
    assert.strictEqual(a.$('seloContas').hidden, true, 'selo: ' + a.texto('seloContas') + ' / faixa: ' + a.texto('faixaContas'));
  }));

pendente('conta que vence dia 1º avisa nos últimos dias do mês anterior ("vence em 2 dias")',
  'USABILIDADE baixa (QA-11): contasPreocupantes() só olha o mês atual; no dia 30/12 a conta de 01/01 não aparece como "vence logo"',
  comApp({ agora: '2026-12-30', storage: st([conta('c1', 'Internet', 1)], [gasto(9900, 'conta:c1', '2026-12-01', { contaId: 'c1', mesConta: '2026-12' })]) }, a => {
    assert.strictEqual(a.$('seloContas').hidden, false);
  }));
