/* Meus Gastos — regras de dinheiro: fatura, pagamentos, acerto, situação das contas e totais do mês.
   Funções sem estado: recebem os dados e devolvem o resultado. Não leem nem gravam no celular e não
   mexem na tela (quem chama grava e desenha). "dados" é { gastos, contas, pagamentos, ajustes }: no app,
   MG.dados; nos testes, um objeto qualquer. "hoje" (AAAA-MM-DD) é opcional: sem ele vale o dia de hoje.
   Testes diretos: tests/contas-puras.test.cjs. Cenários completos: tests/cenarios-dinheiro.test.cjs. */
(function (MG) {
  "use strict";
  var U = MG.util;
  var MESES = U.MESES, formatarReais = U.formatarReais, chaveMes = U.chaveMes, somarMes = U.somarMes,
    diasNoMes = U.diasNoMes, somarMesChave = U.somarMesChave, ehMes = U.ehMes, semAcento = U.semAcento;

  var DIAS_ANTES = 7; // compra até 7 dias antes do vencimento entra na conta desse mês; depois, na do mês seguinte
  /* T-26: parcela de pelo menos R$ 5,00 (como nas lojas); abaixo de R$ 10,00 não tem como parcelar */
  var PARCELA_MINIMA = 500;

  function hojeOu(hoje) { return hoje || U.hoje(); }
  function mesDe(hoje) { return { ano: +hoje.slice(0, 4), mes: +hoje.slice(5, 7) - 1 }; }
  function somar(lista) { return lista.reduce(function (s, x) { return s + x.valor; }, 0); }
  function porData(a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }

  /* ---------------- Contas ---------------- */
  /* Conta "fixa" (luz, água: pagar vira gasto) ou de "compras" (cartão, crediário:
     as compras já são gastos; pagar só dá baixa). Contas antigas: pelo nome ou desenho. */
  function tipoPeloNome(c) {
    var n = semAcento(c.nome);
    if (/cartao|jorjao/.test(n) || c.emoji === "💳" || c.emoji === "👕") return "compras";
    // R-17: carnê, crediário e loja também são de compras (como sugere o config), mas só sem valor fixo:
    // com valor de costume ela usava como conta do mês (e o aviso de vencimento continua)
    return /\bcarne\b|crediario|\bloja/.test(n) && !(+c.valor > 0) ? "compras" : "fixa";
  }
  function tipoDeConta(c) { return c.tipo === "compras" || c.tipo === "fixa" ? c.tipo : tipoPeloNome(c); }
  /* Contas iniciais têm id fixo ("cartao", "jorjao"): assim a cópia de segurança
     num celular novo casa com elas em vez de duplicar (R-06) */
  function idFixo(c) {
    if (c && U.ehIdSimples(c.id)) return c.id;
    var n = semAcento(c && c.nome);
    return /^cartao de credito$/.test(n) ? "cartao" : /^jorjao$/.test(n) ? "jorjao" : "";
  }
  function contaPorId(contas, id) { for (var i = 0; i < contas.length; i++) if (contas[i].id === id) return contas[i]; return null; }
  function contasDeCompras(contas) { return contas.filter(function (c) { return c.tipo === "compras"; }); }

  /* ---------------- Fatura (mês em que a compra vai ser paga) ---------------- */
  /* A fatura é a primeira cujo vencimento cai pelo menos 7 dias depois da compra
     (dia 5: compra até 28/11 vence 05/12; de 29/11 em diante, 05/01). Sem dia certo: o mês da compra. */
  function faturaDe(data, conta) {
    var chave = data.slice(0, 7);
    if (!conta || !conta.dia) return chave;
    for (var k = 0; k < 3; k++) {
      var f = somarMesChave(chave, k), p = f.split("-");
      var venc = f + "-" + String(Math.min(conta.dia, diasNoMes({ ano: +p[0], mes: +p[1] - 1 }))).padStart(2, "0");
      if (U.diasEntre(data, venc) >= DIAS_ANTES) return f;
    }
    return somarMesChave(chave, 3);
  }
  function faturaDoGasto(g) { return ehMes(g.fatura) ? g.fatura : g.data.slice(0, 7); }
  /* Compras antigas (sem fatura): a fatura é calculada pela regra. Mas o app antigo pagava pelo
     mês da compra: se esse mês tem pagamento que as compras de lá ainda não cobrem, a compra fica
     nele (das mais antigas para as mais novas, até cobrir). Põe o campo fatura nas compras de
     "lista" que não têm; "todos" são os gastos já guardados. Devolve true se mudou alguma. */
  function darFaturas(lista, todos, dados) {
    var sem = lista.filter(function (g) { return g.forma && !g.acerto && !ehMes(g.fatura); });
    if (!sem.length) return false;
    var coberto = Object.create(null), pago = Object.create(null);
    dados.pagamentos.forEach(function (p) { var k = p.contaId + "|" + p.mesConta; pago[k] = (pago[k] || 0) + p.valor; });
    todos.forEach(function (g) { if (g.contaId && g.mesConta) pago[g.contaId + "|" + g.mesConta] = Infinity; });
    sem.forEach(function (g) {
      var c = contaPorId(dados.contas, g.forma);
      g.fatura = c && c.tipo === "compras" ? faturaDe(g.data, c) : g.data.slice(0, 7);
    });
    // o que já está em cada fatura (com as faturas novas)
    var vistos = todos.concat(lista === todos ? [] : lista);
    vistos.forEach(function (g) {
      if (!g.forma || g.acerto || !ehMes(g.fatura)) return;
      var k = g.forma + "|" + g.fatura; coberto[k] = (coberto[k] || 0) + g.valor;
    });
    sem.slice().sort(porData).forEach(function (g) {
      var velho = g.forma + "|" + g.data.slice(0, 7), novo = g.forma + "|" + g.fatura;
      if (velho === novo || !pago[velho] || (coberto[velho] || 0) >= pago[velho]) return;
      g.fatura = g.data.slice(0, 7);
      coberto[novo] -= g.valor; coberto[velho] = (coberto[velho] || 0) + g.valor;
    });
    return true;
  }

  /* ---------------- Índice (desempenho, ver docs/ROBUSTEZ.md) ----------------
     Com anos de uso (15 mil gastos) cada consulta abaixo passava pela lista inteira várias vezes por conta
     e por mês. As consultas grandes (situacaoConta, contasEsquecidas, contasPreocupantes, quantoAindaDevo,
     resumoDoMes, e quem chama comIndice) montam um índice uma vez e as de dentro usam ele. O índice só
     existe durante a chamada (é tirado no fim, mesmo com erro): as funções continuam sem estado, o
     resultado é o mesmo com ou sem índice. Nada pode mudar os dados enquanto ele existe. */
  var ixAtual = null;
  function montarIndice(dados) {
    var ix = { dados: dados, gastos: dados.gastos, pagamentos: dados.pagamentos,
      compras: Object.create(null), antigos: Object.create(null), pags: Object.create(null), faturas: Object.create(null) };
    var gastos = dados.gastos, pagamentos = dados.pagamentos, i, g, k;
    for (i = 0; i < gastos.length; i++) {
      g = gastos[i];
      if (g.contaId && g.mesConta) { k = g.contaId + "|" + g.mesConta; if (!ix.antigos[k]) ix.antigos[k] = g; }
      if (g.forma && !g.acerto) {
        var f = faturaDoGasto(g);
        k = g.forma + "|" + f;
        (ix.compras[k] || (ix.compras[k] = [])).push(g);
        (ix.faturas[g.forma] || (ix.faturas[g.forma] = Object.create(null)))[f] = true;
      }
    }
    for (i = 0; i < pagamentos.length; i++) {
      k = pagamentos[i].contaId + "|" + pagamentos[i].mesConta;
      (ix.pags[k] || (ix.pags[k] = [])).push(pagamentos[i]);
    }
    return ix;
  }
  function indice(dados) {
    var ix = ixAtual;
    return ix && ix.dados === dados && ix.gastos === dados.gastos && ix.pagamentos === dados.pagamentos ? ix : null;
  }
  /* Roda fn() com o índice dos dados (para várias consultas seguidas, como desenhar a tela de Contas) */
  function comIndice(dados, fn) {
    if (indice(dados)) return fn();
    var antes = ixAtual;
    ixAtual = montarIndice(dados);
    try { return fn(); } finally { ixAtual = antes; }
  }

  /* ---------------- Pagamentos e acerto ---------------- */
  function pagamentosDaFatura(dados, contaId, chave) {
    var ix = indice(dados);
    if (ix) return (ix.pags[contaId + "|" + chave] || []).slice();
    return dados.pagamentos.filter(function (p) { return p.contaId === contaId && p.mesConta === chave; });
  }
  // pagamento do jeito antigo (gasto com contaId e mesConta) continua valendo
  function pagamentoAntigo(dados, contaId, chave) {
    var ix = indice(dados);
    if (ix) return ix.antigos[contaId + "|" + chave] || null;
    var gastos = dados.gastos;
    for (var j = 0; j < gastos.length; j++) if (gastos[j].contaId === contaId && gastos[j].mesConta === chave) return gastos[j];
    return null;
  }
  function jaTemPagamento(dados, contaId, chave) {
    return pagamentosDaFatura(dados, contaId, chave).length > 0 || !!pagamentoAntigo(dados, contaId, chave);
  }
  /* Último pagamento de uma conta fixa antes deste mês (para sugerir quando não tem valor fixo) */
  function ultimoPagamento(gastos, contaId, chave) {
    var achado = null;
    gastos.forEach(function (g) {
      if (g.contaId === contaId && ehMes(g.mesConta) && g.mesConta < chave && (!achado || g.mesConta > achado.mesConta)) achado = g;
    });
    return achado;
  }
  /* Acerto de cada fatura paga = o que ela pagou − as compras anotadas nela (nunca menos de 0).
     Fica guardado como um gasto (data do pagamento), mas é refeito a cada mudança:
     anotar a compra esquecida diminui o acerto, apagar uma compra aumenta.
     Devolve { gastos, mudou }: "gastos" é a lista nova (a mesma que veio se nada mudou). O acerto
     que já existe tem o valor corrigido no próprio objeto. nomes: nome e desenho de contas apagadas.
     op.novoId e op.agora: para os testes (padrão: U.novoId e Date.now()). */
  function recalcularAcertos(dados, nomes, op) {
    op = op || {};
    var gastos = dados.gastos;
    var faturas = Object.create(null), porId = Object.create(null), mudou = false, tirar = [], novos = [];
    dados.pagamentos.forEach(function (p) {
      porId[p.id] = p;
      var k = p.contaId + "|" + p.mesConta;
      var f = faturas[k] || (faturas[k] = { contaId: p.contaId, pags: [], pago: 0, compras: 0, acertos: [] });
      f.pags.push(p); f.pago += p.valor;
    });
    gastos.forEach(function (g) {
      if (g.acerto) {
        // acerto sem o seu pagamento (desmarcado) sai junto
        var p = porId[g.pagamentoId];
        if (p) faturas[p.contaId + "|" + p.mesConta].acertos.push(g); else tirar.push(g);
      } else if (g.forma) {
        var f = faturas[g.forma + "|" + faturaDoGasto(g)];
        if (f) f.compras += g.valor;
      }
    });
    Object.keys(faturas).forEach(function (k) {
      var f = faturas[k], quer = Math.max(0, f.pago - f.compras);
      if (!quer) { tirar = tirar.concat(f.acertos); return; }
      if (f.acertos.length) {
        if (f.acertos[0].valor !== quer) { f.acertos[0].valor = quer; mudou = true; }
        tirar = tirar.concat(f.acertos.slice(1));
        return;
      }
      var ultimo = f.pags.slice().sort(porData).pop();
      var c = contaPorId(dados.contas, f.contaId) || (nomes && nomes[f.contaId]) || {};
      var g = { id: (op.novoId || U.novoId)(), valor: quer, cat: "conta:" + f.contaId, data: ultimo.data, criado: op.agora != null ? op.agora : Date.now(), acerto: true, pagamentoId: ultimo.id };
      if (c.nome) g.nomeConta = c.nome;
      if (c.emoji) g.emojiConta = c.emoji;
      novos.push(g); mudou = true;
    });
    var lista = novos.length ? gastos.concat(novos) : gastos;
    if (tirar.length) { lista = lista.filter(function (g) { return tirar.indexOf(g) < 0; }); mudou = true; }
    return { gastos: lista, mudou: mudou };
  }

  /* ---------------- Compras no cartão ou crediário ---------------- */
  function comprasDaConta(dados, contaId, chave) {
    var ix = indice(dados);
    if (ix) return (ix.compras[contaId + "|" + chave] || []).slice();
    return dados.gastos.filter(function (g) { return g.forma === contaId && !g.acerto && faturaDoGasto(g) === chave; });
  }
  function devidoNoMes(dados, contaId, chave) { return somar(comprasDaConta(dados, contaId, chave)); }
  /* Um gasto; ou, parcelado, uma parcela por mês a partir do mês da compra
     (mesmo dia, ou o último dia do mês). A diferença dos centavos fica na 1ª parcela.
     No cartão ou crediário (conta) cada um guarda a fatura: a 1ª pela regra (ou op.fatura, de faturaParaCompra),
     as seguintes nos meses depois. op.novoId e op.agora: para os testes. */
  function criarGastos(valor, catId, data, conta, vezes, op) {
    op = op || {};
    var novoId = op.novoId || U.novoId;
    var agora = op.agora != null ? op.agora : Date.now();
    var forma = conta ? conta.id : "";
    var fatura = forma ? (ehMes(op.fatura) ? op.fatura : faturaDe(data, conta)) : "";
    if (!forma || vezes <= 1) {
      var g = { id: novoId(), valor: valor, cat: catId, data: data, criado: agora };
      if (forma) { g.forma = forma; g.fatura = fatura; }
      return [g];
    }
    var grupo = novoId();
    var base = Math.floor(valor / vezes);
    var resto = valor - base * vezes;
    var lista = [];
    for (var k = 0; k < vezes; k++) {
      lista.push({ id: novoId(), valor: base + (k === 0 ? resto : 0), cat: catId, data: U.somarMesesData(data, k), criado: agora,
        forma: forma, fatura: somarMesChave(fatura, k), grupo: grupo, parcela: k + 1, parcelas: vezes });
    }
    return lista;
  }
  /* Em quantas vezes dá para parcelar (cada parcela de pelo menos R$ 5,00, no máximo 12) */
  function vezesPossiveis(valor) {
    var n = 1;
    while (n < 12 && Math.floor(valor / (n + 1)) >= PARCELA_MINIMA) n++;
    return n;
  }

  /* X-07: a fatura de uma compra nova. No crediário sem dia certo (Jorjão) a fatura é o mês da compra; mas se esse
     mês já foi pago inteiro e a compra é de depois do pagamento, ela vai para o mês seguinte (na loja, a 1ª parcela
     de uma compra feita depois de pagar o mês se paga no mês que vem). Compra de antes do pagamento (esquecida, anotada
     depois) fica no mês dela: diminui o "não anotado" (R-03). Com dia certo, vale a regra dos 7 dias (faturaDe). */
  function faturaParaCompra(dados, data, conta) {
    var f = faturaDe(data, conta);
    if (!conta || conta.tipo !== "compras" || conta.dia) return f;
    return comIndice(dados, function () {
      for (var k = 0; k < 12; k++) {
        var pags = pagamentosDaFatura(dados, conta.id, f), antigo = pagamentoAntigo(dados, conta.id, f);
        var ultimaData = pags.reduce(function (m, p) { return p.data > m ? p.data : m; }, antigo ? antigo.data : "");
        if (!ultimaData || data <= ultimaData) return f;
        var p = f.split("-");
        if (situacaoConta(dados, conta, { ano: +p[0], mes: +p[1] - 1 }, data).tipo !== "paga") return f;
        f = somarMesChave(f, 1);
      }
      return f;
    });
  }

  /* ---------------- Situação das contas ---------------- */
  function minuscula(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  // dia (local) em que o gasto foi anotado; gasto sem "criado" de verdade (antigo) conta como anotado no dia dele
  function dataDoCriado(g) {
    if (!(+g.criado > 1e11)) return g.data;
    var d = new Date(+g.criado);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function quandoPagou(data, hoje) { return data === hojeOu(hoje) ? "hoje" : "dia " + (+data.slice(8)) + "/" + data.slice(5, 7); }
  /* Prazo pelo dia de vencimento: atrasada, logo (até 3 dias) ou aberta */
  function prazoConta(conta, m, hoje) {
    if (!conta.dia) return { tipo: "aberta", texto: "Sem dia certo" };
    var dia = Math.min(conta.dia, diasNoMes(m));
    var h = hojeOu(hoje).split("-");
    var agora = new Date(+h[0], +h[1] - 1, +h[2]);
    var dif = Math.round((new Date(m.ano, m.mes, dia) - agora) / 86400000);
    if (dif < 0) return { tipo: "atrasada", texto: "Venceu " + (dif === -1 ? "ontem" : "há " + (-dif) + " dias") + " (dia " + dia + ")", dif: dif };
    if (dif === 0) return { tipo: "logo", texto: "Vence hoje", dif: dif };
    if (dif <= 3) return { tipo: "logo", texto: dif === 1 ? "Vence amanhã" : "Vence em " + dif + " dias", dif: dif };
    return { tipo: "aberta", texto: "Vence dia " + dia, dif: dif };
  }
  /* Situação da conta num mês. Em todas: tipo (atrasada, logo, aberta, paga, nada), texto e falta
     (quanto ainda falta pagar; 0 se não sabe). Nas de compras também devido, pago e pags. */
  function situacaoConta(dados, conta, m, hoje) {
    return comIndice(dados, function () {
      var chave = chaveMes(m.ano, m.mes);
      var antigo = pagamentoAntigo(dados, conta.id, chave);
      var pags = pagamentosDaFatura(dados, conta.id, chave);
      var pago = somar(pags);
      var ultimo = pags.slice().sort(porData).pop();
      if (conta.tipo === "compras") {
        var devido = devidoNoMes(dados, conta.id, chave);
        var base = { devido: devido, pago: pago, pags: pags, falta: Math.max(0, devido - pago) };
        if (antigo) return Object.assign(base, { tipo: "paga", texto: "✔ Paga " + quandoPagou(antigo.data, hoje), valorPago: antigo.valor, falta: 0, antigo: antigo });
        if (pago > 0 && pago >= devido) return Object.assign(base, { tipo: "paga", texto: "✔ Paga " + quandoPagou(ultimo.data, hoje), valorPago: pago });
        // R-02/T-05: sem compra anotada e sem pagamento não tem nada atrasado; X-08: antes de existir, nem "Chegou conta?"
        if (!pago && !devido) return Object.assign(base, conta.criada && chave < conta.criada.slice(0, 7)
          ? { tipo: "nada", texto: "Ainda não estava cadastrada", fora: true } : { tipo: "nada", texto: "Nada pra pagar este mês" });
        var prazo = prazoConta(conta, m, hoje);
        // X-07: o que falta é só de compra anotada depois do último pagamento (pagou o mês e comprou de novo)
        var nova = 0;
        if (pago && ultimo) comprasDaConta(dados, conta.id, chave).forEach(function (g) { if (dataDoCriado(g) > ultimo.data) nova += g.valor; });
        var compraNova = pago > 0 && nova > 0 && nova >= base.falta;
        // R-04/T-07: pagou só uma parte: continua aberta, com o que falta
        if (compraNova) prazo.texto = "Falta " + formatarReais(base.falta) + " da compra nova · " + minuscula(prazo.texto);
        else if (pago) prazo.texto = "Já pagou " + formatarReais(pago) + " · " + minuscula(prazo.texto);
        return Object.assign(base, prazo, { parte: pago > 0, compraNova: compraNova });
      }
      if (antigo || pags.length) {
        var p = antigo || ultimo;
        return { tipo: "paga", texto: "✔ Paga " + quandoPagou(p.data, hoje), valorPago: antigo ? antigo.valor : pago, antigo: antigo, pags: pags, falta: 0 };
      }
      var dia = Math.min(conta.dia, diasNoMes(m));
      // QA-05: conta cadastrada depois do vencimento daquele mês não fica "atrasada" (e não entra no que falta)
      if (conta.dia && conta.criada && chave + "-" + String(dia).padStart(2, "0") < conta.criada) {
        if (chave < conta.criada.slice(0, 7)) return { tipo: "aberta", texto: "Ainda não estava cadastrada", fora: true, falta: 0 };
        var prox = somarMes(m, 1);
        return { tipo: "aberta", texto: "Primeiro vencimento: " + Math.min(conta.dia, diasNoMes(prox)) + " de " + MESES[prox.mes], fora: true, falta: 0 };
      }
      return Object.assign(prazoConta(conta, m, hoje), { falta: conta.valor || 0 });
    });
  }
  /* T-04/X-02: contas de meses passados que ficaram sem pagar, da mais antiga para a mais nova.
     Cartão e crediário: toda fatura com falta aparece até ser paga (dívida não some sozinha, X-02).
     Conta fixa com valor de costume: desde que foi cadastrada (ou de quando ela começou a usar o app), até 24 meses.
     Conta fixa sem valor (só lembrete, não soma nada): os 3 meses de antes, como sempre (T-04). */
  var MESES_FIXA = 24, MESES_LEMBRETE = 3;
  function contasEsquecidas(dados, hoje) {
    return comIndice(dados, function () {
      hoje = hojeOu(hoje);
      var ix = indice(dados);
      if (ix.esquecidas && ix.esquecidasHoje === hoje) return ix.esquecidas.slice(); // várias consultas na mesma tela
      var m = mesDe(hoje), esteMes = chaveMes(m.ano, m.mes), res = [];
      var inicio = (dados.ajustes && dados.ajustes.inicio) || "";
      dados.contas.forEach(function (c, ordem) {
        var chaves = [];
        if (c.tipo === "compras") chaves = Object.keys(ix.faturas[c.id] || {}).filter(function (k) { return k < esteMes; }).sort();
        else for (var k = +c.valor > 0 ? MESES_FIXA : MESES_LEMBRETE; k >= 1; k--) { var x = somarMes(m, -k); chaves.push(chaveMes(x.ano, x.mes)); }
        chaves.forEach(function (chave) {
          var p = chave.split("-"), mk = { ano: +p[0], mes: +p[1] - 1 };
          // conta fixa: só a partir de quando a conta existe (ou de quando ela começou a usar o app)
          var venc = chave + "-" + String(Math.min(c.dia || 31, diasNoMes(mk))).padStart(2, "0");
          if (c.tipo !== "compras" && venc < (c.criada || inicio)) return;
          var s = situacaoConta(dados, c, mk, hoje);
          var esquecida = c.tipo === "compras" ? s.tipo !== "paga" && s.falta > 0 : s.tipo === "atrasada";
          if (!esquecida) return;
          var quando = c.dia ? "venceu dia " + Math.min(c.dia, diasNoMes(mk)) + "/" + p[1] : "";
          var texto;
          // o valor que falta fica na linha de cima ("Falta pagar: R$ X", X-10); aqui só o que aconteceu
          if (s.compraNova) texto = "Falta " + formatarReais(s.falta) + " da compra nova" + (quando ? " · " + quando : "");
          else if (s.parte) texto = "Já pagou " + formatarReais(s.pago) + " · " + (quando || "falta o resto"); // X-04
          else texto = quando ? U.maiuscula(quando) : "Ainda não foi paga";
          s = Object.assign({}, s, { tipo: "atrasada", texto: texto });
          res.push({ conta: c, s: s, m: mk, chave: chave, anterior: true, ordem: ordem });
        });
      });
      res.sort(function (a, b) { return a.chave < b.chave ? -1 : a.chave > b.chave ? 1 : a.ordem - b.ordem; });
      ix.esquecidas = res; ix.esquecidasHoje = hoje;
      return res.slice();
    });
  }
  /* O que vira aviso (faixa no topo e número na aba): esquecidas, atrasadas e as que vencem logo */
  function contasPreocupantes(dados, hoje) {
    return comIndice(dados, function () {
      hoje = hojeOu(hoje);
      var m = mesDe(hoje), prox = somarMes(m, 1);
      return contasEsquecidas(dados, hoje).concat(dados.contas.map(function (c) {
        var s = situacaoConta(dados, c, m, hoje);
        if (s.tipo === "atrasada" || s.tipo === "logo") return { conta: c, s: s };
        // QA-11: conta que vence dia 1º (ou 2, 3) do mês que vem avisa no fim deste mês
        var s2 = situacaoConta(dados, c, prox, hoje);
        if (s2.tipo === "logo") return { conta: c, s: s2, mesQueVem: true };
        return null;
      }).filter(Boolean));
    });
  }
  /* T-08/U-01: tudo o que ela ainda deve. Cada conta de compras (cartão, crediário) com alguma fatura com
     falta: a deste mês (se não está paga), as dos próximos meses e as que ficaram para trás (todas, X-02);
     { conta, total, ultimo, primeiro } (mês da última e da primeira fatura com falta; W-09: primeiro antes deste
     mês = atrasado). Depois, cada conta fixa atrasada
     (deste mês, já vencida, ou das de antes: as mesmas de contasEsquecidas): { conta, total, atrasada: true, meses: [AAAA-MM...],
     semValor } (total soma o valor de costume; semValor quando algum mês não tem valor para somar).
     Lista vazia só quando não deve nada. */
  function quantoAindaDevo(dados, hoje) {
    return comIndice(dados, function () {
      hoje = hojeOu(hoje);
      var agora = mesDe(hoje);
      var res = [];
      contasDeCompras(dados.contas).forEach(function (c) {
        var todas = indice(dados).faturas[c.id] || {};
        var total = 0, ultimo = "", primeiro = "";
        // X-02: todas as faturas com falta, por mais antigas que sejam (antes: só até 3 meses atrás)
        Object.keys(todas).sort().forEach(function (k) {
          var p = k.split("-");
          var falta = situacaoConta(dados, c, { ano: +p[0], mes: +p[1] - 1 }, hoje).falta;
          if (falta > 0) { total += falta; ultimo = k; primeiro = primeiro || k; }
        });
        if (total > 0) res.push({ conta: c, total: total, ultimo: ultimo, primeiro: primeiro });
      });
      var fixas = [], porId = Object.create(null);
      function juntar(c, chave, s) {
        var x = porId[c.id];
        if (!x) { x = porId[c.id] = { conta: c, total: 0, atrasada: true, meses: [], semValor: false }; fixas.push(x); }
        x.meses.push(chave); x.total += s.falta || 0;
        if (!s.falta) x.semValor = true;
      }
      contasEsquecidas(dados, hoje).forEach(function (x) { if (x.conta.tipo !== "compras") juntar(x.conta, x.chave, x.s); });
      dados.contas.forEach(function (c) {
        if (c.tipo === "compras") return;
        var s = situacaoConta(dados, c, agora, hoje);
        if (s.tipo === "atrasada" && !s.fora) juntar(c, chaveMes(agora.ano, agora.mes), s);
      });
      return res.concat(fixas);
    });
  }
  /* W-01: faturas de uma conta de compras que ficaram sem pagar antes da fatura "chave" e antes deste mês
     (as do "Ficou sem pagar": todas, X-02), da mais antiga para a mais nova: [{ chave, falta }]. */
  function faturasAtrasadas(dados, conta, chave, hoje) {
    return comIndice(dados, function () {
      hoje = hojeOu(hoje);
      var agora = mesDe(hoje), esteMes = chaveMes(agora.ano, agora.mes);
      if (!conta || conta.tipo !== "compras") return [];
      var todas = indice(dados).faturas[conta.id] || {};
      return Object.keys(todas).filter(function (k) { return k < esteMes && k < chave; }).sort().map(function (k) {
        var p = k.split("-"), s = situacaoConta(dados, conta, { ano: +p[0], mes: +p[1] - 1 }, hoje);
        return { chave: k, falta: s.tipo === "paga" ? 0 : s.falta };
      }).filter(function (x) { return x.falta > 0; });
    });
  }
  /* W-01: pagou numa conta de compras mais do que falta na fatura "chave" e há fatura de antes sem pagar
     (pagou dois meses juntos no balcão): o que passou quita primeiro as de antes, da mais antiga para a mais nova;
     o que ainda sobrar fica nesta fatura (vira "não anotado", como sempre). Conta fixa não reparte: cada mês
     tem o seu valor (a luz muda todo mês) e o seu "✔ Já paguei o de <mês>" (docs/revisao/teste-usuaria-4.md).
     Devolve { partes: [{ chave, valor, falta }] (só valor > 0, da mais antiga para a mais nova), antes (quantas
     partes são de faturas de antes), sobra (o que passa de tudo: entra nos gastos como "não anotado") }. */
  function repartirPagamento(dados, conta, chave, valor, hoje) {
    return comIndice(dados, function () {
      hoje = hojeOu(hoje);
      var p = chave.split("-");
      var faltaAqui = situacaoConta(dados, conta, { ano: +p[0], mes: +p[1] - 1 }, hoje).falta || 0;
      var resto = valor - faltaAqui, partes = [];
      if (resto > 0) faturasAtrasadas(dados, conta, chave, hoje).forEach(function (x) {
        if (resto <= 0) return;
        var v = Math.min(resto, x.falta);
        partes.push({ chave: x.chave, valor: v, falta: x.falta });
        resto -= v;
      });
      var antes = partes.length, aqui = valor - somar(partes);
      if (aqui > 0) partes.push({ chave: chave, valor: aqui, falta: faltaAqui });
      return { partes: partes, antes: antes, sobra: Math.max(0, aqui - faltaAqui) };
    });
  }
  /* W-01: a frase da confirmação: "Isso paga Jorjão de janeiro (R$ 63,30) e Jorjão de fevereiro (R$ 63,30)." */
  function descreverPartes(nome, partes) {
    var itens = partes.map(function (x) {
      var mes = MESES[+x.chave.slice(5) - 1];
      var falta = x.falta > x.valor ? ", ainda falta " + formatarReais(x.falta - x.valor) : "";
      return nome + " de " + mes + " (" + formatarReais(x.valor) + falta + ")";
    });
    var juntos = itens.length > 1 ? itens.slice(0, -1).join(", ") + " e " + itens[itens.length - 1] : itens[0];
    return "Isso paga " + juntos + ".";
  }

  /* U-04: o resumo de cima de Contas num mês: quantas pagas de quantas, quanto já pagou e quanto falta
     (mais ou menos: conta fixa sem valor de costume não soma). No mês de hoje entra também o que
     "Ficou sem pagar" dos meses de antes: { pagas, contas, pago, falta, atrasadas, faltaAtrasadas, semValor }
     (semValor: alguma conta sem pagar não tem valor para somar, então o que falta é "mais ou menos"). */
  function resumoDoMes(dados, m, hoje) {
    return comIndice(dados, function () {
      hoje = hojeOu(hoje);
      var r = { pagas: 0, contas: 0, pago: 0, falta: 0, atrasadas: 0, faltaAtrasadas: 0, semValor: false };
      dados.contas.forEach(function (c) {
        var s = situacaoConta(dados, c, m, hoje);
        if (s.tipo === "paga") { r.pagas++; r.contas++; r.pago += s.valorPago || 0; return; }
        r.pago += s.pago || 0;
        if (s.tipo === "nada" || s.fora) return;
        r.contas++; r.falta += s.falta || 0;
        if (!s.falta) r.semValor = true; // W-15: conta fixa sem valor de costume: o total é "mais ou menos"
      });
      var agora = mesDe(hoje);
      if (m.ano === agora.ano && m.mes === agora.mes) {
        contasEsquecidas(dados, hoje).forEach(function (x) {
          r.contas++; r.atrasadas++;
          // X-05: o que pagou de um mês passado não entra no "Já pagou" deste mês
          r.falta += x.s.falta || 0; r.faltaAtrasadas += x.s.falta || 0;
          if (!x.s.falta) r.semValor = true;
        });
      }
      return r;
    });
  }

  /* V-06: o que ainda falta pagar de uma conta (a linha dela no "Quanto ainda devo"): { total, ultimo } ou null */
  function dividaDaConta(dados, contaId, hoje) {
    return quantoAindaDevo(dados, hoje).filter(function (x) { return x.conta.id === contaId; })[0] || null;
  }
  /* V-06: conta apagada com o mesmo nome (sem acento, sem diferença de maiúscula) e do mesmo tipo, que ainda tem
     compras ou pagamentos anotados: ao cadastrar de novo, a conta nova usa o id dela e tudo volta na hora.
     Devolve o id (o usado por último, se houver mais de um) ou "". */
  function contaApagadaComNome(dados, nome, tipo) {
    var alvo = semAcento(nome).trim(), achado = "", quando = "";
    if (!alvo) return "";
    var emUso = Object.create(null);
    dados.contas.forEach(function (c) { emUso[c.id] = true; });
    function olhar(id, nomeDela, data) {
      if (!id || emUso[id] || semAcento(nomeDela).trim() !== alvo) return;
      if (!achado || data > quando) { achado = id; quando = data; }
    }
    var nomeDe = Object.create(null); // pagamento não guarda o nome: vale o nome guardado nas compras da mesma conta
    dados.gastos.forEach(function (g) {
      if (g.acerto) return;
      if (tipo === "compras" && g.forma) { olhar(g.forma, g.nomeConta, g.data); if (g.nomeConta) nomeDe[g.forma] = g.nomeConta; }
      if (tipo !== "compras" && g.contaId) olhar(g.contaId, g.nomeConta, g.data);
    });
    if (tipo === "compras") dados.pagamentos.forEach(function (p) { olhar(p.contaId, nomeDe[p.contaId], p.data); });
    return achado;
  }

  /* V-13: conta fixa com valor de costume que veio o mesmo valor diferente no mês de antes e neste (chave):
     vale perguntar se passa a usar o valor novo */
  function valorNovoDaConta(gastos, conta, chave, valor) {
    if (!conta || !(conta.valor > 0) || valor === conta.valor) return false;
    var antes = ultimoPagamento(gastos, conta.id, chave);
    return !!antes && antes.mesConta === somarMesChave(chave, -1) && antes.valor === valor;
  }

  /* ---------------- Devolução ou compra cancelada (V-08) ----------------
     A compra inteira (todas as parcelas do grupo, ou o gasto sozinho). Parcela de fatura que já tem pagamento
     anotado fica (o dinheiro já saiu; tirar ela faria aparecer "não anotado"). As que ela diz que já pagou
     (as "jaPagas" primeiras) também ficam. O resto sai. Compra em dinheiro: sai. Nada fica negativo.
     devolucao(dados, g, hoje) diz o que perguntar: { lista, cobertas (parcelas com pagamento anotado),
     podePerguntar (até que parcela pode ter sido paga sem estar anotada: fatura até o mês de hoje), dinheiro }. */
  function compraInteira(dados, g) {
    if (!g.grupo) return [g];
    return dados.gastos.filter(function (x) { return x.grupo === g.grupo; }).sort(function (a, b) { return (a.parcela || 1) - (b.parcela || 1); });
  }
  function parcelaCoberta(dados, x) { return !!x.forma && jaTemPagamento(dados, x.forma, faturaDoGasto(x)); }
  function devolucao(dados, g, hoje) {
    var mes = hojeOu(hoje).slice(0, 7), lista = compraInteira(dados, g);
    var cobertas = 0, ate = 0;
    lista.forEach(function (x) {
      if (!x.forma) return;
      if (parcelaCoberta(dados, x)) cobertas++;
      else if (faturaDoGasto(x) <= mes) ate = Math.max(ate, x.parcela || 1);
    });
    return { lista: lista, cobertas: cobertas, podePerguntar: ate, dinheiro: !g.forma };
  }
  function devolverCompra(dados, g, jaPagas) {
    var tirar = [], ficam = [];
    compraInteira(dados, g).forEach(function (x) {
      var fica = !!x.forma && (parcelaCoberta(dados, x) || (x.parcela || 1) <= (jaPagas || 0));
      (fica ? ficam : tirar).push(x);
    });
    return { tirar: tirar, ficam: ficam, valorTirado: somar(tirar), valorFica: somar(ficam) };
  }

  /* ---------------- Totais do mês e limite ---------------- */
  /* R-10: parcela com data mais adiante (ex.: 28/12 visto no dia 10) só conta quando o dia chega:
     o topo, o limite, a comparação e o Meu mês mostram o que já saiu do bolso até hoje */
  function gastosDoMes(gastos, chave, hoje) {
    var h = hojeOu(hoje);
    return gastos.filter(function (g) { return g.data.slice(0, 7) === chave && g.data <= h; });
  }
  /* Total do mês (chave AAAA-MM) até hoje; com ateDia, só até esse dia do mês */
  function totalDoMes(gastos, chave, ateDia, hoje) {
    var h = hojeOu(hoje);
    return gastos.reduce(function (s, g) {
      if (g.data.slice(0, 7) !== chave || g.data > h) return s;
      if (ateDia && +g.data.slice(8) > ateDia) return s;
      return s + g.valor;
    }, 0);
  }
  function nivelLimite(total, limite) {
    if (!limite) return "";
    var p = total / limite;
    return p >= 1 ? "estourou" : p >= 0.8 ? "perto" : "";
  }
  /* Linha a mais no aviso quando um gasto deste mês faz passar de 80% ou de 100% do limite */
  function avisoDeLimite(limite, antes, depois, chave, hoje) {
    if (!limite || chave !== hojeOu(hoje).slice(0, 7)) return "";
    var l = limite;
    if (depois >= l && antes < l) return "\n⚠️\u00a0Passou do limite do mês (" + formatarReais(l) + ").";
    if (depois >= l * 0.8 && antes < l * 0.8) return "\n⚠️\u00a0Já usou " + Math.round(depois / l * 100) + "% do limite do mês. Sobram " + U.reaisJuntos(l - depois) + ".";
    return "";
  }

  MG.contas = {
    DIAS_ANTES: DIAS_ANTES, PARCELA_MINIMA: PARCELA_MINIMA, somar: somar,
    tipoPeloNome: tipoPeloNome, tipoDeConta: tipoDeConta, idFixo: idFixo, contaPorId: contaPorId, contasDeCompras: contasDeCompras,
    faturaDe: faturaDe, faturaDoGasto: faturaDoGasto, darFaturas: darFaturas, comIndice: comIndice,
    pagamentosDaFatura: pagamentosDaFatura, pagamentoAntigo: pagamentoAntigo, jaTemPagamento: jaTemPagamento,
    ultimoPagamento: ultimoPagamento, recalcularAcertos: recalcularAcertos,
    comprasDaConta: comprasDaConta, devidoNoMes: devidoNoMes, criarGastos: criarGastos, vezesPossiveis: vezesPossiveis,
    quandoPagou: quandoPagou, prazoConta: prazoConta, situacaoConta: situacaoConta,
    contasEsquecidas: contasEsquecidas, faturasAtrasadas: faturasAtrasadas, repartirPagamento: repartirPagamento,
    descreverPartes: descreverPartes, contasPreocupantes: contasPreocupantes, faturaParaCompra: faturaParaCompra, quantoAindaDevo: quantoAindaDevo, resumoDoMes: resumoDoMes,
    dividaDaConta: dividaDaConta, contaApagadaComNome: contaApagadaComNome, valorNovoDaConta: valorNovoDaConta, devolucao: devolucao, devolverCompra: devolverCompra,
    gastosDoMes: gastosDoMes, totalDoMes: totalDoMes, nivelLimite: nivelLimite, avisoDeLimite: avisoDeLimite
  };
})(window.MG = window.MG || {});
