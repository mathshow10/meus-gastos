/* Meus Gastos — trava de toque duplo (V-01, V-02, V-04, V-05, V-10).
   Quem tem 60 anos muitas vezes toca duas vezes seguidas. O 1º toque troca a tela, abre ou fecha uma janela
   ou anota; o 2º cai no que apareceu no mesmo lugar (um tipo, uma tecla, a conta de baixo, uma aba) e faz
   uma coisa que ela não pediu. Aqui, um toque até 400 ms depois do anterior e no mesmo lugar (até 50 px)
   é ignorado quando:
   - o botão debaixo do dedo não é mais o mesmo do 1º toque (a tela mudou), ou
   - o 1º toque mudou alguma coisa (mudou(): troca de tela, janela aberta ou fechada, gasto anotado).
   Tocar duas vezes rápido na mesma tecla do teclado ("55") continua valendo: nada mudou de lugar.
   Só conta toque de verdade (isTrusted); os testes do jsdom ligam com MG.toque.contarTodos = true.
   Fica na fase de captura da janela: o toque ignorado não chega a nenhum botão do app.
   W-02: quem ouve pointerup/pointerdown/touch (um botão desligado não recebe click) pergunta antes
   com MG.toque.vale(e): o 2º toque de um toque duplo também não vale ali. */
(function (MG) {
  "use strict";
  var TEMPO = 400, DISTANCIA = 50;
  var ultimo = null;     // { x, y, t, alvo } do último toque que valeu
  var mudouDepois = false;

  function agora() { return T.relogio(); }
  function alvoDe(e) {
    var t = e.target;
    if (t && t.nodeType !== 1) t = t.parentNode;
    return t && t.closest ? t.closest("button, a, label, input, select, summary, [role=button]") || t : t;
  }
  function deveIgnorar(e, ponteiro) {
    if (!ultimo || (!e.isTrusted && !T.contarTodos)) return false;
    // clique pelo teclado ou pelo leitor de tela (sem dedo): não é toque duplo (pointerup e touchend têm sempre detail 0)
    if (!ponteiro && e.detail === 0 && e.isTrusted) return false;
    if (agora() - ultimo.t > TEMPO) return false;
    if (ponteiro && e.changedTouches && e.changedTouches[0]) e = { clientX: e.changedTouches[0].clientX, clientY: e.changedTouches[0].clientY, target: e.target };
    var dx = (e.clientX || 0) - ultimo.x, dy = (e.clientY || 0) - ultimo.y;
    if (dx * dx + dy * dy > DISTANCIA * DISTANCIA) return false;
    var alvo = alvoDe(e);
    return mudouDepois || alvo !== ultimo.alvo || !ultimo.alvo.isConnected;
  }
  window.addEventListener("click", function (e) {
    if (deveIgnorar(e)) {
      e.stopImmediatePropagation();
      e.preventDefault();
      T.ignorados++;
      return;
    }
    if (!e.isTrusted && !T.contarTodos) return;
    if (e.isTrusted && e.detail === 0) { ultimo = null; return; }
    ultimo = { x: e.clientX || 0, y: e.clientY || 0, t: agora(), alvo: alvoDe(e) };
    mudouDepois = false;
  }, true);

  var T = MG.toque = {
    /* A tela mudou de um jeito que move os botões (troca de tela, janela, gasto anotado):
       o próximo toque no mesmo lugar, logo em seguida, não vale. */
    mudou: function () { if (ultimo && agora() - ultimo.t <= TEMPO) mudouDepois = true; },
    /* W-02: um pointerup, pointerdown ou touch vale (não é o 2º toque de um toque duplo que caiu no que apareceu)? */
    vale: function (e) { return !deveIgnorar(e, true); },
    contarTodos: false,
    ignorados: 0,
    relogio: function () { return window.performance && performance.now ? performance.now() : new Date().getTime(); },
    TEMPO: TEMPO, DISTANCIA: DISTANCIA
  };
})(window.MG = window.MG || {});
