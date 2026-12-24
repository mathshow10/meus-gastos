/* Meus Gastos — aparência: tamanho da letra e mais contraste.
   Guarda em localStorage "meusGastos.aparencia" = { letra: "normal"|"grande"|"muito", contraste: bool, ajudaVista: bool }.
   O <head> do index.html já aplica as classes antes de desenhar; aqui ficam os botões de "Mais opções"
   e os atalhos do ícone (manifest: ?abrir=anotar / ?abrir=contas). */
(function () {
  "use strict";
  var CHAVE = "meusGastos.aparencia";
  var CLASSE_LETRA = { normal: "", grande: "letra-grande", muito: "letra-muito-grande" };

  function ler() {
    try {
      var v = JSON.parse(localStorage.getItem(CHAVE));
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
  }
  function gravar(mudanca) {
    var a = ler();
    for (var k in mudanca) if (Object.prototype.hasOwnProperty.call(mudanca, k)) a[k] = mudanca[k];
    try { localStorage.setItem(CHAVE, JSON.stringify(a)); } catch (e) {}
    return a;
  }
  function aplicar(a) {
    var c = document.documentElement.classList;
    var letra = CLASSE_LETRA.hasOwnProperty(a.letra) ? a.letra : "normal";
    c.remove("letra-grande", "letra-muito-grande");
    if (CLASSE_LETRA[letra]) c.add(CLASSE_LETRA[letra]);
    c.toggle("contraste", a.contraste === true);
    var botoes = document.querySelectorAll(".botao-letra");
    for (var i = 0; i < botoes.length; i++) {
      var escolhido = botoes[i].getAttribute("data-letra") === letra;
      botoes[i].setAttribute("aria-pressed", escolhido ? "true" : "false");
      botoes[i].classList.toggle("escolhido", escolhido);
    }
    var sw = document.getElementById("btnContraste");
    if (sw) {
      sw.setAttribute("aria-checked", a.contraste === true ? "true" : "false");
      var estado = sw.querySelector(".interruptor-estado");
      if (estado) estado.textContent = a.contraste === true ? "Ligado" : "Desligado";
    }
  }

  window.MGAparencia = { ler: ler, gravar: gravar, aplicar: aplicar };

  var bloco = document.getElementById("blocoAparencia");
  if (bloco) {
    bloco.addEventListener("click", function (e) {
      var b = e.target.closest(".botao-letra");
      var sw = e.target.closest("#btnContraste");
      if (b) aplicar(gravar({ letra: b.getAttribute("data-letra") }));
      else if (sw) aplicar(gravar({ contraste: !(ler().contraste === true) }));
      else return;
      // o tamanho muda: mantém o bloco à vista
      if (bloco.scrollIntoView) bloco.scrollIntoView({ block: "nearest" });
    });
  }
  aplicar(ler());

  /* Atalhos do ícone (segurar o ícone no Android): ?abrir=anotar ou ?abrir=contas */
  try {
    var abrir = new URLSearchParams(location.search).get("abrir");
    var aba = abrir === "contas" ? "contas" : abrir === "anotar" ? "anotar" : "";
    if (aba) {
      var botaoAba = document.querySelector('.aba[data-aba="' + aba + '"]');
      if (botaoAba) botaoAba.click();
      if (history.replaceState) history.replaceState(null, "", location.pathname);
    }
  } catch (e) {}
})();
