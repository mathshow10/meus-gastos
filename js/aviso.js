/* Meus Gastos — aviso rápido ("✔ Anotado", com Desfazer quando dá para voltar atrás): embaixo, acima da
   barra de abas; na tela do valor, em cima, logo abaixo do topo (U-03), para não tampar o teclado. */
(function (MG) {
  "use strict";
  var $ = MG.util.$;

  /* T-13: o aviso fica embaixo, logo acima da barra de abas. Nas telas que rolam o conteúdo ganha
     espaço embaixo (classe com-aviso); na tela do valor ele fica em cima (U-03) e sai ao tocar no teclado ou nele mesmo. */
  var tempoAviso = null, acaoDesfazer = null, segurandoAviso = false, quandoAvisou = -1e9;
  function relogio() { return MG.toque ? MG.toque.relogio() : Date.now(); }
  function tirarAviso() {
    $("aviso").classList.remove("visivel");
    document.documentElement.classList.remove("com-aviso");
    atras(false);
  }
  /* X-01: janela aberta depois do aviso: o aviso fica atrás dela (escurecido, sem toque nem leitor) e a janela usa
     a tela toda (antes ela encolhia acima do aviso e o teclado ficava escondido). Fechou a última janela e o
     aviso ainda está no tempo: volta para a frente, com o Desfazer. Aviso dado com a janela aberta fica na frente. */
  function atras(sim) {
    $("aviso").classList.toggle("aviso-atras", sim);
    document.documentElement.classList.toggle("aviso-atras", sim);
  }
  function esconderAviso() {
    if (segurandoAviso) { tempoAviso = setTimeout(esconderAviso, 1500); return; } // dedo em cima: espera
    tirarAviso(); acaoDesfazer = null;
  }
  /* U-03: na tela do valor o aviso fica em cima (logo abaixo do topo), longe do teclado e do dedo.
     Ele é posto antes de a tela trocar (anotar volta para o valor logo depois de avisar): decide no quadro seguinte. */
  var proximoQuadro = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (f) { return setTimeout(f, 0); };
  function posicionarAviso() {
    var emCima = $("telaValor").classList.contains("ativa");
    $("aviso").classList.toggle("aviso-topo", emCima);
    var topo = document.querySelector(".topo");
    if (emCima && topo) document.documentElement.style.setProperty("--alt-topo", topo.offsetHeight + "px");
  }
  /* texto: a linha principal (pode ter \n). opcoes.detalhe: uma linha menor embaixo (forma, dia, limite). */
  function avisar(texto, desfazer, opcoes) {
    if (MG.armazem.estado.erroAoGuardar && texto.indexOf("Não consegui guardar") < 0) return;
    if (MG.toque) MG.toque.mudou(); // V-02: anotou; o 2º toque de um toque duplo não anota de novo
    var caixa = $("avisoTexto"), detalhe = opcoes && opcoes.detalhe;
    caixa.textContent = "";
    caixa.appendChild(MG.util.el("span", "aviso-principal", texto));
    if (detalhe) caixa.appendChild(MG.util.el("small", "aviso-detalhe", detalhe));
    // com detalhe: a linha principal usa a largura toda e o Desfazer fica ao lado do detalhe
    $("aviso").classList.toggle("com-detalhe", !!detalhe);
    posicionarAviso();
    proximoQuadro(posicionarAviso);
    acaoDesfazer = desfazer || null;
    quandoAvisou = desfazer ? relogio() : -1e9;
    $("avisoDesfazer").hidden = !desfazer;
    atras(false);
    $("aviso").classList.add("visivel");
    document.documentElement.classList.add("com-aviso");
    document.documentElement.style.setProperty("--alt-aviso", ($("aviso").offsetHeight || 72) + 16 + "px");
    clearTimeout(tempoAviso);
    var tudo = caixa.textContent;
    tempoAviso = setTimeout(esconderAviso, (desfazer ? 10000 : 4500) + (tudo.indexOf("⚠️") >= 0 ? 3000 : 0));
  }
  // W-02: o 2º toque de um toque duplo (que caiu no aviso que acabou de aparecer) não conta como dedo em cima
  ["pointerdown", "touchstart"].forEach(function (ev) {
    $("aviso").addEventListener(ev, function (e) { if (!MG.toque || MG.toque.vale(e)) segurandoAviso = true; }, { passive: true });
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

  MG.aviso = { avisar: avisar, tirarAviso: tirarAviso,
    /* X-01: chamados por js/janelas.js ao abrir uma janela e ao fechar a última */
    janelaAbriu: function () { if ($("aviso").classList.contains("visivel")) atras(true); },
    janelasFecharam: function () { atras(false); },
    /* W-02: um aviso com Desfazer ("✔ Anotado") apareceu há menos de ms e ainda está à vista */
    recente: function (ms) { return $("aviso").classList.contains("visivel") && relogio() - quandoAvisou < ms; } };
})(window.MG = window.MG || {});
