/* Meus Gastos — teclado de números (o da tela de anotar e o das janelas que pedem valor). */
(function (MG) {
  "use strict";
  var U = MG.util, el = U.el, vibrar = U.vibrar;
  var MAX_INTEIRO = 6; // até R$ 999.999

  /* T-09: botão "Limpar" ao lado do visor (só aparece com valor) e número que encolhe quando é comprido.
     Fica fora do criarTeclado: acompanha o que o visor mostra, sem mexer na lógica das teclas. */
  function prepararVisor(visor, numero, limpar) {
    var linha = el("div", "visor-linha");
    visor.parentNode.insertBefore(linha, visor);
    linha.appendChild(visor);
    var b = el("button", "visor-limpar");
    b.type = "button";
    b.appendChild(el("span", "visor-limpar-x", "✕"));
    b.appendChild(el("span", null, "Limpar"));
    b.setAttribute("aria-label", "Limpar o valor");
    b.hidden = true;
    b.addEventListener("click", function () { limpar(); vibrar(10); });
    linha.appendChild(b);
    /* A-11: o valor digitado é falado baixinho ("12 reais e 50 centavos"), uma vez depois que ela para de tocar,
       só enquanto ela está no teclado. "R$" e o número na tela ficam escondidos do leitor (eram lidos separados). */
    var caixa = linha.parentNode, tempoFala = null;
    var fala = el("span", "so-leitor visor-fala");
    fala.setAttribute("aria-live", "polite"); fala.setAttribute("aria-atomic", "true");
    Array.prototype.forEach.call(visor.children, function (c) { c.setAttribute("aria-hidden", "true"); });
    visor.appendChild(fala);
    var virgula = caixa && caixa.querySelector(".tecla-virgula");
    if (virgula) virgula.setAttribute("aria-label", "vírgula");
    function falado(t) {
      var p = t.replace(/\./g, "").split(",");
      var c = (parseInt(p[0], 10) || 0) * 100 + (parseInt(((p[1] || "") + "00").slice(0, 2), 10) || 0);
      return "Valor: " + (U.falarReais ? U.falarReais(c) : t);
    }
    var primeira = true;
    function acompanhar() {
      var t = numero.textContent || "";
      b.hidden = t === "0" || t === "";
      var n = (t + (numero.nextSibling ? numero.nextSibling.textContent : "")).replace(/\D/g, "").length;
      visor.setAttribute("data-tamanho", n >= 8 ? "3" : n >= 6 ? "2" : n >= 5 ? "1" : "0");
      if (primeira) { primeira = false; fala.textContent = falado(t); return; }
      clearTimeout(tempoFala);
      tempoFala = setTimeout(function () {
        if (!caixa || !caixa.contains(document.activeElement)) return;
        var nova = falado(numero.textContent || "");
        fala.textContent = "";
        setTimeout(function () { fala.textContent = nova; }, 30);
      }, 400);
    }
    acompanhar();
    if (window.MutationObserver) new MutationObserver(acompanhar).observe(numero, { childList: true, characterData: true, subtree: true });
    /* W-07: valor posto pelo app (sugestão ao abrir a janela de pagar, zero depois de anotar): o texto do leitor muda
       na hora, sem conferir o foco e sem ser anunciado (o leitor lê o valor certo quando ela chegar no visor) */
    function atualizarFala() {
      clearTimeout(tempoFala);
      fala.setAttribute("aria-live", "off");
      fala.textContent = falado(numero.textContent || "");
      setTimeout(function () { fala.setAttribute("aria-live", "polite"); }, 0);
    }
    return { acompanhar: acompanhar, botao: b, atualizarFala: atualizarFala };
  }

  /* ---------------- Teclado de números (usado em vários lugares) ---------------- */
  /* opcoes.substituirAoDigitar: o valor posto por definir() é só sugestão; a primeira tecla
     (número ou vírgula) começa um valor novo em vez de escrever depois dele (R-07). */
  function criarTeclado(aoMudar, opcoes) {
    opcoes = opcoes || {};
    var entrada = "", sugerido = false;
    var caixa = el("div", "teclado-caixa");
    var visor = el("div", "visor");
    visor.appendChild(el("span", "visor-moeda", "R$"));
    var numero = el("span", "visor-numero", "0");
    // V-07: os centavos que faltam aparecem em cinza ("590" mostra R$ 590,00): ela vê que são reais, não R$ 5,90
    var valor = el("span", "visor-valor"), fantasma = el("span", "visor-centavos", ",00");
    valor.appendChild(numero); valor.appendChild(fantasma);
    visor.appendChild(valor);
    var teclas = el("div", "teclado");
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "apagar"].forEach(function (t) {
      var b = el("button", "tecla" + (t === "," ? " tecla-virgula" : t === "apagar" ? " tecla-apagar" : ""), t === "apagar" ? "⌫" : t);
      b.type = "button";
      b.setAttribute("data-tecla", t);
      if (t === "apagar") b.setAttribute("aria-label", "Apagar");
      teclas.appendChild(b);
    });
    caixa.appendChild(visor);
    caixa.appendChild(teclas);
    var visorPronto = prepararVisor(visor, numero, function () { definir(0); });

    function centavos() {
      if (!entrada) return 0;
      var p = entrada.split(",");
      return parseInt(p[0] || "0", 10) * 100 + parseInt((p[1] || "").padEnd(2, "0").slice(0, 2) || "0", 10);
    }
    function mostrar() {
      var texto = "0";
      if (entrada) {
        var p = entrada.split(",");
        texto = (p[0] || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        if (p.length > 1) texto += "," + p[1];
      }
      var dec = entrada.indexOf(",") < 0 ? -1 : entrada.split(",")[1].length;
      fantasma.textContent = dec < 0 ? ",00" : "00".slice(dec);
      numero.textContent = texto;
      visor.classList.toggle("visor-sugerido", sugerido);
      if (aoMudar) aoMudar(centavos());
    }
    function negar() {
      visor.classList.remove("balanco"); void visor.offsetWidth; visor.classList.add("balanco");
      vibrar(40);
    }
    function apertar(t) {
      if (sugerido) { sugerido = false; if (t !== "apagar") entrada = ""; }
      var p = entrada.split(",");
      if (t === "apagar") entrada = entrada.slice(0, -1);
      else if (t === ",") {
        if (entrada.indexOf(",") >= 0) return negar();
        entrada = (entrada || "0") + ",";
      } else if (p.length > 1) {
        if (p[1].length >= 2) return negar();
        entrada += t;
      } else {
        if (entrada === "0") entrada = "";
        if (entrada.length >= MAX_INTEIRO) return negar();
        entrada += t;
      }
      vibrar(10);
      mostrar();
    }
    teclas.addEventListener("click", function (e) {
      var b = e.target.closest(".tecla");
      if (b) apertar(b.getAttribute("data-tecla"));
    });
    function definir(c) {
      c = Math.round(c || 0);
      if (c <= 0) entrada = "";
      else entrada = String(Math.floor(c / 100)) + (c % 100 ? "," + String(c % 100).padStart(2, "0").replace(/0$/, "") : "");
      sugerido = !!opcoes.substituirAoDigitar && c > 0;
      mostrar();
      visorPronto.atualizarFala(); // W-07
    }
    mostrar();
    return { el: caixa, centavos: centavos, definir: definir, apertar: apertar, negar: negar };
  }

  MG.teclado = { criarTeclado: criarTeclado };
})(window.MG = window.MG || {});
