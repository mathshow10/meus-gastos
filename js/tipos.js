/* Meus Gastos — tipos de gasto (categorias): botão do tipo, "Tipos de gasto", novo, mudar e tirar. */
(function (MG) {
  "use strict";
  var U = MG.util, A = MG.armazem, J = MG.janelas, D = MG.dados;
  var el = U.el, semAcento = U.semAcento, novoId = U.novoId, $ = U.$;
  var categoriasVisiveis = A.categoriasVisiveis, salvarCategorias = A.salvarCategorias;
  var abrirJanela = J.abrirJanela, rotulo = J.rotulo, escolherEmoji = J.escolherEmoji, confirmar = J.confirmar;
  var avisar = MG.aviso.avisar;
  // de outros arquivos (chamadas só depois de o app abrir)
  function montarCategorias() { return MG.telaAnotar.montarCategorias.apply(null, arguments); }
  function atualizarTudo() { return MG.app.atualizarTudo.apply(null, arguments); }
  function anotarNoTipo() { return MG.telaAnotar.anotarNoTipo.apply(null, arguments); }

  var NOMES_CORES = { "#4CAF50": "verde", "#D4A056": "caramelo", "#E57373": "vermelho claro", "#FF9800": "laranja",
    "#42A5F5": "azul", "#8D6E63": "marrom", "#FBC02D": "amarelo", "#5C6BC0": "anil", "#EC407A": "rosa",
    "#26A69A": "verde-água", "#AB47BC": "roxo", "#9E9E9E": "cinza" };
  var CORES = ["#4CAF50", "#D4A056", "#E57373", "#FF9800", "#42A5F5",
    "#8D6E63", "#FBC02D", "#5C6BC0", "#EC407A", "#26A69A", "#AB47BC", "#9E9E9E"];

  function botaoCategoria(c, pequeno) {
    var b = el("button", "categoria" + (pequeno ? " categoria-pequena" : ""));
    b.type = "button";
    b.style.setProperty("--cor", c.cor || "#999");
    b.setAttribute("data-cat", c.id);
    b.appendChild(el("span", "categoria-emoji", c.emoji));
    b.appendChild(el("span", "categoria-nome", c.nome));
    return b;
  }

  /* ---------------- Tipos de gasto (categorias) ---------------- */
  function gerenciarTipos() {
    var j = abrirJanela("Tipos de gasto");
    function desenhar() {
      j.corpo.innerHTML = "";
      categoriasVisiveis().forEach(function (c) {
        var b = el("button", "tipo-editar");
        b.type = "button";
        b.style.setProperty("--cor", c.cor);
        b.appendChild(el("span", "tipo-emoji", c.emoji));
        b.appendChild(el("span", "nome", c.nome));
        b.appendChild(el("span", null, "✏️"));
        b.addEventListener("click", function () { editarTipo(c, desenhar); });
        j.corpo.appendChild(b);
      });
      // QA-13: tipo tirado por engano pode voltar
      var tirados = D.categorias.filter(function (c) { return c.oculta; });
      if (!tirados.length) return;
      j.corpo.appendChild(rotulo("Tipos tirados"));
      tirados.forEach(function (c) {
        var linha = el("div", "tipo-tirado");
        linha.appendChild(el("span", "tipo-emoji", c.emoji));
        linha.appendChild(el("span", "nome", c.nome));
        var b = el("button", "tipo-mostrar", "Mostrar de novo");
        b.type = "button";
        b.setAttribute("aria-label", "Mostrar " + c.nome + " de novo");
        b.addEventListener("click", function () {
          delete c.oculta;
          salvarCategorias(); montarCategorias(); atualizarTudo(); desenhar();
          avisar("✔ " + c.nome + " voltou para a lista.");
        });
        linha.appendChild(b);
        j.corpo.appendChild(linha);
      });
    }
    desenhar();
    j.botao("➕ Novo tipo", "botao-principal", function () { editarTipo(null, desenhar); });
    j.botao("Fechar", "botao-secundario", j.fechar);
  }
  function editarTipo(cat, depois, daTelaDeAnotar) {
    var novo = !cat;
    var dados = cat ? { nome: cat.nome, emoji: cat.emoji, cor: cat.cor } : { nome: "", emoji: "🛍️", cor: CORES[D.categorias.length % CORES.length] };
    var j = abrirJanela(novo ? "Novo tipo de gasto" : "Mudar o tipo");
    j.corpo.appendChild(rotulo("Nome"));
    var campo = el("input", "campo-texto");
    campo.type = "text"; campo.maxLength = 16; campo.value = dados.nome; campo.placeholder = "Ex.: Igreja";
    j.corpo.appendChild(campo);
    var erroNome = el("p", "campo-erro");
    erroNome.hidden = true;
    erroNome.setAttribute("role", "alert");
    erroNome.id = "erroNome" + novoId();
    campo.setAttribute("aria-describedby", erroNome.id);
    j.corpo.appendChild(erroNome);
    j.corpo.appendChild(rotulo("Desenho"));
    j.corpo.appendChild(escolherEmoji(dados.emoji, function (e) { dados.emoji = e; }));
    j.corpo.appendChild(rotulo("Cor"));
    var cores = el("div", "cores");
    CORES.forEach(function (cor) {
      var b = el("button", "cor" + (cor === dados.cor ? " escolhida" : ""));
      b.type = "button"; b.style.background = cor; b.setAttribute("aria-label", "Cor " + (NOMES_CORES[cor] || ""));
      b.addEventListener("click", function () {
        dados.cor = cor;
        var todos = cores.querySelectorAll(".cor");
        for (var i = 0; i < todos.length; i++) todos[i].classList.toggle("escolhida", todos[i] === b);
      });
      cores.appendChild(b);
    });
    j.corpo.appendChild(cores);
    j.botao("Salvar", "botao-principal", function () {
      var nome = campo.value.trim();
      // A-13: o erro também em texto (não só a borda vermelha)
      if (!nome) { erroNome.textContent = "Escreva o nome do tipo."; erroNome.hidden = false; campo.setAttribute("aria-invalid", "true"); campo.focus(); campo.classList.add("erro"); return; }
      // QA-12: não deixa ter dois tipos com o mesmo nome (sem acento e sem maiúscula)
      var igual = D.categorias.filter(function (c) { return c !== cat && semAcento(c.nome) === semAcento(nome); })[0];
      if (igual && igual.oculta && novo) {
        delete igual.oculta;
        salvarCategorias(); montarCategorias(); atualizarTudo(); j.fechar(); depois();
        if (daTelaDeAnotar && MG.telaAnotar.valorDigitado() > 0) { anotarNoTipo(igual.id); return; }
        avisar("✔ " + igual.nome + " voltou para a lista.");
        return;
      }
      if (igual) {
        campo.setAttribute("aria-invalid", "true");
        campo.classList.add("erro"); campo.focus();
        erroNome.textContent = "Já existe o tipo " + igual.nome + (igual.oculta ? " (nos tipos tirados)" : "") + ". Escolha outro nome.";
        erroNome.hidden = false;
        return;
      }
      var novoId_ = "c" + novoId();
      if (novo) D.categorias.push({ id: novoId_, nome: nome, emoji: dados.emoji, cor: dados.cor });
      else { cat.nome = nome; cat.emoji = dados.emoji; cat.cor = dados.cor; }
      salvarCategorias(); montarCategorias(); atualizarTudo(); j.fechar(); depois();
      if (novo && daTelaDeAnotar && MG.telaAnotar.valorDigitado() > 0) { anotarNoTipo(novoId_); return; }
      avisar("✔ Tipo " + (novo ? "criado" : "mudado") + ": " + nome);
    });
    if (!novo) j.botao("🗑️ Tirar este tipo", "botao-perigo-leve", function () {
      if (categoriasVisiveis().length <= 1) { avisar("Precisa ficar pelo menos um tipo."); return; }
      confirmar("Tirar " + cat.nome + "? Os gastos antigos continuam guardados.", "Sim, tirar", function () {
        var usado = D.gastos.some(function (g) { return g.cat === cat.id; });
        var pos = D.categorias.indexOf(cat);
        if (usado) cat.oculta = true;
        else D.categorias.splice(pos, 1);
        salvarCategorias(); montarCategorias(); atualizarTudo(); j.fechar(); depois();
        avisar(cat.nome + " tirado.", function () {
          if (usado) delete cat.oculta;
          else if (D.categorias.indexOf(cat) < 0) D.categorias.splice(Math.min(pos, D.categorias.length), 0, cat);
          salvarCategorias(); montarCategorias(); atualizarTudo(); depois();
          avisar("Pronto, " + cat.nome + " voltou.");
        });
      });
    });
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }
  $("btnTipos").addEventListener("click", gerenciarTipos);

  MG.tipos = { botaoCategoria: botaoCategoria, gerenciarTipos: gerenciarTipos, editarTipo: editarTipo };
})(window.MG = window.MG || {});
