/* Meus Gastos — tela de Contas: lista do mês, "Quanto ainda devo", pagar, desmarcar, cadastrar e mudar
   conta, e o aviso de conta para pagar (faixa no topo e número na aba). As regras ficam em js/contas.js. */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas, A = MG.armazem, J = MG.janelas, D = MG.dados;
  var CFG = window.CONFIG || {};
  var mesAtual = U.mesAtual, $ = U.$, somarMes = U.somarMes, el = U.el, formatarReais = U.formatarReais,
    nomeMesChave = U.nomeMesChave, MESES = U.MESES, chaveMes = U.chaveMes, novoId = U.novoId, hoje = U.hoje,
    vibrar = U.vibrar;
  var somar = C.somar, tipoDeConta = C.tipoDeConta, faturaDoGasto = C.faturaDoGasto, faturaDe = C.faturaDe;
  var categoria = A.categoria, salvarGastos = A.salvarGastos, somaDeTudo = A.somaDeTudo,
    salvarPagamentos = A.salvarPagamentos, salvarContas = A.salvarContas;
  var abrirJanela = J.abrirJanela, pedirValor = J.pedirValor, confirmar = J.confirmar, rotulo = J.rotulo,
    escolherEmoji = J.escolherEmoji;
  var avisar = MG.aviso.avisar;
  // regras de dinheiro (js/contas.js) com os dados do app
  function quantoAindaDevo() { return C.quantoAindaDevo(D); }
  function situacaoConta(conta, m) { return C.situacaoConta(D, conta, m); }
  function comprasDaConta(conta, chave) { return C.comprasDaConta(D, conta.id, chave); }
  function contasEsquecidas() { return C.contasEsquecidas(D); }
  function devidoNoMes(conta, chave) { return C.devidoNoMes(D, conta.id, chave); }
  function ultimoPagamento(c, chave) { return C.ultimoPagamento(D.gastos, c.id, chave); }
  function totalDoMes(chave, ateDia) { return C.totalDoMes(D.gastos, chave, ateDia); }
  function avisoDeLimite(antes, depois, chave) { return C.avisoDeLimite(D.ajustes.limite, antes, depois, chave); }
  function pagamentosDaFatura(conta, chave) { return C.pagamentosDaFatura(D, conta.id, chave); }
  function pagamentoAntigo(conta, chave) { return C.pagamentoAntigo(D, conta.id, chave); }
  function jaTemPagamento(contaId, chave) { return C.jaTemPagamento(D, contaId, chave); }
  function contasPreocupantes() { return C.contasPreocupantes(D); }
  // de outros arquivos (chamadas só depois de o app abrir)
  function botaoDoGasto() { return MG.gasto.botaoDoGasto.apply(null, arguments); }
  function atualizarTudo() { return MG.app.atualizarTudo.apply(null, arguments); }
  function irParaAba() { return MG.app.irParaAba.apply(null, arguments); }

  /* ---------------- Contas ----------------
     Conta "fixa" (luz, água): pagar cria um gasto "conta:<id>" (como sempre foi).
     Conta de "compras" (cartão, Jorjão): cada compra é um gasto (campo forma) e pertence
     a uma fatura (campo fatura, o mês em que vai ser paga). "Já paguei" só grava em pagamentos.
     Se o que ela pagou numa fatura passa das compras anotadas nela, só a diferença vira um
     gasto de acerto, recalculado sempre (anotar a compra esquecida diminui o acerto).
     Assim nada conta duas vezes. */
  var mesContas = mesAtual();
  var ordemContas = null; // T-20: a ordem da última vez, enquanto ela não sai da tela
  $("contasAnterior").addEventListener("click", function () { mesContas = somarMes(mesContas, -1); ordemContas = null; desenharContas(); });
  $("contasSeguinte").addEventListener("click", function () { mesContas = somarMes(mesContas, 1); ordemContas = null; desenharContas(); });

  function desenharQuantoDevo() {
    var caixa = $("contasDevo");
    caixa.innerHTML = "";
    var itens = quantoAindaDevo();
    caixa.hidden = !itens.length;
    if (!itens.length) return;
    var temFixa = itens.some(function (x) { return x.atrasada; });
    var temCompras = itens.some(function (x) { return !x.atrasada; });
    caixa.appendChild(el("strong", "devo-titulo", "Quanto ainda devo"));
    caixa.appendChild(el("small", "devo-sub", temCompras
      ? "No cartão e no crediário, contando este mês" + (temFixa ? ", e as contas atrasadas" : "")
      : "Contas atrasadas"));
    itens.forEach(function (x) {
      var linha = el("div", "devo-linha" + (x.atrasada ? " devo-atrasada" : ""));
      linha.appendChild(el("span", "devo-nome", x.conta.emoji + " " + x.conta.nome));
      linha.appendChild(el("strong", "devo-valor", x.total ? formatarReais(x.total) : "Atrasada"));
      caixa.appendChild(linha);
      var fim = x.atrasada
        ? "Atrasada" + (x.meses.length > 1 ? " desde " + nomeMesChave(x.meses[0]) + " (" + x.meses.length + " meses)" : " (" + nomeMesChave(x.meses[0]) + ")") + (x.semValor ? " · valor não anotado" : "")
        : "Termina em " + nomeMesChave(x.ultimo);
      caixa.appendChild(el("small", "devo-fim", fim));
    });
    if (itens.length > 1) {
      var total = el("div", "devo-linha devo-total");
      total.appendChild(el("span", "devo-nome", "Total"));
      total.appendChild(el("strong", "devo-valor", formatarReais(itens.reduce(function (s, x) { return s + x.total; }, 0))));
      caixa.appendChild(total);
    }
  }

  function desenharContas() { C.comIndice(D, desenharContasJa); } // um índice para todas as consultas (js/contas.js)
  function desenharContasJa() {
    var agora = mesAtual();
    $("contasMesNome").textContent = "Contas de " + MESES[mesContas.mes] + (mesContas.ano !== agora.ano ? " de " + mesContas.ano : "");
    var chave = chaveMes(mesContas.ano, mesContas.mes);
    var ehAgora = chave === chaveMes(agora.ano, agora.mes);
    $("contasSeguinte").disabled = chave >= chaveMes(somarMes(agora, 1).ano, somarMes(agora, 1).mes);
    desenharQuantoDevo();

    var caixa = $("contasLista");
    caixa.innerHTML = "";
    var resumo = $("contasResumo");
    resumo.innerHTML = "";
    if (!D.contas.length) {
      caixa.appendChild(el("div", "vazio", "Nenhuma conta ainda. Cadastre as contas que chegam todo mês (luz, água, internet…) e marque quando pagar."));
      return;
    }
    var itens = D.contas.map(function (c) {
      var x = { conta: c, s: situacaoConta(c, mesContas), chave: chave, m: mesContas };
      if (c.tipo === "compras") x.compras = comprasDaConta(c, chave);
      return x;
    });
    var ordem = { atrasada: 0, logo: 1, aberta: 2, nada: 3, paga: 4 };
    itens.sort(function (a, b) { return ordem[a.s.tipo] - ordem[b.s.tipo] || (a.conta.dia || 99) - (b.conta.dia || 99); });
    // T-20: enquanto ela está na tela, a conta que acabou de pagar fica no mesmo lugar (não pula para o fim)
    if (ordemContas && ordemContas.chave === chave) {
      var pos = function (x) { var i = ordemContas.ids.indexOf(x.conta.id); return i < 0 ? 999 : i; };
      itens.sort(function (a, b) { return pos(a) - pos(b); });
    }
    ordemContas = { chave: chave, ids: itens.map(function (x) { return x.conta.id; }) };

    // U-04: o resumo conta também o que "Ficou sem pagar" (que aparece logo abaixo)
    var r = C.resumoDoMes(D, mesContas);
    var pendentes = r.contas - r.pagas;
    resumo.appendChild(el("strong", null, !pendentes ? (r.pagas ? "Todas pagas! 🎉" : "Nada pra pagar este mês") : r.pagas + " de " + r.contas + " pagas"));
    if (r.pago || pendentes) resumo.appendChild(el("small", null, "Pago: " + formatarReais(r.pago) + (pendentes && r.falta ? " · Falta mais ou menos " + U.reaisJuntos(r.falta) : "")));
    if (r.atrasadas) resumo.appendChild(el("small", "resumo-atrasado", r.faltaAtrasadas
      ? "Com " + U.reaisJuntos(r.faltaAtrasadas) + " que ficou sem pagar"
      : (r.atrasadas === 1 ? "Com 1 conta que ficou sem pagar" : "Com " + r.atrasadas + " contas que ficaram sem pagar")));

    // T-04: o que ficou sem pagar nos meses anteriores aparece em cima, até ser pago
    var esquecidas = ehAgora ? contasEsquecidas() : [];
    if (esquecidas.length) {
      caixa.appendChild(el("p", "contas-grupo", "Ficou sem pagar"));
      esquecidas.forEach(function (x) {
        if (x.conta.tipo === "compras") x.compras = comprasDaConta(x.conta, x.chave);
        desenharLinhaConta(caixa, x);
      });
      caixa.appendChild(el("p", "contas-grupo", "Contas de " + MESES[mesContas.mes]));
    }
    itens.forEach(function (x) { desenharLinhaConta(caixa, x); });
    var temFixa = D.contas.some(function (c) { return c.tipo !== "compras"; });
    var temCompras = D.contas.some(function (c) { return c.tipo === "compras"; });
    if (temFixa) caixa.appendChild(el("p", "nota", "Toque numa conta para marcar como paga. Ela entra nos gastos do mês."));
    if (temCompras) caixa.appendChild(el("p", "nota", "No cartão e no crediário, as compras anotadas já estão nos gastos: ao pagar, só entra o que não estava anotado. A compra feita até 7 dias antes do vencimento vai na conta desse mês; depois, na do mês seguinte."));
  }
  function desenharLinhaConta(caixa, x) {
    var c = x.conta, s = x.s, chave = x.chave;
    var compras = c.tipo === "compras";
    var linha = el("div", "conta " + s.tipo + (s.parte ? " parte" : "") + (x.anterior ? " anterior" : ""));
    var marca = el("button", "conta-marca", s.tipo === "paga" ? "✔" : "");
    marca.type = "button";
    // A-08: o nome da conta em cada botão (eram 3 "Marcar como paga" iguais)
    marca.setAttribute("aria-label", s.tipo === "paga" ? "Desmarcar " + c.nome : "Marcar " + c.nome + " como paga");
    var meio = el("button", "conta-meio");
    meio.type = "button";
    var nome = el("span", "conta-nome");
    nome.appendChild(el("span", "conta-emoji", c.emoji)).setAttribute("aria-hidden", "true");
    nome.appendChild(document.createTextNode(c.nome + (x.anterior ? " de " + MESES[x.m.mes] : "")));
    meio.appendChild(nome);
    if (compras && s.tipo !== "paga" && s.tipo !== "nada") {
      var deve = el("span", "conta-deve", s.parte ? "Falta: " : "Deve: ");
      deve.appendChild(el("span", "sem-quebra", formatarReais(s.falta)));
      meio.appendChild(deve);
    }
    var texto = s.texto;
    if (compras && s.tipo === "nada") {
      // as compras novas já podem estar na conta do mês que vem
      var prox = somarMes(x.m, 1), devProx = devidoNoMes(c, chaveMes(prox.ano, prox.mes));
      if (devProx) texto += ". Em " + MESES[prox.mes] + ": " + formatarReais(devProx);
    }
    var baixo = el("span", "conta-baixo");
    baixo.appendChild(el("small", "conta-situacao", texto));
    // U-15: a conta fixa que ficou sem pagar já diz "Falta pagar R$ X": o valor não se repete ao lado
    baixo.appendChild(el("span", "conta-preco", s.tipo === "paga" ? formatarReais(s.valorPago) : !compras && c.valor && !(x.anterior && s.falta) ? formatarReais(c.valor) : ""));
    meio.appendChild(baixo);
    var editar = el("button", "conta-editar", "✏️");
    editar.type = "button"; editar.setAttribute("aria-label", "Mudar a conta " + c.nome);
    var acao = function () {
      if (s.tipo === "paga") desmarcarConta(c, chave);
      else if (compras) pagarCompras(c, chave);
      else pagarConta(c, chave);
    };
    marca.addEventListener("click", acao);
    meio.addEventListener("click", acao);
    editar.addEventListener("click", function () { editarConta(c); });
    linha.appendChild(marca); linha.appendChild(meio); linha.appendChild(editar);
    caixa.appendChild(linha);
    if (compras) {
      var bAcoes = el("div", "conta-acoes");
      if (s.tipo !== "paga") {
        // U-08: sem nada anotado para o mês, o botão é discreto (pode ter chegado conta de compra não anotada)
        var bPaguei = el("button", s.tipo === "nada" ? "conta-ver conta-chegou" : "conta-paguei", s.parte ? "✔ Paguei o resto" : s.tipo === "nada" ? "Chegou conta? Anotar pagamento" : "✔ Já paguei");
        bPaguei.type = "button";
        bPaguei.addEventListener("click", acao);
        bAcoes.appendChild(bPaguei);
      }
      if (s.parte) {
        var bTirar = el("button", "conta-ver conta-desmarcar", "↩ Desmarcar");
        bTirar.type = "button";
        bTirar.addEventListener("click", function () { desmarcarConta(c, chave); });
        bAcoes.appendChild(bTirar);
      }
      if (x.compras.length) {
        var bVer = el("button", "conta-ver", "🛍️ Ver compras (" + x.compras.length + ")");
        bVer.type = "button";
        bVer.addEventListener("click", function () { verCompras(c, chave); });
        bAcoes.appendChild(bVer);
      }
      if (bAcoes.childNodes.length) caixa.appendChild(bAcoes);
    }
  }

  function verCompras(c, chave) {
    var p = chave.split("-");
    var j = abrirJanela(c.emoji + " " + c.nome + " — " + MESES[+p[1] - 1]);
    var lista = comprasDaConta(c, chave).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.criado - b.criado; });
    var total = 0;
    lista.forEach(function (g) {
      total += g.valor;
      // compra de outro mês (o cartão fecha antes do vencimento) mostra o mês também
      var dia = g.data.slice(0, 7) === chave ? "dia " + (+g.data.slice(8)) : "dia " + (+g.data.slice(8)) + "/" + g.data.slice(5, 7);
      j.corpo.appendChild(botaoDoGasto(g, categoria(g.cat).nome + " · " + dia + (g.parcelas > 1 ? " · parcela " + g.parcela + " de " + g.parcelas : ""), j));
    });
    j.corpo.appendChild(el("p", "compras-total", "Total: " + formatarReais(total)));
    j.botao("Fechar", "botao-secundario", j.fechar);
  }

  function pagarConta(c, chave) {
    // sem valor fixo (luz, água que mudam todo mês): sugere o que pagou da última vez
    var ultimo = !c.valor && ultimoPagamento(c, chave);
    var info = ultimo ? "Da última vez (" + nomeMesChave(ultimo.mesConta) + ") você pagou " + formatarReais(ultimo.valor) + "." : "";
    pedirValor("Quanto você pagou de " + c.nome + "?", c.valor || (ultimo ? ultimo.valor : 0), "✔ Marcar como paga", function (valor) {
      var g = { id: novoId(), valor: valor, cat: "conta:" + c.id, data: hoje(), criado: Date.now(), contaId: c.id, mesConta: chave, nomeConta: c.nome, emojiConta: c.emoji };
      var antes = totalDoMes(g.data.slice(0, 7));
      D.gastos.push(g); salvarGastos();
      vibrar([20, 40, 20]);
      atualizarTudo();
      avisar("✔ Pagamento de " + c.nome + " anotado: " + U.reaisJuntos(valor) + avisoDeLimite(antes, antes + valor, g.data.slice(0, 7)), function () {
        D.gastos = D.gastos.filter(function (x) { return x.id !== g.id; });
        salvarGastos(); atualizarTudo(); avisar("Pronto, desmarquei.");
      });
      // V-13: veio o mesmo valor diferente dois meses seguidos: pergunta se passa a usar esse valor
      if (C.valorNovoDaConta(D.gastos, c, chave, valor)) perguntarValorNovo(c, valor);
    }, null, info ? { info: info } : null);
  }
  function perguntarValorNovo(c, valor) {
    var j = abrirJanela(null);
    j.corpo.appendChild(el("p", "janela-pergunta", c.nome + " veio " + U.reaisJuntos(valor) + " dois meses seguidos. Usar " + U.reaisJuntos(valor) + " daqui pra frente?"));
    j.corpo.appendChild(el("p", "janela-explica", "Hoje está " + U.reaisJuntos(c.valor) + "."));
    j.botao("Sim, usar " + U.reaisJuntos(valor), "botao-principal", function () {
      j.fechar(); c.valor = valor; salvarContas(); atualizarTudo();
      avisar("✔ " + c.nome + " agora vem " + U.reaisJuntos(valor) + ".");
    });
    j.botao("Não, deixar " + U.reaisJuntos(c.valor), "botao-secundario", j.fechar);
  }
  function pagarCompras(c, chave) {
    var p0 = chave.split("-");
    var m = { ano: +p0[0], mes: +p0[1] - 1 };
    var s = situacaoConta(c, m);
    // R-09: diz o que está anotado, para ela saber o que conta
    var info = s.devido
      ? (s.pago ? "Compras anotadas: " + formatarReais(s.devido) + ". Já pagou " + formatarReais(s.pago) + "." : "Compras anotadas no " + c.nome + " para " + MESES[m.mes] + ": " + formatarReais(s.devido) + ".")
      : "Nenhuma compra anotada no " + c.nome + " para " + MESES[m.mes] + ". O que você pagar entra nos gastos.";
    pedirValor("Quanto você pagou de " + c.nome + "?", s.falta, "✔ Já paguei", function (valor) {
      var p = { id: novoId(), contaId: c.id, mesConta: chave, valor: valor, data: hoje() };
      var chaveHoje = hoje().slice(0, 7);
      var antes = totalDoMes(chaveHoje), tudoAntes = somaDeTudo();
      D.pagamentos.push(p); salvarPagamentos();
      var entrou = somaDeTudo() - tudoAntes;
      vibrar([20, 40, 20]);
      atualizarTudo();
      var depois = situacaoConta(c, m);
      var texto = "✔ Pagamento de " + c.nome + " anotado: " + U.reaisJuntos(valor);
      if (depois.tipo !== "paga") texto += "\nAinda falta " + formatarReais(depois.falta) + ".";
      if (entrou > 0) {
        texto += depois.devido ? "\n" + formatarReais(entrou) + " que não estavam anotados entraram nos gastos." : "\nO valor entrou nos gastos do mês.";
        texto += avisoDeLimite(antes, totalDoMes(chaveHoje), chaveHoje);
      }
      avisar(texto, function () {
        D.pagamentos = D.pagamentos.filter(function (x) { return x.id !== p.id; });
        salvarPagamentos(); salvarGastos(); atualizarTudo(); avisar("Pronto, desmarquei.");
      });
    }, null, { info: info });
  }
  function desmarcarConta(c, chave) {
    var pags = pagamentosDaFatura(c, chave);
    if (pags.length) {
      var ids = pags.map(function (p) { return p.id; });
      var acertos = D.gastos.filter(function (g) { return g.acerto && ids.indexOf(g.pagamentoId) >= 0; });
      var total = somar(pags), valorAcerto = somar(acertos);
      confirmar("Desmarcar o pagamento de " + c.nome + " (" + formatarReais(total) + ")?" +
        (valorAcerto ? " Os " + formatarReais(valorAcerto) + " que não estavam anotados saem dos gastos." : ""), "Sim, desmarcar", function () {
        D.pagamentos = D.pagamentos.filter(function (x) { return ids.indexOf(x.id) < 0; });
        salvarPagamentos(); salvarGastos(); atualizarTudo();
        avisar("Pagamento de " + c.nome + " desmarcado.", function () {
          D.pagamentos = D.pagamentos.concat(pags);
          salvarPagamentos(); salvarGastos(); atualizarTudo();
        });
      });
      return;
    }
    var pago = pagamentoAntigo(c, chave);
    if (!pago) return;
    confirmar("Desmarcar a conta de " + c.nome + "? O gasto de " + formatarReais(pago.valor) + " sai da lista.", "Sim, desmarcar", function () {
      D.gastos = D.gastos.filter(function (x) { return x.id !== pago.id; });
      salvarGastos(); atualizarTudo();
      avisar("Pagamento de " + c.nome + " desmarcado.", function () { D.gastos.push(pago); salvarGastos(); atualizarTudo(); });
    });
  }

  /* T-19: "Que dia vence?" com os dias 1 a 31 e "Sem dia certo" */
  function escolherDia(atual, aoEscolher) {
    var j = abrirJanela("Que dia vence?");
    var grade = el("div", "grade-dias");
    function opcao(d, texto) {
      var b = el("button", "dia-opcao" + (d === 0 ? " dia-opcao-sem" : "") + (d === atual ? " escolhido" : ""), texto);
      b.type = "button";
      b.setAttribute("data-dia", d);
      b.setAttribute("aria-pressed", d === atual ? "true" : "false");
      if (d) b.setAttribute("aria-label", "Dia " + d);
      b.addEventListener("click", function () { j.fechar(); aoEscolher(d); vibrar(10); });
      grade.appendChild(b);
    }
    for (var d = 1; d <= 31; d++) opcao(d, String(d));
    opcao(0, "Sem dia certo");
    j.corpo.appendChild(grade);
    j.botao("Cancelar", "botao-secundario", j.fechar);
    return j;
  }
  function editarConta(conta) {
    var nova = !conta;
    var dados = conta ? { nome: conta.nome, emoji: conta.emoji, valor: conta.valor || 0, dia: conta.dia, tipo: tipoDeConta(conta) } : { nome: "", emoji: "🧾", valor: 0, dia: 10, tipo: "fixa" };
    var j = abrirJanela(nova ? "Nova conta do mês" : "Mudar a conta");

    if (nova && (CFG.contasSugeridas || []).length) {
      j.corpo.appendChild(rotulo("Escolha uma ou escreva o nome"));
      var chips = el("div", "chips");
      CFG.contasSugeridas.forEach(function (s) {
        if (D.contas.some(function (c) { return c.nome.toLowerCase() === s.nome.toLowerCase(); })) return;
        var b = el("button", "chip", s.emoji + " " + s.nome);
        b.type = "button";
        b.addEventListener("click", function () {
          dados.nome = s.nome; dados.emoji = s.emoji; campoNome.value = s.nome; emojiEscolhido = true;
          gradeEmoji.replaceWith(gradeEmoji = escolherEmoji(s.emoji, function (e) { dados.emoji = e; }));
          mudarTipo(tipoDeConta(s));
        });
        chips.appendChild(b);
      });
      j.corpo.appendChild(chips);
    }

    j.corpo.appendChild(rotulo("Que tipo de conta é?"));
    var tipos = el("div", "tipos-conta");
    var bFixa = el("button", "tipo-conta", "🧾 Conta que chega todo mês (luz, água…)");
    var bCompras = el("button", "tipo-conta", "💳 Lugar onde compro e pago depois (cartão, crediário)");
    bFixa.type = "button"; bCompras.type = "button";
    bFixa.setAttribute("data-tipo", "fixa"); bCompras.setAttribute("data-tipo", "compras");
    // R-16: cartão ou crediário com compras anotadas não vira "conta do mês" (pagar contaria as compras duas vezes)
    var travaTipo = !nova && conta.tipo === "compras" && D.gastos.some(function (g) { return g.forma === conta.id && !g.acerto; });
    var avisoTipo = el("p", "parcelas-info aviso-tipo", "Esta conta já tem compras anotadas, então continua como lugar onde compra e paga depois. Para uma conta do mês, cadastre uma conta nova.");
    avisoTipo.hidden = true;
    bFixa.addEventListener("click", function () {
      if (travaTipo) { avisoTipo.hidden = false; vibrar(30); return; }
      mudarTipo("fixa");
    });
    bCompras.addEventListener("click", function () { avisoTipo.hidden = true; mudarTipo("compras"); });
    tipos.appendChild(bFixa); tipos.appendChild(bCompras);
    j.corpo.appendChild(tipos);
    j.corpo.appendChild(avisoTipo);

    j.corpo.appendChild(rotulo("Nome da conta"));
    var campoNome = el("input", "campo-texto");
    campoNome.type = "text"; campoNome.maxLength = 30; campoNome.value = dados.nome; campoNome.placeholder = "Ex.: Luz";
    j.corpo.appendChild(campoNome);
    // A-13: nome vazio diz o erro em texto (não só a borda vermelha)
    var erroNome = el("p", "campo-erro");
    erroNome.hidden = true; erroNome.setAttribute("role", "alert"); erroNome.id = "erroNome" + novoId();
    campoNome.setAttribute("aria-describedby", erroNome.id);
    j.corpo.appendChild(erroNome);

    j.corpo.appendChild(rotulo("Desenho"));
    var emojiEscolhido = !nova; // V-12: o desenho que ela escolheu (ou que a conta já tinha) não muda sozinho
    var gradeEmoji = escolherEmoji(dados.emoji, function (e) { dados.emoji = e; emojiEscolhido = true; });
    j.corpo.appendChild(gradeEmoji);

    // T-19: tocar no dia abre a grade de 1 a 31 (e "Sem dia certo"); − e + continuam para acertar de um em um
    j.corpo.appendChild(rotulo("Dia que vence (toque no dia para escolher)"));
    var linhaDia = el("div", "contador");
    var menos = el("button", "contador-botao", "−"); menos.type = "button"; menos.setAttribute("aria-label", "Um dia antes");
    var mostraDia = el("button", "contador-valor", ""); mostraDia.type = "button";
    var mais = el("button", "contador-botao", "+"); mais.type = "button"; mais.setAttribute("aria-label", "Um dia depois");
    function mudarDia(d) {
      dados.dia = d < 0 ? 31 : d > 31 ? 0 : d;
      mostraDia.textContent = dados.dia ? "Dia " + dados.dia : "Sem dia certo";
      mostraDia.setAttribute("aria-label", "Dia que vence: " + mostraDia.textContent + ". Toque para escolher");
    }
    mudarDia(dados.dia);
    menos.addEventListener("click", function () { mudarDia(dados.dia - 1); });
    mais.addEventListener("click", function () { mudarDia(dados.dia + 1); });
    mostraDia.addEventListener("click", function () { escolherDia(dados.dia, mudarDia); });
    linhaDia.appendChild(menos); linhaDia.appendChild(mostraDia); linhaDia.appendChild(mais);
    j.corpo.appendChild(linhaDia);

    var rotuloValor = rotulo("Valor de costume (se muda todo mês, pode deixar sem)");
    j.corpo.appendChild(rotuloValor);
    var bValor = el("button", "campo-valor", dados.valor ? formatarReais(dados.valor) : "Sem valor fixo");
    bValor.type = "button";
    bValor.addEventListener("click", function () {
      pedirValor("Quanto costuma vir a conta?", dados.valor, "Usar este valor", function (c) {
        dados.valor = c; bValor.textContent = U.reaisJuntos(c);
      }, dados.valor ? { texto: "Sem valor fixo", acao: function () { dados.valor = 0; bValor.textContent = "Sem valor fixo"; } } : null);
    });
    j.corpo.appendChild(bValor);

    function mudarTipo(t) {
      dados.tipo = t;
      // V-12: conta nova de compras ganha o desenho de cartão (e a do mês, o de conta), se ela não escolheu outro
      if (!emojiEscolhido && dados.emoji === (t === "compras" ? "🧾" : "💳")) {
        dados.emoji = t === "compras" ? "💳" : "🧾";
        gradeEmoji.replaceWith(gradeEmoji = escolherEmoji(dados.emoji, function (e) { dados.emoji = e; emojiEscolhido = true; }));
      }
      bFixa.classList.toggle("escolhido", t === "fixa");
      bCompras.classList.toggle("escolhido", t === "compras");
      bFixa.setAttribute("aria-pressed", t === "fixa" ? "true" : "false");
      bCompras.setAttribute("aria-pressed", t === "compras" ? "true" : "false");
      // no cartão e no crediário o valor muda com as compras: não pede valor de costume
      rotuloValor.hidden = t === "compras";
      bValor.hidden = t === "compras";
    }
    mudarTipo(dados.tipo);

    j.botao("Salvar", "botao-principal", function () {
      var nome = campoNome.value.trim();
      if (!nome) { erroNome.textContent = "Escreva o nome da conta."; erroNome.hidden = false; campoNome.setAttribute("aria-invalid", "true"); campoNome.focus(); campoNome.classList.add("erro"); return; }
      // V-06: conta apagada com o mesmo nome e do mesmo tipo: a nova usa o id dela e as compras e pagamentos voltam já
      var religada = nova ? C.contaApagadaComNome(D, nome, dados.tipo) : "";
      if (nova) D.contas.push({ id: religada || novoId(), nome: nome, emoji: dados.emoji, valor: dados.valor, dia: dados.dia, tipo: dados.tipo, criada: hoje() });
      else {
        var mudouDia = conta.dia !== dados.dia || conta.tipo !== dados.tipo;
        conta.nome = nome; conta.emoji = dados.emoji; conta.valor = dados.valor; conta.dia = dados.dia; conta.tipo = dados.tipo;
        // dia de vencimento novo: as compras das contas ainda não pagas mudam de mês pela regra
        if (mudouDia && conta.tipo === "compras") {
          D.gastos.forEach(function (g) {
            if (g.forma === conta.id && !g.acerto && !jaTemPagamento(conta.id, faturaDoGasto(g))) g.fatura = faturaDe(g.data, conta);
          });
          salvarGastos();
        }
      }
      salvarContas(); j.fechar();
      if (religada) salvarGastos(); // refaz os acertos com a conta de volta
      atualizarTudo();
      var divida = religada && C.dividaDaConta(D, religada);
      avisar("✔ Conta " + (nova ? "cadastrada" : "mudada") + ": " + nome + (religada
        ? "\nO que já estava anotado nela voltou" + (divida && divida.total ? " (falta pagar " + U.reaisJuntos(divida.total) + ")." : ".")
        : ""));
    });
    if (!nova) j.botao("🗑️ Apagar esta conta", "botao-perigo-leve", function () {
      var comCompras = D.gastos.some(function (g) { return g.forma === conta.id; });
      // V-06: com dívida, avisa quanto ainda falta antes de apagar (e que cadastrar de novo traz tudo de volta)
      var divida = C.dividaDaConta(D, conta.id), agora = hoje().slice(0, 7);
      var pergunta = divida
        ? conta.nome + " ainda tem " + (divida.total ? U.reaisJuntos(divida.total) : "conta") + " pra pagar" +
          (divida.ultimo && divida.ultimo > agora ? " (até " + U.nomeMesChave(divida.ultimo) + ")" : "") + ". Apagar mesmo assim? " +
          "Isso some de Contas, mas as compras continuam nos gastos. Se cadastrar " + conta.nome + " de novo, tudo volta."
        : "Apagar a conta de " + conta.nome + "? " + (comCompras ? "As compras e os pagamentos já anotados continuam nos gastos." : "Os pagamentos já anotados continuam nos gastos.");
      confirmar(pergunta, divida ? "Sim, apagar mesmo assim" : "Sim, apagar", function () {
        j.fechar();
        D.nomesDeContasPagas[conta.id] = { nome: conta.nome, emoji: conta.emoji };
        // R-18: as compras guardam o nome, para continuar "· 💳 Cartão" depois de fechar e abrir
        if (comCompras) {
          D.gastos.forEach(function (g) { if (g.forma === conta.id) { g.nomeConta = conta.nome; g.emojiConta = conta.emoji; } });
          salvarGastos();
        }
        D.contas = D.contas.filter(function (c) { return c.id !== conta.id; });
        salvarContas(); atualizarTudo(); avisar("Conta apagada.");
      });
    });
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }
  $("btnNovaConta").addEventListener("click", function () { editarConta(null); });
  function atualizarAvisosContas() {
    var p = contasPreocupantes();
    var selo = $("seloContas");
    selo.hidden = !p.length;
    selo.textContent = p.length;
    var faixa = $("faixaContas");
    if (!p.length) { faixa.hidden = true; return; }
    faixa.hidden = false;
    var atrasada = p.some(function (x) { return x.s.tipo === "atrasada"; });
    faixa.className = "faixa-contas" + (atrasada ? " atrasada" : "");
    faixa.textContent = p.length === 1
      ? (p[0].anterior
        ? "🧾 " + p[0].conta.nome + " de " + MESES[p[0].m.mes] + ": falta pagar" + (p[0].s.falta ? " " + formatarReais(p[0].s.falta) : "") + " ›"
        : "🧾 Conta de " + p[0].conta.nome + ": " + p[0].s.texto.toLowerCase().replace(/ \(dia \d+\)/, "") + " ›")
      : (function () {
        // U-07: diz quantas estão atrasadas, em vez de "pra pagar logo" quando já venceram
        var n = p.filter(function (x) { return x.s.tipo === "atrasada"; }).length;
        if (n === p.length) return "🧾 " + n + " contas atrasadas ›";
        return "🧾 " + p.length + " contas pra pagar" + (n ? " (" + (n === 1 ? "1 atrasada" : n + " atrasadas") + ")" : " logo") + " ›";
      })();
  }
  $("faixaContas").addEventListener("click", function () {
    var p = contasPreocupantes();
    irParaAba("contas");
    if (p.length && p.every(function (x) { return x.mesQueVem; })) { mesContas = somarMes(mesAtual(), 1); desenharContas(); }
  });

  MG.telaContas = {
    desenharContas: desenharContas, desmarcarConta: desmarcarConta, atualizarAvisosContas: atualizarAvisosContas,
    abrir: function () { mesContas = mesAtual(); ordemContas = null; desenharContas(); }
  };
})(window.MG = window.MG || {});
