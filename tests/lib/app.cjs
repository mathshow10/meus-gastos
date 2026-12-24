/* Abre o app (index.html + config.js + app.js) dentro do jsdom, com data e hora controladas.
   Uso:
     const { abrir } = require('./lib/app.cjs');
     const app = abrir({ agora: '2026-12-24', storage: {...}, presente: false });
     app.digitar('12,50'); app.$('btnProximo').click(); ...
     app.fechar();
   A pasta do app vem de APP_DIR, do 1º argumento ou da pasta acima de tests/. */
process.env.TZ = process.env.TZ || 'America/Sao_Paulo';
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const DIR = path.resolve(process.env.APP_DIR || (process.argv[2] && fs.existsSync(path.join(process.argv[2], 'app.js')) ? process.argv[2] : path.join(__dirname, '..', '..')));
const HTML = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
const CONFIG = fs.readFileSync(path.join(DIR, 'config.js'), 'utf8');
const APP = fs.readFileSync(path.join(DIR, 'app.js'), 'utf8');

/* 'AAAA-MM-DD' ou 'AAAA-MM-DDTHH:MM' -> milissegundos em hora local */
function msLocal(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(texto);
  if (!m) throw new Error('data inválida: ' + texto);
  return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0).getTime();
}
const pad = n => String(n).padStart(2, '0');
/* Data local AAAA-MM-DD somando dias a partir de um 'AAAA-MM-DD' */
function somarDias(texto, n) {
  const p = texto.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2] + n, 12);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function abrir(op = {}) {
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) erros.push(e.message); });
  vc.on('error', (...a) => erros.push(a.join(' ')));
  const dom = new JSDOM(HTML, { url: 'https://exemplo.github.io/app/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  const storage = Object.assign({}, op.presente === true ? {} : { 'meusGastos.presenteVisto': '1' }, op.storage || {});
  for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  if (op.agora) {
    w.__agoraMs = msLocal(op.agora);
    w.eval(`(function () {
      var R = window.Date;
      function D() {
        if (!(this instanceof D)) return new R(window.__agoraMs).toString();
        var a = Array.prototype.slice.call(arguments);
        if (!a.length) return new R(window.__agoraMs);
        return new (Function.prototype.bind.apply(R, [null].concat(a)))();
      }
      D.prototype = R.prototype;
      D.now = function () { return window.__agoraMs; };
      D.UTC = R.UTC; D.parse = R.parse;
      window.Date = D;
    })();`);
  }
  if (op.antes) op.antes(w);
  let falhaAoAbrir = null;
  try {
    w.eval(CONFIG);
    w.eval(APP);
  } catch (e) { falhaAoAbrir = e; erros.push('ao abrir: ' + e.message); }
  const d = w.document;
  const $ = id => d.getElementById(id);

  const app = {
    w, d, $, erros, falhaAoAbrir, dir: DIR,
    hoje: op.agora ? op.agora.slice(0, 10) : null,
    tecla(k, raiz) {
      const b = (raiz || app.tecladoAtual()).querySelector(`.tecla[data-tecla="${k}"]`);
      if (!b) throw new Error('tecla não encontrada: ' + k);
      b.click();
    },
    /* '12,5' digita 1, 2, vírgula, 5. '<' aperta apagar. */
    digitar(texto, raiz) {
      for (const ch of String(texto)) app.tecla(ch === '<' ? 'apagar' : ch, raiz);
    },
    tecladoAtual() { return app.janela() || $('tecladoPrincipal'); },
    visor(raiz) { return (raiz || app.tecladoAtual()).querySelector('.visor-numero').textContent; },
    janelas() { return [...d.querySelectorAll('.janela-fundo')]; },
    janela() { return app.janelas().pop() || null; },
    botaoJanela(txt) {
      const j = app.janela();
      if (!j) throw new Error('nenhuma janela aberta (procurando "' + txt + '")');
      const b = [...j.querySelectorAll('.janela-botoes button')].find(x => x.textContent.includes(txt));
      if (!b) throw new Error('botão "' + txt + '" não está na janela: ' + [...j.querySelectorAll('.janela-botoes button')].map(x => x.textContent).join(' | '));
      return b;
    },
    clicarJanela(txt) { app.botaoJanela(txt).click(); },
    aba(nome) { d.querySelector(`.aba[data-aba="${nome}"]`).click(); },
    /* Anota um gasto pelo caminho da tela: valor -> Foi com o quê -> dia -> tipo */
    anotar(valor, cat, quando) {
      app.aba('anotar');
      if ($('telaTipo').classList.contains('ativa')) $('btnVoltar').click();
      app.digitar(valor, $('tecladoPrincipal'));
      $('btnProximo').click();
      if (quando === 'ontem') d.querySelector('.dia[data-dia="1"]').click();
      else if (quando && quando !== 'hoje') app.escolherOutroDia(quando);
      const b = d.querySelector(`#categorias .categoria[data-cat="${cat}"]`);
      if (!b) throw new Error('tipo não está na tela: ' + cat);
      b.click();
    },
    escolherOutroDia(data) {
      $('btnOutroDia').click();
      const c = $('campoData');
      c.value = data;
      c.dispatchEvent(new w.Event('change', { bubbles: true }));
    },
    aviso() { return $('avisoTexto').textContent; },
    avisoVisivel() { return $('aviso').classList.contains('visivel'); },
    desfazer() { $('avisoDesfazer').click(); },
    ler(chave) { const v = w.localStorage.getItem(chave); return v == null ? null : JSON.parse(v); },
    gastos() { return app.ler('meusGastos.v1') || []; },
    storage() {
      const s = {};
      for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); s[k] = w.localStorage.getItem(k); }
      return s;
    },
    avancar(ms) { w.__agoraMs += ms; },
    /* Fecha e abre de novo com o mesmo armazenamento (como fechar e abrir o app no celular). */
    recarregar(mais = {}) {
      const s = app.storage();
      app.fechar();
      return abrir(Object.assign({ agora: op.agora, presente: true }, mais, { storage: s }));
    },
    fechar() { try { w.close(); } catch (e) {} },
    texto(id) { return $(id).textContent; }
  };
  return app;
}

/* Gasto pronto para pôr no armazenamento */
let seq = 0;
function gasto(valor, cat, data, extra) {
  seq++;
  return Object.assign({ id: 't' + seq, valor, cat, data, criado: 1000 + seq }, extra || {});
}

module.exports = { abrir, gasto, somarDias, msLocal, DIR };
