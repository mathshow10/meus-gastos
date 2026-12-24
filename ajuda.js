/* Meus Gastos — "Como usar": 5 telas simples, abertas pelo botão "?" do topo
   ou por "Como usar o app" em Mais opções. Aparece sozinha uma vez, logo depois da mensagem de Natal.
   Guarda que já viu em "meusGastos.aparencia".ajudaVista (via window.MGAparencia). */
(function () {
  "use strict";

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }
  function filhos(pai, lista) { lista.forEach(function (f) { if (f) pai.appendChild(f); }); return pai; }

  /* ---------- Desenhos (só CSS e texto, nada de imagens de fora) ---------- */
  function desenhoAnotar() {
    var d = el("div", "ajuda-desenho desenho-anotar");
    var visor = filhos(el("div", "mini-visor"), [el("span", "mini-moeda", "R$"), el("span", "mini-numero", "25,90")]);
    var teclas = el("div", "mini-teclado");
    ["1", "2", "3", "4", "5", "6"].forEach(function (t) { teclas.appendChild(el("span", "mini-tecla", t)); });
    var botao = el("div", "mini-botao", "Foi com o quê? ➜");
    var tipo = filhos(el("div", "mini-tipo"), [el("span", "mini-tipo-emoji", "💊"), el("span", null, "Farmácia")]);
    var col1 = filhos(el("div", "mini-col"), [visor, teclas, botao]);
    var seta = el("div", "mini-seta", "➜");
    seta.setAttribute("aria-hidden", "true");
    return filhos(d, [col1, seta, tipo]);
  }
  function desenhoCartao() {
    var d = el("div", "ajuda-desenho desenho-cartao");
    var formas = filhos(el("div", "mini-formas"), [
      el("span", "mini-forma", "💵 Dinheiro ou Pix"),
      el("span", "mini-forma ativo", "💳 Cartão de crédito"),
      el("span", "mini-forma", "👕 Jorjão")
    ]);
    var vezes = filhos(el("div", "mini-vezes"), [
      filhos(el("span", "mini-vez"), [el("strong", null, "À vista")]),
      filhos(el("span", "mini-vez ativo"), [el("strong", null, "3x"), el("small", null, "R$ 50,00")])
    ]);
    var col = filhos(el("div", "mini-col"), [el("div", "mini-rotulo", "Pagou como?"), formas, el("div", "mini-rotulo", "Em quantas vezes?"), vezes]);
    return filhos(d, [col]);
  }
  function desenhoMes() {
    var d = el("div", "ajuda-desenho desenho-mes");
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("aria-hidden", "true");
    var C = 2 * Math.PI * 36, ini = 0;
    [[0.42, "#EC407A"], [0.26, "#E57373"], [0.18, "#8D6E63"], [0.14, "#42A5F5"]].forEach(function (f) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", "50"); c.setAttribute("cy", "50"); c.setAttribute("r", "36");
      c.setAttribute("fill", "none"); c.setAttribute("stroke", f[1]); c.setAttribute("stroke-width", "16");
      c.setAttribute("stroke-dasharray", (f[0] * C - 1) + " " + C);
      c.setAttribute("stroke-dashoffset", String(-ini));
      c.setAttribute("transform", "rotate(-90 50 50)");
      ini += f[0] * C;
      svg.appendChild(c);
    });
    var lado = filhos(el("div", "mini-col"), [
      el("div", "mini-rotulo", "Total do mês"),
      el("div", "mini-total", "R$ 462,30"),
      filhos(el("div", "mini-comparacao"), [el("span", null, "📉"), el("span", null, "R$ 40,00 a menos que até o dia 20 de janeiro")])
    ]);
    return filhos(d, [svg, lado]);
  }
  function miniConta(paga, emoji, nome, situacao) {
    var linha = el("div", "mini-conta" + (paga ? " paga" : " logo"));
    linha.appendChild(el("span", "mini-marca", paga ? "✔" : ""));
    var meio = el("span", "mini-conta-meio");
    meio.appendChild(el("strong", null, emoji + " " + nome));
    meio.appendChild(el("small", null, situacao));
    linha.appendChild(meio);
    return linha;
  }
  function desenhoContas() {
    var d = el("div", "ajuda-desenho desenho-lista");
    return filhos(d, [
      miniConta(true, "💳", "Cartão de crédito", "✔ Paga hoje · R$ 350,00"),
      miniConta(false, "💡", "Luz", "Vence em 3 dias"),
      el("div", "mini-botao mini-botao-pequeno", "✔ Já paguei o de janeiro")
    ]);
  }
  function miniItem(feito, texto) {
    var linha = el("div", "mini-item" + (feito ? " feito" : ""));
    linha.appendChild(el("span", "mini-caixa", feito ? "✔" : ""));
    linha.appendChild(el("span", "mini-item-texto", texto));
    return linha;
  }
  function desenhoLista() {
    var d = el("div", "ajuda-desenho desenho-lista");
    var chips = filhos(el("div", "mini-chips"), [el("span", "mini-chip", "Arroz"), el("span", "mini-chip", "Feijão"), el("span", "mini-chip", "Café")]);
    return filhos(d, [el("div", "mini-setor", "🥛 Padaria, frios e leite"), miniItem(false, "Leite"), miniItem(true, "Pão"), chips]);
  }

  var TELAS = [
    { titulo: "Anotar um gasto", desenho: desenhoAnotar, passos: [
      "Digite quanto gastou nos números grandes.",
      "Toque em “Foi com o quê?”.",
      "Toque no tipo do gasto. Pronto, está anotado!"
    ], nota: "Errou? Toque em “Desfazer” no aviso escuro. Digitou errado? Toque em “✕ Limpar”." },
    { titulo: "Comprou no cartão ou no Jorjão?", desenho: desenhoCartao, passos: [
      "Se comprou no cartão ou no Jorjão, toque nele antes de escolher o tipo.",
      "Depois de tocar no tipo, escolha “À vista” ou em quantas vezes.",
      "Pagou em dinheiro ou Pix? Não precisa tocar em nada."
    ], nota: "Quer lembrar de algo? Toque em “+ anotação” antes de escolher o tipo." },
    { titulo: "Ver o seu mês", desenho: desenhoMes, passos: [
      "Toque em “📊 Meu mês”, na barra de baixo.",
      "Veja o total. Toque num tipo para ver os gastos dele.",
      "Use ◀ e ▶ para ver outros meses."
    ], nota: "Toque num gasto para mudar ou apagar. Para achar um gasto antigo, use “🔎 Procurar”." },
    { titulo: "Contas e “Já paguei”", desenho: desenhoContas, passos: [
      "Em “🧾 Contas” ficam o cartão, o Jorjão e as outras contas.",
      "Pagou? Toque em “✔ Já paguei” da conta e do mês certo e confirme quanto pagou.",
      "A conta fica verde, com ✔. Cartão ou Jorjão: pagou dois meses juntos? Digite o total no mês mais novo. Luz, água: cada mês no seu “✔ Já paguei”."
    ], nota: "O número vermelho em Contas avisa que tem conta pra pagar." },
    { titulo: "Lista do mercado", desenho: desenhoLista, passos: [
      "Em “🛒 Lista”, escreva o que precisa comprar no mercado.",
      "Ou escolha o setor lá embaixo (Mercearia, Limpeza…) e toque no que falta.",
      "A lista fica separada por setor. No mercado, toque no item para riscar."
    ], nota: "Esta ajuda fica sempre no botão “?” lá em cima." }
  ];

  var fundo = null, caixa = null, origem = null, atual = 0;
  var partes = {};

  function montar() {
    fundo = el("div", "ajuda-fundo");
    caixa = el("div", "ajuda");
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-modal", "true");
    caixa.setAttribute("aria-labelledby", "ajudaTitulo");
    caixa.setAttribute("aria-describedby", "ajudaPassos");
    partes.progresso = el("p", "ajuda-progresso");
    partes.pontos = el("div", "ajuda-pontos");
    partes.pontos.setAttribute("aria-hidden", "true");
    TELAS.forEach(function () { partes.pontos.appendChild(el("span", "ajuda-ponto")); });
    var cabeca = filhos(el("div", "ajuda-cabeca"), [partes.progresso, partes.pontos]);
    partes.figura = el("div", "ajuda-figura");
    partes.figura.setAttribute("aria-hidden", "true");
    partes.titulo = el("h2", "ajuda-titulo");
    partes.titulo.id = "ajudaTitulo";
    partes.titulo.tabIndex = -1;
    partes.passos = el("ol", "ajuda-passos");
    partes.passos.id = "ajudaPassos";
    partes.nota = el("p", "ajuda-nota");
    partes.voltar = el("button", "botao-grande botao-secundario ajuda-voltar");
    partes.voltar.type = "button";
    partes.proximo = el("button", "botao-grande botao-principal ajuda-proximo");
    partes.proximo.type = "button";
    var botoes = filhos(el("div", "ajuda-botoes"), [partes.voltar, partes.proximo]);
    filhos(caixa, [cabeca, partes.figura, partes.titulo, partes.passos, partes.nota, botoes]);
    fundo.appendChild(caixa);
    fundo.hidden = true;
    document.body.appendChild(fundo);

    partes.voltar.addEventListener("click", function () { if (atual === 0) fechar(); else mostrar(atual - 1, true); });
    partes.proximo.addEventListener("click", function () { if (atual === TELAS.length - 1) fechar(); else mostrar(atual + 1, true); });
    // tocar fora não fecha (para não sair sem querer); os botões estão sempre embaixo
  }

  function mostrar(i, focar) {
    if (atual !== i) mudouToque(); // toque duplo no "Próximo" não pula um passo
    atual = i;
    var t = TELAS[i];
    partes.progresso.textContent = "Passo " + (i + 1) + " de " + TELAS.length;
    var pts = partes.pontos.children;
    for (var k = 0; k < pts.length; k++) pts[k].classList.toggle("ativo", k === i);
    while (partes.figura.firstChild) partes.figura.removeChild(partes.figura.firstChild);
    partes.figura.appendChild(t.desenho());
    partes.titulo.textContent = t.titulo;
    while (partes.passos.firstChild) partes.passos.removeChild(partes.passos.firstChild);
    t.passos.forEach(function (p) { partes.passos.appendChild(el("li", null, p)); });
    partes.nota.textContent = t.nota;
    partes.voltar.textContent = i === 0 ? "Fechar" : "Voltar";
    partes.proximo.textContent = i === TELAS.length - 1 ? "✔ Entendi" : "Próximo ➜";
    caixa.scrollTop = 0;
    fundo.scrollTop = 0;
    if (focar) partes.proximo.focus({ preventScroll: true });
  }

  function aberta() { return !!fundo && !fundo.hidden; }
  // V-10: o 2º toque de um toque duplo no "Entendi" não cai na aba de baixo (js/toque.js)
  function mudouToque() { if (window.MG && window.MG.toque) window.MG.toque.mudou(); }

  function abrir() {
    if (!fundo) montar();
    if (aberta()) return;
    origem = document.activeElement;
    mudouToque();
    fundo.hidden = false;
    document.documentElement.classList.add("ajuda-aberta");
    mostrar(0, false);
    partes.proximo.focus({ preventScroll: true });
  }

  function fechar() {
    if (!aberta()) return;
    mudouToque();
    fundo.hidden = true;
    document.documentElement.classList.remove("ajuda-aberta");
    if (window.MGAparencia) window.MGAparencia.gravar({ ajudaVista: true });
    if (origem && document.contains(origem) && origem.offsetParent !== null && origem.focus) origem.focus({ preventScroll: true });
    origem = null;
  }

  // Teclado: Esc fecha, setas trocam de tela, Tab fica dentro; nenhuma tecla chega no teclado do app atrás
  window.addEventListener("keydown", function (e) {
    if (!aberta()) return;
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); fechar(); return; }
    if (e.key === "ArrowRight" && atual < TELAS.length - 1) { mostrar(atual + 1, true); return; }
    if (e.key === "ArrowLeft" && atual > 0) { mostrar(atual - 1, true); return; }
    if (e.key === "Tab") {
      var foco = [partes.voltar, partes.proximo];
      var i = foco.indexOf(document.activeElement);
      e.preventDefault();
      foco[(i + (e.shiftKey ? foco.length - 1 : 1) + foco.length) % foco.length].focus();
    }
  }, true);

  var btn = document.getElementById("btnAjuda");
  if (btn) btn.addEventListener("click", abrir);
  var btn2 = document.getElementById("btnComoUsar");
  if (btn2) btn2.addEventListener("click", abrir);

  // Uma vez, logo depois da mensagem de Natal
  var comecar = document.getElementById("btnComecar");
  if (comecar) comecar.addEventListener("click", function () {
    var a = window.MGAparencia ? window.MGAparencia.ler() : {};
    if (!a.ajudaVista) setTimeout(abrir, 300);
  });

  window.MGAjuda = { abrir: abrir, fechar: fechar, aberta: aberta };
})();
