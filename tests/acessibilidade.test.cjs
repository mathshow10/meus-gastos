/* Acessibilidade (docs/revisao/acessibilidade.md, A-01 a A-23): nomes falados únicos, rótulos ligados aos campos,
   "Desfazer" escondido de verdade, fundo inerte com janela aberta, estados (aria-pressed), região viva do visor.
   Carrega todos os arquivos do app como no navegador (rosca, acessibilidade, aparência, ajuda e voltar). */
const assert = require('assert');
const { abrir, gasto } = require('./lib/app.cjs');
const { teste } = require('./lib/teste.cjs');

const espera = ms => new Promise(r => setTimeout(r, ms));
const app = (op = {}) => abrir(Object.assign({ agora: '2026-12-24', completo: true }, op));
const nome = e => (e.getAttribute('aria-label') || '').replace(/\u00a0/g, ' ');
const conta = (id, nomeConta, extra) => Object.assign({ id, nome: nomeConta, emoji: '💡', valor: 12000, dia: 10, tipo: 'fixa' }, extra || {});

/* ---------- A-01 e A-08: nomes únicos ---------- */
teste('A-01: no Dia a dia cada gasto tem nome próprio ("Lanche, 12 reais, hoje. Toque para mudar") e a lixeira diz o quê', () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(1200, 'lanche', '2026-12-24'), gasto(4550, 'farmacia', '2026-12-23', { nota: 'remédio 📝' })] } });
  a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  const toques = [...a.d.querySelectorAll('#visaoDias .item-toque')].map(nome);
  const lixeiras = [...a.d.querySelectorAll('#visaoDias .item-apagar')].map(nome);
  assert.deepStrictEqual(toques, ['Lanche, 12 reais, hoje. Toque para mudar', 'Farmácia, 45 reais e 50 centavos, ontem, remédio. Toque para mudar']);
  assert.deepStrictEqual(lixeiras, ['Apagar Lanche de 12 reais, hoje', 'Apagar Farmácia de 45 reais e 50 centavos, ontem']);
  assert.strictEqual(new Set(toques).size, toques.length);
  // o desenho do tipo não é lido (A-07); na tela continua igual
  assert.strictEqual(a.d.querySelector('#visaoDias .item-emoji').getAttribute('aria-hidden'), 'true');
  assert.deepStrictEqual(a.erros, []);
});

teste('A-01: nos gastos de uma janela (Procurar) cada botão diz valor, tipo e dia por extenso', () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(1200, 'lanche', '2026-12-03', { forma: 'cartao', fatura: '2027-01' })] } });
  a.aba('mes');
  const p = a.w.MG.telaMes.abrirProcura('lanche');
  assert.ok(p);
  const b = a.janela().querySelector('.compra-item');
  assert.strictEqual(nome(b), '12 reais, Lanche, 3 de dezembro de 2026, Cartão de crédito. Toque para mudar');
});

teste('A-08: contas e lista têm botões com o nome de cada uma', () => {
  const a = app({ storage: { 'meusGastos.contas': [conta('luz', 'Luz'), conta('agua', 'Água')], 'meusGastos.lista': [{ id: 'i1', texto: 'Blusa', feito: false }, { id: 'i2', texto: 'Creme', feito: true }] } });
  a.aba('contas');
  const marcas = [...a.d.querySelectorAll('.conta-marca')].map(nome);
  assert.ok(marcas.includes('Marcar Luz como paga') && marcas.includes('Marcar Água como paga'), marcas.join(' | '));
  const editar = [...a.d.querySelectorAll('.conta-editar')].map(nome);
  assert.ok(editar.includes('Mudar a conta Luz') && editar.includes('Mudar a conta Água'), editar.join(' | '));
  a.aba('lista');
  assert.deepStrictEqual([...a.d.querySelectorAll('.lista-tirar')].map(nome), ['Tirar Blusa da lista', 'Tirar Creme da lista']);
  // A-06: o item é uma caixinha de marcar
  const caixas = [...a.d.querySelectorAll('.lista-marca')];
  assert.deepStrictEqual(caixas.map(c => c.getAttribute('role') + ':' + c.getAttribute('aria-checked')), ['checkbox:false', 'checkbox:true']);
  assert.ok([...a.d.querySelectorAll('#sugestoes .chip')].every(c => /^Pôr .+ na lista$/.test(nome(c))));
});

/* ---------- utilidades do que é falado ---------- */
teste('textoFalado: tira desenhos, lê reais, datas e "3x" por extenso; esconderIcones não muda o que aparece', () => {
  const a = app();
  const U = a.w.MG.util;
  assert.strictEqual(U.falarReais(1250), '12 reais e 50 centavos');
  assert.strictEqual(U.falarReais(100), '1 real');
  assert.strictEqual(U.falarReais(5), '5 centavos');
  assert.strictEqual(U.falarReais(0), 'zero reais');
  assert.strictEqual(U.textoFalado('🍔 Lanche · 💳 Cartão 3x · 03/01/2027 · R$ 1.234,56 ›'), 'Lanche, Cartão em 3 vezes, 3 de janeiro de 2027, 1234 reais e 56 centavos');
  const p = a.d.createElement('p');
  p.textContent = '🔎 Procurar ✏️';
  U.esconderIcones(p);
  assert.strictEqual(p.textContent, '🔎 Procurar ✏️');
  assert.deepStrictEqual([...p.querySelectorAll('[aria-hidden="true"]')].map(s => s.textContent.trim()), ['🔎', '✏️']);
});
