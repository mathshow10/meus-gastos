/* Meus Gastos — acessibilidade das janelas (modais) e das abas.
   js/janelas.js chama window.MGAcess.janela(fundo, caixa, fechar) ao abrir cada janela e .fechou() ao fechar.
   - role="dialog", aria-modal e aria-labelledby (título ou pergunta da janela)
   - foco vai para o primeiro botão da janela ao abrir e volta para quem abriu ao fechar
     (campos de texto não recebem o foco sozinhos, para o teclado do celular não pular na cara)
   - Esc fecha a janela de cima; Tab fica dentro dela
   - tocar fora NÃO fecha (para não perder o que foi mudado): a janela só balança, mostrando os botões
   Também marca as abas e os segmentos com aria-current / aria-selected. */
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
      if (caixa.contains(document.activeElement)) return;
      var lista = focaveis(caixa).filter(function (e) { return !ehCampoDeTexto(e); });
      if (lista.length) focar(lista[0]);
      else { caixa.tabIndex = -1; focar(caixa); }
    }, 0);

    return {
      fechou: function () {
        item.aberta = false;
        pilha = pilha.filter(function (x) { return x !== item; });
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
    var segs = document.querySelectorAll(".segmento");
    for (var k = 0; k < segs.length; k++) {
      segs[k].setAttribute("role", "tab");
      segs[k].setAttribute("aria-selected", segs[k].classList.contains("ativo") ? "true" : "false");
    }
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

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { observar(); rotuloComoBotao(); });
  else { observar(); rotuloComoBotao(); }

  /* Fecha a janela de cima (botão voltar do Android, ver voltar.js). Devolve true se havia uma. */
  function fecharDeCima() {
    var topo = pilha[pilha.length - 1];
    if (!topo) return false;
    topo.fechar();
    return true;
  }

  window.MGAcess = { janela: janela, abertas: function () { return pilha.length; }, fecharDeCima: fecharDeCima };
})();
