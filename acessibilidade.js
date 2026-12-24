/* Meus Gastos — acessibilidade das janelas (modais) e das abas.
   js/janelas.js chama window.MGAcess.janela(fundo, caixa, fechar) ao abrir cada janela e .fechou() ao fechar.
   - role="dialog", aria-modal e aria-labelledby (título ou pergunta da janela)
   - foco vai para o primeiro botão da janela ao abrir e volta para quem abriu ao fechar
     (campos de texto não recebem o foco sozinhos, para o teclado do celular não pular na cara)
   - Esc fecha a janela de cima; Tab fica dentro dela
   - tocar fora NÃO fecha (para não perder o que foi mudado): a janela só balança, mostrando os botões
   Também marca as abas e os segmentos com aria-current / aria-pressed.
   Leitor de tela (docs/revisao/acessibilidade.md): enquanto uma janela, a mensagem de Natal ou o "Como usar" está
   aberto, o resto da página fica inerte (A-05); desenhos e setas que só enfeitam não são lidos (A-07); rótulos das
   janelas ligados aos campos (A-02); botões de escolha com aria-pressed (A-06); o aviso some de verdade quando sai
   da tela e é falado numa região viva própria (A-03); troca de mês falada (A-14); selos das abas por extenso (A-19).
   Tudo aqui só muda o que o leitor de tela lê e o foco: nada do comportamento do app. */
(function () {
  "use strict";
  var pilha = [];
  var contador = 0;
  var FOCAVEIS = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

  function visivel(e) { return !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length)); }
  function focaveis(caixa) {
    return Array.prototype.filter.call(caixa.querySelectorAll(FOCAVEIS), function (e) { return visivel(e) && !e.closest("[hidden]"); });
  }
  function ehCampoDeTexto(e) {
    return e.tagName === "TEXTAREA" || (e.tagName === "INPUT" && !/^(button|checkbox|radio|submit|reset|file|color|range)$/i.test(e.type || "text"));
  }
  function focar(e) { try { e.focus({ preventScroll: true }); } catch (x) { e.focus(); } }
  function nomear(caixa) {
    if (caixa.hasAttribute("aria-labelledby")) return;
    var t = caixa.querySelector(".janela-titulo") || caixa.querySelector(".janela-pergunta");
    if (t) {
      if (!t.id) t.id = "janelaTitulo" + (++contador);
      caixa.setAttribute("aria-labelledby", t.id);
      caixa.removeAttribute("aria-label");
    } else caixa.setAttribute("aria-label", "Janela");
  }

  function janela(fundo, caixa, fechar) {
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-modal", "true");
    nomear(caixa);
    var item = { fundo: fundo, caixa: caixa, fechar: fechar, origem: document.activeElement, aberta: true };
    pilha.push(item);

    fundo.addEventListener("click", function (e) {
      if (e.target !== fundo) return;
      caixa.classList.remove("balanco"); void caixa.offsetWidth; caixa.classList.add("balanco");
    });

    // o corpo da janela é montado logo depois de abrir: espera um instante para nomear e focar
    setTimeout(function () {
      if (!item.aberta) return;
      nomear(caixa);
      ligarRotulos(caixa);
      if (caixa.contains(document.activeElement)) return;
      // A-23: o foco vai para o título (o TalkBack lê o que a janela pergunta antes dos botões)
      var titulo = caixa.querySelector(".janela-titulo") || caixa.querySelector(".janela-pergunta");
      if (titulo) { titulo.tabIndex = -1; focar(titulo); return; }
      var lista = focaveis(caixa).filter(function (e) { return !ehCampoDeTexto(e); });
      if (lista.length) focar(lista[0]);
      else { caixa.tabIndex = -1; focar(caixa); }
    }, 0);
    travarFundo();

    return {
      fechou: function () {
        item.aberta = false;
        pilha = pilha.filter(function (x) { return x !== item; });
        travarFundo();
        var volta = item.origem;
        if (volta && document.contains(volta) && visivel(volta)) { focar(volta); return; }
        var de = pilha[pilha.length - 1];
        if (de) { var l = focaveis(de.caixa); if (l.length) focar(l[0]); }
      }
    };
  }

  document.addEventListener("keydown", function (e) {
    var topo = pilha[pilha.length - 1];
    if (!topo) return;
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault();
      topo.fechar();
      return;
    }
    if (e.key === "Tab") {
      var lista = focaveis(topo.caixa);
      if (!lista.length) { e.preventDefault(); return; }
      var primeiro = lista[0], ultimo = lista[lista.length - 1];
      var dentro = topo.caixa.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === primeiro || !dentro)) { e.preventDefault(); focar(ultimo); }
      else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) { e.preventDefault(); focar(primeiro); }
    }
  });

  /* Abas da barra e segmentos: o estado também em texto para leitor de tela */
  function sincronizar() {
    var abas = document.querySelectorAll(".aba");
    for (var i = 0; i < abas.length; i++) {
      if (abas[i].classList.contains("ativa")) abas[i].setAttribute("aria-current", "page");
      else abas[i].removeAttribute("aria-current");
    }
    // A-17: "Por tipo / Dia a dia" são dois botões de escolha (não um tablist pela metade)
    var segs = document.querySelectorAll(".segmento");
    for (var k = 0; k < segs.length; k++) segs[k].setAttribute("aria-pressed", segs[k].classList.contains("ativo") ? "true" : "false");
  }
  function observar() {
    sincronizar();
    if (!window.MutationObserver) return;
    var obs = new MutationObserver(sincronizar);
    var alvos = document.querySelectorAll(".barra, .segmentos");
    for (var i = 0; i < alvos.length; i++) obs.observe(alvos[i], { subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  /* "Recuperar uma cópia" é um <label>: deixa ele ser focado e ativado pelo teclado como um botão */
  function rotuloComoBotao() {
    var r = document.querySelector('label.botao-opcao[for="arquivoCopia"]');
    if (!r) return;
    r.setAttribute("role", "button");
    r.tabIndex = 0;
    r.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); r.click(); }
    });
  }

  /* ---------------- Leitor de tela ---------------- */
  function U() { return (window.MG && window.MG.util) || null; }
  function porId(id) { return document.getElementById(id); }

  /* Fala uma frase uma vez, sem mostrar nada (região viva #falaLeitor, no index.html) */
  var tempoFala = null;
  function falar(texto) {
    var r = porId("falaLeitor");
    if (!r || !texto) return;
    r.textContent = "";
    clearTimeout(tempoFala);
    tempoFala = setTimeout(function () { r.textContent = texto; }, 60);
  }

  /* A-05: com uma janela (ou a mensagem de Natal, ou o "Como usar") aberta, o resto fica inerte: o TalkBack não sai
     dela deslizando e o Tab não vai para trás. O aviso (Desfazer) e as regiões vivas ficam de fora. */
  function deCima() {
    if (pilha.length) return pilha[pilha.length - 1].fundo;
    var ajuda = document.querySelector(".ajuda-fundo");
    if (ajuda && !ajuda.hidden) return ajuda;
    var presente = porId("presente");
    if (presente && !presente.hidden) return presente;
    return null;
  }
  function travarFundo() {
    var cima = deCima();
    Array.prototype.forEach.call(document.body.children, function (e) {
      if (e.tagName === "SCRIPT" || e.id === "aviso" || e.id === "falaLeitor") return;
      if (cima && e !== cima) {
        if (!e.hasAttribute("inert")) { e.setAttribute("inert", ""); e.setAttribute("data-inerte", ""); }
      } else if (e.hasAttribute("data-inerte")) { e.removeAttribute("inert"); e.removeAttribute("data-inerte"); }
    });
  }

  /* A-05: a mensagem de Natal é uma janela: ao aparecer o foco vai para o título; ao sair volta para quem abriu */
  var presenteAberto = false, origemPresente = null;
  function acompanharPresente() {
    var p = porId("presente");
    if (!p) return;
    var aberto = !p.hidden;
    if (aberto === presenteAberto) return;
    presenteAberto = aberto;
    travarFundo();
    if (aberto) {
      origemPresente = document.activeElement;
      var t = porId("presenteTitulo");
      if (t) { t.tabIndex = -1; setTimeout(function () { if (!p.hidden) focar(t); }, 0); }
    } else if (origemPresente && origemPresente !== document.body && document.contains(origemPresente) && visivel(origemPresente)) {
      var o = origemPresente;
      setTimeout(function () { if (!deCima()) focar(o); }, 0);
    }
  }

  /* A-07: desenhos (emoji) e setas do começo e do fim dos textos ficam num span aria-hidden (U.esconderIcones);
     um span só com desenho, ao lado de um texto, fica aria-hidden. A grade de desenhos e os botões só com
     desenho continuam com nome (aria-label). */
  var DECORATIVOS = ".categoria-emoji, .item-emoji, .conta-emoji, .tipo-emoji, .comparacao-icone, .aba-icone, .presente-emoji";
  var NAO_MEXER = '[aria-hidden="true"]:not(#aviso), svg, script, style, input, textarea, select, .emoji-opcao, .icone';
  var reTemSimbolo = null;
  try { reTemSimbolo = /[\p{Extended_Pictographic}\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\u203A]/u; } catch (e) {}
  function soSimbolos(t) { return !!reTemSimbolo && reTemSimbolo.test(t) && !U().textoFalado(t); }
  function semIconesEm(e) {
    if (!reTemSimbolo || !U() || !U().esconderIcones || e.closest(NAO_MEXER)) return;
    if (e.matches(DECORATIVOS)) { e.setAttribute("aria-hidden", "true"); return; }
    var textos = Array.prototype.filter.call(e.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
    if (!textos.some(function (n) { return reTemSimbolo.test(n.nodeValue); })) return;
    var controle = e.matches("button, [role=button], summary, label, a");
    if (!controle && textos.length === 1 && e.children.length === 0 && soSimbolos(textos[0].nodeValue)) {
      // só desenho (o "✏️" do lado do nome): fica escondido se o pai tem outro texto
      var pai = e.parentElement;
      if (pai && U().textoFalado(pai.textContent.replace(e.textContent, ""))) e.setAttribute("aria-hidden", "true");
      return;
    }
    if (controle && !e.hasAttribute("aria-label") && !U().textoFalado(e.textContent)) return; // botão só com desenho
    U().esconderIcones(e);
  }
  function semIcones(raiz) {
    if (!raiz || raiz.nodeType !== 1) return;
    semIconesEm(raiz);
    var todos = raiz.querySelectorAll("*");
    for (var i = 0; i < todos.length; i++) semIconesEm(todos[i]);
  }

  /* A-16: "Ficou sem pagar", "Contas de dezembro" e "Quanto ainda devo" são títulos (navegar por títulos no TalkBack) */
  var TITULOS = ".contas-grupo, .devo-titulo";
  function marcarTitulo(e) {
    if (e.matches && e.matches(TITULOS) && !e.hasAttribute("role")) { e.setAttribute("role", "heading"); e.setAttribute("aria-level", "3"); }
  }

  /* A-06: botões de escolha dizem qual está escolhido */
  var ESCOLHAS = ".dia, .forma, .categorias-pequenas .categoria, .emoji-opcao, .cor";
  function marcarEscolha(e) {
    if (!e.matches || !e.matches(ESCOLHAS)) return;
    var sim = e.classList.contains("ativo") || e.classList.contains("escolhida") || e.classList.contains("escolhido");
    if (e.getAttribute("aria-pressed") !== String(sim)) e.setAttribute("aria-pressed", sim ? "true" : "false");
  }

  /* A-02: o rótulo de cima nomeia o campo (input: <label for>; botão de valor: aria-labelledby com o valor;
     grade de escolhas: role=group) */
  var GRUPOS = ".categorias, .formas, .grade-emoji, .cores, .contador, .chips, .tipos-conta, .grade-parcelas";
  function ligarRotulo(l) {
    if (!l.matches("label.rotulo") || l.htmlFor || l.getAttribute("data-ligado")) return;
    var c = l.nextElementSibling;
    if (!c) return;
    if (!l.id) l.id = "rotulo" + (++contador);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName)) {
      if (!c.id) c.id = "campo" + (++contador);
      l.htmlFor = c.id;
    } else if (c.tagName === "BUTTON") {
      if (!c.id) c.id = "campo" + (++contador);
      c.setAttribute("aria-labelledby", l.id + " " + c.id);
    } else if (c.matches(GRUPOS)) {
      c.setAttribute("role", "group");
      c.setAttribute("aria-labelledby", l.id);
    } else return;
    l.setAttribute("data-ligado", "1");
  }
  function ligarRotulos(raiz) {
    var ls = raiz.querySelectorAll("label.rotulo");
    for (var i = 0; i < ls.length; i++) ligarRotulo(ls[i]);
  }

  /* A-12: o campo de data escondido (1 px) não é parada do Tab nem lido; quando aparece, volta a ser */
  function acompanharCampoData() {
    var c = porId("campoData");
    if (!c) return;
    var escondido = c.classList.contains("campo-data-escondido");
    if (escondido) { c.setAttribute("tabindex", "-1"); c.setAttribute("aria-hidden", "true"); }
    else { c.removeAttribute("tabindex"); c.removeAttribute("aria-hidden"); }
  }
  /* A-20: "Outro dia" que virou "23/12" é falado "Outro dia: 23 de dezembro" */
  function acompanharOutroDia() {
    var b = porId("btnOutroDia");
    if (!b || !U()) return;
    var t = b.textContent.trim();
    if (/^\d{1,2}\/\d{1,2}$/.test(t)) b.setAttribute("aria-label", "Outro dia: " + U().textoFalado(t));
    else b.removeAttribute("aria-label");
  }
  /* A-19: "Contas 2" vira "Contas, 2 para pagar"; "Lista 3", "Lista, 3 para comprar" */
  function acompanharSelos() {
    [["seloContas", "Contas", " para pagar"], ["seloLista", "Lista", " para comprar"]].forEach(function (x) {
      var selo = porId(x[0]), aba = selo && selo.closest(".aba");
      if (!aba) return;
      if (!selo.hidden && selo.textContent.trim()) aba.setAttribute("aria-label", x[1] + ", " + selo.textContent.trim() + x[2]);
      else aba.removeAttribute("aria-label");
    });
  }
  /* "R$" pode ser lido "R cifrão": os valores grandes da tela têm um texto falado ao lado ("467 reais e 8 centavos").
     Na tela não muda nada: o número fica aria-hidden e um span só para o leitor diz o valor. */
  var VALORES = ["mesTotal", "passo2Valor"];
  function acompanharValores() {
    if (!U()) return;
    VALORES.forEach(function (id) {
      var e = porId(id);
      if (!e) return;
      var f = porId(id + "Fala");
      if (!f) {
        f = document.createElement("span"); f.id = id + "Fala"; f.className = "so-leitor";
        e.setAttribute("aria-hidden", "true");
        e.parentNode.insertBefore(f, e.nextSibling);
      }
      var t = U().textoFalado(e.textContent);
      if (f.textContent !== t) f.textContent = t;
    });
    var b = porId("topoTotal");
    if (b) b.setAttribute("aria-label", U().textoFalado(porId("topoRotulo").textContent + ": " + porId("topoValor").textContent) + ". Ver o meu mês");
  }

  /* A-03: o aviso fora da tela não pode ser lido nem focado (o "Desfazer" fantasma); o que ele diz vai para a
     região viva (uma vez por aviso, sem os desenhos e com "12 reais" no lugar de "R$ 12,00") */
  var avisoNovo = false, avisoFalado = false;
  function acompanharAviso() {
    var av = porId("aviso");
    if (!av) return;
    var visto = av.classList.contains("visivel") && !av.classList.contains("aviso-atras"); // X-01: atrás da janela
    if (visto) { av.removeAttribute("inert"); av.removeAttribute("aria-hidden"); }
    else { av.setAttribute("inert", ""); av.setAttribute("aria-hidden", "true"); }
    if (visto && avisoNovo) {
      avisoNovo = false;
      var partes = Array.prototype.map.call(porId("avisoTexto").children, function (e) { return e.textContent; });
      var d = porId("avisoDesfazer");
      // X-20: cada pedaço termina com um ponto só ("Tirei os já comprados. Para voltar…", nunca "..")
      var frase = partes.map(function (t) { return t.trim(); }).filter(Boolean).map(function (t) { return /[.!?…]$/.test(t) ? t : t + "."; }).join(" ");
      falar((U() ? U().textoFalado(frase) : frase) + (d && !d.hidden ? " Para voltar atrás, toque em Desfazer." : ""));
      avisoFalado = true;
    } else if (!visto && avisoFalado) {
      // saiu da tela: a frase velha não fica para ser achada deslizando
      avisoFalado = false;
      setTimeout(function () { var r = porId("falaLeitor"); if (r && !av.classList.contains("visivel")) r.textContent = ""; }, 1500);
    }
  }

  /* A-14: ◀ ▶ dizem o mês novo (o foco fica no botão) */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("#mesAnterior, #mesSeguinte, #contasAnterior, #contasSeguinte");
    if (!b) return;
    var h = porId(/^contas/.test(b.id) ? "contasMesNome" : "mesNome");
    setTimeout(function () { if (h) falar(h.textContent); }, 0);
  });

  var pendentes = [], agendado = false;
  function cuidar(m) {
    var t = m.target;
    if (m.type === "attributes") {
      if (m.attributeName === "class") {
        marcarEscolha(t);
        if (t.id === "campoData") acompanharCampoData();
        if (t.id === "aviso") acompanharAviso();
      } else if (m.attributeName === "hidden") {
        if (t.id === "presente") acompanharPresente();
        else if (t.classList && t.classList.contains("ajuda-fundo")) travarFundo();
        if (t.id === "seloContas" || t.id === "seloLista") acompanharSelos();
        if (t.id === "avisoDesfazer") acompanharAviso();
      }
      return;
    }
    var el = t.nodeType === 1 ? t : t.parentElement;
    if (!el) return;
    if (m.type === "characterData") { semIconesEm(el); }
    else {
      var comTexto = false;
      Array.prototype.forEach.call(m.addedNodes, function (n) {
        if (n.nodeType === 1) {
          semIcones(n); marcarEscolha(n); marcarTitulo(n);
          var es = n.querySelectorAll ? n.querySelectorAll(ESCOLHAS + ", " + TITULOS) : [];
          for (var i = 0; i < es.length; i++) { marcarEscolha(es[i]); marcarTitulo(es[i]); }
          if (n.matches && n.matches("label.rotulo") && n.closest(".janela")) pendentes.push(n);
        } else if (n.nodeType === 3) comTexto = true;
      });
      if (comTexto) semIconesEm(el);
      if (m.addedNodes.length && el.id === "avisoTexto") avisoNovo = true;
    }
    if (el.closest("#btnOutroDia")) acompanharOutroDia();
    if (el.closest("#mesTotal, #passo2Valor, #topoTotal")) acompanharValores();
    if (el.closest("#seloContas, #seloLista")) acompanharSelos();
  }
  function cuidarDeTudo(lista) {
    lista.forEach(cuidar);
    // rótulos novos numa janela já aberta (o campo vem logo depois, no mesmo toque)
    pendentes.splice(0).forEach(ligarRotulo);
    if (avisoNovo) acompanharAviso();
  }
  function leitor() {
    semIcones(document.body);
    var es = document.querySelectorAll(ESCOLHAS + ", " + TITULOS);
    for (var i = 0; i < es.length; i++) { marcarEscolha(es[i]); marcarTitulo(es[i]); }
    ligarRotulos(document.body);
    acompanharCampoData(); acompanharOutroDia(); acompanharValores(); acompanharSelos(); acompanharAviso(); acompanharPresente();
    if (!window.MutationObserver) return;
    new MutationObserver(cuidarDeTudo).observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"]
    });
  }

  function comecar() { observar(); rotuloComoBotao(); leitor(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", comecar);
  else comecar();

  /* Fecha a janela de cima (botão voltar do Android, ver voltar.js). Devolve true se havia uma. */
  function fecharDeCima() {
    var topo = pilha[pilha.length - 1];
    if (!topo) return false;
    topo.fechar();
    return true;
  }

  window.MGAcess = { janela: janela, abertas: function () { return pilha.length; }, fecharDeCima: fecharDeCima, falar: falar };
})();
