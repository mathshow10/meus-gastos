/* Meus Gastos — rosca (gráfico de pizza com furo) em SVG puro, sem bibliotecas.
   Uso: window.MGRosca.desenhar(elemento, [{ nome, emoji, cor, valor }], { linhas: [el, el, ...] })
   - valor em centavos; as fatias seguem a ordem recebida.
   - "linhas" (opcional): os itens da lista com o mesmo índice. Tocar numa fatia ou num item destaca os dois.
   - "aoEscolher(i)" (opcional): chamado ao tocar numa fatia (o app abre a lista dos gastos daquele tipo;
     o toque na linha o app já trata). Com ele, tocar de novo não apaga o destaque.
   - A lista com nomes e valores continua sendo a informação principal (não depende da cor). */
(function () {
  "use strict";
  var SVG = "http://www.w3.org/2000/svg";
  var R = 70, ESPESSURA = 30, C = 2 * Math.PI * R;

  function reais(centavos) {
    centavos = Math.abs(Math.round(centavos || 0));
    var inteiro = Math.floor(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return "R$ " + inteiro + "," + String(centavos % 100).padStart(2, "0");
  }
  function porcento(parte, total) {
    var p = parte / total * 100;
    if (p > 0 && p < 1) return "menos de 1%";
    if (p > 99 && p < 100) return "99%"; // T-24: 99,6% não vira "100%" quando há outro tipo
    return Math.round(p) + "%";
  }
  function no(tag, attrs, texto) {
    var e = document.createElementNS(SVG, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (texto != null) e.textContent = juntar(texto);
    return e;
  }
  /* U-09: o "R$" junto do número (espaço que não quebra), como no resto do app (MG.util.juntarReais) */
  function juntar(t) { return typeof t === "string" ? t.replace(/R\$ (?=-?\d)/g, "R$\u00a0") : t; }
  function corValida(c) { return /^#[0-9a-fA-F]{3,8}$/.test(c || "") ? c : "#9E9E9E"; }

  function desenhar(elemento, itens, opcoes) {
    opcoes = opcoes || {};
    var linhas = opcoes.linhas || [];
    while (elemento.firstChild) elemento.removeChild(elemento.firstChild);
    itens = (itens || []).filter(function (i) { return i && i.valor > 0; });
    var total = itens.reduce(function (s, i) { return s + i.valor; }, 0);
    elemento.classList.add("rosca");
    if (!total) { elemento.hidden = true; return null; }
    elemento.hidden = false;

    var resumo = itens.map(function (i) { return i.nome + " " + porcento(i.valor, total); }).join(", ");
    var svg = no("svg", { viewBox: "0 0 200 200", role: "img", "aria-label": "Para onde foi o dinheiro: " + resumo, focusable: "false" });
    svg.appendChild(no("circle", { cx: 100, cy: 100, r: R, fill: "none", "class": "rosca-trilho", "stroke-width": ESPESSURA }));
    var grupo = no("g", { transform: "rotate(-90 100 100)" });
    svg.appendChild(grupo);

    var espaco = itens.length > 1 ? 1.6 : 0;
    var inicio = 0;
    var fatias = itens.map(function (item, i) {
      var comp = item.valor / total * C;
      var visivel = Math.max(0.8, comp - espaco);
      var f = no("circle", {
        cx: 100, cy: 100, r: R, fill: "none",
        stroke: corValida(item.cor), "stroke-width": ESPESSURA,
        "stroke-dasharray": visivel + " " + (C - visivel),
        "stroke-dashoffset": String(-inicio),
        "class": "rosca-fatia"
      });
      f.appendChild(no("title", {}, item.nome + ": " + reais(item.valor) + " (" + porcento(item.valor, total) + ")"));
      f.addEventListener("click", function () {
        destacar(i, !!opcoes.aoEscolher);
        if (opcoes.aoEscolher) opcoes.aoEscolher(i);
      });
      grupo.appendChild(f);
      inicio += comp;
      return f;
    });

    // texto do meio (o leitor de tela já tem o resumo no aria-label)
    var meio = no("g", { "class": "rosca-meio", "aria-hidden": "true" });
    var t1 = no("text", { x: 100, y: 84, "text-anchor": "middle", "class": "rosca-rotulo" });
    var t2 = no("text", { x: 100, y: 110, "text-anchor": "middle", "class": "rosca-valor" });
    var t3 = no("text", { x: 100, y: 132, "text-anchor": "middle", "class": "rosca-pct" });
    meio.appendChild(t1); meio.appendChild(t2); meio.appendChild(t3);
    svg.appendChild(meio);
    elemento.appendChild(svg);

    var dica = document.createElement("p");
    dica.className = "rosca-dica";
    dica.textContent = opcoes.aoEscolher ? "Toque num tipo para ver os gastos dele." : "Toque num tipo para ver quanto ele pesa no mês.";
    elemento.appendChild(dica);

    function escreverMeio(rotulo, valor, pct) {
      t1.textContent = rotulo;
      t2.textContent = juntar(valor);
      t2.setAttribute("font-size", valor.length > 12 ? "15" : valor.length > 10 ? "17" : valor.length > 8 ? "19" : "22");
      t3.textContent = pct;
      var r = rotulo.length > 14 ? rotulo.slice(0, 13) + "…" : rotulo;
      t1.textContent = r;
    }

    var atual = -1;
    function destacar(i, fixo) {
      atual = atual === i && !fixo ? -1 : i;
      fatias.forEach(function (f, k) {
        f.classList.toggle("destacada", k === atual);
        f.classList.toggle("apagada", atual >= 0 && k !== atual);
      });
      linhas.forEach(function (l, k) {
        if (!l) return;
        l.classList.toggle("destacado", k === atual);
        if (!opcoes.aoEscolher) l.setAttribute("aria-pressed", k === atual ? "true" : "false");
      });
      if (atual < 0) escreverMeio("Total do mês", reais(total), itens.length === 1 ? itens[0].nome : itens.length + " tipos");
      else escreverMeio(itens[atual].nome, reais(itens[atual].valor), porcento(itens[atual].valor, total) + " do mês");
    }

    linhas.forEach(function (l, i) {
      if (!l || i >= itens.length) return;
      l.classList.add("tipo-tocavel");
      l.setAttribute("role", "button");
      l.setAttribute("tabindex", "0");
      if (!opcoes.aoEscolher) l.setAttribute("aria-pressed", "false");
      var bolinha = document.createElement("span");
      bolinha.className = "tipo-pct";
      bolinha.textContent = porcento(itens[i].valor, total);
      // A-18: a porcentagem também é lida (a linha tem aria-label com nome e valor)
      bolinha.id = "tipoPct" + i + "_" + Math.random().toString(36).slice(2, 7);
      l.setAttribute("aria-describedby", (bolinha.id + " " + (l.getAttribute("aria-describedby") || "")).trim());
      var nome = l.querySelector(".nome");
      if (nome && nome.parentNode) nome.parentNode.insertBefore(bolinha, nome.nextSibling);
      l.addEventListener("click", function () { destacar(i, !!opcoes.aoEscolher); });
      l.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); destacar(i, !!opcoes.aoEscolher); }
      });
    });

    atual = 0; destacar(0); // começa sem destaque (destacar(0) duas vezes = nenhum)
    return { destacar: destacar };
  }

  window.MGRosca = { desenhar: desenhar };
})();
