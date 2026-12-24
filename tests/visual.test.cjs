/* Testes da parte visual: rosca, janelas acessíveis, tamanho da letra e contraste, "Como usar" e atalhos do ícone.
   Carrega rosca.js e acessibilidade.js antes do app (js/*.js), e aparencia.js e ajuda.js depois (como no index.html). */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { abrir } = require('./lib/app.cjs');
const { teste } = require('./lib/teste.cjs');

const DIR = path.resolve(process.env.APP_DIR || path.join(__dirname, '..'));
const ler = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const ANTES = ['rosca.js', 'acessibilidade.js'].map(ler);
const DEPOIS = ['aparencia.js', 'ajuda.js', 'voltar.js'].map(ler);
const HTML = ler('index.html');
const CABECA = (HTML.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>/) || [])[1];
const espera = ms => new Promise(r => setTimeout(r, ms));

function app(op = {}) {
  const a = abrir(Object.assign({ agora: '2026-12-24' }, op, {
    antes: w => {
      if (op.url) w.history.replaceState(null, '', op.url);
      if (CABECA) w.eval(CABECA);
      ANTES.forEach(s => w.eval(s));
    }
  }));
  DEPOIS.forEach(s => a.w.eval(s));
  return a;
}

teste('a página tem o script da cabeça que aplica letra e contraste antes de desenhar', () => {
  assert.ok(CABECA && /meusGastos\.aparencia/.test(CABECA));
  const a = app({ storage: { 'meusGastos.aparencia': { letra: 'muito', contraste: true } } });
  const c = a.d.documentElement.classList;
  assert.ok(c.contains('letra-muito-grande') && c.contains('contraste'));
  assert.deepStrictEqual(a.erros, []);
});

teste('rosca: uma fatia por tipo, porcentagem em texto e resumo para leitor de tela', () => {
  const a = app();
  a.anotar('30', 'roupas'); a.anotar('10', 'casa');
  a.aba('mes');
  const fatias = a.d.querySelectorAll('#visaoResumo .rosca .rosca-fatia');
  assert.strictEqual(fatias.length, 2);
  assert.strictEqual(fatias[0].getAttribute('stroke'), '#EC407A');
  const rotulo = a.d.querySelector('.rosca svg').getAttribute('aria-label');
  assert.match(rotulo, /Roupas 75%/); assert.match(rotulo, /Casa 25%/);
  assert.deepStrictEqual([...a.d.querySelectorAll('.tipo-pct')].map(e => e.textContent), ['75%', '25%']);
  assert.match(a.d.querySelector('.rosca-meio').textContent, /Total do mês.*R\$ 40,00/);
  assert.deepStrictEqual(a.erros, []);
});

teste('rosca: tocar num tipo (linha ou fatia) destaca a fatia e o item e abre os gastos dele (T-14)', () => {
  const a = app();
  a.anotar('30', 'roupas'); a.anotar('10', 'casa');
  a.aba('mes');
  assert.match(a.d.querySelector('.rosca-dica').textContent, /ver os gastos dele/);
  const linhas = a.d.querySelectorAll('.tipo-linha');
  linhas[1].click();
  assert.ok(linhas[1].classList.contains('destacado'));
  assert.strictEqual(linhas[1].getAttribute('aria-haspopup'), 'dialog');
  const fatias = a.d.querySelectorAll('.rosca-fatia');
  assert.ok(fatias[1].classList.contains('destacada') && fatias[0].classList.contains('apagada'));
  assert.match(a.d.querySelector('.rosca-meio').textContent, /Casa.*R\$ 10,00.*25% do mês/);
  assert.strictEqual(a.janelas().length, 1);
  assert.match(a.janela().textContent, /Casa — dezembro.*1 gasto · Total: R\$ 10,00/);
  a.clicarJanela('Fechar');
  // tocar na fatia de Roupas também abre a lista (e o destaque fica nela)
  fatias[0].dispatchEvent(new a.w.Event('click'));
  assert.ok(linhas[0].classList.contains('destacado') && !linhas[1].classList.contains('destacado'));
  assert.match(a.janela().textContent, /Roupas — dezembro.*R\$ 30,00/);
  a.clicarJanela('Fechar');
  fatias[0].dispatchEvent(new a.w.Event('click'));
  assert.ok(linhas[0].classList.contains('destacado'), 'tocar de novo não apaga o destaque');
  a.clicarJanela('Fechar');
  assert.strictEqual(a.janelas().length, 0);
});

teste('rosca: 99,6% não aparece como 100% quando há outro tipo (T-24)', () => {
  const a = app();
  a.anotar('999', 'farmacia'); a.clicarJanela('Sim, anotar'); a.anotar('3', 'casa'); // V-07: R$ 500 ou mais pergunta
  a.aba('mes');
  assert.deepStrictEqual([...a.d.querySelectorAll('.tipo-pct')].map(e => e.textContent), ['99%', 'menos de 1%']);
});

teste('rosca: nomes com HTML aparecem como texto', () => {
  const a = app({ storage: { 'meusGastos.categorias': [{ id: 'x', nome: '<img src=x onerror=alert(1)>', emoji: '✨', cor: '#123456' }] } });
  a.anotar('5', 'x'); a.aba('mes');
  assert.strictEqual(a.d.querySelectorAll('.rosca img').length, 0);
  assert.match(a.d.querySelector('.rosca svg').getAttribute('aria-label'), /<img/);
});

teste('janela: role dialog, aria-modal e nome pelo título', async () => {
  const a = app();
  a.anotar('7', 'casa'); a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  const j = a.d.querySelector('.janela');
  assert.strictEqual(j.getAttribute('role'), 'dialog');
  assert.strictEqual(j.getAttribute('aria-modal'), 'true');
  assert.strictEqual(a.d.getElementById(j.getAttribute('aria-labelledby')).textContent, 'Mudar este gasto');
});

teste('janela: tocar fora não fecha (não perde o que mudou); Esc fecha', () => {
  const a = app();
  a.anotar('7', 'casa'); a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-toque').click();
  const fundo = a.janela();
  fundo.dispatchEvent(new a.w.MouseEvent('click', { bubbles: true }));
  assert.strictEqual(a.janelas().length, 1);
  a.d.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.strictEqual(a.janelas().length, 0);
  // e o app continua funcionando depois
  a.anotar('3', 'lanche');
  assert.match(a.aviso(), /Anotado: R\$ 3,00/);
});

teste('janela de confirmar é nomeada pela pergunta, e o foco vai para dentro dela', async () => {
  const a = app();
  a.anotar('7', 'casa'); a.aba('mes');
  a.d.querySelector('.segmento[data-visao="dias"]').click();
  a.d.querySelector('#visaoDias .item-apagar').click();
  await espera(5); // a pergunta entra logo depois de a janela abrir
  assert.ok(a.d.querySelector('.janela').contains(a.d.activeElement)); // no jsdom não há layout; no Chromium vai para o 1º botão
  const j = a.d.querySelector('.janela');
  assert.match(a.d.getElementById(j.getAttribute('aria-labelledby')).textContent, /Apagar R\$ 7,00/);
});

teste('abas e segmentos dizem qual está escolhido (aria-current, aria-pressed; A-17)', async () => {
  const a = app();
  a.aba('contas');
  await espera(0);
  assert.strictEqual(a.d.querySelector('.aba[data-aba="contas"]').getAttribute('aria-current'), 'page');
  assert.strictEqual(a.d.querySelector('.aba[data-aba="anotar"]').getAttribute('aria-current'), null);
  a.aba('mes'); a.d.querySelector('.segmento[data-visao="dias"]').click();
  await espera(0);
  assert.strictEqual(a.d.querySelector('.segmento[data-visao="dias"]').getAttribute('aria-pressed'), 'true');
  assert.strictEqual(a.d.querySelector('.segmento[data-visao="resumo"]').getAttribute('aria-pressed'), 'false');
  assert.strictEqual(a.d.querySelector('.segmento').getAttribute('role'), null, 'não é mais um tablist pela metade');
});

teste('tamanho da letra: três botões, guarda em meusGastos.aparencia (não mexe em ajustes)', () => {
  const a = app({ storage: { 'meusGastos.ajustes': { limite: 50000 } } });
  const botoes = [...a.d.querySelectorAll('.botao-letra')].map(b => b.textContent);
  assert.deepStrictEqual(botoes.map(t => t.replace('Em uso', '').replace('A', '').trim()), ['Normal', 'Grande', 'Muito grande']);
  a.d.querySelector('.botao-letra[data-letra="grande"]').click();
  assert.ok(a.d.documentElement.classList.contains('letra-grande'));
  assert.strictEqual(a.d.querySelector('.botao-letra[data-letra="grande"]').getAttribute('aria-pressed'), 'true');
  assert.strictEqual(a.d.querySelector('.botao-letra[data-letra="normal"]').getAttribute('aria-pressed'), 'false');
  assert.strictEqual(a.ler('meusGastos.aparencia').letra, 'grande');
  a.d.querySelector('.botao-letra[data-letra="muito"]').click();
  assert.ok(a.d.documentElement.classList.contains('letra-muito-grande') && !a.d.documentElement.classList.contains('letra-grande'));
  assert.strictEqual(a.ler('meusGastos.ajustes').limite, 50000); // ajustes pode ganhar outros campos (ex.: inicio), mas o limite fica igual
});

teste('mais contraste: interruptor liga e desliga, com o estado em texto', () => {
  const a = app();
  const sw = a.$('btnContraste');
  assert.strictEqual(sw.getAttribute('role'), 'switch');
  sw.click();
  assert.ok(a.d.documentElement.classList.contains('contraste'));
  assert.strictEqual(sw.getAttribute('aria-checked'), 'true');
  assert.strictEqual(sw.querySelector('.interruptor-estado').textContent, 'Ligado');
  assert.strictEqual(a.ler('meusGastos.aparencia').contraste, true);
  sw.click();
  assert.ok(!a.d.documentElement.classList.contains('contraste'));
  assert.strictEqual(sw.querySelector('.interruptor-estado').textContent, 'Desligado');
});

teste('aparência estragada no armazenamento não derruba nada', () => {
  const a = app({ storage: { 'meusGastos.aparencia': '{quebrado' } });
  assert.deepStrictEqual(a.erros, []);
  a.d.querySelector('.botao-letra[data-letra="grande"]').click();
  assert.strictEqual(a.ler('meusGastos.aparencia').letra, 'grande');
});

teste('Como usar: botão ? abre 5 telas com Voltar/Próximo/Entendi (inclui cartão, Jorjão e parcelas)', () => {
  const a = app();
  a.$('btnAjuda').click();
  const fundo = a.d.querySelector('.ajuda-fundo');
  assert.ok(fundo && !fundo.hidden);
  const caixa = fundo.querySelector('.ajuda');
  assert.strictEqual(caixa.getAttribute('role'), 'dialog');
  const titulos = [];
  for (let i = 0; i < 5; i++) {
    titulos.push(a.$('ajudaTitulo').textContent);
    if (i === 1) assert.match(caixa.textContent, /Se comprou no cartão ou no Jorjão, toque nele antes de escolher o tipo/);
    if (i < 4) fundo.querySelector('.ajuda-proximo').click();
  }
  assert.deepStrictEqual(titulos, ['Anotar um gasto', 'Comprou no cartão ou no Jorjão?', 'Ver o seu mês', 'Contas e “Já paguei”', 'Lista do mercado']);
  assert.match(fundo.querySelector('.ajuda-proximo').textContent, /Entendi/);
  fundo.querySelector('.ajuda-voltar').click();
  assert.strictEqual(a.$('ajudaTitulo').textContent, 'Contas e “Já paguei”');
  for (let i = 0; i < 2; i++) fundo.querySelector('.ajuda-proximo').click();
  assert.ok(fundo.hidden);
  assert.strictEqual(a.ler('meusGastos.aparencia').ajudaVista, true);
});

teste('mensagem de boas-vindas não repete a ajuda: diz onde ver como usar (T-16)', () => {
  const a = app({ presente: true });
  // T-16: o cartão de Natal não repete a ajuda; só diz onde ver como usar
  assert.match(a.d.querySelector('.presente-como').textContent, /Para ver como usar, é só tocar no \? lá em cima/);
  assert.strictEqual(a.d.querySelectorAll('.presente-como li').length, 0);
});

teste('Como usar: Esc fecha e o teclado do app não recebe as teclas enquanto está aberto', () => {
  const a = app();
  a.$('btnAjuda').click();
  a.d.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: '5', bubbles: true }));
  assert.strictEqual(a.visor(a.$('tecladoPrincipal')), '0');
  a.d.activeElement.dispatchEvent(new a.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(a.d.querySelector('.ajuda-fundo').hidden);
});

teste('Como usar aparece sozinho uma vez, logo depois da mensagem de Natal', async () => {
  const a = app({ presente: true });
  assert.ok(!a.$('presente').hidden);
  a.$('btnComecar').click();
  await espera(450);
  const fundo = a.d.querySelector('.ajuda-fundo');
  assert.ok(fundo && !fundo.hidden, 'abriu sozinho');
  fundo.querySelector('.ajuda-voltar').click(); // "Fechar" na primeira tela
  const b = a.recarregar();
  DEPOIS.forEach(s => b.w.eval(s));
  b.$('btnVerMensagem').click(); b.$('btnComecar').click();
  await espera(450);
  const f2 = b.d.querySelector('.ajuda-fundo');
  assert.ok(!f2 || f2.hidden, 'não abre de novo');
});

teste('atalho do ícone ?abrir=contas abre em Contas', () => {
  const a = app({ url: '/app/?abrir=contas' });
  assert.ok(a.$('telaContas').classList.contains('ativa'));
  assert.strictEqual(a.w.location.search, '');
  const b = app({ url: '/app/?abrir=anotar' });
  assert.ok(b.$('telaValor').classList.contains('ativa'));
});

teste('manifest: atalhos Anotar gasto e Contas, ícone maskable e arquivos no service worker', () => {
  const m = JSON.parse(ler('manifest.webmanifest'));
  assert.deepStrictEqual(m.shortcuts.map(s => s.name), ['Anotar gasto', 'Contas']);
  for (const s of m.shortcuts) for (const i of s.icons) assert.ok(fs.existsSync(path.join(DIR, i.src)), i.src);
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
  const sw = ler('sw.js');
  for (const f of ['rosca.js', 'acessibilidade.js', 'aparencia.js', 'ajuda.js', 'voltar.js']) {
    assert.ok(sw.includes('"' + f + '"'), 'sw.js sem ' + f);
    assert.ok(HTML.includes('src="' + f + '"'), 'index.html sem ' + f);
  }
});
