/* Robustez depois de anos de uso (docs/ROBUSTEZ.md): muitos dados, dados estragados em cada chave, celular cheio,
   duas janelas do app abertas, relógio mudado, fuso e o "R$" que não quebra da linha do número (U-09). */
const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto, textoCru } = require('./lib/app.cjs');
const { gerar } = require('../tools/gerar-dados.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const espera = ms => new Promise(r => setTimeout(r, ms));
const CARTAO = { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: '2026-01-01' };
const LUZ = { id: 'luz', nome: 'Luz', emoji: '💡', valor: 12000, dia: 15, tipo: 'fixa', criada: '2026-12-01' };
/* Conta as gravações por chave (para ver que a lista grande não é regravada à toa) */
const contarGravacoes = w => {
  const original = w.Storage.prototype.setItem;
  w.__gravou = {};
  w.Storage.prototype.setItem = function (k, v) { w.__gravou[k] = (w.__gravou[k] || 0) + 1; return original.call(this, k, v); };
};
async function recuperar(a, conteudo) {
  const inp = a.$('arquivoCopia');
  const f = new a.w.File([typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  a.$('avisoTexto').textContent = '';
  inp.dispatchEvent(new a.w.Event('change', { bubbles: true }));
  for (let i = 0; i < 300 && !a.aviso(); i++) await espera(10);
  return a.aviso();
}
function guardar(a) {
  let blob = null;
  a.w.URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  a.$('btnCopia').click();
  const leitor = new a.w.FileReader();
  return new Promise(r => { leitor.onload = () => r(leitor.result); leitor.readAsText(blob); });
}
const J = x => JSON.parse(JSON.stringify(x)); // compara objetos da janela do jsdom com os daqui
const textoRuim = t => /NaN|undefined|\[object|Infinity/.test(t);

/* ---------- Anos de dados ---------- */
const CINCO_ANOS = gerar({ anos: 5, ate: '2026-12-24' });

teste('5 anos de dados (16 mil gastos): abre sem erro e sem regravar a lista; anotar grava a lista uma vez só', comApp({ agora: '2026-12-24T15:00', storage: CINCO_ANOS, antes: contarGravacoes }, a => {
  assert.deepStrictEqual(a.erros, []);
  assert.ok(a.w.MG.dados.gastos.length > 15000);
  assert.deepStrictEqual(a.w.__gravou, {}, 'abrir não grava nada (os dados já estavam certos)');
  a.anotar('12', 'lanche');
  assert.strictEqual(a.w.__gravou['meusGastos.v1'], 1, 'um gasto = uma gravação da lista');
  for (const aba of ['mes', 'contas', 'lista', 'anotar']) a.aba(aba);
  assert.strictEqual(a.w.__gravou['meusGastos.v1'], 1, 'olhar as telas não grava');
  assert.ok(!textoRuim(a.d.body.textContent));
}));

teste('5 anos: recuperar a mesma cópia não regrava a lista de gastos ("Esses gastos já estavam aqui")', comApp({ agora: '2026-12-24T15:00', storage: CINCO_ANOS, antes: contarGravacoes }, async a => {
  const copia = await guardar(a);
  a.w.__gravou = {};
  assert.strictEqual(await recuperar(a, copia), 'Esses gastos já estavam aqui.');
  assert.ok(!a.w.__gravou['meusGastos.v1'], 'nada de novo: a lista não é regravada');
  assert.deepStrictEqual(a.erros, []);
}));

teste('Dia a dia de um mês cheio aparece por partes, com "Mostrar mais dias" até o fim', comApp({ agora: '2026-12-24T15:00', storage: CINCO_ANOS }, a => {
  a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  const doMes = a.w.MG.contas.gastosDoMes(a.w.MG.dados.gastos, '2026-12').length;
  const itens = () => a.d.querySelectorAll('#visaoDias .item').length;
  const botao = a.d.querySelector('#visaoDias .botao-mais');
  assert.ok(itens() >= 40 && itens() < doMes, 'primeiro uns 40 gastos (dias inteiros): ' + itens() + ' de ' + doMes);
  assert.strictEqual(botao.hidden, false);
  assert.match(botao.textContent, /^Mostrar mais dias \(faltam \d+ dias\)$/);
  assert.strictEqual(a.d.querySelector('#visaoDias .dia-cabeca .dia-nome').textContent, 'Hoje');
  for (let i = 0; i < 40 && !botao.hidden; i++) botao.click();
  assert.strictEqual(itens(), doMes, 'no fim, todos os gastos do mês');
  assert.strictEqual(botao.hidden, true);
  assert.strictEqual(a.d.querySelectorAll('#visaoDias .dia-cabeca').length, 24, 'do dia 24 ao dia 1');
}));

teste('Procurar com muitos resultados: 50 de cada vez, com "Mostrar mais"', comApp({ agora: '2026-12-24T15:00', storage: CINCO_ANOS }, a => {
  a.aba('mes');
  a.$('btnProcurar').click();
  const campo = a.janela().querySelector('.campo-procurar');
  campo.value = 'farmacia'; campo.dispatchEvent(new a.w.Event('input'));
  const itens = () => a.janela().querySelectorAll('.procura-lista .compra-item').length;
  assert.strictEqual(itens(), 50);
  assert.match(a.janela().textContent, /Mostrando os 50 mais novos\. O total conta todos\./);
  [...a.janela().querySelectorAll('.botao-mais')].find(b => !b.hidden).click();
  assert.strictEqual(itens(), 100);
  assert.match(a.janela().textContent, /Mostrando os 100 mais novos/);
  // a busca diz o total de todos
  const n = +a.janela().querySelector('.procura-resumo').textContent.match(/^(\d+) gastos/)[1];
  assert.ok(n > 1000);
}));

teste('índice das consultas de contas dá o mesmo que olhar a lista toda (e some no fim, mesmo com erro)', comApp({ agora: '2026-12-24T15:00', storage: gerar({ anos: 1, ate: '2026-12-24' }) }, a => {
  const C = a.w.MG.contas, D = a.w.MG.dados;
  const meses = []; for (let m = 0; m < 14; m++) meses.push(a.w.MG.util.somarMesChave('2025-12', m));
  const contas = D.contas.map(c => c.id).concat(['naoexiste', '__proto__']);
  const olhar = () => contas.flatMap(id => meses.map(k => JSON.stringify([C.comprasDaConta(D, id, k).map(g => g.id), C.devidoNoMes(D, id, k),
    C.pagamentosDaFatura(D, id, k).map(p => p.id), (C.pagamentoAntigo(D, id, k) || {}).id, C.jaTemPagamento(D, id, k)])));
  const semIndice = olhar();
  const comIndice = C.comIndice(D, olhar);
  assert.deepStrictEqual(comIndice, semIndice);
  assert.ok(semIndice.some(x => x !== JSON.stringify([[], 0, [], null, false])), 'tem dados de verdade');
  // erro dentro: o índice sai; mudar os dados depois aparece na hora
  assert.throws(() => C.comIndice(D, () => { throw new Error('x'); }));
  const k = D.gastos.find(g => g.forma === 'cartao').fatura;
  const antes = C.devidoNoMes(D, 'cartao', k);
  D.gastos.push({ id: 'novo', valor: 100, cat: 'casa', data: k + '-01', criado: 1, forma: 'cartao', fatura: k });
  assert.strictEqual(C.devidoNoMes(D, 'cartao', k), antes + 100);
  assert.strictEqual(C.comIndice(D, () => C.devidoNoMes(D, 'cartao', k)), antes + 100);
}));

/* ---------- Dados estragados em cada chave ---------- */
const CHAVES = ['meusGastos.v1', 'meusGastos.categorias', 'meusGastos.contas', 'meusGastos.lista', 'meusGastos.ajustes',
  'meusGastos.pagamentos', 'meusGastos.estragados', 'meusGastos.estragadosOutros', 'meusGastos.aparencia', 'meusGastos.presenteVisto'];
const RUINS = ['{', 'null', '123', '"texto"', '[1,2,null]', '{"a":1}', '[{"id":5}]', 'true', '[[]]',
  '{"limite":"abc","inicio":5,"limiteDesde":7}', '[{"id":"a","texto":null,"feito":"s"}]',
  '[{"id":"c","nome":"X","tipo":"compras","dia":"zz","valor":"9","emoji":3}]', '[{"contaId":"c","mesConta":"2026-12","valor":5}]',
  '{"letra":5,"contraste":"x"}', '[{"id":"__proto__","nome":"__proto__"}]'];
teste('dado estragado em qualquer chave meusGastos.*: o app abre, mostra tudo sem "NaN" e continua anotando', () => {
  let n = 0;
  for (const k of CHAVES) for (const r of RUINS) {
    const a = abrir({ agora: '2026-12-24', completo: true, storage: { 'meusGastos.v1': [gasto(500, 'lanche', '2026-12-20')], [k]: r } });
    try {
      for (const aba of ['mes', 'contas', 'lista', 'anotar']) a.aba(aba);
      a.d.querySelector('.segmento[data-visao="dias"]').click();
      const tipo = a.d.querySelector('#categorias .categoria:not([data-cat="__novo"])');
      a.digitar('12'); a.$('btnProximo').click(); tipo.click();
      assert.deepStrictEqual(a.erros, [], k + ' = ' + r);
      assert.ok(!textoRuim(a.d.body.textContent), k + ' = ' + r + ': ' + (a.d.body.textContent.match(/.{20}(NaN|undefined|\[object|Infinity).{10}/s) || [''])[0]);
      assert.match(a.aviso(), /Anotado/, k + ' = ' + r);
      n++;
    } finally { a.fechar(); }
  }
  assert.strictEqual(n, CHAVES.length * RUINS.length);
});

teste('lista de gastos com texto estragado: o texto fica guardado à parte antes de qualquer gravação (nada se perde)', comApp({ agora: '2026-12-24', storage: { 'meusGastos.v1': '[{"id":"a","valor":100,"cat":"casa","data":"2026-12-01"},{"id"' } }, a => {
  const guardado = a.ler('meusGastos.estragadosOutros');
  assert.deepStrictEqual(guardado, [{ chave: 'meusGastos.v1', em: '2026-12-24', valor: '[{"id":"a","valor":100,"cat":"casa","data":"2026-12-01"},{"id"' }]);
  a.anotar('5', 'lanche');
  assert.strictEqual(a.gastos().length, 1, 'a lista nova começa do zero');
  assert.strictEqual(a.ler('meusGastos.estragadosOutros').length, 1, 'o estragado continua guardado');
  const b = a.recarregar();
  try { assert.strictEqual(b.ler('meusGastos.estragadosOutros').length, 1, 'abrir de novo não guarda outra vez'); } finally { b.fechar(); }
}));

teste('itens estragados de contas, pagamentos, tipos e lista vão para estragadosOutros; os bons ficam', comApp({ agora: '2026-12-24', storage: {
  'meusGastos.contas': [LUZ, { id: 7 }, { id: 'x', nome: 'Água', valor: 'abc', dia: 'zz', emoji: null, tipo: 'fixa' }],
  'meusGastos.pagamentos': [{ id: 'p1', contaId: 'luz', mesConta: '2026-11', valor: 12000, data: '2026-11-15' }, { contaId: 'luz', mesConta: '2026-12', valor: 5 }],
  'meusGastos.categorias': [{ id: 'casa', nome: 'Casa', emoji: '🏠', cor: '#8D6E63' }, null, { id: 'b', nome: 'Beleza' }],
  'meusGastos.lista': [{ id: 'l1', texto: 'arroz', feito: false }, null, { texto: 'feijão', feito: 'sim' }]
} }, a => {
  const D = a.w.MG.dados;
  assert.deepStrictEqual(J(D.contas.map(c => c.id)), ['luz', 'x']);
  assert.deepStrictEqual(J([D.contas[1].valor, D.contas[1].dia, D.contas[1].emoji]), [0, 10, '🧾'], 'conta com campos estragados fica com o padrão');
  assert.deepStrictEqual(J(D.pagamentos.map(p => p.id)), ['p1']);
  assert.deepStrictEqual(J(D.categorias.map(c => [c.id, c.emoji])), [['casa', '🏠'], ['b', '✨']]);
  assert.deepStrictEqual(J(D.lista.map(i => [i.texto, i.feito])), [['arroz', false], ['feijão', true]]);
  const fora = a.ler('meusGastos.estragadosOutros').map(x => [x.chave, x.valor]);
  assert.deepStrictEqual(fora, [
    ['meusGastos.categorias', [null]], ['meusGastos.contas', [{ id: 7 }]],
    ['meusGastos.pagamentos', [{ contaId: 'luz', mesConta: '2026-12', valor: 5 }]], ['meusGastos.lista', [null]]]);
}));

teste('limite estragado ("abc") sai e não aparece "R$ NaN"', comApp({ agora: '2026-12-24', storage: { 'meusGastos.ajustes': { limite: 'abc', limiteDesde: '2026-12', inicio: '2026-01-01' } } }, a => {
  a.aba('mes');
  assert.match(a.texto('mesLimite'), /Colocar um limite/);
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, undefined);
  assert.strictEqual(a.ler('meusGastos.ajustes').inicio, '2026-01-01');
}));

teste('lista estragada e sem espaço para guardar à parte: o app abre mas não grava por cima dela', comApp({ agora: '2026-12-24', antes: w => {
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (k, v) {
    if (k === 'meusGastos.estragadosOutros') throw new w.DOMException('cheio', 'QuotaExceededError');
    return original.call(this, k, v);
  };
}, storage: { 'meusGastos.v1': '[{"id":"a","valor":1' } }, a => {
  assert.deepStrictEqual(a.erros, []);
  a.anotar('5', 'lanche');
  assert.match(a.aviso(), /Não consegui guardar/);
  assert.strictEqual(a.w.localStorage.getItem('meusGastos.v1'), '[{"id":"a","valor":1', 'o texto estragado continua lá');
}));

/* ---------- Celular cheio (QuotaExceededError de verdade: o jsdom também tem limite) ---------- */
teste('celular cheio de verdade: o gasto não some em silêncio (aviso de erro, totais e dados como estavam) e a faixa avisa do espaço', comApp({ agora: '2026-12-24', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-01')] } }, a => {
  // outro app no mesmo endereço ocupa quase tudo (o limite do jsdom é 5 milhões de letras)
  let n = 4990000;
  for (; n > 0; n -= 500) { try { a.w.localStorage.setItem('outroApp.lixo', 'x'.repeat(n)); break; } catch (e) {} }
  const b = a.recarregar(); a.fechar();
  try {
    const antes = b.w.localStorage.getItem('meusGastos.v1');
    assert.ok(b.w.MG.armazem.espacoUsado() > 0.9, 'o app vê que o espaço está acabando: ' + b.w.MG.armazem.espacoUsado());
    b.aba('mes');
    assert.strictEqual(b.$('faixaCopia').hidden, false);
    assert.match(b.texto('faixaCopia'), /espaço do app neste celular está quase cheio \(\d+%\)\. Guarde uma cópia agora/);
    assert.ok(b.$('faixaCopia').classList.contains('faixa-espaco'));
    // ocupa o resto: agora não cabe mais nada
    for (let m = 20000; m > 0; m = Math.floor(m / 2)) { try { b.w.localStorage.setItem('outroApp.lixo2', (b.w.localStorage.getItem('outroApp.lixo2') || '') + 'x'.repeat(m)); } catch (e) {} }
    b.anotar('25', 'lanche');
    assert.match(b.aviso(), /^⚠️ Não consegui guardar/);
    assert.strictEqual(b.texto('topoValor'), 'R$ 10,00', 'o gasto não guardado não conta');
    assert.strictEqual(b.w.localStorage.getItem('meusGastos.v1'), antes, 'o que estava guardado continua igual');
    const c = b.recarregar();
    try {
      assert.strictEqual(c.gastos().length, 1);
      // espaço liberado: volta a anotar
      c.w.localStorage.removeItem('outroApp.lixo2'); c.w.localStorage.removeItem('outroApp.lixo');
      const d = c.recarregar();
      try {
        d.anotar('25', 'lanche');
        assert.match(d.aviso(), /Anotado/);
        assert.strictEqual(d.gastos().length, 2);
        d.aba('mes');
        assert.strictEqual(d.$('faixaCopia').classList.contains('faixa-espaco'), false);
      } finally { d.fechar(); }
    } finally { c.fechar(); }
  } finally { b.fechar(); }
}));

/* ---------- Duas janelas (abas) do app ao mesmo tempo ---------- */
/* No navegador, gravar numa aba manda o evento "storage" para a outra. No jsdom cada janela tem o seu
   armazenamento: copiamos o que mudou e mandamos o evento, como o navegador faz. */
function sincronizar(de, para) {
  const s = de.storage(), t = para.storage();
  for (const k of Object.keys(s)) if (s[k] !== t[k]) {
    para.w.localStorage.setItem(k, s[k]);
    para.w.dispatchEvent(new para.w.StorageEvent('storage', { key: k, newValue: s[k], oldValue: t[k] == null ? null : t[k], storageArea: para.w.localStorage }));
  }
}
teste('duas janelas abertas: o que uma anota não some quando a outra anota depois', async () => {
  const storage = { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-01')], 'meusGastos.contas': [CARTAO, LUZ] };
  const a = abrir({ agora: '2026-12-24', storage }), b = abrir({ agora: '2026-12-24', storage });
  try {
    a.anotar('20', 'lanche');
    sincronizar(a, b);
    b.anotar('30', 'farmacia');
    sincronizar(b, a);
    const ids = x => x.gastos().map(g => g.valor).sort((p, q) => p - q);
    assert.deepStrictEqual(ids(b), [1000, 2000, 3000], 'a janela B gravou com o gasto da A');
    assert.deepStrictEqual(ids(a), [1000, 2000, 3000]);
    await espera(60);
    assert.strictEqual(a.texto('topoValor'), 'R$ 60,00', 'a tela da A foi redesenhada');
    // pagar a luz em A aparece em B
    a.aba('contas');
    [...a.d.querySelectorAll('#contasLista .conta-marca')].find(x => /Luz/.test(x.parentNode.textContent)).click(); // Luz de dezembro
    a.clicarJanela('Marcar como paga');
    sincronizar(a, b);
    assert.ok(b.w.MG.dados.gastos.some(g => g.contaId === 'luz' && g.mesConta === '2026-12'), 'a Luz paga em A está em B');
    assert.deepStrictEqual(a.erros.concat(b.erros), []);
  } finally { a.fechar(); b.fechar(); }
});

teste('duas janelas: a janela (modal) aberta na outra fecha e avisa; tudo apagado na outra abre do zero', async () => {
  const storage = { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-01', { id: 'g1' })] };
  const a = abrir({ agora: '2026-12-24', storage }), b = abrir({ agora: '2026-12-24', storage });
  try {
    b.aba('mes');
    b.d.querySelector('.segmento[data-visao="dias"]').click();
    b.d.querySelector('#visaoDias .item-toque').click(); // "Mudar este gasto" aberto em B
    assert.ok(b.janela());
    a.aba('mes');
    a.d.querySelector('.segmento[data-visao="dias"]').click();
    a.d.querySelector('#visaoDias .item-apagar').click();
    a.clicarJanela('Sim, apagar');
    sincronizar(a, b);
    assert.strictEqual(b.janela(), null, 'a janela de mudar o gasto apagado fechou');
    assert.match(b.aviso(), /mudaram no app aberto em outra janela/);
    assert.strictEqual(b.w.MG.dados.gastos.length, 0);
    // limpou tudo em A (clear): B lê tudo de novo
    a.w.localStorage.clear();
    b.w.localStorage.clear();
    b.w.dispatchEvent(new b.w.StorageEvent('storage', { key: null, storageArea: b.w.localStorage }));
    assert.ok(b.w.MG.dados.categorias.length > 3, 'os tipos voltam aos do config.js');
    await espera(60);
    assert.deepStrictEqual(a.erros.concat(b.erros), []);
  } finally { a.fechar(); b.fechar(); }
});

teste('evento de outra chave (outro app no mesmo endereço) não mexe nos dados', comApp({ agora: '2026-12-24', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-01')] } }, a => {
  const antes = a.w.MG.dados.gastos;
  a.w.dispatchEvent(new a.w.StorageEvent('storage', { key: 'outroApp.x', newValue: '1', storageArea: a.w.localStorage }));
  assert.strictEqual(a.w.MG.dados.gastos, antes);
}));

/* ---------- Relógio do celular mudado ---------- */
teste('relógio adiantado e depois acertado: nada se perde; o gasto "do futuro" aparece no Procurar e conta quando o dia chega', comApp({ agora: '2027-03-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-12-01')] } }, a => {
  a.anotar('25', 'lanche'); // o relógio estava em 10/03/2027
  const b = a.recarregar({ agora: '2026-12-24' }); a.fechar();
  try {
    assert.deepStrictEqual(b.erros, []);
    assert.strictEqual(b.gastos().length, 2, 'os dois continuam guardados');
    assert.strictEqual(b.texto('topoValor'), 'R$ 10,00');
    b.aba('mes'); b.$('btnProcurar').click();
    const c = b.janela().querySelector('.campo-procurar'); c.value = 'lanche'; c.dispatchEvent(new b.w.Event('input'));
    assert.match(b.janela().textContent, /ainda vai vir/);
    for (const aba of ['contas', 'lista', 'anotar']) b.aba(aba);
    b.anotar('5', 'lanche');
    assert.strictEqual(b.gastos().length, 3);
    assert.strictEqual(new Set(b.gastos().map(g => g.id)).size, 3, 'ids diferentes mesmo com o relógio voltando');
    const d = b.recarregar({ agora: '2027-03-15' });
    try { assert.strictEqual(d.texto('topoValor'), 'R$ 25,00', 'em março de 2027 o gasto conta'); } finally { d.fechar(); }
  } finally { b.fechar(); }
}));

teste('relógio muito adiantado (2031) com contas e cópia: abre sem erro e sem "NaN"', comApp({ agora: '2031-06-01', storage: { 'meusGastos.contas': [CARTAO, LUZ],
  'meusGastos.v1': [gasto(5000, 'roupas', '2026-12-01', { forma: 'cartao', fatura: '2027-01' })], 'meusGastos.ajustes': { inicio: '2026-12-01', ultimaCopia: '2026-12-20', limite: 50000, limiteDesde: '2026-12' } } }, a => {
  for (const aba of ['mes', 'contas', 'lista', 'anotar']) a.aba(aba);
  a.aba('mes');
  assert.strictEqual(a.$('faixaCopia').hidden, false, 'lembra da cópia');
  assert.deepStrictEqual(a.erros, []);
  assert.ok(!textoRuim(a.d.body.textContent));
}));

/* ---------- Fuso horário ---------- */
teste('fuso: em qualquer fuso, o gasto das 23h50 é do dia de hoje e o da 0h10 de 1º de janeiro é do ano novo; horário de verão não muda as contas de dias', () => {
  const script = `
    const { abrir } = require(${JSON.stringify(path.join(__dirname, 'lib', 'app.cjs'))});
    const r = {};
    let a = abrir({ agora: '2026-12-24T23:50' }); a.anotar('5', 'lanche'); r.noite = a.gastos()[0].data; r.hoje = a.w.MG.util.hoje(); a.fechar();
    a = abrir({ agora: '2027-01-01T00:10' }); a.anotar('5', 'lanche'); r.anoNovo = a.gastos()[0].data; r.topo = a.texto('topoValor');
    const U = a.w.MG.util, C = a.w.MG.contas;
    r.dias = [U.diasEntre('2026-03-07', '2026-03-09'), U.diasEntre('2026-10-24', '2026-10-26'), U.diasEntre('2018-11-03', '2018-11-05'), U.diasEntre('2026-01-01', '2027-01-01')];
    r.fatura = [C.faturaDe('2026-03-01', { dia: 8 }), C.faturaDe('2026-03-02', { dia: 8 }), C.faturaDe('2026-10-25', { dia: 1 })];
    r.meses = [U.somarMesesData('2026-01-31', 1), U.somarMesesData('2026-03-08', 12)];
    r.erros = a.erros; a.fechar();
    console.log(JSON.stringify(r));`;
  for (const tz of ['America/Sao_Paulo', 'UTC', 'Asia/Tokyo', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/New_York', 'Europe/Lisbon', 'Australia/Lord_Howe']) {
    const p = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', env: Object.assign({}, process.env, { TZ: tz }) });
    assert.strictEqual(p.status, 0, tz + ': ' + p.stderr);
    const r = JSON.parse(p.stdout.trim().split('\n').pop());
    assert.deepStrictEqual(r, { noite: '2026-12-24', hoje: '2026-12-24', anoNovo: '2027-01-01', topo: 'R$ 5,00', dias: [2, 2, 2, 365],
      fatura: ['2026-03', '2026-04', '2026-11'], meses: ['2026-02-28', '2027-03-08'], erros: [] }, tz);
  }
});

/* ---------- U-09: o "R$" nunca quebra da linha do número ---------- */
teste('U-09: em nenhuma tela (e nas janelas) o "R$" fica separado do número por um espaço que quebra', comApp({ agora: '2026-12-24', completo: true, storage: {
  'meusGastos.contas': [CARTAO, LUZ, { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: '2026-01-01' }],
  'meusGastos.v1': [gasto(5000, 'roupas', '2026-11-20', { forma: 'cartao', fatura: '2026-12' }), gasto(9000, 'roupas', '2026-12-02', { forma: 'jorjao', fatura: '2027-01', grupo: 'g', parcela: 1, parcelas: 3 }),
    gasto(9000, 'roupas', '2027-01-02', { forma: 'jorjao', fatura: '2027-02', grupo: 'g', parcela: 2, parcelas: 3 }), gasto(2500, 'lanche', '2026-11-10'), gasto(1200, 'lanche', '2026-12-20', { nota: 'bolo R$ 12' })],
  'meusGastos.ajustes': { limite: 10000, limiteDesde: '2026-11', inicio: '2026-01-01' }
} }, a => {
  const quebra = [];
  const conferir = (onde, raiz) => {
    const t = textoCru(raiz || a.d.body);
    const m = t.match(/.{0,25}R\$[ \t\n]+-?\d.{0,10}/g);
    if (m) quebra.push(onde + ': ' + m.join(' | '));
  };
  conferir('abrir');
  a.aba('mes'); conferir('Meu mês');
  a.d.querySelector('.segmento[data-visao="dias"]').click(); conferir('Dia a dia');
  a.d.querySelector('#visaoResumo .tipo-linha').click(); conferir('gastos do tipo', a.janela()); a.janela().querySelector('.janela-botoes button').click();
  a.$('btnProcurar').click();
  const c = a.janela().querySelector('.campo-procurar'); c.value = 'roupas'; c.dispatchEvent(new a.w.Event('input')); conferir('Procurar', a.janela());
  a.clicarJanela('Fechar');
  a.$('btnLimite').click(); conferir('limite', a.janela()); a.clicarJanela('Cancelar');
  a.aba('contas'); conferir('Contas');
  a.d.querySelector('.conta-paguei').click(); conferir('pagar', a.janela()); a.clicarJanela('Cancelar');
  a.aba('anotar'); a.digitar('3450'); a.$('btnProximo').click(); conferir('passo 2');
  a.d.querySelector('#categorias .categoria[data-cat="lanche"]').click(); conferir('confirma valor alto', a.janela());
  a.clicarJanela('Sim, anotar'); conferir('aviso de anotado');
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click(); conferir('mudar gasto', a.janela());
  assert.deepStrictEqual(quebra, [], quebra.join('\n'));
  assert.match(textoCru(a.$('topoValor')), /^R\$\u00a0\d/);
  assert.strictEqual(textoCru(a.d.querySelector('#visaoDias .item-nota')), '📝 bolo R$\u00a012', 'na anotação também (só na tela)');
  assert.strictEqual(a.gastos().find(g => g.nota).nota, 'bolo R$ 12', 'o que ela escreveu fica guardado como ela escreveu');
  assert.deepStrictEqual(a.erros, []);
}));
