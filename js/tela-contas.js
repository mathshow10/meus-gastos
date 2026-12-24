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

  /* W-04: "Quanto ainda devo" fica embaixo da lista, fechado numa linha ("Quanto ainda devo  R$ 314,90 ›");
     um toque abre o detalhe de cada conta. Fica aberto enquanto ela não sai da tela de Contas. */
  var devoAberto = false;
  function desenharQuantoDevo() {
    var caixa = $("contasDevo");
    caixa.innerHTML = "";
    var itens = quantoAindaDevo();
    caixa.hidden = !itens.length;
    if (!itens.length) return;
    var temFixa = itens.some(function (x) { return x.atrasada; });
    var temCompras = itens.some(function (x) { return !x.atrasada; });
    var agora = chaveMes(mesAtual().ano, mesAtual().mes);
    var soma = itens.reduce(function (s, x) { return s + x.total; }, 0);
    var titulo = el("strong", "devo-titulo");
    var abrir = el("button", "devo-abrir");
    abrir.type = "button";
    abrir.id = "devoAbrir";
    abrir.setAttribute("aria-expanded", devoAberto ? "true" : "false");
    abrir.setAttribute("aria-controls", "devoDetalhe");
    abrir.appendChild(el("span", "devo-abrir-nome", "Quanto ainda devo"));
    if (soma) abrir.appendChild(el("span", "devo-abrir-valor", formatarReais(soma)));
    abrir.appendChild(el("span", "devo-seta", devoAberto ? "⌃" : "›")).setAttribute("aria-hidden", "true");
    titulo.appendChild(abrir);
    caixa.appendChild(titulo);
    var detalhe = el("div", "devo-detalhe");
    detalhe.id = "devoDetalhe";
    detalhe.hidden = !devoAberto;
    abrir.addEventListener("click", function () {
      devoAberto = !devoAberto;
      desenharQuantoDevo();
      if (devoAberto) { var d = $("devoDetalhe"); if (d && d.scrollIntoView) d.scrollIntoView({ block: "nearest" }); }
    });
    // W-09: diz o que entra, sem "contando este mês" (que no mês seguinte confundia)
    detalhe.appendChild(el("small", "devo-sub", temCompras
      ? "Tudo que falta pagar, com as parcelas dos próximos meses" + (temFixa ? " e as contas atrasadas" : "")
      : "Contas atrasadas"));
    itens.forEach(function (x) {
      var linha = el("div", "devo-linha" + (x.atrasada ? " devo-atrasada" : ""));
      linha.appendChild(el("span", "devo-nome", x.conta.emoji + " " + x.conta.nome));
      linha.appendChild(el("strong", "devo-valor", x.total ? formatarReais(x.total) : "Atrasada"));
      detalhe.appendChild(linha);
      var fim;
      if (x.atrasada) fim = "Atrasada" + (x.meses.length > 1 ? " desde " + nomeMesChave(x.meses[0]) + " (" + x.meses.length + " meses)" : " (" + nomeMesChave(x.meses[0]) + ")") + (x.semValor ? " · valor não anotado" : "");
      // W-09: não "Termina em janeiro" em fevereiro; X-11: "Atrasada" (a conta), como nas contas do mês
      else if (x.ultimo < agora) fim = "Atrasada desde " + nomeMesChave(x.primeiro || x.ultimo);
      else fim = "Termina em " + nomeMesChave(x.ultimo) + (x.primeiro && x.primeiro < agora ? " · atrasada desde " + nomeMesChave(x.primeiro) : "");
      detalhe.appendChild(el("small", "devo-fim" + (!x.atrasada && x.primeiro && x.primeiro < agora ? " devo-fim-atrasado" : ""), fim));
    });
    if (itens.length > 1) {
      var total = el("div", "devo-linha devo-total");
      total.appendChild(el("span", "devo-nome", "Total"));
      total.appendChild(el("strong", "devo-valor", formatarReais(soma)));
      detalhe.appendChild(total);
    }
    caixa.appendChild(detalhe);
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
    var notas = $("contasNotas");
    notas.innerHTML = "";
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
    // X-08: conta que ainda não existia naquele mês vai para o fim
    var pesoDe = function (x) { return x.s.fora ? 5 : ordem[x.s.tipo]; };
    itens.sort(function (a, b) { return pesoDe(a) - pesoDe(b) || (a.conta.dia || 99) - (b.conta.dia || 99); });
    // T-20: enquanto ela está na tela, a conta que acabou de pagar fica no mesmo lugar (não pula para o fim)
    if (ordemContas && ordemContas.chave === chave) {
      var pos = function (x) { var i = ordemContas.ids.indexOf(x.conta.id); return i < 0 ? 999 : i; };
      itens.sort(function (a, b) { return pos(a) - pos(b); });
    }
    ordemContas = { chave: chave, ids: itens.map(function (x) { return x.conta.id; }) };

    // X-09: o resumo em duas linhas curtas ("Falta pagar R$ 404,80" e "6 contas: 5 atrasadas"), para caber com a letra
    // Grande junto com uma conta inteira. X-06: o número de atrasadas e das que vencem logo é o mesmo da faixa e do
    // número vermelho. X-05: o "Já pagou" (só das contas deste mês) fica no fim da lista.
    var r = C.resumoDoMes(D, mesContas);
    var pendentes = r.contas - r.pagas;
    resumo.appendChild(el("strong", null, !pendentes
      ? (r.pagas ? "Todas pagas! 🎉" : "Nada pra pagar este mês")
      : r.falta ? "Falta pagar " + (r.semValor ? "mais ou menos " : "") + U.reaisJuntos(r.falta)
        : "Falta pagar " + (pendentes === 1 ? "1 conta" : pendentes + " contas")));
    var miudo = "";
    if (pendentes) {
      var q = ehAgora ? contarPreocupantes(contasPreocupantes().filter(function (x) { return !x.mesQueVem; })) : { atrasadas: 0, logo: 0 };
      miudo = (pendentes === 1 ? "1 conta" : pendentes + " contas") + (q.atrasadas || q.logo ? ": " + frasePreocupantes(q, false) : "");
    } else if (r.pago) miudo = "Você pagou " + U.reaisJuntos(r.pago);
    if (miudo) resumo.appendChild(el("small", pendentes && q.atrasadas ? "resumo-atrasado" : null, miudo));

    // W-03/W-04: primeiro as contas deste mês; o que ficou sem pagar dos meses de antes vem logo depois, com o mês
    // em cada botão ("✔ Já paguei o de dezembro"), até ser pago. X-02: conta com 3 meses ou mais sem pagar vira um
    // cartão só ("Jorjão: 5 meses sem pagar") com um botão para ver os meses.
    itens.forEach(function (x) { desenharLinhaConta(caixa, x); });
    var esquecidas = ehAgora ? contasEsquecidas() : [];
    if (esquecidas.length) {
      caixa.appendChild(el("p", "contas-grupo", "Ficou sem pagar (meses passados)"));
      var porConta = [], doId = Object.create(null);
      esquecidas.forEach(function (x) {
        if (!doId[x.conta.id]) porConta.push(doId[x.conta.id] = { conta: x.conta, meses: [] });
        doId[x.conta.id].meses.push(x);
      });
      porConta.forEach(function (gr) {
        if (gr.meses.length >= 3) desenharGrupo(caixa, gr);
        if (gr.meses.length < 3 || gruposAbertos[gr.conta.id]) gr.meses.forEach(function (x) {
          if (x.conta.tipo === "compras") x.compras = comprasDaConta(x.conta, x.chave);
          desenharLinhaConta(caixa, x);
        });
      });
    }
    if (pendentes && r.pago) caixa.appendChild(el("p", "contas-pago", "Das contas de " + MESES[mesContas.mes] + ", já pagou " + U.reaisJuntos(r.pago) + "."));
    // X-17: uma frase só (o resto está no "Como usar")
    var temFixa = D.contas.some(function (c) { return c.tipo !== "compras"; });
    var temCompras = D.contas.some(function (c) { return c.tipo === "compras"; });
    if (temFixa) notas.appendChild(el("p", "nota", "Toque em ✔ Já paguei quando pagar uma conta. Ela entra nos gastos do mês."));
    if (temCompras) notas.appendChild(el("p", "nota", "No cartão e no crediário, as compras anotadas já estão nos gastos."));
  }
  /* X-02: a conta com 3 meses ou mais sem pagar: um cartão com o total e "Ver os N meses" (abre e fecha) */
  var gruposAbertos = Object.create(null);
  function desenharGrupo(caixa, gr) {
    var c = gr.conta, aberto = !!gruposAbertos[c.id];
    var total = gr.meses.reduce(function (s, x) { return s + (x.s.falta || 0); }, 0);
    var semValor = gr.meses.some(function (x) { return !x.s.falta; });
    var linha = el("div", "conta atrasada anterior conta-grupo");
    linha.setAttribute("data-grupo", c.id);
    var marca = el("span", "conta-marca conta-marca-grupo", "!");
    marca.setAttribute("aria-hidden", "true");
    var meio = el("div", "conta-meio");
    var nome = el("span", "conta-nome");
    nome.appendChild(el("span", "conta-emoji", c.emoji)).setAttribute("aria-hidden", "true");
    nome.appendChild(document.createTextNode(c.nome + ": " + gr.meses.length + " meses sem pagar"));
    meio.appendChild(nome);
    if (total) {
      var deve = el("span", "conta-deve", "Falta pagar: ");
      deve.appendChild(el("span", "sem-quebra", (semValor ? "mais de " : "") + formatarReais(total)));
      meio.appendChild(deve);
    }
    meio.appendChild(el("small", "conta-situacao", "Desde " + nomeMesChave(gr.meses[0].chave)));
    linha.appendChild(marca); linha.appendChild(meio);
    caixa.appendChild(linha);
    var acoes = el("div", "conta-acoes");
    var b = el("button", "conta-ver conta-ver-meses", aberto ? "Esconder os meses" : "Ver os " + gr.meses.length + " meses");
    b.type = "button";
    b.setAttribute("aria-expanded", aberto ? "true" : "false");
    b.setAttribute("aria-label", (aberto ? "Esconder os meses de " : "Ver os " + gr.meses.length + " meses de ") + c.nome + " sem pagar");
    b.addEventListener("click", function () {
      gruposAbertos[c.id] = !aberto;
      desenharContas();
      var de = document.querySelector('#contasLista .conta-grupo[data-grupo="' + c.id.replace(/["\\]/g, "") + '"]');
      var bt = de && de.nextElementSibling && de.nextElementSibling.querySelector("button");
      if (bt) bt.focus();
    });
    acoes.appendChild(b);
    caixa.appendChild(acoes);
  }
  function desenharLinhaConta(caixa, x) {
    var c = x.conta, s = x.s, chave = x.chave;
    var compras = c.tipo === "compras";
    var mes = MESES[x.m.mes];
    var linha = el("div", "conta " + s.tipo + (s.parte ? " parte" : "") + (x.anterior ? " anterior" : ""));
    linha.setAttribute("data-conta", c.id);
    linha.setAttribute("data-mes", chave);
    var marca = el("button", "conta-marca", s.tipo === "paga" ? "✔" : "");
    marca.type = "button";
    // A-08: o nome da conta e o mês em cada botão (eram 3 "Marcar como paga" iguais)
    var falado = "Já paguei " + c.nome + " de " + mes;
    marca.setAttribute("aria-label", s.tipo === "paga" ? "Desmarcar " + c.nome + " de " + mes : falado);
    var meio = el("button", "conta-meio");
    meio.type = "button";
    var nome = el("span", "conta-nome");
    nome.appendChild(el("span", "conta-emoji", c.emoji)).setAttribute("aria-hidden", "true");
    nome.appendChild(document.createTextNode(c.nome + (x.anterior ? " de " + mes : "")));
    meio.appendChild(nome);
    // X-10: o mesmo nome em todas: "Falta pagar: R$ X" (cartão, Jorjão, pagou uma parte e conta do mês atrasada)
    if ((compras && s.tipo !== "paga" && s.tipo !== "nada") || (!compras && x.anterior && s.falta)) {
      // X-07: pagou o mês e comprou de novo: "Falta R$ 30,00 da compra nova"
      var deve = el("span", "conta-deve", s.compraNova ? "Falta " : "Falta pagar: ");
      deve.appendChild(el("span", "sem-quebra", formatarReais(s.falta)));
      if (s.compraNova) deve.appendChild(document.createTextNode(" da compra nova"));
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
      if (s.fora) return; // X-08: mês antes de a conta existir: nada a pagar
      if (s.tipo === "paga") desmarcarConta(c, chave);
      else if (compras) pagarCompras(c, chave);
      else pagarConta(c, chave);
    };
    marca.addEventListener("click", acao);
    meio.addEventListener("click", acao);
    editar.addEventListener("click", function () { editarConta(c); });
    linha.appendChild(marca); linha.appendChild(meio); linha.appendChild(editar);
    caixa.appendChild(linha);
    var bAcoes = el("div", "conta-acoes");
    if (s.fora) {
      // X-08: conta cadastrada depois: sem "Já paguei" do mês em que ela nem existia (nem o quadradinho)
      marca.setAttribute("aria-hidden", "true"); marca.tabIndex = -1; marca.disabled = true;
      meio.disabled = true;
      linha.classList.add("fora");
    } else if (s.tipo !== "paga") {
      // W-03/W-10: o mesmo "✔ Já paguei" na conta fixa e no cartão, sempre com o mês;
      // U-08: sem nada anotado para o mês, o botão é discreto (pode ter chegado conta de compra não anotada)
      var nada = compras && s.tipo === "nada";
      var bPaguei = el("button", nada ? "conta-ver conta-chegou" : "conta-paguei",
        s.parte ? "✔ Paguei o resto de\u00a0" + mes : nada ? "Chegou conta? Anotar pagamento" : "✔ Já paguei o\u00a0de\u00a0" + mes); // quebra antes do "o de"
      bPaguei.type = "button";
      if (!nada) {
        bPaguei.setAttribute("aria-label", s.parte ? "Paguei o resto de " + c.nome + " de " + mes : falado);
        // o quadradinho faz o mesmo que este botão: fica fora do leitor e do Tab (não lê "Já paguei" duas vezes)
        marca.setAttribute("aria-hidden", "true"); marca.tabIndex = -1;
      }
      bPaguei.addEventListener("click", acao);
      bAcoes.appendChild(bPaguei);
    }
    if (s.parte) {
      var bTirar = el("button", "conta-ver conta-desmarcar", "↩ Desmarcar");
      bTirar.type = "button";
      bTirar.setAttribute("aria-label", "Desmarcar o que já pagou de " + c.nome + " de " + mes);
      bTirar.addEventListener("click", function () { desmarcarConta(c, chave); });
      bAcoes.appendChild(bTirar);
    }
    if (compras && x.compras.length) {
      var bVer = el("button", "conta-ver", "🛍️ Ver compras (" + x.compras.length + ")");
      bVer.type = "button";
      bVer.addEventListener("click", function () { verCompras(c, chave); });
      bAcoes.appendChild(bVer);
    }
    if (bAcoes.childNodes.length) caixa.appendChild(bAcoes);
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

  /* X-12: o mês sem o ano até 11 meses para trás (e o mês que vem), como no botão "✔ Já paguei o de dezembro" */
  function mesCurto(chave) {
    var a = mesAtual(), p = chave.split("-");
    var dif = (+p[0] - a.ano) * 12 + (+p[1] - 1 - a.mes);
    return dif >= -11 && dif <= 1 ? MESES[+p[1] - 1] : nomeMesChave(chave);
  }
  /* W-03/W-10: nome da conta com o mês ("Jorjão de dezembro"), nos títulos, avisos e perguntas (sem do/da) */
  function contaDoMes(c, chave) { return c.nome + " de " + mesCurto(chave); }
  function pagarConta(c, chave) {
    // sem valor fixo (luz, água que mudam todo mês): sugere o que pagou da última vez
    var ultimo = !c.valor && ultimoPagamento(c, chave);
    var info = ultimo ? "Da última vez (" + mesCurto(ultimo.mesConta) + ") você pagou " + formatarReais(ultimo.valor) + "." : "";
    // W-01: conta fixa não reparte o valor entre meses (cada mês tem o seu valor): só lembra o mês que ficou para trás
    var atrasadas = chave === hoje().slice(0, 7) ? contasEsquecidas().filter(function (x) { return x.conta.id === c.id; }) : [];
    if (atrasadas.length) info = (info ? info + " " : "") + contaDoMes(c, atrasadas[0].chave) + " também está sem pagar: marque na linha dela.";
    pedirValor(contaDoMes(c, chave) + ": quanto você pagou?", c.valor || (ultimo ? ultimo.valor : 0), "✔ Já paguei", function (valor) {
      var g = { id: novoId(), valor: valor, cat: "conta:" + c.id, data: hoje(), criado: Date.now(), contaId: c.id, mesConta: chave, nomeConta: c.nome, emojiConta: c.emoji };
      var antes = totalDoMes(g.data.slice(0, 7));
      D.gastos.push(g); salvarGastos();
      vibrar([20, 40, 20]);
      atualizarTudo();
      avisar("✔ Pagamento anotado: " + contaDoMes(c, chave) + ", " + U.reaisJuntos(valor) + avisoDeLimite(antes, antes + valor, g.data.slice(0, 7)), function () {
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
    // W-01: o que ficou sem pagar de antes aparece aqui (pagou dois meses juntos? digite o total)
    var antes = C.faturasAtrasadas(D, c, chave);
    if (antes.length) info += " " + antes.map(function (x) { return contaDoMes(c, x.chave) + " (" + formatarReais(x.falta) + ")"; }).join(" e ") +
      (antes.length > 1 ? " também estão sem pagar." : " também está sem pagar.");
    pedirValor(contaDoMes(c, chave) + ": quanto você pagou?", s.falta, "✔ Já paguei", function (valor) {
      var r = C.repartirPagamento(D, c, chave, valor);
      if (!r.antes) return gravarPagamento(c, chave, valor, [{ chave: chave, valor: valor }]);
      // W-01: passou do que falta e tem mês sem pagar: confirma em palavras antes de gravar
      var j = abrirJanela("Pagou mais de um mês?");
      j.corpo.appendChild(el("p", "janela-pergunta", "Você pagou " + U.reaisJuntos(valor) + ". " + C.descreverPartes(c.nome, r.partes)));
      if (r.sobra) j.corpo.appendChild(el("p", "janela-explica", "Os " + U.reaisJuntos(r.sobra) + " que passam disso entram nos gastos, como compra que não estava anotada."));
      var n = r.partes.length, ultimaParte = r.partes[n - 1].chave;
      j.botao(n === 1 ? "✔ Sim, paguei o de " + mesCurto(ultimaParte) : n === 2 ? "✔ Sim, paguei os dois" : "✔ Sim, paguei os " + n, "botao-principal", function () {
        j.fechar(); gravarPagamento(c, chave, valor, r.partes);
      });
      j.botao("Não, foi só o de " + mesCurto(chave), "botao-secundario", function () {
        j.fechar(); gravarPagamento(c, chave, valor, [{ chave: chave, valor: valor }]);
      });
      j.botao("Cancelar", "botao-secundario", j.fechar);
    }, null, { info: info });
  }
  /* Grava um pagamento em cada fatura de "partes" (W-01: dois meses juntos são dois pagamentos), com Desfazer */
  function gravarPagamento(c, chave, valor, partes) {
    var data = hoje();
    var novos = partes.map(function (x) { return { id: novoId(), contaId: c.id, mesConta: x.chave, valor: x.valor, data: data }; });
    var ids = novos.map(function (p) { return p.id; });
    var chaveHoje = data.slice(0, 7);
    var antes = totalDoMes(chaveHoje), tudoAntes = somaDeTudo();
    D.pagamentos = D.pagamentos.concat(novos); salvarPagamentos();
    var entrou = somaDeTudo() - tudoAntes;
    vibrar([20, 40, 20]);
    atualizarTudo();
    var nomes = partes.map(function (x) { return mesCurto(x.chave); });
    var texto = "✔ Pagamento anotado: " + c.nome + " de " + (nomes.length > 1 ? nomes.slice(0, -1).join(", ") + " e de " + nomes[nomes.length - 1] : nomes[0]) + ", " + U.reaisJuntos(valor);
    partes.forEach(function (x) {
      var p = x.chave.split("-"), depois = situacaoConta(c, { ano: +p[0], mes: +p[1] - 1 });
      if (depois.tipo !== "paga" && depois.falta) texto += "\n" + (partes.length > 1 ? "De " + mesCurto(x.chave) + " ainda falta " : "Ainda falta ") + formatarReais(depois.falta) + ".";
    });
    if (entrou > 0) {
      var depoisAqui = situacaoConta(c, { ano: +chave.slice(0, 4), mes: +chave.slice(5) - 1 });
      texto += depoisAqui.devido ? "\n" + formatarReais(entrou) + " que não estavam anotados entraram nos gastos." : "\nO valor entrou nos gastos do mês.";
      texto += avisoDeLimite(antes, totalDoMes(chaveHoje), chaveHoje);
    }
    avisar(texto, function () {
      D.pagamentos = D.pagamentos.filter(function (x) { return ids.indexOf(x.id) < 0; });
      salvarPagamentos(); salvarGastos(); atualizarTudo(); avisar("Pronto, desmarquei.");
    });
  }
  function desmarcarConta(c, chave) {
    var pags = pagamentosDaFatura(c, chave);
    if (pags.length) {
      var ids = pags.map(function (p) { return p.id; });
      var acertos = D.gastos.filter(function (g) { return g.acerto && ids.indexOf(g.pagamentoId) >= 0; });
      var total = somar(pags), valorAcerto = somar(acertos);
      confirmar("Desmarcar o pagamento de " + contaDoMes(c, chave) + " (" + formatarReais(total) + ")?" +
        (valorAcerto ? " Os " + formatarReais(valorAcerto) + " que não estavam anotados saem dos gastos." : ""), "Sim, desmarcar", function () {
        D.pagamentos = D.pagamentos.filter(function (x) { return ids.indexOf(x.id) < 0; });
        salvarPagamentos(); salvarGastos(); atualizarTudo();
        avisar("Pagamento de " + contaDoMes(c, chave) + " desmarcado.", function () {
          D.pagamentos = D.pagamentos.concat(pags);
          salvarPagamentos(); salvarGastos(); atualizarTudo();
        });
      });
      return;
    }
    var pago = pagamentoAntigo(c, chave);
    if (!pago) return;
    confirmar("Desmarcar o pagamento de " + contaDoMes(c, chave) + " (" + formatarReais(pago.valor) + ")? Os " + formatarReais(pago.valor) +
      " saem dos gastos de " + nomeMesChave(pago.data.slice(0, 7)) + ".", "Sim, desmarcar", function () {
      D.gastos = D.gastos.filter(function (x) { return x.id !== pago.id; });
      salvarGastos(); atualizarTudo();
      avisar("Pagamento de " + contaDoMes(c, chave) + " desmarcado.", function () { D.gastos.push(pago); salvarGastos(); atualizarTudo(); });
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
    var j = abrirJanela(nova ? "Nova conta" : "Mudar a conta");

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
  /* X-06: quantas atrasadas e quantas vencem logo; a faixa, o número vermelho e o resumo de Contas usam estes números */
  function contarPreocupantes(p) {
    var atr = p.filter(function (x) { return x.s.tipo === "atrasada"; }).length;
    return { atrasadas: atr, logo: p.length - atr };
  }
  // "5 atrasadas", "1 atrasada e 2 vencem logo", "2 vencem logo" (comConta: "5 contas atrasadas", "1 conta atrasada e …")
  function frasePreocupantes(q, comConta) {
    var partes = [];
    if (q.atrasadas) partes.push((comConta ? q.atrasadas + (q.atrasadas === 1 ? " conta " : " contas ") : q.atrasadas + " ") + (q.atrasadas === 1 ? "atrasada" : "atrasadas"));
    if (q.logo) partes.push((comConta && !q.atrasadas ? q.logo + (q.logo === 1 ? " conta " : " contas ") : q.logo + " ") + (q.logo === 1 ? "vence logo" : "vencem logo"));
    return partes.join(" e ");
  }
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
    // X-13: "Cartão de crédito vence hoje", "Internet venceu há 7 dias" (sem "Conta de"); o prazo é o último pedaço
    // do texto da conta (sem o "Já pagou R$ X ·" da frente)
    var texto = p.length === 1
      ? (p[0].anterior
        ? "🧾 " + p[0].conta.nome + " de " + mesCurto(p[0].chave) + ": falta pagar" + (p[0].s.falta ? " " + formatarReais(p[0].s.falta) : "")
        : "🧾 " + p[0].conta.nome + " " + p[0].s.texto.split(" · ").pop().toLowerCase().replace(/ \(dia \d+\)/, ""))
      : "🧾 " + frasePreocupantes(contarPreocupantes(p), true);
    // W-11: a seta fica fixa à direita, fora do texto (não sobra sozinha numa 2ª linha)
    faixa.textContent = "";
    faixa.appendChild(el("span", "faixa-texto", texto));
    faixa.appendChild(el("span", "faixa-seta", " ›")).setAttribute("aria-hidden", "true");
  }
  $("faixaContas").addEventListener("click", function () {
    var p = contasPreocupantes();
    irParaAba("contas");
    if (p.length && p.every(function (x) { return x.mesQueVem; })) { mesContas = somarMes(mesAtual(), 1); desenharContas(); }
    // W-03: uma conta só: a tela mostra e destaca a linha dela
    if (p.length === 1) {
      var chave = p[0].anterior ? p[0].chave : chaveMes(mesContas.ano, mesContas.mes);
      var linha = document.querySelector('#contasLista .conta[data-conta="' + p[0].conta.id.replace(/["\\]/g, "") + '"][data-mes="' + chave + '"]');
      if (linha) {
        if (linha.scrollIntoView) linha.scrollIntoView({ block: "center" });
        linha.classList.add("destaque");
        setTimeout(function () { linha.classList.remove("destaque"); }, 2500);
      }
    }
  });

  MG.telaContas = {
    desenharContas: desenharContas, desmarcarConta: desmarcarConta, atualizarAvisosContas: atualizarAvisosContas,
    abrir: function () { mesContas = mesAtual(); ordemContas = null; devoAberto = false; desenharContas(); }
  };
})(window.MG = window.MG || {});
