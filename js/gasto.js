/* Meus Gastos — um gasto: a linha que mostra (Dia a dia, Procurar, Por tipo, Ver compras),
   "Mudar este gasto" e apagar (com parcelas e acerto). */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas, A = MG.armazem, J = MG.janelas, D = MG.dados;
  var el = U.el, formatarReais = U.formatarReais, hoje = U.hoje, ehMes = U.ehMes;
  var faturaDe = C.faturaDe;
  var categoria = A.categoria, contasDeCompras = A.contasDeCompras, formaValida = A.formaValida,
    contaPorId = A.contaPorId, descreverForma = A.descreverForma, categoriasVisiveis = A.categoriasVisiveis,
    MAX_NOTA = A.MAX_NOTA, salvarGastos = A.salvarGastos;
  var abrirJanela = J.abrirJanela, rotulo = J.rotulo, pedirValor = J.pedirValor, confirmar = J.confirmar;
  var avisar = MG.aviso.avisar;
  // regras de dinheiro (js/contas.js) com os dados do app
  function totalDoMes(chave, ateDia) { return C.totalDoMes(D.gastos, chave, ateDia); }
  function avisoDeLimite(antes, depois, chave) { return C.avisoDeLimite(D.ajustes.limite, antes, depois, chave); }
  // de outros arquivos (chamadas só depois de o app abrir)
  function botaoCategoria() { return MG.tipos.botaoCategoria.apply(null, arguments); }
  function atualizarTudo() { return MG.app.atualizarTudo.apply(null, arguments); }
  function desmarcarConta() { return MG.telaContas.desmarcarConta.apply(null, arguments); }

  /* Conteúdo de um gasto numa linha (desenho, valor, detalhe e anotação): Dia a dia, Procurar e Por tipo */
  function conteudoDoGasto(alvo, g, detalhe) {
    alvo.appendChild(el("span", "item-emoji", categoria(g.cat).emoji)).setAttribute("aria-hidden", "true");
    var meio = el("span", "item-meio");
    meio.appendChild(el("strong", null, formatarReais(g.valor)));
    meio.appendChild(el("small", null, detalhe));
    if (g.nota) U.esconderIcones(meio.appendChild(el("small", "item-nota", "📝 " + g.nota)));
    alvo.appendChild(meio);
    return alvo;
  }
  /* Botão de um gasto numa janela: tocar fecha a janela e abre "Mudar este gasto" */
  function botaoDoGasto(g, detalhe, j) {
    var b = conteudoDoGasto(el("button", "compra-item"), g, detalhe);
    b.type = "button";
    // A-01: o leitor de tela diz qual gasto é ("12 reais, Lanche, 3 de janeiro de 2027. Toque para mudar")
    b.setAttribute("aria-label", U.textoFalado(formatarReais(g.valor) + " · " + detalhe + (g.nota ? " · " + g.nota : "")) + ". Toque para mudar");
    b.addEventListener("click", function () { j.fechar(); editarGasto(g); });
    return b;
  }
  /* ---------------- Editar um gasto ---------------- */
  function parcelasQueFaltam(g) {
    return D.gastos.filter(function (x) { return x.grupo === g.grupo && x.parcela >= g.parcela; });
  }
  /* Parcela: "Só esta parcela (R$ X)" / "Esta e as próximas (N parcelas, R$ Y)" / "Cancelar" */
  function perguntarParcela(g, texto, aoEscolher) {
    var j = abrirJanela(null);
    j.corpo.appendChild(el("p", "janela-pergunta", texto));
    j.corpo.appendChild(el("p", "parcelas-info", "Esta é a parcela " + g.parcela + " de " + g.parcelas + "."));
    // U-11: os botões dizem quantas parcelas e quanto (quem devolveu a compra escolhe "esta e as próximas")
    var todas = parcelasQueFaltam(g);
    j.botao("Só esta parcela (" + formatarReais(g.valor) + ")", "botao-principal", function () { j.fechar(); aoEscolher([g]); });
    j.botao("Esta e as próximas (" + todas.length + " parcelas, " + formatarReais(todas.reduce(function (s, x) { return s + x.valor; }, 0)) + ")", "botao-secundario", function () { j.fechar(); aoEscolher(todas); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }
  function linhaDeFormas(atual, aoEscolher) {
    var caixa = el("div", "formas formas-janela");
    var lista = contasDeCompras();
    if (atual && !formaValida(atual)) lista = lista.concat([contaPorId(atual) || { id: atual, emoji: "🧾", nome: (D.nomesDeContasPagas[atual] || {}).nome || "Conta" }]);
    [{ id: "", emoji: "💵", nome: "Dinheiro ou Pix" }].concat(lista).forEach(function (c) {
      var b = el("button", "forma" + (c.id === (atual || "") ? " ativo" : ""), c.emoji + "\u00a0" + c.nome);
      b.type = "button";
      b.setAttribute("data-forma", c.id);
      b.addEventListener("click", function () {
        var todos = caixa.querySelectorAll(".forma");
        for (var i = 0; i < todos.length; i++) todos[i].classList.toggle("ativo", todos[i] === b);
        aoEscolher(c.id);
      });
      caixa.appendChild(b);
    });
    return caixa;
  }

  function editarGasto(g) {
    var novo = { valor: g.valor, cat: g.cat, data: g.data, forma: g.forma || "", nota: g.nota || "" };
    var j = abrirJanela("Mudar este gasto");
    if (g.parcelas > 1) j.corpo.appendChild(el("p", "parcelas-info", "Parcela " + g.parcela + " de " + g.parcelas + descreverForma(g).replace(/ · parcela.*$/, "")));

    j.corpo.appendChild(rotulo("Valor"));
    var bValor = el("button", "campo-valor", formatarReais(novo.valor));
    bValor.type = "button";
    bValor.addEventListener("click", function () {
      pedirValor("Qual o valor certo?", novo.valor, "Usar este valor", function (c) {
        novo.valor = c; bValor.textContent = U.reaisJuntos(c);
      });
    });
    j.corpo.appendChild(bValor);
    // o valor do acerto é refeito pelo pagamento: não dá para mudar aqui
    if (g.acerto && contaDoAcerto(g)) {
      bValor.disabled = true;
      j.corpo.appendChild(el("p", "parcelas-info", "É o que você pagou a mais do que as compras anotadas. Para mudar, mude o pagamento em Contas."));
    }

    // W-06: "Pagou como?" logo abaixo do valor (a correção mais comum é "esqueci de tocar no Cartão");
    // pagamento de conta não tem "Pagou como?"
    if (!g.contaId && !g.acerto && (contasDeCompras().length || g.forma)) {
      j.corpo.appendChild(rotulo("Pagou como?"));
      j.corpo.appendChild(linhaDeFormas(novo.forma, function (f) { novo.forma = f; }));
    }

    j.corpo.appendChild(rotulo("Dia"));
    var campoDia = el("input", "campo-texto");
    // parcela de mês que vem pode ter data depois de hoje
    var maxDia = g.data > hoje() ? g.data : hoje();
    campoDia.type = "date"; campoDia.value = novo.data; campoDia.max = maxDia;
    campoDia.addEventListener("change", function () { if (campoDia.value) novo.data = campoDia.value > maxDia ? maxDia : campoDia.value; });
    j.corpo.appendChild(campoDia);

    j.corpo.appendChild(rotulo("Foi com o quê?"));
    var grade = el("div", "categorias categorias-pequenas");
    var lista = categoriasVisiveis().slice();
    if (!lista.some(function (c) { return c.id === g.cat; })) lista.unshift(categoria(g.cat));
    lista.forEach(function (c) {
      var b = botaoCategoria(c, true);
      if (c.id === novo.cat) b.classList.add("escolhida");
      b.addEventListener("click", function () {
        novo.cat = c.id;
        var todos = grade.querySelectorAll(".categoria");
        for (var i = 0; i < todos.length; i++) todos[i].classList.toggle("escolhida", todos[i] === b);
      });
      grade.appendChild(b);
    });
    j.corpo.appendChild(grade);

    j.corpo.appendChild(rotulo("Anotação (se quiser)"));
    var campoNota = el("input", "campo-texto campo-nota");
    campoNota.type = "text"; campoNota.maxLength = MAX_NOTA; campoNota.value = novo.nota; campoNota.placeholder = "Ex.: presente da Ana";
    j.corpo.appendChild(campoNota);

    function aplicar(alvos) {
      var antigos = alvos.map(function (x) { return { g: x, valor: x.valor, cat: x.cat, data: x.data, forma: x.forma, nota: x.nota, fatura: x.fatura }; });
      var chave = novo.data.slice(0, 7);
      var antes = totalDoMes(chave);
      var mudouValor = novo.valor !== g.valor, mudouForma = novo.forma !== (g.forma || ""), mudouDia = novo.data !== g.data;
      alvos.forEach(function (x) {
        // R-05: só troca o valor se ela mudou o valor (as parcelas têm centavos diferentes)
        if (mudouValor) x.valor = novo.valor;
        x.cat = novo.cat;
        if (novo.forma) x.forma = novo.forma; else { delete x.forma; delete x.fatura; }
        if (novo.nota) x.nota = novo.nota; else delete x.nota;
      });
      g.data = novo.data; // o dia muda só nesta
      // fatura refeita quando muda a forma (todas) ou o dia (só esta)
      alvos.forEach(function (x) {
        if (x.forma && (mudouForma || (x === g && mudouDia) || !ehMes(x.fatura))) x.fatura = faturaDe(x.data, contaPorId(x.forma));
      });
      salvarGastos(); atualizarTudo();
      var depois = totalDoMes(chave);
      avisar((alvos.length > 1 ? "✔ " + alvos.length + " parcelas mudadas." : "✔ Gasto mudado.") + avisoDeLimite(antes, depois, chave), function () {
        antigos.forEach(function (a) {
          a.g.valor = a.valor; a.g.cat = a.cat; a.g.data = a.data;
          if (a.forma) a.g.forma = a.forma; else delete a.g.forma;
          if (a.fatura) a.g.fatura = a.fatura; else delete a.g.fatura;
          if (a.nota) a.g.nota = a.nota; else delete a.g.nota;
        });
        salvarGastos(); atualizarTudo(); avisar("Pronto, voltou como era.");
      });
    }
    j.botao("Salvar", "botao-principal", function () {
      j.fechar();
      novo.nota = campoNota.value.trim().slice(0, MAX_NOTA);
      var mudouParcelas = novo.valor !== g.valor || novo.cat !== g.cat || novo.forma !== (g.forma || "") || novo.nota !== (g.nota || "");
      if (g.grupo && g.parcelas > 1 && g.parcela < g.parcelas && mudouParcelas) {
        perguntarParcela(g, "Mudar só esta parcela ou todas as que faltam?", aplicar);
      } else aplicar([g]);
    });
    var bApagar = j.botao("🗑️ Apagar este gasto", "botao-perigo-leve", function () { j.fechar(); pedirApagar(g); });
    // V-08: devolução ou compra cancelada (não para pagamento de conta nem para o que veio do pagamento)
    if (!g.contaId && !g.acerto) {
      var bDevolver = j.botao("↩ Devolvi / cancelei", "botao-secundario", function () { j.fechar(); devolver(g); });
      var linha = el("div", "janela-botoes-linha");
      bApagar.parentNode.insertBefore(linha, bApagar);
      linha.appendChild(bDevolver); linha.appendChild(bApagar);
    }
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }

  /* ---------------- V-08: devolvi ou a loja cancelou ----------------
     Em dinheiro: o gasto sai. No cartão ou crediário: as parcelas que ainda não foram pagas saem e as já pagas
     ficam (o dinheiro já saiu; nada de valor negativo, nada de "não anotado"). A regra: C.devolverCompra. */
  function devolver(g) {
    var info = C.devolucao(D, g), nomeTipo = categoria(g.cat).nome;
    var total = info.lista.reduce(function (s, x) { return s + x.valor; }, 0);
    if (info.dinheiro) {
      confirmar("Devolveu ou cancelou? O gasto de " + formatarReais(g.valor) + " em " + nomeTipo + " sai dos gastos.", "↩ Sim, tirar", function () {
        tirarDevolvidos(C.devolverCompra(D, g, 0));
      });
      return;
    }
    var conta = contaPorId(g.forma) || D.nomesDeContasPagas[g.forma] || { nome: "Conta", emoji: "🧾" };
    var n = info.lista.length;
    var j = abrirJanela("Devolveu ou cancelou?");
    j.corpo.appendChild(el("p", "parcelas-info", "Compra de " + formatarReais(total) + " em " + nomeTipo + " · " + conta.emoji + " " + conta.nome + (n > 1 ? " em " + n + "x" : "")));
    if (info.podePerguntar) {
      // pode ter pago sem anotar: ela diz quantas já pagou (as primeiras)
      j.corpo.appendChild(el("p", "janela-pergunta", n > 1 ? "Já pagou alguma parcela?" : "Já pagou esta compra?"));
      j.corpo.appendChild(el("p", "janela-explica", "O que já foi pago fica nos gastos, porque esse dinheiro já saiu. O resto sai."));
      j.botao(n > 1 ? "Não, nenhuma" : "Não", "botao-principal", function () { j.fechar(); tirarDevolvidos(C.devolverCompra(D, g, 0)); });
      for (var k = 1; k <= info.podePerguntar; k++) (function (k) {
        j.botao(n === 1 ? "Sim, já paguei" : k === 1 ? "Já paguei a 1ª parcela" : "Já paguei até a " + k + "ª parcela", "botao-secundario", function () {
          j.fechar(); tirarDevolvidos(C.devolverCompra(D, g, k));
        });
      })(k);
      j.botao("Cancelar", "botao-secundario", j.fechar);
      return;
    }
    var r = C.devolverCompra(D, g, 0);
    if (!r.tirar.length) {
      j.corpo.appendChild(el("p", "janela-pergunta", "Esta compra já foi paga."));
      j.corpo.appendChild(el("p", "janela-explica", "Ela continua nos gastos, porque esse dinheiro já saiu."));
      j.botao("Entendi", "botao-principal", j.fechar);
      return;
    }
    j.corpo.appendChild(el("p", "janela-pergunta", r.tirar.length > 1 ? "Tirar as " + r.tirar.length + " parcelas que faltam (" + formatarReais(r.valorTirado) + ")?" : "Tirar " + formatarReais(r.valorTirado) + "?"));
    if (r.ficam.length) j.corpo.appendChild(el("p", "janela-explica", "O que já foi pago (" + formatarReais(r.valorFica) + ") fica nos gastos, porque esse dinheiro já saiu."));
    j.botao("↩ Sim, tirar", "botao-principal", function () { j.fechar(); tirarDevolvidos(r); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }
  function tirarDevolvidos(r) {
    if (!r.tirar.length) {
      avisar("Nada saiu: o que já foi pago continua nos gastos, porque esse dinheiro já saiu.");
      return;
    }
    var lista = r.tirar, ids = lista.map(function (x) { return x.id; });
    D.gastos = D.gastos.filter(function (x) { return ids.indexOf(x.id) < 0; });
    salvarGastos(); atualizarTudo();
    avisar("↩ " + (lista.length > 1 ? "Saíram " + lista.length + " parcelas (" + formatarReais(r.valorTirado) + ")." : "Saiu " + formatarReais(r.valorTirado) + ".") +
      (r.ficam.length ? "\nO que já foi pago (" + formatarReais(r.valorFica) + ") continua nos gastos." : ""), function () {
      D.gastos = D.gastos.concat(lista); salvarGastos(); atualizarTudo(); avisar("Pronto, voltou.");
    });
  }

  function apagarGastos(lista) {
    var ids = lista.map(function (x) { return x.id; });
    D.gastos = D.gastos.filter(function (x) { return ids.indexOf(x.id) < 0; });
    salvarGastos(); atualizarTudo();
    avisar(lista.length > 1 ? lista.length + " parcelas apagadas." : "Gasto apagado.", function () {
      D.gastos = D.gastos.concat(lista); salvarGastos(); atualizarTudo(); avisar("Pronto, voltou.");
    });
  }
  /* O acerto vem do pagamento: apagar ele é desmarcar o pagamento (senão ele voltaria sozinho) */
  function contaDoAcerto(g) {
    var p = D.pagamentos.filter(function (x) { return x.id === g.pagamentoId; })[0];
    if (!p) return null;
    return { conta: contaPorId(p.contaId) || { id: p.contaId, nome: g.nomeConta || "Conta" }, chave: p.mesConta };
  }
  function pedirApagar(g) {
    var doAcerto = g.acerto && contaDoAcerto(g);
    if (doAcerto) { desmarcarConta(doAcerto.conta, doAcerto.chave); return; }
    if (g.grupo && g.parcelas > 1 && g.parcela < g.parcelas) {
      perguntarParcela(g, "Apagar " + formatarReais(g.valor) + " de " + categoria(g.cat).nome + "?", apagarGastos);
      return;
    }
    confirmar("Apagar " + formatarReais(g.valor) + " de " + categoria(g.cat).nome + "?", "Sim, apagar", function () { apagarGastos([g]); });
  }

  MG.gasto = { conteudoDoGasto: conteudoDoGasto, botaoDoGasto: botaoDoGasto, editarGasto: editarGasto, pedirApagar: pedirApagar, devolver: devolver };
})(window.MG = window.MG || {});
