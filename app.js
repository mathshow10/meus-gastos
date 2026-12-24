/* Meus Gastos — app simples de anotar gastos. Tudo fica guardado no próprio celular. */
(function () {
  "use strict";

  var CFG = window.CONFIG || {};
  var MG = window.MG = window.MG || {};
  var D = MG.dados = {}; // gastos, categorias, contas, pagamentos, lista, ajustes, nomesDeContasPagas
  var K = {
    gastos: "meusGastos.v1",
    categorias: "meusGastos.categorias",
    contas: "meusGastos.contas",
    lista: "meusGastos.lista",
    ajustes: "meusGastos.ajustes",
    presente: "meusGastos.presenteVisto",
    pagamentos: "meusGastos.pagamentos",
    estragados: "meusGastos.estragados",
    aparencia: "meusGastos.aparencia" // de aparencia.js (letra, contraste, ajuda vista)
  };
  var contadorId = 0;
  var MAX_INTEIRO = 6; // até R$ 999.999
  var DIAS_ANTES = 7; // compra até 7 dias antes do vencimento entra na conta desse mês; depois, na do mês seguinte
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var EMOJIS = ["🛒", "🥖", "🥩", "🥕", "🍎", "🐟", "🧀", "🍰", "☕", "🍽️",
    "💊", "🩺", "🦷", "👓", "🏠", "🛠️", "🧹", "🧺", "🪴", "🐶",
    "💡", "🚿", "🔥", "🌐", "📱", "📺", "🚌", "🚗", "⛽", "🚕",
    "👕", "👟", "💇", "💄", "🎁", "⛪", "🎉", "📚", "✏️", "🏦",
    "💳", "🏢", "🧾", "❤️", "✨"];
  var NOMES_CORES = { "#4CAF50": "verde", "#D4A056": "caramelo", "#E57373": "vermelho claro", "#FF9800": "laranja",
    "#42A5F5": "azul", "#8D6E63": "marrom", "#FBC02D": "amarelo", "#5C6BC0": "anil", "#EC407A": "rosa",
    "#26A69A": "verde-água", "#AB47BC": "roxo", "#9E9E9E": "cinza" };
  var CORES = ["#4CAF50", "#D4A056", "#E57373", "#FF9800", "#42A5F5",
    "#8D6E63", "#FBC02D", "#5C6BC0", "#EC407A", "#26A69A", "#AB47BC", "#9E9E9E"];

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  /* ---------------- Guardar e ler ---------------- */
  function ler(chave, padrao) {
    try {
      var v = JSON.parse(localStorage.getItem(chave));
      return v == null ? padrao : v;
    } catch (e) { return padrao; }
  }
  /* QA-04: se não deu para guardar, esse aviso não pode ser escondido pelo "✔ Anotado!" que vem logo depois */
  var erroAoGuardar = false;
  var iniciado = false;
  function gravar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); return true; }
    catch (e) {
      erroAoGuardar = true;
      voltarAoGuardado(chave);
      avisar("⚠️ Não consegui guardar. O celular pode estar sem espaço.");
      setTimeout(function () { erroAoGuardar = false; }, 0);
      return false;
    }
  }
  /* R-13: o que não foi guardado também sai da memória (senão contava nos totais até fechar o app
     e sumia depois). Volta ao que está guardado no celular. Só depois de o app abrir. */
  function voltarAoGuardado(chave) {
    if (!iniciado) return;
    var lista0 = function (k) { var v = ler(k, []); return Array.isArray(v) ? v : []; };
    if (chave === K.gastos) D.gastos = lista0(K.gastos).filter(gastoValido);
    else if (chave === K.pagamentos) D.pagamentos = lista0(K.pagamentos);
    else if (chave === K.contas) D.contas = lista0(K.contas);
    else if (chave === K.lista) D.lista = lista0(K.lista);
    else if (chave === K.categorias) { var c = lista0(K.categorias); if (c.length) D.categorias = c; }
    else if (chave === K.ajustes) { var a = ler(K.ajustes, {}); D.ajustes = a && typeof a === "object" && !Array.isArray(a) ? a : {}; }
  }
  /* Pede ao navegador para não apagar os dados sozinho (uma vez, quando ela salva o primeiro gasto) */
  var persistenciaPedida = false;
  function pedirPersistencia() {
    if (persistenciaPedida) return;
    persistenciaPedida = true;
    var st = navigator.storage;
    if (!st || !st.persist) return;
    try {
      Promise.resolve(st.persisted ? st.persisted() : false).then(function (ja) {
        return ja || st.persist();
      }).catch(function () {});
    } catch (e) {}
  }

  // Gasto que dá para mostrar: valor em número, data AAAA-MM-DD e tipo (QA-10).
  function gastoValido(g) {
    return !!g && typeof g === "object" && typeof g.valor === "number" && isFinite(g.valor) &&
      typeof g.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.data) && typeof g.cat === "string";
  }
  D.gastos = ler(K.gastos, []);
  if (!Array.isArray(D.gastos)) D.gastos = [];
  if (!D.gastos.every(gastoValido)) {
    // Guarda os estragados à parte (nada se perde) e abre o app só com os bons.
    var estragados = ler(K.estragados, []);
    if (!Array.isArray(estragados)) estragados = [];
    gravar(K.estragados, estragados.concat(D.gastos.filter(function (g) { return !gastoValido(g); })));
    D.gastos = D.gastos.filter(gastoValido);
    gravar(K.gastos, D.gastos);
  }
  D.categorias = ler(K.categorias, null);
  if (!Array.isArray(D.categorias) || !D.categorias.length) {
    D.categorias = (CFG.categorias || []).map(function (c) {
      return { id: c.id, nome: c.nome, emoji: c.emoji, cor: c.cor };
    });
    if (!D.categorias.length) D.categorias = [{ id: "outros", nome: "Outros", emoji: "✨", cor: "#9E9E9E" }];
    gravar(K.categorias, D.categorias);
  }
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
    if (c && ehIdSimples(c.id)) return c.id;
    var n = semAcento(c && c.nome);
    return /^cartao de credito$/.test(n) ? "cartao" : /^jorjao$/.test(n) ? "jorjao" : "";
  }
  D.contas = ler(K.contas, null);
  var contasMudaram = false;
  if (!Array.isArray(D.contas)) {
    D.contas = [];
    (CFG.contasIniciais || []).forEach(function (c) {
      var id = idFixo(c);
      if (!id || D.contas.some(function (x) { return x.id === id; })) id = novoId();
      D.contas.push({ id: id, nome: c.nome, emoji: c.emoji || "🧾", valor: Math.round((+c.valor || 0) * 100), dia: +c.dia === 0 ? 0 : limitarDia(c.dia), tipo: tipoDeConta(c), criada: hoje() });
    });
    gravar(K.contas, D.contas);
  } else {
    D.contas = D.contas.filter(function (c) { return c && typeof c === "object" && typeof c.id === "string" && typeof c.nome === "string"; });
    D.contas.forEach(function (c) { if (c.tipo !== "fixa" && c.tipo !== "compras") { c.tipo = tipoPeloNome(c); contasMudaram = true; } });
  }
  D.pagamentos = ler(K.pagamentos, []);
  if (!Array.isArray(D.pagamentos)) D.pagamentos = [];
  D.pagamentos = D.pagamentos.filter(function (p) {
    return p && typeof p.contaId === "string" && typeof p.mesConta === "string" && typeof p.valor === "number";
  });
  var gastosMudaram = false, pagamentosMudaram = false;
  /* Troca o id de uma conta em tudo que aponta para ela (compras, pagamentos) */
  function trocarIdConta(conta, novo) {
    var velho = conta.id;
    conta.id = novo;
    D.gastos.forEach(function (g) {
      if (g.forma === velho) { g.forma = novo; gastosMudaram = true; }
      if (g.contaId === velho) { g.contaId = novo; gastosMudaram = true; }
      if (g.cat === "conta:" + velho) { g.cat = "conta:" + novo; gastosMudaram = true; }
    });
    D.pagamentos.forEach(function (p) { if (p.contaId === velho) { p.contaId = novo; pagamentosMudaram = true; } });
    contasMudaram = true;
  }
  // Cartão e Jorjão que vieram do config.js com id aleatório passam a ter o id fixo (uma vez só)
  (CFG.contasIniciais || []).forEach(function (ci) {
    var id = idFixo(ci);
    if (!id || D.contas.some(function (c) { return c.id === id; })) return;
    // id aleatório antigo (novoId tem mais de 10 letras); um id escolhido de propósito não é mexido
    var achada = D.contas.filter(function (c) { return /^[a-z0-9]{10,}$/.test(c.id) && semAcento(c.nome) === semAcento(ci.nome) && c.tipo === tipoDeConta(ci); })[0];
    if (achada) trocarIdConta(achada, id);
  });
  /* Fatura: cada compra no cartão ou no crediário guarda em que mês vai ser paga (campo fatura). */
  if (darFaturas(D.gastos, D.gastos)) gastosMudaram = true;
  if (recalcularAcertos()) gastosMudaram = true;
  if (contasMudaram) gravar(K.contas, D.contas);
  if (pagamentosMudaram) gravar(K.pagamentos, D.pagamentos);
  if (gastosMudaram) gravar(K.gastos, D.gastos);
  D.lista = ler(K.lista, []);
  if (!Array.isArray(D.lista)) D.lista = [];
  D.ajustes = ler(K.ajustes, {});
  if (!D.ajustes || typeof D.ajustes !== "object" || Array.isArray(D.ajustes)) D.ajustes = {};
  // desde quando ela usa o app (para o lembrete de cópia): o gasto mais antigo ou hoje
  if (!/^\d{4}-\d{2}-\d{2}$/.test(D.ajustes.inicio || "")) {
    D.ajustes.inicio = D.gastos.reduce(function (m, g) { return g.data < m ? g.data : m; }, hoje());
    gravar(K.ajustes, D.ajustes);
  }

  function salvarGastos() { recalcularAcertos(); if (gravar(K.gastos, D.gastos)) pedirPersistencia(); }
  function salvarCategorias() { gravar(K.categorias, D.categorias); }
  function salvarContas() { gravar(K.contas, D.contas); }
  function salvarLista() { gravar(K.lista, D.lista); }
  function salvarAjustes() { gravar(K.ajustes, D.ajustes); }
  function salvarPagamentos() { gravar(K.pagamentos, D.pagamentos); if (recalcularAcertos()) gravar(K.gastos, D.gastos); }

  /* ---------------- Utilidades ---------------- */
  function formatarReais(centavos) {
    var negativo = centavos < 0;
    centavos = Math.abs(Math.round(centavos));
    var inteiro = Math.floor(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (negativo ? "-" : "") + "R$ " + inteiro + "," + String(centavos % 100).padStart(2, "0");
  }
  function dataLocal(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function hoje() { return dataLocal(new Date()); }
  function diasAtras(n) { var d = new Date(); d.setDate(d.getDate() - n); return dataLocal(d); }
  function chaveMes(ano, mes) { return ano + "-" + String(mes + 1).padStart(2, "0"); }
  function mesAtual() { var d = new Date(); return { ano: d.getFullYear(), mes: d.getMonth() }; }
  function somarMes(m, delta) {
    var mes = m.mes + delta, ano = m.ano;
    while (mes < 0) { mes += 12; ano--; }
    while (mes > 11) { mes -= 12; ano++; }
    return { ano: ano, mes: mes };
  }
  function nomeMes(m) { var n = MESES[m.mes]; return n.charAt(0).toUpperCase() + n.slice(1) + " de " + m.ano; }
  function diasNoMes(m) { return new Date(m.ano, m.mes + 1, 0).getDate(); }
  function limitarDia(d) { d = parseInt(d, 10); return isNaN(d) ? 10 : Math.min(31, Math.max(1, d)); }
  function novoId() { return Date.now().toString(36) + (contadorId++).toString(36) + Math.random().toString(36).slice(2, 7); }
  /* Para comparar textos: sem acento e sem maiúsculas */
  function semAcento(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  /* Mesma data k meses depois (dia 31 vira o último dia do mês) */
  function somarMesesData(data, k) {
    var p = data.split("-");
    var m = somarMes({ ano: +p[0], mes: +p[1] - 1 }, k);
    var dia = Math.min(+p[2], diasNoMes(m));
    return chaveMes(m.ano, m.mes) + "-" + String(dia).padStart(2, "0");
  }
  function nomeMesChave(chave) {
    var p = chave.split("-");
    return MESES[+p[1] - 1] + (+p[0] !== new Date().getFullYear() ? " de " + p[0] : "");
  }
  /* ---------------- Fatura (mês em que a compra vai ser paga) ---------------- */
  function somarMesChave(chave, k) {
    var p = chave.split("-"), m = somarMes({ ano: +p[0], mes: +p[1] - 1 }, k);
    return chaveMes(m.ano, m.mes);
  }
  function diasEntre(a, b) {
    var pa = a.split("-"), pb = b.split("-");
    return Math.round((new Date(+pb[0], +pb[1] - 1, +pb[2]) - new Date(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
  }
  /* A fatura é a primeira cujo vencimento cai pelo menos 7 dias depois da compra
     (dia 5: compra até 28/11 vence 05/12; de 29/11 em diante, 05/01). Sem dia certo: o mês da compra. */
  function faturaDe(data, conta) {
    var chave = data.slice(0, 7);
    if (!conta || !conta.dia) return chave;
    for (var k = 0; k < 3; k++) {
      var f = somarMesChave(chave, k), p = f.split("-");
      var venc = f + "-" + String(Math.min(conta.dia, diasNoMes({ ano: +p[0], mes: +p[1] - 1 }))).padStart(2, "0");
      if (diasEntre(data, venc) >= DIAS_ANTES) return f;
    }
    return somarMesChave(chave, 3);
  }
  function faturaDoGasto(g) { return ehMes(g.fatura) ? g.fatura : g.data.slice(0, 7); }
  /* Compras antigas (sem fatura): a fatura é calculada pela regra. Mas o app antigo pagava pelo
     mês da compra: se esse mês tem pagamento que as compras de lá ainda não cobrem, a compra fica
     nele (das mais antigas para as mais novas, até cobrir). Devolve true se mudou alguma. */
  function darFaturas(lista, todos) {
    var sem = lista.filter(function (g) { return g.forma && !g.acerto && !ehMes(g.fatura); });
    if (!sem.length) return false;
    var coberto = Object.create(null), pago = Object.create(null);
    D.pagamentos.forEach(function (p) { var k = p.contaId + "|" + p.mesConta; pago[k] = (pago[k] || 0) + p.valor; });
    todos.forEach(function (g) { if (g.contaId && g.mesConta) pago[g.contaId + "|" + g.mesConta] = Infinity; });
    sem.forEach(function (g) {
      var c = contaPorId(g.forma);
      g.fatura = c && c.tipo === "compras" ? faturaDe(g.data, c) : g.data.slice(0, 7);
    });
    // o que já está em cada fatura (com as faturas novas)
    var vistos = todos.concat(lista === todos ? [] : lista);
    vistos.forEach(function (g) {
      if (!g.forma || g.acerto || !ehMes(g.fatura)) return;
      var k = g.forma + "|" + g.fatura; coberto[k] = (coberto[k] || 0) + g.valor;
    });
    sem.slice().sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }).forEach(function (g) {
      var velho = g.forma + "|" + g.data.slice(0, 7), novo = g.forma + "|" + g.fatura;
      if (velho === novo || !pago[velho] || (coberto[velho] || 0) >= pago[velho]) return;
      g.fatura = g.data.slice(0, 7);
      coberto[novo] -= g.valor; coberto[velho] = (coberto[velho] || 0) + g.valor;
    });
    return true;
  }
  function jaTemPagamento(contaId, chave) {
    return D.pagamentos.some(function (p) { return p.contaId === contaId && p.mesConta === chave; }) ||
      D.gastos.some(function (g) { return g.contaId === contaId && g.mesConta === chave; });
  }
  /* Acerto de cada fatura paga = o que ela pagou − as compras anotadas nela (nunca menos de 0).
     Fica guardado como um gasto (data do pagamento), mas é refeito a cada mudança:
     anotar a compra esquecida diminui o acerto, apagar uma compra aumenta. Devolve true se mudou. */
  function recalcularAcertos() {
    var faturas = Object.create(null), porId = Object.create(null), mudou = false, tirar = [];
    D.pagamentos.forEach(function (p) {
      porId[p.id] = p;
      var k = p.contaId + "|" + p.mesConta;
      var f = faturas[k] || (faturas[k] = { contaId: p.contaId, pags: [], pago: 0, compras: 0, acertos: [] });
      f.pags.push(p); f.pago += p.valor;
    });
    D.gastos.forEach(function (g) {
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
      var ultimo = f.pags.slice().sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }).pop();
      var c = contaPorId(f.contaId) || (D.nomesDeContasPagas && D.nomesDeContasPagas[f.contaId]) || {};
      var g = { id: novoId(), valor: quer, cat: "conta:" + f.contaId, data: ultimo.data, criado: Date.now(), acerto: true, pagamentoId: ultimo.id };
      if (c.nome) g.nomeConta = c.nome;
      if (c.emoji) g.emojiConta = c.emoji;
      D.gastos.push(g); mudou = true;
    });
    if (tirar.length) { D.gastos = D.gastos.filter(function (g) { return tirar.indexOf(g) < 0; }); mudou = true; }
    return mudou;
  }
  function contaPorId(id) { for (var i = 0; i < D.contas.length; i++) if (D.contas[i].id === id) return D.contas[i]; return null; }
  function contasDeCompras() { return D.contas.filter(function (c) { return c.tipo === "compras"; }); }
  function vibrar(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }
  D.nomesDeContasPagas = Object.create(null); // R-14: chave vinda do arquivo ("__proto__") não mexe em nada
  function categoria(id) {
    for (var i = 0; i < D.categorias.length; i++) if (D.categorias[i].id === id) return D.categorias[i];
    if (id && id.indexOf("conta:") === 0) {
      var cid = id.slice(6);
      for (var j = 0; j < D.contas.length; j++) if (D.contas[j].id === cid) return { id: id, nome: D.contas[j].nome, emoji: D.contas[j].emoji, cor: "#F9A825" };
      var antigo = D.nomesDeContasPagas[cid];
      if (antigo) return { id: id, nome: antigo.nome, emoji: antigo.emoji, cor: "#F9A825" };
      return { id: id, nome: "Conta", emoji: "🧾", cor: "#F9A825" };
    }
    if (id === "contas") return { id: id, nome: "Contas", emoji: "🧾", cor: "#FBC02D" };
    return { id: id, nome: "Outros", emoji: "✨", cor: "#9E9E9E" };
  }
  // QA-03: o nome de uma conta apagada vem do próprio gasto (pagamento ou acerto); refeito a cada mudança
  function lembrarNomesDeContas() {
    D.gastos.forEach(function (g) {
      // R-18: compra de uma conta de compras apagada guarda o nome dela também (campo forma)
      var cid = g.contaId || (g.cat && g.cat.indexOf("conta:") === 0 ? g.cat.slice(6) : "") || g.forma;
      if (cid && g.nomeConta) D.nomesDeContasPagas[cid] = { nome: g.nomeConta, emoji: g.emojiConta || "🧾" };
    });
  }
  lembrarNomesDeContas();
  /* " · 💳 Cartão de crédito · parcela 2 de 3" (vazio se foi em dinheiro) */
  function descreverForma(g) {
    if (!g.forma) return "";
    var c = contaPorId(g.forma) || D.nomesDeContasPagas[g.forma];
    return (c ? " · " + c.emoji + " " + c.nome : "") + (g.parcelas > 1 ? " · parcela " + g.parcela + " de " + g.parcelas : "");
  }
  function categoriasVisiveis() { return D.categorias.filter(function (c) { return !c.oculta; }); }
  /* R-10: parcela com data mais adiante (ex.: 28/12 visto no dia 10) só conta quando o dia chega:
     o topo, o limite, a comparação e o Meu mês mostram o que já saiu do bolso até hoje */
  function gastosDoMes(chave) {
    var h = hoje();
    return D.gastos.filter(function (g) { return g.data.slice(0, 7) === chave && g.data <= h; });
  }
  function totalDoMes(chave, ateDia) {
    var h = hoje();
    return D.gastos.reduce(function (s, g) {
      if (g.data.slice(0, 7) !== chave || g.data > h) return s;
      if (ateDia && +g.data.slice(8) > ateDia) return s;
      return s + g.valor;
    }, 0);
  }
  function descreverDia(data) {
    if (data === hoje()) return "hoje";
    if (data === diasAtras(1)) return "ontem";
    var p = data.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  }
  function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* T-09: botão "Limpar" ao lado do visor (só aparece com valor) e número que encolhe quando é comprido.
     Fica fora do criarTeclado: acompanha o que o visor mostra, sem mexer na lógica das teclas. */
  function prepararVisor(visor, numero, limpar) {
    var linha = el("div", "visor-linha");
    visor.parentNode.insertBefore(linha, visor);
    linha.appendChild(visor);
    var b = el("button", "visor-limpar");
    b.type = "button";
    b.appendChild(el("span", "visor-limpar-x", "✕"));
    b.appendChild(el("span", null, "Limpar"));
    b.setAttribute("aria-label", "Limpar o valor");
    b.hidden = true;
    b.addEventListener("click", function () { limpar(); vibrar(10); });
    linha.appendChild(b);
    function acompanhar() {
      var t = numero.textContent || "";
      b.hidden = t === "0" || t === "";
      var n = t.replace(/\D/g, "").length;
      visor.setAttribute("data-tamanho", n >= 8 ? "3" : n >= 6 ? "2" : n >= 5 ? "1" : "0");
    }
    acompanhar();
    if (window.MutationObserver) new MutationObserver(acompanhar).observe(numero, { childList: true, characterData: true, subtree: true });
    return { acompanhar: acompanhar, botao: b };
  }

  /* ---------------- Teclado de números (usado em vários lugares) ---------------- */
  /* opcoes.substituirAoDigitar: o valor posto por definir() é só sugestão; a primeira tecla
     (número ou vírgula) começa um valor novo em vez de escrever depois dele (R-07). */
  function criarTeclado(aoMudar, opcoes) {
    opcoes = opcoes || {};
    var entrada = "", sugerido = false;
    var caixa = el("div", "teclado-caixa");
    var visor = el("div", "visor");
    visor.appendChild(el("span", "visor-moeda", "R$"));
    var numero = el("span", "visor-numero", "0");
    visor.appendChild(numero);
    var teclas = el("div", "teclado");
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "apagar"].forEach(function (t) {
      var b = el("button", "tecla" + (t === "," ? " tecla-virgula" : t === "apagar" ? " tecla-apagar" : ""), t === "apagar" ? "⌫" : t);
      b.type = "button";
      b.setAttribute("data-tecla", t);
      if (t === "apagar") b.setAttribute("aria-label", "Apagar");
      teclas.appendChild(b);
    });
    caixa.appendChild(visor);
    caixa.appendChild(teclas);
    prepararVisor(visor, numero, function () { definir(0); });

    function centavos() {
      if (!entrada) return 0;
      var p = entrada.split(",");
      return parseInt(p[0] || "0", 10) * 100 + parseInt((p[1] || "").padEnd(2, "0").slice(0, 2) || "0", 10);
    }
    function mostrar() {
      var texto = "0";
      if (entrada) {
        var p = entrada.split(",");
        texto = (p[0] || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        if (p.length > 1) texto += "," + p[1];
      }
      numero.textContent = texto;
      visor.classList.toggle("visor-sugerido", sugerido);
      if (aoMudar) aoMudar(centavos());
    }
    function negar() {
      visor.classList.remove("balanco"); void visor.offsetWidth; visor.classList.add("balanco");
      vibrar(40);
    }
    function apertar(t) {
      if (sugerido) { sugerido = false; if (t !== "apagar") entrada = ""; }
      var p = entrada.split(",");
      if (t === "apagar") entrada = entrada.slice(0, -1);
      else if (t === ",") {
        if (entrada.indexOf(",") >= 0) return negar();
        entrada = (entrada || "0") + ",";
      } else if (p.length > 1) {
        if (p[1].length >= 2) return negar();
        entrada += t;
      } else {
        if (entrada === "0") entrada = "";
        if (entrada.length >= MAX_INTEIRO) return negar();
        entrada += t;
      }
      vibrar(10);
      mostrar();
    }
    teclas.addEventListener("click", function (e) {
      var b = e.target.closest(".tecla");
      if (b) apertar(b.getAttribute("data-tecla"));
    });
    function definir(c) {
      c = Math.round(c || 0);
      if (c <= 0) entrada = "";
      else entrada = String(Math.floor(c / 100)) + (c % 100 ? "," + String(c % 100).padStart(2, "0").replace(/0$/, "") : "");
      sugerido = !!opcoes.substituirAoDigitar && c > 0;
      mostrar();
    }
    mostrar();
    return { el: caixa, centavos: centavos, definir: definir, apertar: apertar };
  }

  /* ---------------- Janelas (modais) ---------------- */
  var janelasAbertas = [];
  function abrirJanela(titulo) {
    var fundo = el("div", "janela-fundo");
    var j = el("div", "janela");
    if (titulo) j.appendChild(el("h3", "janela-titulo", titulo));
    var corpo = el("div", "janela-corpo");
    var botoes = el("div", "janela-botoes");
    j.appendChild(corpo); j.appendChild(botoes);
    fundo.appendChild(j);
    // tocar fora não fecha (para não perder o que foi mudado); fecha pelos botões ou pelo Esc
    document.body.appendChild(fundo);
    var acess = window.MGAcess ? window.MGAcess.janela(fundo, j, fechar) : null;
    function fechar() {
      if (!fundo.parentNode) return;
      fundo.remove();
      janelasAbertas = janelasAbertas.filter(function (x) { return x !== api; });
      if (acess) acess.fechou();
    }
    function botao(texto, classe, acao) {
      var b = el("button", "botao-grande " + (classe || "botao-secundario"), texto);
      b.type = "button";
      b.addEventListener("click", acao);
      botoes.appendChild(b);
      return b;
    }
    var api = { corpo: corpo, fechar: fechar, botao: botao, caixa: j };
    janelasAbertas.push(api);
    return api;
  }
  function confirmar(texto, textoSim, acao) {
    var j = abrirJanela(null);
    j.corpo.appendChild(el("p", "janela-pergunta", texto));
    j.botao(textoSim || "Sim", "botao-perigo", function () { j.fechar(); acao(); });
    j.botao("Não", "botao-secundario", j.fechar);
  }
  /* Janela com teclado. O valor inicial é sugestão: o primeiro número digitado troca ele (R-07).
     opcoes.info: uma linha de explicação acima do teclado. */
  function pedirValor(titulo, inicial, textoOk, aoConfirmar, extra, opcoes) {
    var j = abrirJanela(titulo);
    var ok;
    var t = criarTeclado(function (c) { if (ok) ok.disabled = c <= 0; }, { substituirAoDigitar: true });
    if (opcoes && opcoes.info) j.corpo.appendChild(el("p", "parcelas-info valor-info", opcoes.info));
    j.corpo.appendChild(t.el);
    t.definir(inicial || 0);
    ok = j.botao(textoOk || "Pronto", "botao-principal", function () {
      var c = t.centavos();
      if (c <= 0) return;
      j.fechar(); aoConfirmar(c);
    });
    ok.disabled = t.centavos() <= 0;
    if (extra) j.botao(extra.texto, extra.classe || "botao-secundario", function () { j.fechar(); extra.acao(); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
    return j;
  }
  function escolherEmoji(atual, aoEscolher) {
    var grade = el("div", "grade-emoji");
    EMOJIS.forEach(function (em) {
      var b = el("button", "emoji-opcao" + (em === atual ? " escolhido" : ""), em);
      b.type = "button";
      b.addEventListener("click", function () {
        var todos = grade.querySelectorAll(".emoji-opcao");
        for (var i = 0; i < todos.length; i++) todos[i].classList.toggle("escolhido", todos[i] === b);
        aoEscolher(em);
      });
      grade.appendChild(b);
    });
    return grade;
  }
  function rotulo(texto) { return el("label", "rotulo", texto); }

  /* ---------------- Título e topo ---------------- */
  var nomeApp = CFG.nomeDoApp || "Meus Gastos";
  $("tituloApp").textContent = nomeApp;
  document.title = nomeApp;

  function nivelLimite(total) {
    if (!D.ajustes.limite) return "";
    var p = total / D.ajustes.limite;
    return p >= 1 ? "estourou" : p >= 0.8 ? "perto" : "";
  }
  function atualizarTopo() {
    var m = mesAtual();
    var total = totalDoMes(chaveMes(m.ano, m.mes));
    $("topoValor").textContent = formatarReais(total);
    $("topoRotulo").textContent = nivelLimite(total) === "estourou" ? "Passou do limite" : "Este mês";
    $("topoTotal").className = "topo-total " + nivelLimite(total);
  }

  /* ---------------- Anotar: passo 1 ---------------- */
  var teclado = criarTeclado(function (c) {
    $("btnProximo").disabled = c <= 0;
    // os atalhos "Repetir" somem quando ela começa a digitar
    $("repetir").hidden = c > 0 || !$("repetir").childNodes.length;
  });
  $("tecladoPrincipal").appendChild(teclado.el);
  document.addEventListener("keydown", function (e) {
    if (!$("telaValor").classList.contains("ativa") || !$("presente").hidden || janelasAbertas.length) return;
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

  function botaoCategoria(c, pequeno) {
    var b = el("button", "categoria" + (pequeno ? " categoria-pequena" : ""));
    b.type = "button";
    b.style.setProperty("--cor", c.cor || "#999");
    b.setAttribute("data-cat", c.id);
    b.appendChild(el("span", "categoria-emoji", c.emoji));
    b.appendChild(el("span", "categoria-nome", c.nome));
    return b;
  }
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
  /* T-09: valor alto (R$ 1.000,00 ou mais) pede confirmação antes de anotar ("3450" no lugar de "34,50") */
  var VALOR_ALTO = 100000;
  function anotarNoTipo(catId) {
    var valor = teclado.centavos();
    if (valor < VALOR_ALTO) return escolherTipoParaAnotar(catId);
    var j = abrirJanela(null);
    j.caixa.classList.add("janela-valor-alto");
    j.corpo.appendChild(el("p", "janela-pergunta", "Confirma " + formatarReais(valor) + "?"));
    j.corpo.appendChild(el("p", "janela-explica", "É um valor alto. Se digitou errado, toque em Corrigir."));
    j.botao("Sim, anotar", "botao-principal", function () { j.fechar(); escolherTipoParaAnotar(catId); });
    j.botao("Corrigir", "botao-secundario", function () { j.fechar(); mostrarTela("telaValor"); });
  }

  /* "Pagou como?": só aparece se tiver conta de compras (cartão, crediário).
     Fica na mesma tela dos tipos e volta para "Dinheiro ou Pix" a cada gasto novo (R-08),
     assim quem paga em dinheiro continua anotando com 2 toques e não cai no cartão sem ver. */
  var formaEscolhida = "";
  function formaValida(id) { var c = id && contaPorId(id); return c && c.tipo === "compras" ? c : null; }
  function montarFormas() {
    var caixa = $("formas");
    var lista = contasDeCompras();
    caixa.innerHTML = "";
    caixa.hidden = !lista.length;
    if (!lista.length) { formaEscolhida = ""; return; }
    if (!formaValida(formaEscolhida)) formaEscolhida = "";
    caixa.appendChild(el("span", "formas-rotulo", "Pagou como?"));
    [{ id: "", emoji: "💵", nome: "Dinheiro ou Pix" }].concat(lista).forEach(function (c) {
      var b = el("button", "forma" + (c.id === formaEscolhida ? " ativo" : ""), c.emoji + " " + c.nome);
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
  var MAX_NOTA = 40;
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
  var PARCELA_MINIMA = 500;
  function perguntarParcelas(catId, conta) {
    var valor = teclado.centavos();
    if (valor <= 0) { mostrarTela("telaValor"); return; }
    if (valor < 2 * PARCELA_MINIMA) { anotar(catId, conta.id, 1); return; }
    var j = abrirJanela("Em quantas vezes?");
    j.corpo.appendChild(el("p", "parcelas-info", formatarReais(valor) + " em " + categoria(catId).nome + " · " + conta.emoji + " " + conta.nome));
    var grade = el("div", "grade-parcelas");
    for (var n = 1; n <= 12; n++) {
      if (n > 1 && Math.floor(valor / n) < PARCELA_MINIMA) break;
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
  /* Um gasto; ou, parcelado, uma parcela por mês a partir do mês da compra
     (mesmo dia, ou o último dia do mês). A diferença dos centavos fica na 1ª parcela.
     No cartão ou crediário cada um guarda a fatura: a 1ª pela regra, as seguintes nos meses depois. */
  function criarGastos(valor, catId, data, forma, vezes) {
    var agora = Date.now();
    var fatura = forma ? faturaDe(data, contaPorId(forma)) : "";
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
      lista.push({ id: novoId(), valor: base + (k === 0 ? resto : 0), cat: catId, data: somarMesesData(data, k), criado: agora,
        forma: forma, fatura: somarMesChave(fatura, k), grupo: grupo, parcela: k + 1, parcelas: vezes });
    }
    return lista;
  }

  function irParaTipo() {
    $("passo2Valor").textContent = formatarReais(teclado.centavos());
    reiniciarDia();
    mostrarTela("telaTipo");
  }
  $("btnProximo").addEventListener("click", irParaTipo);
  $("btnVoltar").addEventListener("click", function () { mostrarTela("telaValor"); });

  function avisoDeLimite(antes, depois, chave) {
    var m = mesAtual();
    if (!D.ajustes.limite || chave !== chaveMes(m.ano, m.mes)) return "";
    var l = D.ajustes.limite;
    if (depois >= l && antes < l) return "\n⚠️ Passou do limite do mês (" + formatarReais(l) + ").";
    if (depois >= l * 0.8 && antes < l * 0.8) return "\n⚠️ Já usou " + Math.round(depois / l * 100) + "% do limite do mês. Sobram " + formatarReais(l - depois) + ".";
    return "";
  }

  function anotar(catId, forma, vezes) {
    var valor = teclado.centavos();
    if (valor <= 0) { mostrarTela("telaValor"); return; }
    var conta = formaValida(forma);
    var novos = criarGastos(valor, catId, diaEscolhido, conta ? conta.id : "", vezes || 1);
    if (notaPendente) novos.forEach(function (x) { x.nota = notaPendente; });
    notaPendente = ""; mostrarNota();
    var g = novos[0];
    var chave = g.data.slice(0, 7);
    var antes = totalDoMes(chave), tudoAntes = somaDeTudo();
    D.gastos = D.gastos.concat(novos);
    salvarGastos();
    formaEscolhida = "";
    if (D.ajustes.ultimaForma != null) { delete D.ajustes.ultimaForma; salvarAjustes(); }
    vibrar([20, 40, 20]);
    var quando = g.data === hoje() ? "" : " (" + descreverDia(g.data) + ")";
    var como = conta ? " · " + conta.emoji + " " + conta.nome + (novos.length > 1 ? " em " + novos.length + "x de " + formatarReais(novos[novos.length - 1].valor) : "") : "";
    // compra que já estava num pagamento feito (o acerto diminuiu)
    var coberto = valor - (somaDeTudo() - tudoAntes);
    var jaPago = conta && coberto > 0 ? "\n" + formatarReais(coberto) + " já estavam no que você pagou do " + conta.nome + " (" + MESES[+g.fatura.slice(5) - 1] + ")." : "";
    var ids = novos.map(function (x) { return x.id; });
    avisar("✔ Anotado! " + formatarReais(valor) + " em " + categoria(catId).nome + como + quando + jaPago + avisoDeLimite(antes, totalDoMes(chave), chave), function () {
      D.gastos = D.gastos.filter(function (x) { return ids.indexOf(x.id) < 0; });
      salvarGastos(); atualizarTudo(); avisar(ids.length > 1 ? "Pronto, tirei a compra e as parcelas." : "Pronto, tirei esse gasto.");
    });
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
    if (conta) { g.forma = conta.id; g.fatura = faturaDe(g.data, conta); }
    var chave = g.data.slice(0, 7);
    var antes = totalDoMes(chave);
    D.gastos.push(g); salvarGastos();
    vibrar([20, 40, 20]);
    atualizarTudo();
    avisar("✔ Anotado! " + formatarReais(g.valor) + " em " + categoria(g.cat).nome + (conta ? " · " + conta.emoji + " " + conta.nome : "") + avisoDeLimite(antes, antes + g.valor, chave), function () {
      D.gastos = D.gastos.filter(function (y) { return y.id !== g.id; });
      salvarGastos(); atualizarTudo(); avisar("Pronto, tirei esse gasto.");
    });
  }

  /* ---------------- Editar um gasto ---------------- */
  function parcelasQueFaltam(g) {
    return D.gastos.filter(function (x) { return x.grupo === g.grupo && x.parcela >= g.parcela; });
  }
  /* Parcela: "Só esta parcela" / "Todas as parcelas que faltam" / "Cancelar" */
  function perguntarParcela(g, texto, aoEscolher) {
    var j = abrirJanela(null);
    j.corpo.appendChild(el("p", "janela-pergunta", texto));
    j.corpo.appendChild(el("p", "parcelas-info", "Esta é a parcela " + g.parcela + " de " + g.parcelas + "."));
    j.botao("Só esta parcela", "botao-principal", function () { j.fechar(); aoEscolher([g]); });
    j.botao("Todas as parcelas que faltam", "botao-secundario", function () { j.fechar(); aoEscolher(parcelasQueFaltam(g)); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
  }
  function linhaDeFormas(atual, aoEscolher) {
    var caixa = el("div", "formas formas-janela");
    var lista = contasDeCompras();
    if (atual && !formaValida(atual)) lista = lista.concat([contaPorId(atual) || { id: atual, emoji: "🧾", nome: (D.nomesDeContasPagas[atual] || {}).nome || "Conta" }]);
    [{ id: "", emoji: "💵", nome: "Dinheiro ou Pix" }].concat(lista).forEach(function (c) {
      var b = el("button", "forma" + (c.id === (atual || "") ? " ativo" : ""), c.emoji + " " + c.nome);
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
        novo.valor = c; bValor.textContent = formatarReais(c);
      });
    });
    j.corpo.appendChild(bValor);
    // o valor do acerto é refeito pelo pagamento: não dá para mudar aqui
    if (g.acerto && contaDoAcerto(g)) {
      bValor.disabled = true;
      j.corpo.appendChild(el("p", "parcelas-info", "É o que você pagou a mais do que as compras anotadas. Para mudar, mude o pagamento em Contas."));
    }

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

    // pagamento de conta não tem "Pagou como?"
    if (!g.contaId && !g.acerto && (contasDeCompras().length || g.forma)) {
      j.corpo.appendChild(rotulo("Pagou como?"));
      j.corpo.appendChild(linhaDeFormas(novo.forma, function (f) { novo.forma = f; }));
    }

    j.corpo.appendChild(rotulo("Anotação (se quiser)"));
    var campoNota = el("input", "campo-texto campo-nota");
    campoNota.type = "text"; campoNota.maxLength = MAX_NOTA; campoNota.value = novo.nota; campoNota.placeholder = "Ex.: presente da Ana";
    j.corpo.appendChild(campoNota);

    j.corpo.appendChild(rotulo("Dia"));
    var campoDia = el("input", "campo-texto");
    // parcela de mês que vem pode ter data depois de hoje
    var maxDia = g.data > hoje() ? g.data : hoje();
    campoDia.type = "date"; campoDia.value = novo.data; campoDia.max = maxDia;
    campoDia.addEventListener("change", function () { if (campoDia.value) novo.data = campoDia.value > maxDia ? maxDia : campoDia.value; });
    j.corpo.appendChild(campoDia);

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
    j.botao("🗑️ Apagar este gasto", "botao-perigo-leve", function () { j.fechar(); pedirApagar(g); });
    j.botao("Cancelar", "botao-secundario", j.fechar);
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

  /* ---------------- Meu mês ---------------- */
  var mesVisto = mesAtual();
  var visao = "resumo";
  $("mesAnterior").addEventListener("click", function () { mesVisto = somarMes(mesVisto, -1); desenharMes(); });
  $("mesSeguinte").addEventListener("click", function () { mesVisto = somarMes(mesVisto, 1); desenharMes(); });
  document.querySelector(".segmentos").addEventListener("click", function (e) {
    var b = e.target.closest(".segmento");
    if (!b) return;
    visao = b.getAttribute("data-visao");
    desenharMes();
  });

  function desenharMes() {
    var agora = mesAtual();
    var chave = chaveMes(mesVisto.ano, mesVisto.mes);
    var chaveAgora = chaveMes(agora.ano, agora.mes);
    var ehAtual = chave === chaveAgora;
    $("mesNome").textContent = nomeMes(mesVisto);
    $("mesSeguinte").disabled = chave >= chaveAgora;
    desenharLembreteCopia();

    var doMes = gastosDoMes(chave);
    var total = doMes.reduce(function (s, g) { return s + g.valor; }, 0);
    $("mesTotal").textContent = formatarReais(total);

    // Limite
    var caixaLim = $("mesLimite");
    caixaLim.innerHTML = "";
    if (D.ajustes.limite) {
      var pct = total / D.ajustes.limite;
      var barra = el("div", "limite-barra " + nivelLimite(total));
      var enche = el("div"); enche.style.width = Math.min(100, Math.round(pct * 100)) + "%";
      barra.appendChild(enche);
      caixaLim.appendChild(barra);
      var resto = D.ajustes.limite - total;
      caixaLim.appendChild(el("button", "limite-texto",
        "Limite " + formatarReais(D.ajustes.limite) + " · " +
        (resto >= 0 ? "sobram " + formatarReais(resto) : "passou " + formatarReais(-resto)) + " ✏️"));
    } else {
      caixaLim.appendChild(el("button", "limite-texto", "🎯 Colocar um limite pro mês"));
    }

    // Comparação com o mês passado
    var anterior = somarMes(mesVisto, -1);
    var chaveAnt = chaveMes(anterior.ano, anterior.mes);
    var totalAnt = totalDoMes(chaveAnt);
    var comp = $("mesComparacao");
    comp.innerHTML = "";
    if (totalAnt > 0) {
      var base = totalAnt, frase = "Em " + MESES[anterior.mes] + " inteiro: " + formatarReais(totalAnt), comQue = "que em " + MESES[anterior.mes];
      if (ehAtual) {
        // T-10: no mês que ainda não acabou, compara com o mesmo pedaço do mês passado, e diz isso
        var diaHoje = new Date().getDate();
        var diaAnt = Math.min(diaHoje, diasNoMes(anterior)); // QA-06: no dia 31 não existe "31 de novembro"
        base = totalDoMes(chaveAnt, diaHoje);
        if (diaHoje < diasNoMes(anterior)) comQue = "que até o dia " + diaAnt + " de " + MESES[anterior.mes];
        frase = "Até o dia " + diaAnt + ", no mês passado, você tinha gasto " + formatarReais(base) +
          ". " + maiuscula(MESES[anterior.mes]) + " inteiro: " + formatarReais(totalAnt) + ".";
      }
      var dif = total - base;
      var linha = el("div", "comparacao-linha " + (dif > 0 ? "mais" : dif < 0 ? "menos" : "igual"));
      linha.appendChild(el("span", "comparacao-icone", dif > 0 ? "📈" : dif < 0 ? "📉" : "🟰"));
      linha.appendChild(el("strong", null, dif === 0 ? (comQue.indexOf("até") >= 0 ? "Igual ao que gastou " + comQue.slice(4) : "Igual ao mês passado") :
        formatarReais(Math.abs(dif)) + (dif > 0 ? " a mais " : " a menos ") + comQue + (dif < 0 ? " 👏" : "")));
      comp.appendChild(linha);
      comp.appendChild(el("small", null, frase));
    } else if (doMes.length) {
      comp.appendChild(el("small", null, doMes.length + (doMes.length === 1 ? " gasto anotado." : " gastos anotados.") + " No mês que vem dá pra comparar."));
    }

    // Abas da visão
    var segs = document.querySelectorAll(".segmento");
    for (var i = 0; i < segs.length; i++) segs[i].classList.toggle("ativo", segs[i].getAttribute("data-visao") === visao);
    $("visaoResumo").hidden = visao !== "resumo";
    $("visaoDias").hidden = visao !== "dias";

    if (!doMes.length) {
      var msg = ehAtual ? "Nada anotado ainda este mês. Toque em ✏️ Anotar para começar." : "Nada anotado neste mês.";
      $("visaoResumo").innerHTML = ""; $("visaoDias").innerHTML = "";
      $("visaoResumo").appendChild(el("div", "vazio", msg));
      $("visaoDias").appendChild(el("div", "vazio", msg));
      return;
    }
    desenharPorTipo(doMes, chaveAnt);
    desenharPorDia(doMes, ehAtual);
  }

  function desenharPorTipo(doMes, chaveAnt) {
    var chave = chaveMes(mesVisto.ano, mesVisto.mes);
    var somas = {}, somasAnt = {};
    doMes.forEach(function (g) { somas[g.cat] = (somas[g.cat] || 0) + g.valor; });
    gastosDoMes(chaveAnt).forEach(function (g) { somasAnt[g.cat] = (somasAnt[g.cat] || 0) + g.valor; });
    var tipos = Object.keys(somas).sort(function (a, b) { return somas[b] - somas[a]; });
    var caixa = $("visaoResumo");
    caixa.innerHTML = "";
    var maior = somas[tipos[0]] || 1;
    var linhasRosca = [];
    tipos.forEach(function (id) {
      var c = categoria(id);
      var linha = el("div", "tipo-linha");
      linhasRosca.push(linha);
      var cima = el("div", "tipo-cima");
      var em = el("span", "tipo-emoji", c.emoji);
      var nm = el("span", "nome", c.nome);
      var vl = el("span", "valor", formatarReais(somas[id]));
      cima.appendChild(em); cima.appendChild(nm); cima.appendChild(vl);
      var barra = el("div", "tipo-barra");
      var enche = el("div");
      enche.style.width = Math.max(4, Math.round(somas[id] / maior * 100)) + "%";
      enche.style.background = c.cor || "#999";
      barra.appendChild(enche);
      linha.appendChild(cima); linha.appendChild(barra);
      // T-14: tocar no tipo mostra os gastos dele no mês (funciona com ou sem a rosca)
      linha.classList.add("tipo-abre");
      linha.setAttribute("role", "button");
      linha.setAttribute("tabindex", "0");
      linha.setAttribute("aria-haspopup", "dialog");
      linha.setAttribute("aria-label", c.nome + ", " + formatarReais(somas[id]) + ". Toque para ver os gastos");
      linha.addEventListener("click", function () { verGastosDoTipo(id, chave); });
      linha.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); verGastosDoTipo(id, chave); }
      });
      if (somasAnt[id]) {
        var d = somas[id] - somasAnt[id];
        linha.appendChild(el("small", "tipo-antes", "Mês passado: " + formatarReais(somasAnt[id]) +
          (d === 0 ? "" : d > 0 ? " · ▲ " + formatarReais(d) + " a mais" : " · ▼ " + formatarReais(-d) + " a menos")));
      }
      caixa.appendChild(linha);
    });
    if (window.MGRosca && tipos.length) {
      var rosca = el("div", "rosca");
      caixa.insertBefore(rosca, caixa.firstChild);
      window.MGRosca.desenhar(rosca, tipos.map(function (id) {
        var c = categoria(id);
        return { nome: c.nome, emoji: c.emoji, cor: c.cor, valor: somas[id] };
      }), { linhas: linhasRosca, aoEscolher: function (i) { verGastosDoTipo(tipos[i], chave); } });
    }
  }

  /* Conteúdo de um gasto numa linha (desenho, valor, detalhe e anotação): Dia a dia, Procurar e Por tipo */
  function conteudoDoGasto(alvo, g, detalhe) {
    alvo.appendChild(el("span", "item-emoji", categoria(g.cat).emoji));
    var meio = el("span", "item-meio");
    meio.appendChild(el("strong", null, formatarReais(g.valor)));
    meio.appendChild(el("small", null, detalhe));
    if (g.nota) meio.appendChild(el("small", "item-nota", "📝 " + g.nota));
    alvo.appendChild(meio);
    return alvo;
  }
  function dataCurta(data) { var p = data.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  /* Botão de um gasto numa janela: tocar fecha a janela e abre "Mudar este gasto" */
  function botaoDoGasto(g, detalhe, j) {
    var b = conteudoDoGasto(el("button", "compra-item"), g, detalhe);
    b.type = "button";
    b.addEventListener("click", function () { j.fechar(); editarGasto(g); });
    return b;
  }
  function verGastosDoTipo(catId, chave) {
    var c = categoria(catId);
    var doTipo = gastosDoMes(chave).filter(function (g) { return g.cat === catId; })
      .sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : b.criado - a.criado; });
    var p = chave.split("-");
    var j = abrirJanela(c.emoji + " " + c.nome + " — " + MESES[+p[1] - 1]);
    var total = doTipo.reduce(function (s, g) { return s + g.valor; }, 0);
    j.corpo.appendChild(el("p", "procura-resumo", doTipo.length + (doTipo.length === 1 ? " gasto" : " gastos") + " · Total: " + formatarReais(total)));
    var lista = el("div", "lista-janela");
    doTipo.forEach(function (g) { lista.appendChild(botaoDoGasto(g, maiuscula(descreverDia(g.data)) + descreverForma(g), j)); });
    j.corpo.appendChild(lista);
    j.corpo.appendChild(el("p", "nota", "Toque num gasto para mudar ou apagar."));
    j.botao("Fechar", "botao-secundario", j.fechar);
    return j;
  }

  function desenharPorDia(doMes, ehAtual) {
    var caixa = $("visaoDias");
    caixa.innerHTML = "";
    var porDia = {};
    doMes.forEach(function (g) { (porDia[g.data] = porDia[g.data] || []).push(g); });
    var dias = Object.keys(porDia).sort().reverse();
    var totais = dias.map(function (d) { return porDia[d].reduce(function (s, g) { return s + g.valor; }, 0); });
    var maior = Math.max.apply(null, totais) || 1;
    var total = totais.reduce(function (a, b) { return a + b; }, 0);
    var nDias = ehAtual ? new Date().getDate() : diasNoMes(mesVisto);
    // T-24: diz de quantos dias é a média (com um gasto só no dia 1, "por dia" enganava)
    caixa.appendChild(el("div", "media", "Média de " + formatarReais(total / nDias) + " por dia" +
      (ehAtual ? (nDias === 1 ? " (só hoje)" : " (do dia 1 até hoje)") : " (" + nDias + " dias)")));

    dias.forEach(function (d, i) {
      var cab = el("div", "dia-cabeca");
      var cima = el("div", "dia-cima");
      cima.appendChild(el("span", "dia-nome", maiuscula(descreverDia(d))));
      cima.appendChild(el("strong", null, formatarReais(totais[i])));
      cab.appendChild(cima);
      var barra = el("div", "dia-barra");
      var enche = el("div"); enche.style.width = Math.max(3, Math.round(totais[i] / maior * 100)) + "%";
      barra.appendChild(enche);
      cab.appendChild(barra);
      caixa.appendChild(cab);

      porDia[d].sort(function (a, b) { return b.criado - a.criado; }).forEach(function (g) {
        var c = categoria(g.cat);
        var item = el("div", "item");
        var toque = el("button", "item-toque");
        toque.type = "button";
        toque.setAttribute("aria-label", "Mudar este gasto");
        conteudoDoGasto(toque, g, c.nome + descreverForma(g) + (g.contaId || g.acerto ? " · conta paga" : "") + " · toque para mudar");
        toque.addEventListener("click", function () { editarGasto(g); });
        var apagar = el("button", "item-apagar", "🗑️");
        apagar.type = "button";
        apagar.setAttribute("aria-label", "Apagar");
        apagar.addEventListener("click", function () { pedirApagar(g); });
        item.appendChild(toque); item.appendChild(apagar);
        caixa.appendChild(item);
      });
    });
  }

  /* ---------------- Procurar (todos os meses) ---------------- */
  function textoDoGasto(g) {
    var conta = g.forma ? (contaPorId(g.forma) || D.nomesDeContasPagas[g.forma]) : null;
    return semAcento([categoria(g.cat).nome, g.nota || "", conta ? conta.nome : "", g.nomeConta || ""].join(" "));
  }
  function procurarGastos(texto) {
    var palavras = semAcento(texto).split(/\s+/).filter(Boolean);
    if (!palavras.length) return [];
    return D.gastos.filter(function (g) {
      var t = textoDoGasto(g);
      return palavras.every(function (p) { return t.indexOf(p) >= 0; });
    }).sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : b.criado - a.criado; });
  }
  function abrirProcura(inicial) {
    var j = abrirJanela("🔎 Procurar gastos");
    var campo = el("input", "campo-texto campo-procurar");
    campo.type = "search"; campo.maxLength = 40; campo.value = inicial || "";
    campo.placeholder = "Ex.: farmácia, presente, cartão";
    campo.setAttribute("aria-label", "O que você procura?");
    campo.setAttribute("enterkeyhint", "search");
    j.corpo.appendChild(campo);
    var resumo = el("p", "procura-resumo");
    var lista = el("div", "procura-lista");
    j.corpo.appendChild(resumo); j.corpo.appendChild(lista);
    var LIMITE = 50;
    function mostrar() {
      lista.innerHTML = "";
      var achados = procurarGastos(campo.value);
      if (!campo.value.trim()) { resumo.textContent = "Escreva o tipo, a anotação ou o nome do cartão."; return; }
      if (!achados.length) { resumo.textContent = "Não achei nenhum gasto com “" + campo.value.trim() + "”."; return; }
      // R-11: parcelas que ainda não chegaram não somam no total (são ditas à parte)
      var h = hoje();
      var futuras = achados.filter(function (g) { return g.data > h; });
      var total = somar(achados) - somar(futuras);
      var qtd = achados.length - futuras.length;
      resumo.textContent = (qtd ? qtd + (qtd === 1 ? " gasto" : " gastos") + " · Total: " + formatarReais(total) : "Nenhum gasto até hoje") +
        // espaço que não quebra: "R$" e o número ficam na mesma linha
        (futuras.length ? ". E " + (futuras.length === 1 ? "1 parcela que ainda vai vir: " : futuras.length + " parcelas que ainda vão vir: ") + formatarReais(somar(futuras)).replace(" ", "\u00A0") : "");
      achados.slice(0, LIMITE).forEach(function (g) {
        lista.appendChild(botaoDoGasto(g, categoria(g.cat).nome + " · " + dataCurta(g.data) + descreverForma(g) + (g.data > h ? " · ainda vai vir" : ""), j));
      });
      if (achados.length > LIMITE) lista.appendChild(el("p", "nota", "Mostrando os " + LIMITE + " mais novos. O total conta todos."));
    }
    campo.addEventListener("input", mostrar);
    campo.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); try { campo.blur(); } catch (er) {} } });
    mostrar();
    j.botao("Fechar", "botao-secundario", j.fechar);
    try { campo.focus(); } catch (e) {}
    return { campo: campo, mostrar: mostrar };
  }
  $("btnProcurar").addEventListener("click", function () { abrirProcura(""); });

  /* ---------------- Lembrete de cópia (uma vez por mês) ---------------- */
  function diasDesde(data) {
    var p = data.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var h = new Date(); h.setHours(0, 0, 0, 0);
    return Math.round((h - d) / 86400000);
  }
  function precisaLembrarCopia() {
    if (!D.gastos.length) return false;
    var desde = [D.ajustes.ultimaCopia, D.ajustes.copiaAdiada, D.ajustes.inicio].filter(function (d) {
      return /^\d{4}-\d{2}-\d{2}$/.test(d || "");
    }).sort().pop();
    return !desde || diasDesde(desde) >= 30;
  }
  function desenharLembreteCopia() {
    var faixa = $("faixaCopia");
    faixa.innerHTML = "";
    faixa.hidden = !precisaLembrarCopia();
    if (faixa.hidden) return;
    faixa.appendChild(el("span", "faixa-copia-texto", "💾 Faz tempo que você não guarda uma cópia. Se o celular quebrar, a cópia salva seus gastos."));
    var guardar = el("button", "faixa-copia-sim", "Guardar uma cópia agora");
    guardar.type = "button";
    guardar.addEventListener("click", guardarCopia);
    var depois = el("button", "faixa-copia-depois", "Depois");
    depois.type = "button";
    depois.setAttribute("aria-label", "Lembrar depois");
    depois.addEventListener("click", function () {
      D.ajustes.copiaAdiada = hoje(); salvarAjustes(); desenharLembreteCopia();
    });
    faixa.appendChild(guardar); faixa.appendChild(depois);
  }
  function copiaGuardada() {
    D.ajustes.ultimaCopia = hoje(); salvarAjustes();
    desenharLembreteCopia();
  }

  /* ---------------- Limite do mês ---------------- */
  function mudarLimite() {
    pedirValor("Quanto você quer gastar por mês, no máximo?", D.ajustes.limite || 0, "Guardar limite", function (c) {
      D.ajustes.limite = c; salvarAjustes(); atualizarTudo();
      avisar("✔ Limite do mês: " + formatarReais(c) + ". Eu aviso quando chegar perto.");
    }, D.ajustes.limite ? { texto: "Tirar o limite", acao: function () {
      delete D.ajustes.limite; salvarAjustes(); atualizarTudo(); avisar("Limite tirado.");
    } } : null);
  }
  $("btnLimite").addEventListener("click", mudarLimite);
  $("mesLimite").addEventListener("click", function (e) { if (e.target.closest(".limite-texto")) mudarLimite(); });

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

  function pagamentosDaFatura(conta, chave) {
    return D.pagamentos.filter(function (p) { return p.contaId === conta.id && p.mesConta === chave; });
  }
  // pagamento do jeito antigo (gasto com contaId e mesConta) continua valendo
  function pagamentoAntigo(conta, chave) {
    for (var j = 0; j < D.gastos.length; j++) if (D.gastos[j].contaId === conta.id && D.gastos[j].mesConta === chave) return D.gastos[j];
    return null;
  }
  function pagamentoDe(conta, chave) { return pagamentosDaFatura(conta, chave)[0] || pagamentoAntigo(conta, chave); }
  function somar(lista) { return lista.reduce(function (s, x) { return s + x.valor; }, 0); }
  function comprasDaConta(conta, chave) {
    return D.gastos.filter(function (g) { return g.forma === conta.id && !g.acerto && faturaDoGasto(g) === chave; });
  }
  function devidoNoMes(conta, chave) { return somar(comprasDaConta(conta, chave)); }
  function quandoPagou(data) { return data === hoje() ? "hoje" : "dia " + (+data.slice(8)) + "/" + data.slice(5, 7); }
  /* Prazo pelo dia de vencimento: atrasada, logo (até 3 dias) ou aberta */
  function prazoConta(conta, m) {
    if (!conta.dia) return { tipo: "aberta", texto: "Sem dia certo" };
    var dia = Math.min(conta.dia, diasNoMes(m));
    var agora = new Date(); agora.setHours(0, 0, 0, 0);
    var dif = Math.round((new Date(m.ano, m.mes, dia) - agora) / 86400000);
    if (dif < 0) return { tipo: "atrasada", texto: "Venceu " + (dif === -1 ? "ontem" : "há " + (-dif) + " dias") + " (dia " + dia + ")", dif: dif };
    if (dif === 0) return { tipo: "logo", texto: "Vence hoje", dif: dif };
    if (dif <= 3) return { tipo: "logo", texto: dif === 1 ? "Vence amanhã" : "Vence em " + dif + " dias", dif: dif };
    return { tipo: "aberta", texto: "Vence dia " + dia, dif: dif };
  }
  /* Situação da conta num mês. Em todas: tipo (atrasada, logo, aberta, paga, nada), texto e falta
     (quanto ainda falta pagar; 0 se não sabe). Nas de compras também devido, pago e pags. */
  function situacaoConta(conta, m) {
    var chave = chaveMes(m.ano, m.mes);
    var antigo = pagamentoAntigo(conta, chave);
    var pags = pagamentosDaFatura(conta, chave);
    var pago = somar(pags);
    var ultimo = pags.slice().sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }).pop();
    if (conta.tipo === "compras") {
      var devido = devidoNoMes(conta, chave);
      var base = { devido: devido, pago: pago, pags: pags, falta: Math.max(0, devido - pago) };
      if (antigo) return Object.assign(base, { tipo: "paga", texto: "✔ Paga " + quandoPagou(antigo.data), valorPago: antigo.valor, falta: 0, antigo: antigo });
      if (pago > 0 && pago >= devido) return Object.assign(base, { tipo: "paga", texto: "✔ Paga " + quandoPagou(ultimo.data), valorPago: pago });
      // R-02/T-05: sem compra anotada e sem pagamento não tem nada atrasado
      if (!pago && !devido) return Object.assign(base, { tipo: "nada", texto: "Nada pra pagar este mês" });
      var prazo = prazoConta(conta, m);
      // R-04/T-07: pagou só uma parte: continua aberta, com o que falta
      if (pago) prazo.texto = "Já pagou " + formatarReais(pago) + " · " + prazo.texto.charAt(0).toLowerCase() + prazo.texto.slice(1);
      return Object.assign(base, prazo, { parte: pago > 0 });
    }
    if (antigo || pags.length) {
      var p = antigo || ultimo;
      return { tipo: "paga", texto: "✔ Paga " + quandoPagou(p.data), valorPago: antigo ? antigo.valor : pago, antigo: antigo, pags: pags, falta: 0 };
    }
    var dia = Math.min(conta.dia, diasNoMes(m));
    // QA-05: conta cadastrada depois do vencimento daquele mês não fica "atrasada" (e não entra no que falta)
    if (conta.dia && conta.criada && chave + "-" + String(dia).padStart(2, "0") < conta.criada) {
      if (chave < conta.criada.slice(0, 7)) return { tipo: "aberta", texto: "Ainda não estava cadastrada", fora: true, falta: 0 };
      var prox = somarMes(m, 1);
      return { tipo: "aberta", texto: "Primeiro vencimento: " + Math.min(conta.dia, diasNoMes(prox)) + " de " + MESES[prox.mes], fora: true, falta: 0 };
    }
    return Object.assign(prazoConta(conta, m), { falta: conta.valor || 0 });
  }
  /* T-04: conta de até 3 meses atrás que ficou sem pagar (fixa vencida, ou compras com algo a pagar) */
  function contasEsquecidas() {
    var m = mesAtual(), res = [];
    for (var k = 3; k >= 1; k--) {
      var mk = somarMes(m, -k);
      D.contas.forEach(function (c) {
        // só a partir de quando a conta existe (ou de quando ela começou a usar o app)
        var venc = chaveMes(mk.ano, mk.mes) + "-" + String(Math.min(c.dia || 31, diasNoMes(mk))).padStart(2, "0");
        if (c.tipo !== "compras" && venc < (c.criada || D.ajustes.inicio || "")) return;
        var s = situacaoConta(c, mk);
        var esquecida = c.tipo === "compras" ? s.tipo !== "paga" && s.falta > 0 : s.tipo === "atrasada";
        if (!esquecida) return;
        var quando = c.dia ? "Venceu dia " + Math.min(c.dia, diasNoMes(mk)) + "/" + String(mk.mes + 1).padStart(2, "0") : "Ainda não foi paga";
        // nas de compras o "Deve" já mostra quanto falta
        var texto = c.tipo === "compras" ? quando : "Falta pagar" + (s.falta ? " " + formatarReais(s.falta) : "") + " · " + quando.charAt(0).toLowerCase() + quando.slice(1);
        s = Object.assign({}, s, { tipo: "atrasada", texto: s.parte ? "Já pagou " + formatarReais(s.pago) + " · " + texto.charAt(0).toLowerCase() + texto.slice(1) : texto });
        res.push({ conta: c, s: s, m: mk, chave: chaveMes(mk.ano, mk.mes), anterior: true });
      });
    }
    return res;
  }
  function contasPreocupantes() {
    var m = mesAtual(), prox = somarMes(m, 1);
    return contasEsquecidas().concat(D.contas.map(function (c) {
      var s = situacaoConta(c, m);
      if (s.tipo === "atrasada" || s.tipo === "logo") return { conta: c, s: s };
      // QA-11: conta que vence dia 1º (ou 2, 3) do mês que vem avisa no fim deste mês
      var s2 = situacaoConta(c, prox);
      if (s2.tipo === "logo") return { conta: c, s: s2, mesQueVem: true };
      return null;
    }).filter(Boolean));
  }

  /* T-08: o que falta pagar em cada conta de compras: a fatura deste mês (se não está paga),
     as dos próximos meses e as que ficaram para trás (até 3 meses) */
  function quantoAindaDevo() {
    var agora = mesAtual();
    var chaveAgora = chaveMes(agora.ano, agora.mes);
    var desde = chaveMes(somarMes(agora, -3).ano, somarMes(agora, -3).mes);
    var res = [];
    contasDeCompras().forEach(function (c) {
      var meses = {};
      D.gastos.forEach(function (g) {
        if (g.forma !== c.id || g.acerto) return;
        var k = faturaDoGasto(g);
        if (k >= desde) meses[k] = true;
      });
      var comFalta = Object.keys(meses).sort().filter(function (k) {
        var p = k.split("-");
        return situacaoConta(c, { ano: +p[0], mes: +p[1] - 1 }).falta > 0;
      });
      // só a deste mês já aparece na própria conta
      if (!comFalta.some(function (k) { return k !== chaveAgora; })) return;
      var total = comFalta.reduce(function (s, k) {
        var p = k.split("-");
        return s + situacaoConta(c, { ano: +p[0], mes: +p[1] - 1 }).falta;
      }, 0);
      res.push({ conta: c, total: total, ultimo: comFalta[comFalta.length - 1] });
    });
    return res;
  }
  function desenharQuantoDevo() {
    var caixa = $("contasDevo");
    caixa.innerHTML = "";
    var itens = quantoAindaDevo();
    caixa.hidden = !itens.length;
    if (!itens.length) return;
    caixa.appendChild(el("strong", "devo-titulo", "Quanto ainda devo"));
    caixa.appendChild(el("small", "devo-sub", "Tudo que falta pagar, contando este mês"));
    itens.forEach(function (x) {
      var linha = el("div", "devo-linha");
      linha.appendChild(el("span", "devo-nome", x.conta.emoji + " " + x.conta.nome));
      linha.appendChild(el("strong", "devo-valor", formatarReais(x.total)));
      caixa.appendChild(linha);
      caixa.appendChild(el("small", "devo-fim", "Termina em " + nomeMesChave(x.ultimo)));
    });
  }

  function desenharContas() {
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

    var pagas = itens.filter(function (x) { return x.s.tipo === "paga"; });
    var pendentes = itens.filter(function (x) { return x.s.tipo !== "paga" && x.s.tipo !== "nada" && !x.s.fora; });
    var valorPago = itens.reduce(function (s, x) { return s + (x.s.tipo === "paga" ? x.s.valorPago : x.s.pago || 0); }, 0);
    var valorFalta = pendentes.reduce(function (s, x) { return s + x.s.falta; }, 0);
    resumo.appendChild(el("strong", null, !pendentes.length ? (pagas.length ? "Todas pagas! 🎉" : "Nada pra pagar este mês") : pagas.length + " de " + (pagas.length + pendentes.length) + " pagas"));
    if (valorPago || pendentes.length) resumo.appendChild(el("small", null, "Pago: " + formatarReais(valorPago) + (pendentes.length && valorFalta ? " · Falta mais ou menos " + formatarReais(valorFalta) : "")));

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
    marca.setAttribute("aria-label", s.tipo === "paga" ? "Desmarcar" : "Marcar como paga");
    var meio = el("button", "conta-meio");
    meio.type = "button";
    var nome = el("span", "conta-nome");
    nome.appendChild(el("span", "conta-emoji", c.emoji));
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
    baixo.appendChild(el("span", "conta-preco", s.tipo === "paga" ? formatarReais(s.valorPago) : !compras && c.valor ? formatarReais(c.valor) : ""));
    meio.appendChild(baixo);
    var editar = el("button", "conta-editar", "✏️");
    editar.type = "button"; editar.setAttribute("aria-label", "Mudar conta");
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
        var bPaguei = el("button", "conta-paguei", s.parte ? "✔ Paguei o resto" : "✔ Já paguei");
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

  function somaDeTudo() { return somar(D.gastos); }
  /* Último pagamento de uma conta fixa antes deste mês (para sugerir quando não tem valor fixo) */
  function ultimoPagamento(c, chave) {
    var achado = null;
    D.gastos.forEach(function (g) {
      if (g.contaId === c.id && ehMes(g.mesConta) && g.mesConta < chave && (!achado || g.mesConta > achado.mesConta)) achado = g;
    });
    return achado;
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
      avisar("✔ Pagamento de " + c.nome + " anotado: " + formatarReais(valor) + avisoDeLimite(antes, antes + valor, g.data.slice(0, 7)), function () {
        D.gastos = D.gastos.filter(function (x) { return x.id !== g.id; });
        salvarGastos(); atualizarTudo(); avisar("Pronto, desmarquei.");
      });
    }, null, info ? { info: info } : null);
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
      var texto = "✔ Pagamento de " + c.nome + " anotado: " + formatarReais(valor);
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
          dados.nome = s.nome; dados.emoji = s.emoji; campoNome.value = s.nome;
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

    j.corpo.appendChild(rotulo("Desenho"));
    var gradeEmoji = escolherEmoji(dados.emoji, function (e) { dados.emoji = e; });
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
        dados.valor = c; bValor.textContent = formatarReais(c);
      }, dados.valor ? { texto: "Sem valor fixo", acao: function () { dados.valor = 0; bValor.textContent = "Sem valor fixo"; } } : null);
    });
    j.corpo.appendChild(bValor);

    function mudarTipo(t) {
      dados.tipo = t;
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
      if (!nome) { campoNome.focus(); campoNome.classList.add("erro"); return; }
      if (nova) D.contas.push({ id: novoId(), nome: nome, emoji: dados.emoji, valor: dados.valor, dia: dados.dia, tipo: dados.tipo, criada: hoje() });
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
      salvarContas(); j.fechar(); atualizarTudo();
      avisar("✔ Conta " + (nova ? "cadastrada" : "mudada") + ": " + nome);
    });
    if (!nova) j.botao("🗑️ Apagar esta conta", "botao-perigo-leve", function () {
      var comCompras = D.gastos.some(function (g) { return g.forma === conta.id; });
      confirmar("Apagar a conta de " + conta.nome + "? " + (comCompras ? "As compras e os pagamentos já anotados continuam nos gastos." : "Os pagamentos já anotados continuam nos gastos."), "Sim, apagar", function () {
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
      : "🧾 " + p.length + " contas pra pagar logo" + (atrasada ? " (tem atrasada)" : "") + " ›";
  }
  $("faixaContas").addEventListener("click", function () {
    var p = contasPreocupantes();
    irParaAba("contas");
    if (p.length && p.every(function (x) { return x.mesQueVem; })) { mesContas = somarMes(mesAtual(), 1); desenharContas(); }
  });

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
      marca.appendChild(el("span", "lista-caixa", item.feito ? "✔" : ""));
      marca.appendChild(el("span", "lista-texto", item.texto));
      marca.addEventListener("click", function () { item.feito = !item.feito; salvarLista(); desenharLista(); vibrar(10); });
      var tirar = el("button", "lista-tirar", "✕");
      tirar.type = "button"; tirar.setAttribute("aria-label", "Tirar da lista");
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
      if (!nome) { campo.focus(); campo.classList.add("erro"); return; }
      // QA-12: não deixa ter dois tipos com o mesmo nome (sem acento e sem maiúscula)
      var igual = D.categorias.filter(function (c) { return c !== cat && semAcento(c.nome) === semAcento(nome); })[0];
      if (igual && igual.oculta && novo) {
        delete igual.oculta;
        salvarCategorias(); montarCategorias(); atualizarTudo(); j.fechar(); depois();
        if (daTelaDeAnotar && teclado.centavos() > 0) { anotarNoTipo(igual.id); return; }
        avisar("✔ " + igual.nome + " voltou para a lista.");
        return;
      }
      if (igual) {
        campo.classList.add("erro"); campo.focus();
        erroNome.textContent = "Já existe o tipo " + igual.nome + (igual.oculta ? " (nos tipos tirados)" : "") + ". Escolha outro nome.";
        erroNome.hidden = false;
        return;
      }
      var novoId_ = "c" + novoId();
      if (novo) D.categorias.push({ id: novoId_, nome: nome, emoji: dados.emoji, cor: dados.cor });
      else { cat.nome = nome; cat.emoji = dados.emoji; cat.cor = dados.cor; }
      salvarCategorias(); montarCategorias(); atualizarTudo(); j.fechar(); depois();
      if (novo && daTelaDeAnotar && teclado.centavos() > 0) { anotarNoTipo(novoId_); return; }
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

  /* ---------------- Telas e abas ---------------- */
  var TELA_DA_ABA = { anotar: "telaValor", mes: "telaMes", contas: "telaContas", lista: "telaLista" };
  function mostrarTela(id) {
    var telas = document.querySelectorAll(".tela");
    for (var i = 0; i < telas.length; i++) telas[i].classList.toggle("ativa", telas[i].id === id);
    var aba = id === "telaTipo" ? "anotar" : Object.keys(TELA_DA_ABA).filter(function (k) { return TELA_DA_ABA[k] === id; })[0];
    var abas = document.querySelectorAll(".aba");
    for (var j = 0; j < abas.length; j++) abas[j].classList.toggle("ativa", abas[j].getAttribute("data-aba") === aba);
    window.scrollTo(0, 0);
    var meio = document.querySelector("main");
    if (meio) meio.scrollTop = 0;
  }
  function irParaAba(aba) {
    tirarAviso();
    if (aba === "mes") { mesVisto = mesAtual(); desenharMes(); }
    if (aba === "contas") { mesContas = mesAtual(); ordemContas = null; desenharContas(); }
    if (aba === "lista") desenharLista();
    if (aba === "anotar" && $("telaTipo").classList.contains("ativa")) return mostrarTela("telaTipo");
    mostrarTela(TELA_DA_ABA[aba]);
  }
  document.querySelector(".barra").addEventListener("click", function (e) {
    var b = e.target.closest(".aba");
    if (b) irParaAba(b.getAttribute("data-aba"));
  });
  $("topoTotal").addEventListener("click", function () { irParaAba("mes"); });

  function atualizarTudo() {
    lembrarNomesDeContas();
    montarFormas();
    montarRepetir();
    atualizarTopo();
    atualizarAvisosContas();
    if ($("telaMes").classList.contains("ativa")) desenharMes();
    if ($("telaContas").classList.contains("ativa")) desenharContas();
  }

  /* ---------------- Aviso rápido ---------------- */
  /* T-13: o aviso fica embaixo, logo acima da barra de abas. Nas telas que rolam o conteúdo ganha
     espaço embaixo (classe com-aviso); na tela do valor ele sai ao tocar no teclado ou nele mesmo. */
  var tempoAviso = null, acaoDesfazer = null, segurandoAviso = false;
  function tirarAviso() {
    $("aviso").classList.remove("visivel");
    document.documentElement.classList.remove("com-aviso");
  }
  function esconderAviso() {
    if (segurandoAviso) { tempoAviso = setTimeout(esconderAviso, 1500); return; } // dedo em cima: espera
    tirarAviso(); acaoDesfazer = null;
  }
  function avisar(texto, desfazer) {
    if (erroAoGuardar && texto.indexOf("Não consegui guardar") < 0) return;
    $("avisoTexto").textContent = texto;
    acaoDesfazer = desfazer || null;
    $("avisoDesfazer").hidden = !desfazer;
    $("aviso").classList.add("visivel");
    document.documentElement.classList.add("com-aviso");
    document.documentElement.style.setProperty("--alt-aviso", ($("aviso").offsetHeight || 72) + 16 + "px");
    clearTimeout(tempoAviso);
    tempoAviso = setTimeout(esconderAviso, (desfazer ? 10000 : 4500) + (texto.indexOf("⚠️") >= 0 ? 3000 : 0));
  }
  ["pointerdown", "touchstart"].forEach(function (ev) {
    $("aviso").addEventListener(ev, function () { segurandoAviso = true; }, { passive: true });
  });
  ["pointerup", "pointercancel", "pointerleave", "touchend", "touchcancel"].forEach(function (ev) {
    $("aviso").addEventListener(ev, function () { segurandoAviso = false; }, { passive: true });
  });
  $("avisoDesfazer").addEventListener("click", function () {
    var f = acaoDesfazer; acaoDesfazer = null;
    tirarAviso();
    if (f) f();
  });
  // tocar no texto do aviso também o fecha (o Desfazer continua sendo o botão)
  $("aviso").addEventListener("click", function (e) {
    if (e.target.closest("#avisoDesfazer")) return;
    clearTimeout(tempoAviso); segurandoAviso = false; tirarAviso(); acaoDesfazer = null;
  });
  // começou a digitar o próximo gasto: o aviso sai da frente do botão "Foi com o quê?"
  $("tecladoPrincipal").addEventListener("click", function (e) {
    if (!e.target.closest(".tecla, .visor-limpar") || !$("aviso").classList.contains("visivel")) return;
    clearTimeout(tempoAviso); segurandoAviso = false; tirarAviso(); acaoDesfazer = null;
  });
  document.addEventListener("keydown", function (e) {
    if (/^[0-9,.]$/.test(e.key) && $("telaValor").classList.contains("ativa") && $("aviso").classList.contains("visivel") && !janelasAbertas.length) {
      clearTimeout(tempoAviso); tirarAviso(); acaoDesfazer = null;
    }
  });

  /* ---------------- Mensagem de presente ---------------- */
  function mostrarPresente() {
    $("presenteTitulo").textContent = "Feliz Natal, " + (CFG.nomeDela || "Mãe") + "!";
    $("presenteMensagem").textContent = CFG.mensagem || "";
    $("presenteAssinatura").textContent = CFG.assinatura || "";
    var neve = document.querySelector(".neve");
    neve.innerHTML = "";
    for (var i = 0; i < 28; i++) {
      var f = el("span", "floco", "❄");
      f.style.left = Math.random() * 100 + "%";
      f.style.fontSize = (10 + Math.random() * 16) + "px";
      f.style.animationDuration = (6 + Math.random() * 8) + "s";
      f.style.animationDelay = (-Math.random() * 12) + "s";
      f.style.setProperty("--vento", (Math.random() * 60 - 30) + "px");
      neve.appendChild(f);
    }
    $("presente").hidden = false;
  }
  $("btnComecar").addEventListener("click", function () {
    $("presente").hidden = true;
    document.querySelector(".neve").innerHTML = "";
    try { localStorage.setItem(K.presente, "1"); } catch (e) {}
  });
  $("btnVerMensagem").addEventListener("click", mostrarPresente);

  /* ---------------- Cópia de segurança ---------------- */
  function guardarCopia() {
    var conteudo = JSON.stringify({
      app: "meus-gastos", versao: 3, guardadoEm: new Date().toISOString(),
      gastos: D.gastos, categorias: D.categorias, contas: D.contas, lista: D.lista, ajustes: D.ajustes, pagamentos: D.pagamentos,
      aparencia: aparenciaValida(ler(K.aparencia, {})) // R-21: letra e contraste vão junto
    });
    var nome = "meus-gastos-" + hoje() + ".json";
    var arquivo;
    try { arquivo = new File([conteudo], nome, { type: "application/json" }); } catch (e) {}
    if (arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      navigator.share({ files: [arquivo], title: "Cópia dos meus gastos" }).then(copiaGuardada).catch(function () {});
      return;
    }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([conteudo], { type: "application/json" }));
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    copiaGuardada();
    avisar("Cópia guardada nos Downloads.");
  }
  $("btnCopia").addEventListener("click", guardarCopia);
  // Quando o celular deixa mandar o arquivo (WhatsApp, Drive…), o botão diz isso
  (function () {
    try {
      var teste = new File(["{}"], "meus-gastos.json", { type: "application/json" });
      if (navigator.canShare && navigator.canShare({ files: [teste] })) $("btnCopia").textContent = "💾 Guardar uma cópia (mandar pelo WhatsApp ou salvar)";
    } catch (e) {}
  })();
  /* Só o que aparencia.js entende: letra normal/grande/muito, contraste e ajuda vista (sim ou não) */
  function aparenciaValida(a) {
    var r = {};
    if (!a || typeof a !== "object" || Array.isArray(a)) return r;
    if (a.letra === "normal" || a.letra === "grande" || a.letra === "muito") r.letra = a.letra;
    if (typeof a.contraste === "boolean") r.contraste = a.contraste;
    if (typeof a.ajudaVista === "boolean") r.ajudaVista = a.ajudaVista;
    return r;
  }
  /* R-21: na recuperação, a letra e o contraste da cópia valem se aqui ainda não foram escolhidos */
  function recuperarAparencia(daCopia) {
    var aqui = aparenciaValida(ler(K.aparencia, {})), veio = aparenciaValida(daCopia), mudou = false;
    Object.keys(veio).forEach(function (k) { if (!(k in aqui)) { aqui[k] = veio[k]; mudou = true; } });
    if (!mudou) return;
    var atual = ler(K.aparencia, {});
    if (!atual || typeof atual !== "object" || Array.isArray(atual)) atual = {};
    Object.keys(aqui).forEach(function (k) { atual[k] = aqui[k]; });
    gravar(K.aparencia, atual);
    if (window.MGAparencia) window.MGAparencia.aplicar(window.MGAparencia.ler());
  }
  function ehTexto(v, max) { return typeof v === "string" && v.length > 0 && v.length <= (max || 60); }
  /* QA-08: data que existe de verdade (2026-13-45 não) */
  function ehData(v) {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var p = v.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.getFullYear() === +p[0] && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2];
  }
  /* id de tipo ou conta: só letras, números, - e _ (nada de "__novo", "conta:x", "__proto__") */
  function ehMes(v) { return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v); }
  function ehInteiro(v, min, max) { return typeof v === "number" && Math.floor(v) === v && v >= min && v <= max; }
  function ehIdSimples(v) { return typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(v); }
  $("arquivoCopia").addEventListener("change", function () {
    var arq = this.files && this.files[0];
    this.value = "";
    if (!arq) return;
    var leitor = new FileReader();
    leitor.onload = function () {
      try {
        var d = JSON.parse(leitor.result);
        var listaG = Array.isArray(d) ? d : d.gastos;
        if (!Array.isArray(listaG)) throw new Error("formato");
        // R-06/T-03: conta da cópia que já existe aqui (mesmo id, ou mesmo nome sem acento e mesmo tipo)
        // não é duplicada: o que aponta para ela passa a apontar para a daqui
        var idDaqui = Object.create(null);
        if (Array.isArray(d.contas)) d.contas.forEach(function (c) {
          if (!c || !ehIdSimples(c.id) || !ehTexto(c.nome, 30) || idDaqui[c.id]) return;
          var tipo = tipoDeConta(c), dia = +c.dia === 0 ? 0 : limitarDia(c.dia);
          var daqui = contaPorId(c.id) || D.contas.filter(function (x) { return semAcento(x.nome) === semAcento(c.nome) && x.tipo === tipo; })[0];
          if (daqui) {
            idDaqui[c.id] = daqui.id;
            // celular novo: a conta que veio pronta (sem dia) fica com o dia e a data da cópia
            if (!daqui.dia && dia) daqui.dia = dia;
            if (ehData(c.criada) && (!daqui.criada || c.criada < daqui.criada)) daqui.criada = c.criada;
            return;
          }
          idDaqui[c.id] = c.id;
          D.contas.push(Object.assign({ id: c.id, nome: c.nome, emoji: ehTexto(c.emoji, 12) ? c.emoji : "🧾", valor: Math.max(0, Math.round(+c.valor || 0)), dia: dia,
            tipo: tipo }, ehData(c.criada) ? { criada: c.criada } : {}));
        });
        function idConta(id) { return idDaqui[id] || id; }
        var tem = Object.create(null);
        D.gastos.forEach(function (g) { tem[g.id] = true; });
        var novos = listaG.filter(function (g) {
          // o acerto não vem da cópia: é refeito pelos pagamentos (R-12)
          var ok = g && ehTexto(g.id) && !tem[g.id] && typeof g.valor === "number" && g.valor > 0 &&
            ehData(g.data) && ehTexto(g.cat) && g.acerto !== true;
          if (ok) tem[g.id] = true; // dois com o mesmo id no arquivo: fica só o primeiro
          return ok;
        }).map(function (g) {
          var cat = g.cat.indexOf("conta:") === 0 ? "conta:" + idConta(g.cat.slice(6)) : g.cat;
          var n = { id: g.id, valor: Math.round(g.valor), cat: cat, data: g.data, criado: +g.criado || Date.now() };
          if (ehIdSimples(g.contaId) && ehMes(g.mesConta)) {
            n.contaId = idConta(g.contaId); n.mesConta = g.mesConta;
          }
          // versão 3: forma (cartão/crediário), fatura, parcelas e anotação
          if (ehIdSimples(g.forma)) n.forma = idConta(g.forma);
          if (n.contaId || n.forma) {
            if (ehTexto(g.nomeConta, 30)) n.nomeConta = g.nomeConta;
            if (ehTexto(g.emojiConta, 12)) n.emojiConta = g.emojiConta;
          }
          if (n.forma && ehTexto(g.grupo) && ehInteiro(g.parcelas, 2, 60) && ehInteiro(g.parcela, 1, g.parcelas)) {
            n.grupo = g.grupo; n.parcela = g.parcela; n.parcelas = g.parcelas;
          }
          if (n.forma) n.fatura = ehMes(g.fatura) ? g.fatura : null;
          if (typeof g.nota === "string" && g.nota.trim()) n.nota = g.nota.trim().slice(0, MAX_NOTA);
          return n;
        });
        if (Array.isArray(d.categorias)) d.categorias.forEach(function (c) {
          if (c && ehIdSimples(c.id) && ehTexto(c.nome, 30) && ehTexto(c.emoji, 12) && !D.categorias.some(function (x) { return x.id === c.id; }))
            D.categorias.push({ id: c.id, nome: c.nome, emoji: c.emoji, cor: /^#[0-9a-fA-F]{6}$/.test(c.cor) ? c.cor : "#9E9E9E", oculta: !!c.oculta });
        });
        var novosPag = 0;
        if (Array.isArray(d.pagamentos)) d.pagamentos.forEach(function (p) {
          if (!p || !ehTexto(p.id) || !ehIdSimples(p.contaId) || !ehMes(p.mesConta) || typeof p.valor !== "number" || !(p.valor > 0) || !ehData(p.data)) return;
          var contaId = idConta(p.contaId);
          // o mesmo pagamento (ou um desta conta e mês que já está aqui) não entra duas vezes
          if (D.pagamentos.some(function (x) { return x.id === p.id || (x.contaId === contaId && x.mesConta === p.mesConta && !x.daCopia); })) return;
          D.pagamentos.push({ id: p.id, contaId: contaId, mesConta: p.mesConta, valor: Math.round(p.valor), data: p.data, daCopia: true });
          novosPag++;
        });
        D.pagamentos.forEach(function (p) { delete p.daCopia; });
        // compra sem fatura na cópia (antiga): pela regra, ou no mês dela se esse mês foi pago
        novos.forEach(function (g) { if (g.fatura === null) delete g.fatura; });
        darFaturas(novos, D.gastos.concat(novos));
        D.gastos = D.gastos.concat(novos);
        if (Array.isArray(d.lista)) d.lista.forEach(function (i) {
          if (i && ehTexto(i.texto) && !D.lista.some(function (x) { return x.texto.toLowerCase() === i.texto.toLowerCase(); }))
            D.lista.push({ id: novoId(), texto: i.texto, feito: !!i.feito });
        });
        if (d.ajustes && !D.ajustes.limite && +d.ajustes.limite > 0) D.ajustes.limite = Math.round(+d.ajustes.limite);
        if (d.aparencia) recuperarAparencia(d.aparencia);
        salvarGastos(); salvarCategorias(); salvarContas(); salvarLista(); salvarAjustes(); salvarPagamentos();
        montarCategorias(); atualizarTudo(); desenharLista();
        avisar(novos.length ? "Recuperei " + novos.length + (novos.length === 1 ? " gasto." : " gastos.") +
          (novosPag ? " E " + novosPag + (novosPag === 1 ? " conta paga." : " contas pagas.") : "") : "Esses gastos já estavam aqui.");
      } catch (e) {
        avisar("Não consegui ler esse arquivo.");
      }
    };
    leitor.readAsText(arq);
  });

  /* ---------------- Instalar e funcionar sem internet ---------------- */
  var pedidoInstalar = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); pedidoInstalar = e; $("btnInstalar").hidden = false;
  });
  $("btnInstalar").addEventListener("click", function () {
    if (!pedidoInstalar) return;
    pedidoInstalar.prompt();
    pedidoInstalar.userChoice.finally(function () { pedidoInstalar = null; $("btnInstalar").hidden = true; });
  });
  window.addEventListener("appinstalled", function () { $("btnInstalar").hidden = true; });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) atualizarTudo(); });

  /* ---------------- Começo ---------------- */
  iniciado = true;
  montarCategorias();
  desenharLista();
  atualizarTudo();
  var jaViu = false;
  try { jaViu = localStorage.getItem(K.presente) === "1"; } catch (e) {}
  if (!jaViu) mostrarPresente();
})();
