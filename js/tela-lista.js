/* Meus Gastos — lista de compras. */
(function (MG) {
  "use strict";
  var U = MG.util, A = MG.armazem, D = MG.dados;
  var CFG = window.CONFIG || {};
  var $ = U.$, el = U.el, vibrar = U.vibrar, novoId = U.novoId, maiuscula = U.maiuscula;
  var salvarLista = A.salvarLista;
  var avisar = MG.aviso.avisar;

  /* ---------------- Lista de compras ---------------- */
  function desenharLista() {
    var caixa = $("itensLista");
    caixa.innerHTML = "";
    var abertos = D.lista.filter(function (i) { return !i.feito; });
    var feitos = D.lista.filter(function (i) { return i.feito; });
    if (!D.lista.length) caixa.appendChild(el("div", "vazio", "A lista está vazia. Escreva acima ou toque nas sugestões."));
    abertos.concat(feitos).forEach(function (item) {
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
      caixa.appendChild(linha);
    });
    $("btnLimparLista").hidden = !feitos.length;
    $("btnLimparLista").textContent = "Tirar os já comprados (" + feitos.length + ")";

    var sug = $("sugestoes");
    sug.innerHTML = "";
    var naLista = {};
    D.lista.forEach(function (i) { naLista[i.texto.toLowerCase()] = true; });
    (CFG.listaSugestoes || []).filter(function (s) { return !naLista[s.toLowerCase()]; }).slice(0, 12).forEach(function (s) {
      var b = el("button", "chip", "+ " + s);
      b.type = "button";
      b.setAttribute("aria-label", "Pôr " + s + " na lista");
      b.addEventListener("click", function () { adicionarItem(s); });
      sug.appendChild(b);
    });
    var selo = $("seloLista");
    selo.hidden = !abertos.length;
    selo.textContent = abertos.length;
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

  MG.telaLista = { desenharLista: desenharLista };
})(window.MG = window.MG || {});
