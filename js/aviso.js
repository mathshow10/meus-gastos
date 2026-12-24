/* Meus Gastos — aviso rápido embaixo da tela ("✔ Anotado!", com Desfazer quando dá para voltar atrás). */
(function (MG) {
  "use strict";
  var $ = MG.util.$;

  /* T-13: o aviso fica embaixo, logo acima da barra de abas. Nas telas que rolam o conteúdo ganha
     espaço embaixo (classe com-aviso); na tela do valor ele sai ao tocar no teclado ou nele mesmo. */
  var tempoAviso = null, acaoDesfazer = null, segurandoAviso = false;
  function tirarAviso() {
    $("aviso").classList.remove("visivel");
    document.documentElement.classList.remove("com-aviso");
  }
  function esconderAviso() {
    if (segurandoAviso) { tempoAviso = setTimeout(esconderAviso, 1500); return; } // dedo em cima: espera
    tirarAviso(); acaoDesfazer = null;
  }
  function avisar(texto, desfazer) {
    if (MG.armazem.estado.erroAoGuardar && texto.indexOf("Não consegui guardar") < 0) return;
    $("avisoTexto").textContent = texto;
    acaoDesfazer = desfazer || null;
    $("avisoDesfazer").hidden = !desfazer;
    $("aviso").classList.add("visivel");
    document.documentElement.classList.add("com-aviso");
    document.documentElement.style.setProperty("--alt-aviso", ($("aviso").offsetHeight || 72) + 16 + "px");
    clearTimeout(tempoAviso);
    tempoAviso = setTimeout(esconderAviso, (desfazer ? 10000 : 4500) + (texto.indexOf("⚠️") >= 0 ? 3000 : 0));
  }
  ["pointerdown", "touchstart"].forEach(function (ev) {
    $("aviso").addEventListener(ev, function () { segurandoAviso = true; }, { passive: true });
  });
  ["pointerup", "pointercancel", "pointerleave", "touchend", "touchcancel"].forEach(function (ev) {
    $("aviso").addEventListener(ev, function () { segurandoAviso = false; }, { passive: true });
  });
  $("avisoDesfazer").addEventListener("click", function () {
    var f = acaoDesfazer; acaoDesfazer = null;
    tirarAviso();
    if (f) f();
  });
  // tocar no texto do aviso também o fecha (o Desfazer continua sendo o botão)
  $("aviso").addEventListener("click", function (e) {
    if (e.target.closest("#avisoDesfazer")) return;
    clearTimeout(tempoAviso); segurandoAviso = false; tirarAviso(); acaoDesfazer = null;
  });
  // começou a digitar o próximo gasto: o aviso sai da frente do botão "Foi com o quê?"
  $("tecladoPrincipal").addEventListener("click", function (e) {
    if (!e.target.closest(".tecla, .visor-limpar") || !$("aviso").classList.contains("visivel")) return;
    clearTimeout(tempoAviso); segurandoAviso = false; tirarAviso(); acaoDesfazer = null;
  });
  document.addEventListener("keydown", function (e) {
    if (/^[0-9,.]$/.test(e.key) && $("telaValor").classList.contains("ativa") && $("aviso").classList.contains("visivel") && !MG.janelas.abertas()) {
      clearTimeout(tempoAviso); tirarAviso(); acaoDesfazer = null;
    }
  });

  MG.aviso = { avisar: avisar, tirarAviso: tirarAviso };
})(window.MG = window.MG || {});
