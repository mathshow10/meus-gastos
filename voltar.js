/* Meus Gastos — botão "voltar" do Android (T-15).
   Sem isto, com uma janela aberta, o voltar fecha o app. Aqui:
   - mensagem de Natal, "Como usar" ou janela aberta: voltar fecha (a de cima)
   - passo "Foi com o quê?": voltar volta para o valor
   - Meu mês, Contas ou Lista: voltar leva para Anotar
   - em Anotar, sem nada aberto: voltar sai do app, como em qualquer app.
   Como funciona: enquanto houver "para onde voltar", fica um passo a mais no histórico
   (history.pushState). O voltar gasta esse passo (popstate) e o app faz o que tem de fazer.
   Quando não há mais para onde voltar, o passo extra é tirado (history.back) sem fazer nada. */
(function () {
  "use strict";
  if (!window.history || !history.pushState) return;

  var guarda = false;     // tem um passo nosso no histórico
  var tirando = false;    // estamos tirando o passo nosso (o popstate que vem não é da pessoa)

  function $(id) { return document.getElementById(id); }
  function ativa(id) { var t = $(id); return !!t && t.classList.contains("ativa"); }
  function presenteAberto() { var p = $("presente"); return !!p && !p.hidden; }
  function ajudaAberta() { return !!(window.MGAjuda && window.MGAjuda.aberta()); }
  function janelasAbertas() { return window.MGAcess ? window.MGAcess.abertas() : document.querySelectorAll(".janela-fundo").length; }

  function temParaOndeVoltar() {
    return presenteAberto() || ajudaAberta() || janelasAbertas() > 0 || !ativa("telaValor");
  }

  function acompanhar() {
    if (tirando) return;
    var precisa = temParaOndeVoltar();
    if (precisa && !guarda) {
      try { history.pushState({ meusGastos: "voltar" }, ""); guarda = true; } catch (e) {}
    } else if (!precisa && guarda && history.state && history.state.meusGastos === "voltar") {
      tirando = true;
      history.back();
    }
  }

  /* Faz o que o voltar deve fazer. Devolve true se fez alguma coisa. */
  function voltar() {
    if (presenteAberto()) { var c = $("btnComecar"); if (c) c.click(); return true; }
    if (ajudaAberta()) { window.MGAjuda.fechar(); return true; }
    if (window.MGAcess && window.MGAcess.fecharDeCima()) return true;
    if (ativa("telaTipo")) { var v = $("btnVoltar"); if (v) v.click(); return true; }
    if (!ativa("telaValor")) {
      var aba = document.querySelector('.aba[data-aba="anotar"]');
      if (aba) aba.click();
      return true;
    }
    return false;
  }

  window.addEventListener("popstate", function () {
    guarda = false;
    if (tirando) { tirando = false; acompanhar(); return; }
    voltar();
    acompanhar();
  });

  // tudo que abre ou fecha janela, ajuda, mensagem ou troca de tela muda o DOM: acompanha (uma vez por rodada)
  var marcado = false;
  function depois() {
    if (marcado) return;
    marcado = true;
    setTimeout(function () { marcado = false; acompanhar(); }, 0);
  }
  if (window.MutationObserver) {
    new MutationObserver(depois).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
  }
  acompanhar();

  window.MGVoltar = { voltar: voltar, acompanhar: acompanhar, temParaOndeVoltar: temParaOndeVoltar };
})();
