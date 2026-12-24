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
  // W-03/W-10: o "✔ Já paguei" de cada conta diz a conta e o mês; o quadradinho (mesma ação) fica fora do leitor e do Tab
  const paguei = [...a.d.querySelectorAll('.conta-paguei')].map(nome);
  assert.ok(paguei.includes('Já paguei Luz de dezembro') && paguei.includes('Já paguei Água de dezembro'), paguei.join(' | '));
  assert.ok([...a.d.querySelectorAll('.conta-marca')].every(m => m.getAttribute('aria-hidden') === 'true' && m.tabIndex === -1));
  const nomes = [...a.d.querySelectorAll('#contasLista button:not([aria-hidden])')].map(nome).filter(Boolean);
  assert.strictEqual(new Set(nomes).size, nomes.length, 'nenhum nome repetido: ' + nomes.join(' | '));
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

/* ---------- A-03: Desfazer escondido de verdade ---------- */
teste('A-03: o aviso fora da tela é inerte e escondido do leitor; ao aparecer é falado uma vez, sem desenhos e com "reais"', async () => {
  const a = app();
  await espera(0);
  const av = a.$('aviso');
  assert.ok(av.hasAttribute('inert') && av.getAttribute('aria-hidden') === 'true', 'ao abrir o app o aviso (e o Desfazer) não é lido nem focado');
  assert.strictEqual(av.getAttribute('role'), null, 'o aviso visual não é mais a região viva (ela é a #falaLeitor)');
  a.anotar('12,5', 'lanche');
  await espera(0);
  assert.ok(!av.hasAttribute('inert') && !av.hasAttribute('aria-hidden'), 'à vista: dá para tocar no Desfazer');
  await espera(100);
  assert.strictEqual(a.$('falaLeitor').textContent, 'Anotado: 12 reais e 50 centavos em Lanche. Para voltar atrás, toque em Desfazer.');
  assert.strictEqual(a.$('falaLeitor').getAttribute('role'), 'status');
  // o desenho do aviso não é lido
  assert.strictEqual(a.$('avisoTexto').querySelector('.icone').getAttribute('aria-hidden'), 'true');
  // saiu (tocar no aviso fecha): volta a ser inerte e a frase velha some depois
  a.$('avisoTexto').click();
  await espera(0);
  assert.ok(av.hasAttribute('inert') && av.getAttribute('aria-hidden') === 'true');
  await espera(1600);
  assert.strictEqual(a.$('falaLeitor').textContent, '');
  assert.deepStrictEqual(a.erros, []);
});

/* ---------- A-05: fundo inerte com janela ou Natal aberto ---------- */
teste('A-05: com uma janela aberta topo, telas e barra ficam inertes; ao fechar voltam', async () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(700, 'casa', '2026-12-24')] } });
  a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  const fundo = ['header.topo', 'main', 'nav.barra'].map(s => a.d.querySelector(s));
  assert.ok(fundo.every(e => e.hasAttribute('inert')), 'fundo inerte');
  assert.ok(!a.janela().hasAttribute('inert'));
  await espera(5);
  // A-23: o foco vai para o título da janela
  assert.strictEqual(a.d.activeElement, a.janela().querySelector('.janela-titulo'));
  // janela por cima de janela: a de baixo também fica inerte
  const baixo = a.janela();
  a.janela().querySelector('.campo-valor').click();
  assert.strictEqual(a.janelas().length, 2);
  assert.ok(baixo.hasAttribute('inert'));
  a.clicarJanela('Cancelar');
  assert.ok(!baixo.hasAttribute('inert') && fundo.every(e => e.hasAttribute('inert')));
  a.clicarJanela('Cancelar');
  assert.ok(fundo.every(e => !e.hasAttribute('inert')), 'fechou: o fundo volta');
});

teste('A-05: a mensagem de Natal é uma janela (dialog com nome), com o foco no título e o fundo inerte', async () => {
  const a = app({ presente: true });
  const p = a.$('presente');
  assert.strictEqual(p.getAttribute('role'), 'dialog');
  assert.strictEqual(p.getAttribute('aria-modal'), 'true');
  assert.strictEqual(a.d.getElementById(p.getAttribute('aria-labelledby')).textContent, a.$('presenteTitulo').textContent);
  assert.strictEqual(a.d.querySelector('.presente-emoji').getAttribute('aria-hidden'), 'true');
  await espera(30);
  assert.ok(!p.hidden);
  assert.strictEqual(a.d.activeElement, a.$('presenteTitulo'));
  assert.ok(a.d.querySelector('main').hasAttribute('inert') && a.d.querySelector('nav.barra').hasAttribute('inert'));
  a.$('btnComecar').click();
  await espera(5);
  // depois do Começar abre o "Como usar" (U-10): o fundo continua inerte por causa dele, e não do Natal
  assert.ok(!p.hasAttribute('inert'));
  const ajuda = a.d.querySelector('.ajuda-fundo');
  if (ajuda && !ajuda.hidden) assert.ok(a.d.querySelector('main').hasAttribute('inert'));
});

/* ---------- A-02: rótulos ligados aos campos ---------- */
teste('A-02: na janela "Mudar este gasto" Valor, Anotação e Dia têm nome; as grades são grupos com nome', async () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(1250, 'casa', '2026-12-20')] } });
  a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  await espera(5);
  const j = a.janela();
  const rotuloDe = campo => { const l = j.querySelector(`label[for="${campo.id}"]`); return l && l.textContent; };
  const [nota, dia] = [j.querySelector('.campo-nota'), j.querySelector('input[type="date"]')];
  assert.strictEqual(rotuloDe(nota), 'Anotação (se quiser)');
  assert.strictEqual(rotuloDe(dia), 'Dia');
  const valor = j.querySelector('.campo-valor');
  const ids = valor.getAttribute('aria-labelledby').split(' ');
  assert.deepStrictEqual(ids.map(i => a.d.getElementById(i).textContent), ['Valor', 'R$ 12,50']);
  const grade = j.querySelector('.categorias');
  assert.strictEqual(grade.getAttribute('role'), 'group');
  assert.strictEqual(a.d.getElementById(grade.getAttribute('aria-labelledby')).textContent, 'Foi com o quê?');
  // A-06: o tipo escolhido diz que está escolhido
  assert.strictEqual(grade.querySelector('.categoria[data-cat="casa"]').getAttribute('aria-pressed'), 'true');
  grade.querySelector('.categoria[data-cat="lanche"]').click();
  await espera(0);
  assert.strictEqual(grade.querySelector('.categoria[data-cat="lanche"]').getAttribute('aria-pressed'), 'true');
  assert.strictEqual(grade.querySelector('.categoria[data-cat="casa"]').getAttribute('aria-pressed'), 'false');
});

teste('A-02: campo da Lista tem rótulo; anotação e nome do tipo também', async () => {
  const a = app();
  const l = a.d.querySelector('label[for="campoItem"]');
  assert.ok(l && l.textContent === 'O que precisa comprar?');
  a.$('btnNota').click();
  await espera(5);
  const c = a.janela().querySelector('input');
  assert.ok(a.janela().querySelector(`label[for="${c.id}"]`));
  a.clicarJanela('Cancelar');
  a.w.MG.tipos.editarTipo(null, () => {});
  await espera(5);
  const nomeTipo = a.janela().querySelector('input');
  assert.strictEqual(a.janela().querySelector(`label[for="${nomeTipo.id}"]`).textContent, 'Nome');
  const desenhos = a.janela().querySelector('.grade-emoji');
  assert.strictEqual(desenhos.getAttribute('role'), 'group');
});

/* ---------- A-06, A-12, A-19, A-20, A-14 ---------- */
teste('A-06: Hoje / Ontem / Outro dia dizem qual está escolhido; A-20: "23/12" é falado por extenso', async () => {
  const a = app();
  a.digitar('5'); a.$('btnProximo').click();
  const dias = () => [...a.d.querySelectorAll('.dia')].map(b => b.getAttribute('aria-pressed'));
  assert.deepStrictEqual(dias(), ['true', 'false', 'false']);
  a.d.querySelector('.dia[data-dia="1"]').click();
  await espera(0);
  assert.deepStrictEqual(dias(), ['false', 'true', 'false']);
  a.escolherOutroDia('2026-12-20');
  await espera(0);
  assert.deepStrictEqual(dias(), ['false', 'false', 'true']);
  assert.strictEqual(a.$('btnOutroDia').getAttribute('aria-label'), 'Outro dia: 20 de dezembro');
});

teste('A-12: o campo de data escondido não é parada do Tab nem é lido; quando aparece, volta a ser', async () => {
  const a = app();
  const c = a.$('campoData');
  assert.strictEqual(c.getAttribute('tabindex'), '-1');
  assert.strictEqual(c.getAttribute('aria-hidden'), 'true');
  c.classList.remove('campo-data-escondido');
  await espera(0);
  assert.strictEqual(c.getAttribute('tabindex'), null);
  assert.strictEqual(c.getAttribute('aria-hidden'), null);
  c.classList.add('campo-data-escondido');
  await espera(0);
  assert.strictEqual(c.getAttribute('tabindex'), '-1');
});

teste('A-19: abas com selo dizem o número por extenso; A-07: os desenhos das abas não são lidos', async () => {
  const a = app({ storage: { 'meusGastos.lista': [{ id: 'i1', texto: 'Blusa', feito: false }, { id: 'i2', texto: 'Pão', feito: false }] } });
  await espera(0);
  assert.strictEqual(a.d.querySelector('.aba[data-aba="lista"]').getAttribute('aria-label'), 'Lista, 2 para comprar');
  assert.ok([...a.d.querySelectorAll('.aba-icone')].every(e => e.getAttribute('aria-hidden') === 'true'));
  a.aba('lista');
  a.d.querySelector('.lista-marca').click(); a.d.querySelector('.lista-marca').click();
  await espera(0);
  assert.strictEqual(a.d.querySelector('.aba[data-aba="lista"]').getAttribute('aria-label'), null, 'sem selo, o nome volta a ser o texto');
});

teste('A-14: ◀ e ▶ falam o mês novo', async () => {
  const a = app();
  a.aba('mes');
  a.$('mesAnterior').click();
  await espera(100);
  assert.strictEqual(a.$('falaLeitor').textContent, 'Novembro de 2026');
});

teste('A-07: desenhos do começo e do fim dos botões ficam escondidos do leitor; o texto continua igual', async () => {
  const a = app({ storage: { 'meusGastos.contas': [conta('cartao', 'Cartão de crédito', { tipo: 'compras', valor: 0, dia: 10 })], 'meusGastos.v1': [gasto(5000, 'casa', '2026-12-02', { forma: 'cartao', fatura: '2026-12' })] } });
  a.aba('contas');
  await espera(0);
  const ver = [...a.d.querySelectorAll('.conta-ver, .conta-paguei')];
  assert.ok(ver.length >= 1);
  ver.forEach(b => {
    const lido = [...b.childNodes].filter(n => !(n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true')).map(n => n.textContent).join('');
    assert.ok(!/[✔🛍]/u.test(lido), 'lido: ' + lido);
  });
  assert.match(a.d.querySelector('.conta-paguei, .conta-ver').textContent, /^[✔🛍]/u, 'na tela o desenho continua');
  // botão só com desenho continua com nome
  a.d.querySelector('.conta-editar').click();
  await espera(5);
  const emojis = [...a.janela().querySelectorAll('.emoji-opcao')];
  assert.ok(emojis.every(b => b.textContent && !b.querySelector('[aria-hidden]')), 'a grade de desenhos não é escondida');
  assert.deepStrictEqual(a.erros, []);
});

/* ---------- A-11: valor digitado falado ---------- */
teste('A-11: o visor tem região viva discreta: "Valor: 12 reais e 50 centavos" uma vez depois de digitar; vírgula tem nome', async () => {
  const a = app();
  const t = a.$('tecladoPrincipal');
  const fala = t.querySelector('.visor-fala');
  assert.strictEqual(fala.getAttribute('aria-live'), 'polite');
  assert.ok(t.querySelector('.visor-numero').closest('[aria-hidden="true"]'), 'número escondido do leitor (ele ou o pai)');
  assert.strictEqual(t.querySelector('.visor-moeda').getAttribute('aria-hidden'), 'true');
  assert.strictEqual(t.querySelector('.tecla-virgula').getAttribute('aria-label'), 'vírgula');
  assert.strictEqual(fala.textContent, 'Valor: zero reais');
  t.querySelector('.tecla[data-tecla="1"]').focus();
  a.digitar('12,5');
  await espera(100);
  assert.strictEqual(fala.textContent, 'Valor: zero reais', 'não fala a cada tecla');
  await espera(450);
  assert.strictEqual(fala.textContent, 'Valor: 12 reais e 50 centavos');
});

teste('W-07: o visor falado acompanha o valor posto pelo app (janela de pagar com sugestão; zero depois de anotar)', async () => {
  const a = app({ agora: '2026-12-09', storage: { 'meusGastos.contas': [{ id: 'luz', nome: 'Luz', emoji: '💡', valor: 12500, dia: 10, tipo: 'fixa', criada: '2026-11-01' }] } });
  a.aba('contas');
  a.d.querySelector('#contasLista .conta-paguei').click();
  const fala = a.janela().querySelector('.visor-fala');
  assert.strictEqual(fala.textContent, 'Valor: 125 reais', 'a sugestão R$ 125,00 é o que o leitor lê');
  a.clicarJanela('Cancelar');
  a.aba('anotar');
  const t = a.$('tecladoPrincipal');
  t.querySelector('.tecla[data-tecla="1"]').focus();
  a.digitar('23,9');
  await espera(500);
  assert.strictEqual(t.querySelector('.visor-fala').textContent, 'Valor: 23 reais e 90 centavos');
  a.$('btnProximo').click();
  a.d.querySelector('#categorias .categoria[data-cat="lanche"]').click();
  await espera(10);
  assert.strictEqual(t.querySelector('.visor-fala').textContent, 'Valor: zero reais', 'depois de anotar, o visor volta a zero também para o leitor');
});

/* ---------- A-13, A-16, A-18 ---------- */
teste('A-13: nome vazio diz o erro em texto (tipo e conta), com aria-invalid', async () => {
  const a = app();
  a.w.MG.tipos.editarTipo(null, () => {});
  a.clicarJanela('Salvar');
  const campo = a.janela().querySelector('input');
  const erro = a.d.getElementById(campo.getAttribute('aria-describedby'));
  assert.strictEqual(erro.textContent, 'Escreva o nome do tipo.');
  assert.ok(!erro.hidden);
  assert.strictEqual(campo.getAttribute('aria-invalid'), 'true');
  a.clicarJanela('Cancelar');
  a.aba('contas'); a.$('btnNovaConta').click();
  a.clicarJanela('Salvar');
  const nomeConta = [...a.janela().querySelectorAll('input')].find(i => i.placeholder === 'Ex.: Luz');
  assert.strictEqual(a.d.getElementById(nomeConta.getAttribute('aria-describedby')).textContent, 'Escreva o nome da conta.');
  assert.strictEqual(nomeConta.getAttribute('aria-invalid'), 'true');
  assert.strictEqual(a.janelas().length, 1, 'não salvou');
});

teste('A-16: títulos: perguntas da tela de anotar, título das janelas (h2) e grupos de Contas', async () => {
  const a = app({ agora: '2026-12-24', storage: { 'meusGastos.contas': [conta('luz', 'Luz', { dia: 5, criada: '2026-10-01' })] } });
  assert.ok([...a.d.querySelectorAll('.pergunta')].every(p => p.getAttribute('role') === 'heading'));
  a.$('btnNota').click();
  assert.strictEqual(a.janela().querySelector('.janela-titulo').tagName, 'H2');
  a.clicarJanela('Cancelar');
  a.aba('contas');
  await espera(0);
  const grupos = [...a.d.querySelectorAll('.contas-grupo, .devo-titulo')];
  assert.ok(grupos.length > 0 && grupos.every(g => g.getAttribute('role') === 'heading'));
});

teste('A-18: a linha do tipo também lê a porcentagem e o "Mês passado"; A-07: a grade de desenhos tem nomes em português', async () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(12000, 'presentes', '2026-12-05'), gasto(5000, 'presentes', '2026-11-05'), gasto(8000, 'casa', '2026-12-06')] } });
  a.aba('mes');
  const linha = [...a.d.querySelectorAll('.tipo-linha')].find(l => /Presentes/.test(l.getAttribute('aria-label')));
  assert.strictEqual(linha.getAttribute('aria-label'), 'Presentes, 120 reais. Toque para ver os gastos');
  const desc = linha.getAttribute('aria-describedby').split(' ').map(i => { const e = a.d.getElementById(i); return e.getAttribute('aria-label') || e.textContent; });
  assert.deepStrictEqual(desc, ['60%', 'Mês passado: 50 reais, 70 reais a mais']);
  a.w.MG.tipos.editarTipo(null, () => {});
  const nomes = [...a.janela().querySelectorAll('.emoji-opcao')].map(nome);
  assert.ok(nomes.includes('carrinho de compras') && nomes.includes('remédio') && nomes.every(Boolean));
});

teste('"R$" por extenso nos valores grandes: total do topo, total do mês e valor do passo 2 (na tela continua R$)', async () => {
  const a = app({ storage: { 'meusGastos.v1': [gasto(46708, 'casa', '2026-12-05')] } });
  await espera(30);
  assert.strictEqual(nome(a.$('topoTotal')), 'Este mês: 467 reais e 8 centavos. Ver o meu mês');
  a.aba('mes');
  await espera(0);
  assert.strictEqual(a.$('mesTotal').getAttribute('aria-hidden'), 'true');
  assert.strictEqual(a.$('mesTotalFala').textContent, '467 reais e 8 centavos');
  assert.strictEqual(a.texto('mesTotal'), 'R$ 467,08');
  a.aba('anotar'); a.digitar('12,5'); a.$('btnProximo').click();
  await espera(0);
  assert.strictEqual(a.$('passo2ValorFala').textContent, '12 reais e 50 centavos');
});
