/* Meus Gastos — guardar e ler no celular (localStorage, chaves meusGastos.*), migrações e os dados em memória.
   MG.dados guarda o estado: gastos, categorias, contas, pagamentos, lista, ajustes e nomesDeContasPagas.
   carregar() (chamado pelo js/app.js ao abrir) lê tudo, conserta o que veio estragado e faz as migrações.
   Nunca mude chaves ou formato sem migração. */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas;
  var CFG = window.CONFIG || {};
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
  /* erroAoGuardar (QA-04): se não deu para guardar, esse aviso não pode ser escondido pelo "✔ Anotado!"
     que vem logo depois (o js/aviso.js olha aqui). iniciado: o app já abriu (js/app.js marca). */
  var estado = { erroAoGuardar: false, iniciado: false };
  var MAX_NOTA = 40; // anotação de um gasto: até 40 letras

  /* ---------------- Guardar e ler ---------------- */
  function ler(chave, padrao) {
    try {
      var v = JSON.parse(localStorage.getItem(chave));
      return v == null ? padrao : v;
    } catch (e) { return padrao; }
  }
  function gravar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); return true; }
    catch (e) {
      estado.erroAoGuardar = true;
      voltarAoGuardado(chave);
      MG.aviso.avisar("⚠️ Não consegui guardar. O celular pode estar sem espaço.");
      setTimeout(function () { estado.erroAoGuardar = false; }, 0);
      return false;
    }
  }
  /* R-13: o que não foi guardado também sai da memória (senão contava nos totais até fechar o app
     e sumia depois). Volta ao que está guardado no celular. Só depois de o app abrir. */
  function voltarAoGuardado(chave) {
    if (!estado.iniciado) return;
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

  /* ---------------- Abrir: ler tudo, consertar e migrar ---------------- */
  function carregar() {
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
    D.contas = ler(K.contas, null);
    var contasMudaram = false;
    if (!Array.isArray(D.contas)) {
      D.contas = [];
      (CFG.contasIniciais || []).forEach(function (c) {
        var id = C.idFixo(c);
        if (!id || D.contas.some(function (x) { return x.id === id; })) id = U.novoId();
        D.contas.push({ id: id, nome: c.nome, emoji: c.emoji || "🧾", valor: Math.round((+c.valor || 0) * 100), dia: +c.dia === 0 ? 0 : U.limitarDia(c.dia), tipo: C.tipoDeConta(c), criada: U.hoje() });
      });
      gravar(K.contas, D.contas);
    } else {
      D.contas = D.contas.filter(function (c) { return c && typeof c === "object" && typeof c.id === "string" && typeof c.nome === "string"; });
      D.contas.forEach(function (c) { if (c.tipo !== "fixa" && c.tipo !== "compras") { c.tipo = C.tipoPeloNome(c); contasMudaram = true; } });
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
      var id = C.idFixo(ci);
      if (!id || D.contas.some(function (c) { return c.id === id; })) return;
      // id aleatório antigo (novoId tem mais de 10 letras); um id escolhido de propósito não é mexido
      var achada = D.contas.filter(function (c) { return /^[a-z0-9]{10,}$/.test(c.id) && U.semAcento(c.nome) === U.semAcento(ci.nome) && c.tipo === C.tipoDeConta(ci); })[0];
      if (achada) trocarIdConta(achada, id);
    });
    /* Fatura: cada compra no cartão ou no crediário guarda em que mês vai ser paga (campo fatura). */
    if (C.darFaturas(D.gastos, D.gastos, D)) gastosMudaram = true;
    if (refazerAcertos()) gastosMudaram = true;
    if (contasMudaram) gravar(K.contas, D.contas);
    if (pagamentosMudaram) gravar(K.pagamentos, D.pagamentos);
    if (gastosMudaram) gravar(K.gastos, D.gastos);
    D.lista = ler(K.lista, []);
    if (!Array.isArray(D.lista)) D.lista = [];
    D.ajustes = ler(K.ajustes, {});
    if (!D.ajustes || typeof D.ajustes !== "object" || Array.isArray(D.ajustes)) D.ajustes = {};
    // desde quando ela usa o app (para o lembrete de cópia): o gasto mais antigo ou hoje
    if (!/^\d{4}-\d{2}-\d{2}$/.test(D.ajustes.inicio || "")) {
      D.ajustes.inicio = D.gastos.reduce(function (m, g) { return g.data < m ? g.data : m; }, U.hoje());
      gravar(K.ajustes, D.ajustes);
    }
    D.nomesDeContasPagas = Object.create(null); // R-14: chave vinda do arquivo ("__proto__") não mexe em nada
    lembrarNomesDeContas();
  }

  /* O acerto (o que foi pago a mais que as compras de uma fatura) é refeito a cada gravação (js/contas.js) */
  function refazerAcertos() {
    var r = C.recalcularAcertos(D, D.nomesDeContasPagas);
    D.gastos = r.gastos;
    return r.mudou;
  }
  function salvarGastos() { refazerAcertos(); if (gravar(K.gastos, D.gastos)) pedirPersistencia(); }
  function salvarCategorias() { gravar(K.categorias, D.categorias); }
  function salvarContas() { gravar(K.contas, D.contas); }
  function salvarLista() { gravar(K.lista, D.lista); }
  function salvarAjustes() { gravar(K.ajustes, D.ajustes); }
  function salvarPagamentos() { gravar(K.pagamentos, D.pagamentos); if (refazerAcertos()) gravar(K.gastos, D.gastos); }

  /* ---------------- Consultas nos dados (nomes, tipos, contas) ---------------- */
  function contaPorId(id) { return C.contaPorId(D.contas, id); }
  function contasDeCompras() { return C.contasDeCompras(D.contas); }
  /* Conta de compras (cartão, crediário) com esse id, ou null */
  function formaValida(id) { var c = id && contaPorId(id); return c && c.tipo === "compras" ? c : null; }
  function categoria(id) {
    for (var i = 0; i < D.categorias.length; i++) if (D.categorias[i].id === id) return D.categorias[i];
    if (id && id.indexOf("conta:") === 0) {
      var cid = id.slice(6);
      // U-06: no cartão e no crediário o gasto "conta:" é só o que ela pagou além das compras anotadas
      for (var j = 0; j < D.contas.length; j++) if (D.contas[j].id === cid) return { id: id, nome: D.contas[j].nome + (D.contas[j].tipo === "compras" ? " (não anotado)" : ""), emoji: D.contas[j].emoji, cor: "#F9A825" };
      var antigo = D.nomesDeContasPagas[cid];
      if (antigo) return { id: id, nome: antigo.nome, emoji: antigo.emoji, cor: "#F9A825" };
      return { id: id, nome: "Conta", emoji: "🧾", cor: "#F9A825" };
    }
    if (id === "contas") return { id: id, nome: "Contas", emoji: "🧾", cor: "#FBC02D" };
    return { id: id, nome: "Outros", emoji: "✨", cor: "#9E9E9E" };
  }
  function categoriasVisiveis() { return D.categorias.filter(function (c) { return !c.oculta; }); }
  // QA-03: o nome de uma conta apagada vem do próprio gasto (pagamento ou acerto); refeito a cada mudança
  function lembrarNomesDeContas() {
    D.gastos.forEach(function (g) {
      // R-18: compra de uma conta de compras apagada guarda o nome dela também (campo forma)
      var cid = g.contaId || (g.cat && g.cat.indexOf("conta:") === 0 ? g.cat.slice(6) : "") || g.forma;
      if (cid && g.nomeConta) D.nomesDeContasPagas[cid] = { nome: g.nomeConta, emoji: g.emojiConta || "🧾" };
    });
  }
  /* " · 💳 Cartão de crédito · parcela 2 de 3" (vazio se foi em dinheiro) */
  function descreverForma(g) {
    if (!g.forma) return "";
    var c = contaPorId(g.forma) || D.nomesDeContasPagas[g.forma];
    return (c ? " · " + c.emoji + " " + c.nome : "") + (g.parcelas > 1 ? " · parcela " + g.parcela + " de " + g.parcelas : "");
  }
  function somaDeTudo() { return C.somar(D.gastos); }

  MG.armazem = {
    K: K, estado: estado, MAX_NOTA: MAX_NOTA, ler: ler, gravar: gravar, carregar: carregar, gastoValido: gastoValido,
    salvarGastos: salvarGastos, salvarCategorias: salvarCategorias, salvarContas: salvarContas,
    salvarLista: salvarLista, salvarAjustes: salvarAjustes, salvarPagamentos: salvarPagamentos,
    contaPorId: contaPorId, contasDeCompras: contasDeCompras, formaValida: formaValida,
    categoria: categoria, categoriasVisiveis: categoriasVisiveis, lembrarNomesDeContas: lembrarNomesDeContas,
    descreverForma: descreverForma, somaDeTudo: somaDeTudo
  };
})(window.MG = window.MG || {});
