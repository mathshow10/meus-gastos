/* Meus Gastos — lista de compras. */
(function (MG) {
  "use strict";
  var U = MG.util, A = MG.armazem, D = MG.dados;
  var CFG = window.CONFIG || {};
  var $ = U.$, el = U.el, vibrar = U.vibrar, novoId = U.novoId, maiuscula = U.maiuscula;
  var salvarLista = A.salvarLista;
  var avisar = MG.aviso.avisar;

  /* ---------------- Lista de compras (do mercado) ---------------- */
  /* Os setores vêm do config (listaSetores). Cada item cai num setor pelo nome:
     "2 leite", "Leite" e "leites" caem em "Padaria, frios e leite"; o que não for de
     nenhum setor fica em "Outras coisas", no fim. Nada disso é guardado: o setor sai do texto. */
  var OUTROS = { nome: "Outras coisas", icone: "🛍️" };
  function setores() { return Array.isArray(CFG.listaSetores) ? CFG.listaSetores : []; }
  function palavrasDe(t) {
    return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
      .map(function (p) { return p.length > 3 ? p.replace(/(es|s)$/, "") : p; });
  }
  var _termos = null;
  function termos() {
    // todos os nomes e palavras de todos os setores, os mais compridos primeiro ("leite condensado" antes de "leite")
    if (_termos) return _termos;
    _termos = [];
    setores().forEach(function (s, i) {
      (s.itens || []).concat(s.palavras || []).forEach(function (t) { _termos.push({ p: palavrasDe(t), i: i }); });
    });
    _termos.sort(function (x, y) { return y.p.length - x.p.length; });
    return _termos;
  }
  function contem(ps, q) {
    for (var k = 0; k + q.length <= ps.length; k++) {
      var ok = true;
      for (var j = 0; j < q.length; j++) if (ps[k + j] !== q[j]) { ok = false; break; }
      if (ok) return true;
    }
    return false;
  }
  /* índice do setor do item (ou -1 para "Outras coisas") */
  function setorDe(texto) {
    var ps = palavrasDe(texto), lista = termos();
    for (var k = 0; k < lista.length; k++) if (lista[k].p.length && contem(ps, lista[k].p)) return lista[k].i;
    return -1;
  }
  var setorAberto = 0; // setor das sugestões que está aparecendo

  function linhaDoItem(item) {
    var linha = el("div", "lista-item" + (item.feito ? " feito" : ""));
    var marca = el("button", "lista-marca");
    marca.type = "button";
    // A-06: é uma caixinha de marcar (comprado ou não), não um botão com "marca de seleção"
    marca.setAttribute("role", "checkbox");
    marca.setAttribute("aria-checked", item.feito ? "true" : "false");
    marca.appendChild(el("span", "lista-caixa", item.feito ? "✔" : "")).setAttribute("aria-hidden", "true");
    marca.appendChild(el("span", "lista-texto", item.texto));
    marca.addEventListener("click", function () { item.feito = !item.feito; salvarLista(); desenharLista(); vibrar(10); });
    var tirar = el("button", "lista-tirar", "✕");
    tirar.type = "button"; tirar.setAttribute("aria-label", "Tirar " + item.texto + " da lista");
    tirar.addEventListener("click", function () {
      var pos = D.lista.indexOf(item);
      D.lista.splice(pos, 1); salvarLista(); desenharLista();
      avisar("Tirei " + item.texto + ".", function () { D.lista.splice(pos, 0, item); salvarLista(); desenharLista(); });
    });
    linha.appendChild(marca); linha.appendChild(tirar);
    return linha;
  }

  function desenharLista() {
    var caixa = $("itensLista");
    caixa.innerHTML = "";
    var abertos = D.lista.filter(function (i) { return !i.feito; });
    var feitos = D.lista.filter(function (i) { return i.feito; });
    if (!D.lista.length) caixa.appendChild(el("div", "vazio", "A lista está vazia. Escreva acima ou toque nos itens do mercado lá embaixo."));
    // o que falta comprar, separado por setor do mercado (na ordem dos corredores do config)
    var grupos = {};
    abertos.forEach(function (item) { var s = setorDe(item.texto); (grupos[s] = grupos[s] || []).push(item); });
    var ordem = setores().map(function (_, i) { return i; }).concat([-1]);
    ordem.forEach(function (i) {
      if (!grupos[i]) return;
      var s = i < 0 ? OUTROS : setores()[i];
      var titulo = el("h3", "lista-setor");
      titulo.appendChild(el("span", "lista-setor-icone", s.icone || "")).setAttribute("aria-hidden", "true");
      titulo.appendChild(document.createTextNode(s.nome));
      caixa.appendChild(titulo);
      grupos[i].forEach(function (item) { caixa.appendChild(linhaDoItem(item)); });
    });
    if (feitos.length) {
      if (abertos.length) caixa.appendChild(el("h3", "lista-setor lista-setor-feitos", "Já está no carrinho"));
      feitos.forEach(function (item) { caixa.appendChild(linhaDoItem(item)); });
    }
    $("btnLimparLista").hidden = !feitos.length;
    $("btnLimparLista").textContent = "Tirar os já comprados (" + feitos.length + ")";
    desenharSugestoes();
    var selo = $("seloLista");
    selo.hidden = !abertos.length;
    selo.textContent = abertos.length;
  }

  function desenharSugestoes() {
    var naLista = {};
    D.lista.forEach(function (i) { naLista[palavrasDe(i.texto).join(" ")] = true; });
    var lista = setores();
    if (setorAberto >= lista.length) setorAberto = 0;
    // botões dos setores: toca para ver os itens daquele setor
    var abas = $("setoresLista");
    abas.innerHTML = "";
    lista.forEach(function (s, i) {
      var b = el("button", "setor-botao" + (i === setorAberto ? " ativo" : ""));
      b.type = "button";
      b.setAttribute("aria-pressed", i === setorAberto ? "true" : "false");
      b.appendChild(el("span", "setor-icone", s.icone || "")).setAttribute("aria-hidden", "true");
      b.appendChild(el("span", "setor-nome", s.nome));
      b.addEventListener("click", function () { setorAberto = i; desenharSugestoes(); vibrar(5); });
      abas.appendChild(b);
    });
    var sug = $("sugestoes");
    sug.innerHTML = "";
    var s = lista[setorAberto];
    if (!s) return;
    sug.setAttribute("aria-label", "Itens de " + s.nome);
    var faltam = (s.itens || []).filter(function (t) { return !naLista[palavrasDe(t).join(" ")]; }).slice(0, 12);
    if (!faltam.length) sug.appendChild(el("p", "sugestoes-vazio", "Tudo deste setor já está na lista."));
    faltam.forEach(function (t) {
      var b = el("button", "chip", "+ " + t);
      b.type = "button";
      b.setAttribute("aria-label", "Pôr " + t + " na lista");
      b.addEventListener("click", function () { adicionarItem(t); });
      sug.appendChild(b);
    });
  }
  function adicionarItem(texto) {
    texto = (texto || "").trim();
    if (!texto) return;
    var existente = D.lista.filter(function (i) { return i.texto.toLowerCase() === texto.toLowerCase(); })[0];
    if (existente) {
      avisar(existente.feito ? "✔ " + existente.texto + " voltou para a lista." : existente.texto + " já está na lista.");
      existente.feito = false;
    } else D.lista.push({ id: novoId(), texto: maiuscula(texto), feito: false });
    salvarLista(); desenharLista(); vibrar(10);
  }
  $("formLista").addEventListener("submit", function (e) {
    e.preventDefault();
    adicionarItem($("campoItem").value);
    $("campoItem").value = "";
    $("campoItem").focus();
  });
  $("btnLimparLista").addEventListener("click", function () {
    var antes = D.lista.slice();
    D.lista = D.lista.filter(function (i) { return !i.feito; });
    salvarLista(); desenharLista();
    avisar("Tirei os já comprados.", function () { D.lista = antes; salvarLista(); desenharLista(); });
  });

  MG.telaLista = { desenharLista: desenharLista, setorDe: setorDe };
})(window.MG = window.MG || {});
