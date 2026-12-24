/* Meus Gastos — tela de anotar: valor (passo 1), "Foi com o quê?" com dia, "Pagou como?", anotação
   e parcelas (passo 2), e os atalhos "Repetir". */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas, A = MG.armazem, J = MG.janelas, D = MG.dados;
  var $ = U.$, hoje = U.hoje, diasAtras = U.diasAtras, el = U.el, formatarReais = U.formatarReais, vibrar = U.vibrar,
    descreverDia = U.descreverDia, MESES = U.MESES, novoId = U.novoId;
  var PARCELA_MINIMA = C.PARCELA_MINIMA;
  var categoriasVisiveis = A.categoriasVisiveis, contasDeCompras = A.contasDeCompras, formaValida = A.formaValida,
    MAX_NOTA = A.MAX_NOTA, categoria = A.categoria, somaDeTudo = A.somaDeTudo, salvarGastos = A.salvarGastos,
    salvarAjustes = A.salvarAjustes;
  var abrirJanela = J.abrirJanela, rotulo = J.rotulo;
  var avisar = MG.aviso.avisar;
  var criarTeclado = MG.teclado.criarTeclado;
  // regras de dinheiro (js/contas.js) com os dados do app
  function totalDoMes(chave, ateDia) { return C.totalDoMes(D.gastos, chave, ateDia); }
  function avisoDeLimite(antes, depois, chave) { return C.avisoDeLimite(D.ajustes.limite, antes, depois, chave); }
  // de outros arquivos (chamadas só depois de o app abrir)
  function botaoCategoria() { return MG.tipos.botaoCategoria.apply(null, arguments); }
  function editarTipo() { return MG.tipos.editarTipo.apply(null, arguments); }
  function mostrarTela() { return MG.app.mostrarTela.apply(null, arguments); }
  function atualizarTudo() { return MG.app.atualizarTudo.apply(null, arguments); }

  /* ---------------- Anotar: passo 1 ---------------- */
  var teclado = criarTeclado(function (c) {
    $("btnProximo").disabled = c <= 0;
    // os atalhos "Repetir" somem quando ela começa a digitar
    $("repetir").hidden = c > 0 || !$("repetir").childNodes.length;
  });
  $("tecladoPrincipal").appendChild(teclado.el);
  document.addEventListener("keydown", function (e) {
    if (!$("telaValor").classList.contains("ativa") || !$("presente").hidden || J.abertas()) return;
    if (/^[0-9]$/.test(e.key)) teclado.apertar(e.key);
    else if (e.key === "," || e.key === ".") teclado.apertar(",");
    else if (e.key === "Backspace") teclado.apertar("apagar");
    else if (e.key === "Enter") {
      // QA-09: sem isto o Enter também "aperta" a tecla que está com foco
      e.preventDefault();
      if (!$("btnProximo").disabled) irParaTipo();
    }
  });

  /* ---------------- Anotar: passo 2 ---------------- */
  var diaEscolhido = hoje();
  function marcarDia(botao) {
    var todos = document.querySelectorAll(".dia");
    for (var i = 0; i < todos.length; i++) todos[i].classList.toggle("ativo", todos[i] === botao);
  }
  function reiniciarDia() {
    diaEscolhido = hoje();
    marcarDia(document.querySelector('.dia[data-dia="0"]'));
    $("btnOutroDia").textContent = "Outro dia";
  }
  document.querySelector(".dias").addEventListener("click", function (e) {
    var b = e.target.closest(".dia");
    if (!b) return;
    var qual = b.getAttribute("data-dia");
    if (qual === "outro") {
      var campo = $("campoData");
      campo.max = hoje();
      campo.value = diaEscolhido;
      if (campo.showPicker) { try { campo.showPicker(); return; } catch (err) {} }
      campo.classList.remove("campo-data-escondido");
      campo.focus();
      return;
    }
    diaEscolhido = diasAtras(parseInt(qual, 10));
    $("btnOutroDia").textContent = "Outro dia";
    marcarDia(b);
  });
  // R-22: sem o seletor do sistema o campo aparece; some de novo quando ela termina
  $("campoData").addEventListener("blur", function () { this.classList.add("campo-data-escondido"); });
  $("campoData").addEventListener("change", function () {
    this.classList.add("campo-data-escondido");
    var v = this.value;
    if (!v) return;
    if (v > hoje()) v = hoje();
    if (v === hoje()) return reiniciarDia();
    diaEscolhido = v;
    if (v === diasAtras(1)) { $("btnOutroDia").textContent = "Outro dia"; marcarDia(document.querySelector('.dia[data-dia="1"]')); return; }
    var p = v.split("-");
    $("btnOutroDia").textContent = p[2] + "/" + p[1];
    marcarDia($("btnOutroDia"));
  });

  function montarCategorias() {
    var caixa = $("categorias");
    caixa.innerHTML = "";
    categoriasVisiveis().forEach(function (c) { caixa.appendChild(botaoCategoria(c)); });
    var novo = botaoCategoria({ id: "__novo", nome: "Novo tipo", emoji: "➕", cor: "#CDBFB1" });
    novo.classList.add("categoria-nova");
    caixa.appendChild(novo);
  }
  $("categorias").addEventListener("click", function (e) {
    var b = e.target.closest(".categoria");
    if (!b) return;
    var id = b.getAttribute("data-cat");
    if (id === "__novo") editarTipo(null, function () {}, true);
    else anotarNoTipo(id);
  });
  /* T-09: valor alto pede confirmação antes de anotar ("3450" no lugar de "34,50").
     V-07: a partir de R$ 500,00 (antes R$ 1.000,00): "590" pensando em R$ 5,90 também pergunta */
  var VALOR_ALTO = 50000;
  function anotarNoTipo(catId) {
    var valor = teclado.centavos();
    if (valor < VALOR_ALTO) return escolherTipoParaAnotar(catId);
    var j = abrirJanela(null);
    j.caixa.classList.add("janela-valor-alto");
    j.corpo.appendChild(el("p", "janela-pergunta", "Confirma " + U.reaisJuntos(valor) + "?"));
    j.corpo.appendChild(el("p", "janela-explica", "É um valor alto. Se digitou errado, toque em Corrigir."));
    j.botao("Sim, anotar", "botao-principal", function () { j.fechar(); escolherTipoParaAnotar(catId); });
    j.botao("Corrigir", "botao-secundario", function () { j.fechar(); mostrarTela("telaValor"); });
  }

  /* "Pagou como?": só aparece se tiver conta de compras (cartão, crediário).
     Fica na mesma tela dos tipos e volta para "Dinheiro ou Pix" a cada gasto novo (R-08),
     assim quem paga em dinheiro continua anotando com 2 toques e não cai no cartão sem ver. */
  var formaEscolhida = "";
  function montarFormas() {
    var caixa = $("formas");
    var lista = contasDeCompras();
    caixa.innerHTML = "";
    caixa.hidden = !lista.length;
    if (!lista.length) { formaEscolhida = ""; return; }
    if (!formaValida(formaEscolhida)) formaEscolhida = "";
    caixa.appendChild(el("span", "formas-rotulo", "Pagou como?"));
    [{ id: "", emoji: "💵", nome: "Dinheiro ou Pix" }].concat(lista).forEach(function (c) {
      var b = el("button", "forma" + (c.id === formaEscolhida ? " ativo" : ""), c.emoji + "\u00a0" + c.nome);
      b.type = "button";
      b.setAttribute("data-forma", c.id);
      b.setAttribute("aria-pressed", c.id === formaEscolhida ? "true" : "false");
      caixa.appendChild(b);
    });
  }
  $("formas").addEventListener("click", function (e) {
    var b = e.target.closest(".forma");
    if (!b) return;
    formaEscolhida = b.getAttribute("data-forma");
    montarFormas();
  });

  /* Anotação opcional (até 40 letras), escolhida antes de tocar no tipo */
  var notaPendente = "";
  function mostrarNota() {
    var b = $("btnNota");
    b.textContent = notaPendente ? "📝 " + notaPendente : "+ anotação";
    b.classList.toggle("com-nota", !!notaPendente);
    b.setAttribute("aria-label", notaPendente ? "Anotação: " + notaPendente + ". Toque para mudar" : "Pôr uma anotação");
  }
  function pedirNota(atual, aoTerminar) {
    var j = abrirJanela("Anotação");
    j.corpo.appendChild(rotulo("Escreva um lembrete curto (se quiser)"));
    var campo = el("input", "campo-texto");
    campo.type = "text"; campo.maxLength = MAX_NOTA; campo.value = atual || ""; campo.placeholder = "Ex.: presente da Ana";
    campo.setAttribute("enterkeyhint", "done");
    j.corpo.appendChild(campo);
    function pronto() { j.fechar(); aoTerminar(campo.value.trim().slice(0, MAX_NOTA)); }
    campo.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); pronto(); } });
    j.botao("Pronto", "botao-principal", pronto);
    if (atual) j.botao("Tirar a anotação", "botao-perigo-leve", function () { j.fechar(); aoTerminar(""); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
    try { campo.focus(); } catch (e) {}
  }
  $("btnNota").addEventListener("click", function () {
    pedirNota(notaPendente, function (t) { notaPendente = t; mostrarNota(); });
  });

  function escolherTipoParaAnotar(catId) {
    var conta = formaValida(formaEscolhida);
    if (conta) perguntarParcelas(catId, conta);
    else anotar(catId, "", 1);
  }
  /* T-26: só oferece as vezes com parcela de pelo menos R$ 5,00 (como nas lojas). Abaixo de R$ 10,00
     não tem como parcelar: anota à vista direto, sem perguntar. */
  function perguntarParcelas(catId, conta) {
    var valor = teclado.centavos();
    if (valor <= 0) { mostrarTela("telaValor"); return; }
    if (valor < 2 * PARCELA_MINIMA) { anotar(catId, conta.id, 1); return; }
    var j = abrirJanela("Em quantas vezes?");
    j.corpo.appendChild(el("p", "parcelas-info", formatarReais(valor) + " em " + categoria(catId).nome + " · " + conta.emoji + " " + conta.nome));
    var grade = el("div", "grade-parcelas");
    var vezes = C.vezesPossiveis(valor); // até 12, cada parcela com pelo menos R$ 5,00
    for (var n = 1; n <= vezes; n++) {
      (function (n) {
        var b = el("button", "parcela-opcao");
        b.type = "button";
        b.setAttribute("data-vezes", n);
        b.appendChild(el("strong", null, n === 1 ? "À vista" : n + "x"));
        b.appendChild(el("small", null, formatarReais(n === 1 ? valor : Math.floor(valor / n))));
        b.setAttribute("aria-label", n === 1 ? "À vista, " + formatarReais(valor) : n + " vezes de " + formatarReais(Math.floor(valor / n)));
        b.addEventListener("click", function () { j.fechar(); anotar(catId, conta.id, n); });
        grade.appendChild(b);
      })(n);
    }
    j.corpo.appendChild(grade);
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }
  function irParaTipo() {
    $("passo2Valor").textContent = U.reaisJuntos(teclado.centavos());
    // V-11: voltou para corrigir o valor: o dia escolhido (Ontem, outro dia) fica, como a forma e a anotação
    if (document.querySelector('.dia[data-dia="0"]').classList.contains("ativo")) reiniciarDia();
    mostrarTela("telaTipo");
  }
  $("btnProximo").addEventListener("click", irParaTipo);
  // V-16: tocar no "Foi com o quê?" sem valor: o visor balança e diz o que fazer (botão desligado não recebe click).
  // W-02: o 2º toque de um toque duplo num tipo cai aqui (o botão desce para o lugar do tipo): a trava de
  // js/toque.js vale também para ele; e a dica não troca um "✔ Anotado" que acabou de aparecer
  $("btnProximo").addEventListener("pointerup", function (e) {
    if (!this.disabled || (MG.toque && !MG.toque.vale(e))) return;
    teclado.negar();
    if (!MG.aviso.recente(2000)) avisar("Digite primeiro quanto gastou.");
  });
  $("btnVoltar").addEventListener("click", function () { mostrarTela("telaValor"); });

  function anotar(catId, forma, vezes) {
    var valor = teclado.centavos();
    if (valor <= 0) { mostrarTela("telaValor"); return; }
    var conta = formaValida(forma);
    // X-07: no Jorjão (sem dia certo) com o mês já pago, a compra nova vai para o mês seguinte
    var novos = C.criarGastos(valor, catId, diaEscolhido, conta, vezes || 1, conta ? { fatura: C.faturaParaCompra(D, diaEscolhido, conta) } : null);
    if (notaPendente) novos.forEach(function (x) { x.nota = notaPendente; });
    notaPendente = ""; mostrarNota();
    reiniciarDia(); // o próximo gasto começa em "Hoje"
    var g = novos[0];
    var chave = g.data.slice(0, 7);
    var antes = totalDoMes(chave), tudoAntes = somaDeTudo();
    D.gastos = D.gastos.concat(novos);
    salvarGastos();
    formaEscolhida = "";
    if (D.ajustes.ultimaForma != null) { delete D.ajustes.ultimaForma; salvarAjustes(); }
    vibrar([20, 40, 20]);
    // U-03: aviso curto: uma linha principal e, embaixo e menor, como pagou, o dia e o limite
    var detalhe = [];
    // W-05: parcelado: diz o valor de cada parcela e quanto entra no mês (o topo sobe só a 1ª parcela)
    if (conta) detalhe.push(conta.emoji + " " + conta.nome + (novos.length > 1
      ? " em " + novos.length + "x de " + formatarReais(novos[novos.length - 1].valor) + " · " +
        (chave === hoje().slice(0, 7) ? "este mês entra " : "em " + MESES[+chave.slice(5) - 1] + " entra ") + formatarReais(novos[0].valor)
      : ""));
    if (g.data !== hoje()) detalhe.push(descreverDia(g.data));
    var limite = avisoDeLimite(antes, totalDoMes(chave), chave).replace(/^\n/, "");
    if (limite) detalhe.push(limite);
    // espaço do app quase cheio (docs/ROBUSTEZ.md): lembra a cada gasto, além da faixa no Meu mês
    if (MG.armazem.espacoUsado() >= 0.9) detalhe.push("⚠️\u00a0Espaço quase cheio: guarde uma cópia");
    // compra que já estava num pagamento feito (o acerto diminuiu)
    var coberto = valor - (somaDeTudo() - tudoAntes);
    if (conta && coberto > 0) detalhe.push(formatarReais(coberto) + " já estavam no que você pagou do " + conta.nome + " (" + MESES[+g.fatura.slice(5) - 1] + ")");
    var ids = novos.map(function (x) { return x.id; });
    avisar("✔ Anotado: " + formatarReais(valor) + " em " + categoria(catId).nome, function () {
      D.gastos = D.gastos.filter(function (x) { return ids.indexOf(x.id) < 0; });
      salvarGastos(); atualizarTudo(); avisar(ids.length > 1 ? "Pronto, tirei a compra e as parcelas." : "Pronto, tirei esse gasto.");
    }, { detalhe: detalhe.join(" · ") });
    teclado.definir(0);
    mostrarTela("telaValor");
    atualizarTudo();
  }

  /* ---------------- Atalhos "Repetir" ----------------
     Até 3 gastos que ela repete (mesmo tipo + valor + forma, pelo menos 2 vezes nos
     últimos 60 dias). Um toque anota hoje, com Desfazer. */
  function gastosRepetidos() {
    var desde = diasAtras(60), ate = hoje();
    var visiveis = {};
    categoriasVisiveis().forEach(function (c) { visiveis[c.id] = c; });
    var grupos = {};
    D.gastos.forEach(function (g) {
      if (g.data < desde || g.data > ate || g.grupo || g.contaId || g.acerto || !visiveis[g.cat]) return;
      var forma = formaValida(g.forma) ? g.forma : "";
      var chave = g.cat + "|" + g.valor + "|" + forma;
      var x = grupos[chave] || (grupos[chave] = { cat: g.cat, valor: g.valor, forma: forma, vezes: 0, ultimo: 0 });
      x.vezes++;
      x.ultimo = Math.max(x.ultimo, +g.criado || 0);
    });
    return Object.keys(grupos).map(function (k) { return grupos[k]; })
      .filter(function (x) { return x.vezes >= 2; })
      .sort(function (a, b) { return b.vezes - a.vezes || b.ultimo - a.ultimo; })
      .slice(0, 3);
  }
  function montarRepetir() {
    var caixa = $("repetir");
    caixa.innerHTML = "";
    var itens = gastosRepetidos();
    if (itens.length) {
      caixa.appendChild(el("span", "repetir-rotulo", "Repetir com um toque:"));
      itens.forEach(function (x) {
        var c = categoria(x.cat), conta = formaValida(x.forma);
        var b = el("button", "repetir-botao", c.emoji + " " + c.nome + " " + formatarReais(x.valor) + (conta ? " · " + conta.emoji : ""));
        b.type = "button";
        b.setAttribute("aria-label", "Anotar de novo " + c.nome + " " + formatarReais(x.valor) + (conta ? " no " + conta.nome : ""));
        b.addEventListener("click", function () { anotarRepetido(x); });
        caixa.appendChild(b);
      });
    }
    caixa.hidden = !itens.length || teclado.centavos() > 0;
  }
  function anotarRepetido(x) {
    var g = { id: novoId(), valor: x.valor, cat: x.cat, data: hoje(), criado: Date.now() };
    var conta = formaValida(x.forma);
    if (conta) { g.forma = conta.id; g.fatura = C.faturaParaCompra(D, g.data, conta); }
    var chave = g.data.slice(0, 7);
    var antes = totalDoMes(chave);
    D.gastos.push(g); salvarGastos();
    vibrar([20, 40, 20]);
    atualizarTudo();
    var detalhe = [];
    if (conta) detalhe.push(conta.emoji + " " + conta.nome);
    var limite = avisoDeLimite(antes, antes + g.valor, chave).replace(/^\n/, "");
    if (limite) detalhe.push(limite);
    avisar("✔ Anotado: " + formatarReais(g.valor) + " em " + categoria(g.cat).nome, function () {
      D.gastos = D.gastos.filter(function (y) { return y.id !== g.id; });
      salvarGastos(); atualizarTudo(); avisar("Pronto, tirei esse gasto.");
    }, { detalhe: detalhe.join(" · ") });
  }

  MG.telaAnotar = {
    montarCategorias: montarCategorias, montarFormas: montarFormas, montarRepetir: montarRepetir,
    anotarNoTipo: anotarNoTipo, valorDigitado: function () { return teclado.centavos(); }
  };
})(window.MG = window.MG || {});
