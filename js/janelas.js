/* Meus Gastos — janelas (modais): abrir, confirmar, pedir um valor com teclado e escolher desenho.
   O foco, o Esc e o leitor de tela ficam no acessibilidade.js (window.MGAcess). */
(function (MG) {
  "use strict";
  var U = MG.util, el = U.el;
  var EMOJIS = ["🛒", "🥖", "🥩", "🥕", "🍎", "🐟", "🧀", "🍰", "☕", "🍽️",
    "💊", "🩺", "🦷", "👓", "🏠", "🛠️", "🧹", "🧺", "🪴", "🐶",
    "💡", "🚿", "🔥", "🌐", "📱", "📺", "🚌", "🚗", "⛽", "🚕",
    "👕", "👟", "💇", "💄", "🎁", "⛪", "🎉", "📚", "✏️", "🏦",
    "💳", "🏢", "🧾", "❤️", "✨"];
  // A-07: nome curto em português de cada desenho (o TalkBack lia "brilhos", "pílula" ou o nome em inglês)
  var NOMES_EMOJI = { "🛒": "carrinho de compras", "🥖": "pão", "🥩": "carne", "🥕": "cenoura", "🍎": "maçã", "🐟": "peixe",
    "🧀": "queijo", "🍰": "bolo", "☕": "café", "🍽️": "prato", "💊": "remédio", "🩺": "médico", "🦷": "dente", "👓": "óculos",
    "🏠": "casa", "🛠️": "ferramentas", "🧹": "vassoura", "🧺": "cesto de roupa", "🪴": "planta", "🐶": "cachorro",
    "💡": "lâmpada", "🚿": "chuveiro", "🔥": "fogo, gás", "🌐": "internet", "📱": "celular", "📺": "televisão", "🚌": "ônibus",
    "🚗": "carro", "⛽": "combustível", "🚕": "táxi", "👕": "camiseta", "👟": "tênis", "💇": "cabelo", "💄": "batom",
    "🎁": "presente", "⛪": "igreja", "🎉": "festa", "📚": "livros", "✏️": "lápis", "🏦": "banco", "💳": "cartão",
    "🏢": "prédio", "🧾": "conta, recibo", "❤️": "coração", "✨": "brilho" };

  var janelasAbertas = [];
  function abrirJanela(titulo) {
    var fundo = el("div", "janela-fundo");
    var j = el("div", "janela");
    if (titulo) j.appendChild(el("h2", "janela-titulo", titulo)); // A-16: título de verdade (o TalkBack navega por títulos)
    var corpo = el("div", "janela-corpo");
    var botoes = el("div", "janela-botoes");
    j.appendChild(corpo); j.appendChild(botoes);
    fundo.appendChild(j);
    if (MG.toque) MG.toque.mudou(); // V-05: o 2º toque de um toque duplo não cai na janela nova
    if (MG.aviso) MG.aviso.janelaAbriu(); // X-01: o aviso (Desfazer) fica atrás da janela, que usa a tela toda
    // tocar fora não fecha (para não perder o que foi mudado); fecha pelos botões ou pelo Esc
    document.body.appendChild(fundo);
    var acess = window.MGAcess ? window.MGAcess.janela(fundo, j, fechar) : null;
    function fechar() {
      if (!fundo.parentNode) return;
      if (MG.toque) MG.toque.mudou(); // nem no que estava embaixo dela
      fundo.remove();
      window.removeEventListener("resize", verRolagem);
      janelasAbertas = janelasAbertas.filter(function (x) { return x !== api; });
      if (!janelasAbertas.length && MG.aviso) MG.aviso.janelasFecharam();
      if (acess) acess.fechou();
    }
    function botao(texto, classe, acao) {
      var b = el("button", "botao-grande " + (classe || "botao-secundario"), texto);
      b.type = "button";
      b.addEventListener("click", acao);
      botoes.appendChild(b);
      return b;
    }
    // U-02: o corpo rola dentro da janela; "rola" esmaece o fim e "rola-fim" tira o esmaecido quando chega lá
    function verRolagem() {
      if (!fundo.parentNode) return;
      var rola = corpo.scrollHeight > corpo.clientHeight + 2;
      j.classList.toggle("rola", rola);
      j.classList.toggle("rola-fim", rola && corpo.scrollTop + corpo.clientHeight >= corpo.scrollHeight - 2);
    }
    corpo.addEventListener("scroll", verRolagem, { passive: true });
    window.addEventListener("resize", verRolagem);
    if (window.ResizeObserver) new window.ResizeObserver(verRolagem).observe(corpo);
    setTimeout(verRolagem, 0);
    var api = { corpo: corpo, fechar: fechar, botao: botao, caixa: j, verRolagem: verRolagem };
    janelasAbertas.push(api);
    return api;
  }
  function confirmar(texto, textoSim, acao) {
    var j = abrirJanela(null);
    j.corpo.appendChild(el("p", "janela-pergunta", texto));
    j.botao(textoSim || "Sim", "botao-perigo", function () { j.fechar(); acao(); });
    j.botao("Não", "botao-secundario", j.fechar);
  }
  /* Janela com teclado. O valor inicial é sugestão: o primeiro número digitado troca ele (R-07).
     opcoes.info: uma linha de explicação acima do teclado. */
  function pedirValor(titulo, inicial, textoOk, aoConfirmar, extra, opcoes) {
    var j = abrirJanela(titulo);
    var ok;
    var t = MG.teclado.criarTeclado(function (c) { if (ok) ok.disabled = c <= 0; }, { substituirAoDigitar: true });
    if (opcoes && opcoes.info) j.corpo.appendChild(el("p", "parcelas-info valor-info", opcoes.info));
    j.corpo.appendChild(t.el);
    t.definir(inicial || 0);
    ok = j.botao(textoOk || "Pronto", "botao-principal", function () {
      var c = t.centavos();
      if (c <= 0) return;
      j.fechar(); aoConfirmar(c);
    });
    ok.disabled = t.centavos() <= 0;
    if (extra) j.botao(extra.texto, extra.classe || "botao-secundario", function () { j.fechar(); extra.acao(); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
    return j;
  }
  function escolherEmoji(atual, aoEscolher) {
    var grade = el("div", "grade-emoji");
    EMOJIS.forEach(function (em) {
      var b = el("button", "emoji-opcao" + (em === atual ? " escolhido" : ""), em);
      b.type = "button";
      b.setAttribute("aria-label", NOMES_EMOJI[em] || "desenho");
      b.addEventListener("click", function () {
        var todos = grade.querySelectorAll(".emoji-opcao");
        for (var i = 0; i < todos.length; i++) todos[i].classList.toggle("escolhido", todos[i] === b);
        aoEscolher(em);
      });
      grade.appendChild(b);
    });
    return grade;
  }
  function rotulo(texto) { return el("label", "rotulo", texto); }

  MG.janelas = {
    abrirJanela: abrirJanela, confirmar: confirmar, pedirValor: pedirValor, escolherEmoji: escolherEmoji, rotulo: rotulo,
    abertas: function () { return janelasAbertas.length; },
    /* Fecha todas (os dados mudaram em outra janela do app). Devolve quantas fechou. */
    fecharTodas: function () { var n = janelasAbertas.length; janelasAbertas.slice().reverse().forEach(function (x) { x.fechar(); }); return n; }
  };
})(window.MG = window.MG || {});
