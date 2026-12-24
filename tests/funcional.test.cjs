const fs = require('fs'); const { JSDOM, VirtualConsole } = require('jsdom');
const { rodarScripts } = require('./lib/app.cjs');
const dir = process.argv[2];
let html = fs.readFileSync(dir+'/index.html','utf8').replace(/<script src="[^"]+"><\/script>/g,'');
const vc = new VirtualConsole(); const erros=[];
vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) erros.push(e.message); });
function abrir(storage) {
  const dom = new JSDOM(html, { url: 'https://exemplo.github.io/app/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  if (storage) for (const [k,v] of Object.entries(storage)) w.localStorage.setItem(k,v);
  const erro = rodarScripts(w); // config.js e js/*.js, na ordem do index.html
  if (erro) throw erro;
  return w;
}
const ok = (c, m) => { console.log((c?'OK  ':'FALHOU ')+m); if(!c) process.exitCode=1; };
const pad = n => String(n).padStart(2,'0');
const agora = new Date();
const ant = new Date(agora.getFullYear(), agora.getMonth()-1, 3);
const chaveAnt = ant.getFullYear()+'-'+pad(ant.getMonth()+1);
// mês passado: 300 mercado dia 3, 200 farmácia dia 28
const seed = { 'meusGastos.v1': JSON.stringify([
  {id:'a1',valor:30000,cat:'roupas',data:chaveAnt+'-03',criado:1},
  {id:'a2',valor:20000,cat:'farmacia',data:chaveAnt+'-28',criado:2}]), 'meusGastos.contas': '[]' };
let w = abrir(seed); let d = w.document; let $ = id => d.getElementById(id);
const tecla = (k, raiz=d) => raiz.querySelector(`.tecla[data-tecla="${k}"]`).click();
const janela = () => [...d.querySelectorAll('.janela-fundo')].pop();
const botaoJanela = txt => [...janela().querySelectorAll('.janela-botoes button')].find(b => b.textContent.includes(txt));
const aba = a => d.querySelector(`.aba[data-aba="${a}"]`).click();

ok(!$('presente').hidden, 'mensagem de presente aparece'); $('btnComecar').click();
// limite
aba('mes');
ok(/Colocar um limite/.test($('mesLimite').textContent), 'oferece limite');
d.querySelector('.limite-texto').click();
['1','0','0'].forEach(k=>tecla(k, janela())); botaoJanela('Guardar limite').click();
ok(/Limite R\$ 100,00/.test($('mesLimite').textContent), 'limite gravado: '+$('mesLimite').textContent);
aba('anotar');
['8','5'].forEach(k=>tecla(k, $('tecladoPrincipal'))); $('btnProximo').click();
d.querySelector('.categoria[data-cat="roupas"]').click();
ok(/85% do limite/.test($('avisoTexto').textContent), 'avisa 80%: '+$('avisoTexto').textContent.replace('\n',' / '));
ok($('topoTotal').classList.contains('perto'), 'topo fica amarelo');
['2','0'].forEach(k=>tecla(k, $('tecladoPrincipal'))); $('btnProximo').click();
d.querySelector('.categoria[data-cat="beleza"]').click();
ok(/Passou do limite/.test($('avisoTexto').textContent), 'avisa estouro');
ok($('topoTotal').classList.contains('estourou'), 'topo fica vermelho');
// comparação
aba('mes');
const diaHoje = agora.getDate();
const esperadoAte = diaHoje >= 28 ? 50000 : diaHoje >= 3 ? 30000 : 0;
console.log('   comparação:', $('mesComparacao').textContent);
ok(/a (mais|menos) que (em|até o dia)/.test($('mesComparacao').textContent) || /Igual/.test($('mesComparacao').textContent), 'mostra comparação');
ok(/Mês passado: R\$ 300,00/.test($('visaoResumo').textContent), 'comparação por tipo (mercado)');
// dia a dia + editar
d.querySelector('.segmento[data-visao="dias"]').click();
ok(!$('visaoDias').hidden && /Média de/.test($('visaoDias').textContent), 'visão dia a dia');
d.querySelector('#visaoDias .item-toque').click();
ok(janela() && /Mudar este gasto/.test(janela().textContent), 'abre editar gasto');
janela().querySelector('.campo-valor').click();
['apagar','apagar','5','0'].forEach(k=>tecla(k, janela())); botaoJanela('Usar este valor').click();
janela().querySelector('.categoria[data-cat="lanche"]').click();
botaoJanela('Salvar').click();
const gs = JSON.parse(w.localStorage.getItem('meusGastos.v1'));
ok(gs.some(g=>g.valor===5000 && g.cat==='lanche'), 'gasto editado pra R$ 50 em Feira');
ok($('mesTotal').textContent==='R$ 135,00', 'total após editar: '+$('mesTotal').textContent);
$('avisoDesfazer').click();
ok($('mesTotal').textContent==='R$ 105,00', 'desfazer edição: '+$('mesTotal').textContent);
// contas
aba('contas');
ok(/Nenhuma conta/.test($('contasLista').textContent), 'contas vazio');
$('btnNovaConta').click();
[...janela().querySelectorAll('.chip')].find(b=>/Luz/.test(b.textContent)).click();
// dia de vencimento: amanhã (ou 1 se fim de mês)
const alvo = new Date(); alvo.setDate(alvo.getDate()+1);
const contador = janela().querySelectorAll('.contador-botao');
let diaAtual = 10; while (diaAtual !== alvo.getDate()) { contador[1].click(); diaAtual = diaAtual===31?1:diaAtual+1; }
janela().querySelector('.campo-valor').click(); ['1','8','0'].forEach(k=>tecla(k, janela())); botaoJanela('Usar este valor').click();
botaoJanela('Salvar').click();
ok(d.querySelectorAll('.conta').length===1, 'conta cadastrada');
console.log('   situação:', d.querySelector('.conta-situacao').textContent);
if (alvo.getMonth()===agora.getMonth()) {
  ok(/Vence amanhã/.test(d.querySelector('.conta-situacao').textContent), 'vence amanhã');
  ok(!$('seloContas').hidden && $('seloContas').textContent==='1', 'selo na aba Contas');
  ok(!$('faixaContas').hidden, 'faixa no Anotar: '+$('faixaContas').textContent);
}
d.querySelector('.conta-meio').click();
ok(/Quanto você pagou de Luz/.test(janela().textContent), 'pede valor da conta (já com 180)');
ok(janela().querySelector('.visor-numero').textContent==='180', 'valor de costume preenchido');
botaoJanela('Marcar como paga').click();
ok(d.querySelector('.conta').classList.contains('paga'), 'conta marcada paga');
ok($('seloContas').hidden && $('faixaContas').hidden, 'some o aviso');
ok(/Todas pagas/.test($('contasResumo').textContent), 'resumo todas pagas');
ok($('topoValor').textContent==='R$ 285,00', 'conta entra nos gastos: '+$('topoValor').textContent);
d.querySelector('.conta-marca').click(); botaoJanela('desmarcar').click();
ok(!d.querySelector('.conta').classList.contains('paga') && $('topoValor').textContent==='R$ 105,00', 'desmarcar tira o gasto');
// lista
aba('lista');
$('campoItem').value='leite condensado'; $('formLista').dispatchEvent(new w.Event('submit',{cancelable:true}));
[...d.querySelectorAll('#sugestoes .chip')].find(b=>/Perfume/.test(b.textContent)).click();
ok(d.querySelectorAll('.lista-item').length===2 && $('seloLista').textContent==='2', 'itens adicionados');
ok(![...d.querySelectorAll('#sugestoes .chip')].some(b=>/Perfume/.test(b.textContent)), 'sugestão some depois de usada');
d.querySelector('.lista-marca').click();
ok(d.querySelectorAll('.lista-item.feito').length===1 && !$('btnLimparLista').hidden, 'marca comprado');
$('btnLimparLista').click();
ok(d.querySelectorAll('.lista-item').length===1, 'tira comprados');
// tipos
aba('mes'); $('btnTipos').click();
botaoJanela('Novo tipo').click();
janela().querySelector('.campo-texto').value='Igreja';
janela().querySelectorAll('.emoji-opcao')[35].click();
botaoJanela('Salvar').click();
ok(d.querySelectorAll('#categorias .categoria').length===10, 'tipo novo aparece no Anotar (8+1+Novo)');
// tirar padaria (usada) -> oculta
[...janela().querySelectorAll('.tipo-editar')].find(b=>/Beleza/.test(b.textContent)).click();
botaoJanela('Tirar este tipo').click(); botaoJanela('Sim, tirar').click();
ok(!d.querySelector('#categorias .categoria[data-cat="beleza"]'), 'padaria some do Anotar');
ok(/Beleza/.test($('visaoResumo').textContent), 'gastos antigos de padaria continuam');
botaoJanela('Fechar').click();

// pagamento de conta aparece com o nome da conta em Por tipo
aba('contas'); d.querySelector('.conta-meio').click(); botaoJanela('Marcar como paga').click();
aba('mes'); d.querySelector('.segmento[data-visao="resumo"]').click();
ok(/Luz/.test($('visaoResumo').textContent), 'conta paga aparece como Luz no Por tipo');
// conta sem dia certo
aba('contas'); $('btnNovaConta').click();
janela().querySelector('.campo-texto').value='Jorjão';
const cb = janela().querySelectorAll('.contador-botao'); for (let i=0;i<10;i++) cb[0].click();
ok(/Sem dia certo/.test(janela().querySelector('.contador-valor').textContent), 'contador chega em sem dia certo');
botaoJanela('Salvar').click();
ok([...d.querySelectorAll('.conta')].some(c=>/Jorjão/.test(c.textContent) && /Sem dia certo/.test(c.textContent)), 'conta Jorjão sem dia certo');
// novo tipo direto da tela de anotar, já anota
aba('anotar'); ['3','0'].forEach(k=>tecla(k, $('tecladoPrincipal'))); $('btnProximo').click();
d.querySelector('.categoria[data-cat="__novo"]').click();
janela().querySelector('.campo-texto').value='Cabeleireira'; botaoJanela('Salvar').click();
ok(/Anotado! R\$ 30,00 em Cabeleireira/.test($('avisoTexto').textContent), 'novo tipo criado e gasto anotado: '+$('avisoTexto').textContent);
// recarregar
const salvo = {}; for (let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i); salvo[k]=w.localStorage.getItem(k);}
w = abrir(salvo); d = w.document; $ = id => d.getElementById(id);
ok($('presente').hidden && $('topoValor').textContent==='R$ 315,00', 'dados continuam depois de fechar: '+$('topoValor').textContent);
ok(d.querySelectorAll('#categorias .categoria').length===10 && $('seloLista').textContent==='1', 'tipos e lista continuam');
console.log('erros JS:', erros);
