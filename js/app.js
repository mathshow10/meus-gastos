/* Meus Gastos — começo: lê os dados (js/armazem.js), troca de tela e de aba, topo, mensagem de presente,
   instalar e funcionar sem internet (sw.js). É o último script do app (depois vêm aparencia, ajuda e voltar). */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas, A = MG.armazem, D = MG.dados;
  var CFG = window.CONFIG || {};
  var $ = U.$, mesAtual = U.mesAtual, chaveMes = U.chaveMes, formatarReais = U.formatarReais, el = U.el;
  var lembrarNomesDeContas = A.lembrarNomesDeContas, K = A.K;
  var tirarAviso = MG.aviso.tirarAviso;
  // regras de dinheiro (js/contas.js) com os dados do app
  function totalDoMes(chave, ateDia) { return C.totalDoMes(D.gastos, chave, ateDia); }
  function nivelLimite(total) { return C.nivelLimite(total, D.ajustes.limite); }
  // de outros arquivos (chamadas só depois de o app abrir)
  function desenharLista() { return MG.telaLista.desenharLista.apply(null, arguments); }
  function montarFormas() { return MG.telaAnotar.montarFormas.apply(null, arguments); }
  function montarRepetir() { return MG.telaAnotar.montarRepetir.apply(null, arguments); }
  function atualizarAvisosContas() { return MG.telaContas.atualizarAvisosContas.apply(null, arguments); }
  function desenharMes() { return MG.telaMes.desenharMes.apply(null, arguments); }
  function desenharContas() { return MG.telaContas.desenharContas.apply(null, arguments); }
  function montarCategorias() { return MG.telaAnotar.montarCategorias.apply(null, arguments); }

  A.carregar();

  /* ---------------- Título e topo ---------------- */
  var nomeApp = CFG.nomeDoApp || "Meus Gastos";
  $("tituloApp").textContent = nomeApp;
  document.title = nomeApp;

  function atualizarTopo() {
    var m = mesAtual();
    var total = totalDoMes(chaveMes(m.ano, m.mes));
    $("topoValor").textContent = U.reaisJuntos(total);
    $("topoRotulo").textContent = nivelLimite(total) === "estourou" ? "Passou do limite" : "Este mês";
    $("topoTotal").className = "topo-total " + nivelLimite(total);
  }

  /* ---------------- Telas e abas ---------------- */
  var TELA_DA_ABA = { anotar: "telaValor", mes: "telaMes", contas: "telaContas", lista: "telaLista" };
  function mostrarTela(id) {
    var telas = document.querySelectorAll(".tela");
    for (var i = 0; i < telas.length; i++) telas[i].classList.toggle("ativa", telas[i].id === id);
    var aba = id === "telaTipo" ? "anotar" : Object.keys(TELA_DA_ABA).filter(function (k) { return TELA_DA_ABA[k] === id; })[0];
    var abas = document.querySelectorAll(".aba");
    for (var j = 0; j < abas.length; j++) abas[j].classList.toggle("ativa", abas[j].getAttribute("data-aba") === aba);
    if (MG.toque) MG.toque.mudou(); // V-01: o 2º toque de um toque duplo não cai no que apareceu no lugar
    window.scrollTo(0, 0);
    var meio = document.querySelector("main");
    if (meio) meio.scrollTop = 0;
    if (id === "telaValor") verAltura();
  }
  /* V-03/V-09: letra grande do Android (o Chrome aplica como zoom da página) ou celular deitado: se o botão
     "Foi com o quê?" não cabe na tela do valor, html.baixo deixa tudo mais justo (estilo.css, bloco feat/fluxos).
     Só sai quando a tela fica bem mais alta (girou de volta, letra menor), para não ficar trocando. */
  var baixoEm = 0;
  function verAltura() {
    var meio = document.querySelector("main"), raiz = document.documentElement;
    if (!meio || !meio.clientHeight || !window.getComputedStyle) return;
    var rem = parseFloat(getComputedStyle(raiz).fontSize) || 20, alt = meio.clientHeight / rem;
    var deitado = !!window.matchMedia && window.matchMedia("(min-aspect-ratio: 1/1) and (max-height: 600px)").matches;
    if (raiz.classList.contains("baixo")) {
      if (deitado || alt <= baixoEm + 1) return;
      raiz.classList.remove("baixo");
    }
    if (deitado) { raiz.classList.add("baixo"); baixoEm = alt; return; }
    if (!$("telaValor").classList.contains("ativa")) return;
    var b = $("btnProximo").getBoundingClientRect(), m = meio.getBoundingClientRect();
    if (b.height && b.bottom + meio.scrollTop > m.bottom + 1) { raiz.classList.add("baixo"); baixoEm = alt; }
  }
  window.addEventListener("resize", verAltura);
  if (window.ResizeObserver) new window.ResizeObserver(function () { verAltura(); }).observe(document.querySelector("main"));

  function irParaAba(aba) {
    tirarAviso();
    if (aba === "mes") MG.telaMes.abrir();
    if (aba === "contas") MG.telaContas.abrir();
    if (aba === "lista") desenharLista();
    if (aba === "anotar" && $("telaTipo").classList.contains("ativa")) return mostrarTela("telaTipo");
    mostrarTela(TELA_DA_ABA[aba]);
  }
  document.querySelector(".barra").addEventListener("click", function (e) {
    var b = e.target.closest(".aba");
    if (b) irParaAba(b.getAttribute("data-aba"));
  });
  $("topoTotal").addEventListener("click", function () { irParaAba("mes"); });

  function atualizarTudo() {
    lembrarNomesDeContas();
    // um índice dos dados para todas as consultas deste desenho (js/contas.js; nada muda os dados aqui)
    C.comIndice(D, function () {
      montarFormas();
      montarRepetir();
      atualizarTopo();
      atualizarAvisosContas();
      if ($("telaMes").classList.contains("ativa")) desenharMes();
      if ($("telaContas").classList.contains("ativa")) desenharContas();
    });
  }

  /* A outra janela do app mudou os dados (js/armazem.js já leu de novo): fecha as janelas abertas aqui
     (elas mexiam nos dados de antes) e redesenha, uma vez só para as várias chaves gravadas juntas. */
  var redesenhoPendente = null;
  function mudouEmOutraJanela() {
    if (MG.janelas.fecharTodas()) MG.aviso.avisar("Os dados mudaram no app aberto em outra janela. Já atualizei aqui.");
    if (redesenhoPendente) return;
    redesenhoPendente = setTimeout(function () {
      redesenhoPendente = null;
      montarCategorias(); desenharLista(); atualizarTudo();
    }, 30);
  }

  /* ---------------- Mensagem de presente ---------------- */
  function mostrarPresente() {
    $("presenteTitulo").textContent = "Feliz Natal, " + (CFG.nomeDela || "Mãe") + "!";
    $("presenteMensagem").textContent = CFG.mensagem || "";
    $("presenteAssinatura").textContent = CFG.assinatura || "";
    var neve = document.querySelector(".neve");
    neve.innerHTML = "";
    for (var i = 0; i < 28; i++) {
      var f = el("span", "floco", "❄");
      f.style.left = Math.random() * 100 + "%";
      f.style.fontSize = (10 + Math.random() * 16) + "px";
      f.style.animationDuration = (6 + Math.random() * 8) + "s";
      f.style.animationDelay = (-Math.random() * 12) + "s";
      f.style.setProperty("--vento", (Math.random() * 60 - 30) + "px");
      neve.appendChild(f);
    }
    $("presente").hidden = false;
    var fundo = $("presente");
    fundo.scrollTop = 0;
    avisarQueTemMais();
  }
  /* Em celular baixo a mensagem não cabe toda: diz "Tem mais embaixo" até ela rolar até o fim. */
  function avisarQueTemMais() {
    var fundo = $("presente"), mais = $("presenteMais");
    if (!mais || fundo.hidden) return;
    mais.hidden = !(fundo.scrollHeight - fundo.clientHeight - fundo.scrollTop > 8);
  }
  $("presente").addEventListener("scroll", avisarQueTemMais);
  window.addEventListener("resize", avisarQueTemMais);
  $("btnComecar").addEventListener("click", function () {
    if (MG.toque) MG.toque.mudou();
    $("presente").hidden = true;
    document.querySelector(".neve").innerHTML = "";
    try { localStorage.setItem(K.presente, "1"); } catch (e) {}
  });
  $("btnVerMensagem").addEventListener("click", mostrarPresente);

  /* ---------------- Instalar e funcionar sem internet ---------------- */
  var pedidoInstalar = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); pedidoInstalar = e; $("btnInstalar").hidden = false;
  });
  $("btnInstalar").addEventListener("click", function () {
    if (!pedidoInstalar) return;
    pedidoInstalar.prompt();
    pedidoInstalar.userChoice.finally(function () { pedidoInstalar = null; $("btnInstalar").hidden = true; });
  });
  window.addEventListener("appinstalled", function () { $("btnInstalar").hidden = true; });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
  /* V-15: virou o mês com o app aberto (ou ela volta ao app no mês seguinte): Meu mês e Contas que mostravam o
     mês de hoje passam para o mês novo, junto com o topo. Confere ao voltar ao app e a cada toque. */
  var mesDeHoje = chaveMes(mesAtual().ano, mesAtual().mes);
  function verViradaDoMes() {
    var m = mesAtual(), agora = chaveMes(m.ano, m.mes);
    if (agora === mesDeHoje) return false;
    mesDeHoje = agora;
    if ($("telaMes").classList.contains("ativa")) MG.telaMes.abrir();
    if ($("telaContas").classList.contains("ativa")) MG.telaContas.abrir();
    atualizarTudo();
    return true;
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && !verViradaDoMes()) atualizarTudo(); });
  // app aberto na virada: o próximo toque já vê o mês novo (sem relógio rodando à toa)
  document.addEventListener("click", function () { verViradaDoMes(); }, true);

  /* ---------------- Começo ---------------- */
  A.estado.iniciado = true;
  montarCategorias();
  desenharLista();
  atualizarTudo();
  var jaViu = false;
  try { jaViu = localStorage.getItem(K.presente) === "1"; } catch (e) {}
  if (!jaViu) mostrarPresente();
  verAltura();

  MG.app = { mostrarTela: mostrarTela, irParaAba: irParaAba, atualizarTudo: atualizarTudo, mudouEmOutraJanela: mudouEmOutraJanela, verViradaDoMes: verViradaDoMes };
})(window.MG = window.MG || {});
