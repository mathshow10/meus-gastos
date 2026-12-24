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
    estragadosOutros: "meusGastos.estragadosOutros", // o que veio estragado nas outras chaves (texto ou itens), para recuperar à mão
    aparencia: "meusGastos.aparencia" // de aparencia.js (letra, contraste, ajuda vista)
  };
  /* erroAoGuardar (QA-04): se não deu para guardar, esse aviso não pode ser escondido pelo "✔ Anotado!"
     que vem logo depois (o js/aviso.js olha aqui). iniciado: o app já abriu (js/app.js marca). */
  var estado = { erroAoGuardar: false, iniciado: false };
  var MAX_NOTA = 40; // anotação de um gasto: até 40 letras

  /* ---------------- Guardar e ler ---------------- */
  /* Espaço (docs/ROBUSTEZ.md): o navegador dá uns 5 milhões de letras por site (o Chrome conta chave + valor).
     tamanhos guarda quantas letras tem cada chave nossa (lido ao abrir, atualizado a cada gravação);
     outros: o resto do site (outros apps no mesmo endereço), medido ao abrir. */
  var LIMITE_ESPACO = 5 * 1024 * 1024, tamanhos = Object.create(null), outros = 0;
  /* Chave que não pode ser regravada: veio estragada e não deu para guardar uma cópia dela à parte */
  var protegidas = Object.create(null);
  /* Lê uma chave uma vez só: { cru: o texto guardado (ou null), v: o valor (undefined se o texto não é JSON) } */
  function analisar(chave) {
    var cru = null, v;
    try { cru = localStorage.getItem(chave); } catch (e) {}
    tamanhos[chave] = cru == null ? 0 : chave.length + cru.length;
    try { v = JSON.parse(cru); } catch (e) { v = undefined; }
    return { cru: cru, v: v };
  }
  function ler(chave, padrao) { var v = analisar(chave).v; return v == null ? padrao : v; }
  function gravar(chave, valor) {
    try {
      if (protegidas[chave]) throw new Error("protegida");
      var t = JSON.stringify(valor);
      localStorage.setItem(chave, t);
      tamanhos[chave] = chave.length + t.length;
      return true;
    }
    catch (e) {
      estado.erroAoGuardar = true;
      voltarAoGuardado(chave);
      MG.aviso.avisar(espacoUsado() >= 0.95 ? "⚠️ Não consegui guardar: o espaço do app no celular acabou. Guarde uma cópia." : "⚠️ Não consegui guardar. O celular pode estar sem espaço.");
      setTimeout(function () { estado.erroAoGuardar = false; }, 0);
      return false;
    }
  }
  /* Quanto do espaço do site já está usado (0 a 1, mais ou menos) */
  function espacoUsado() {
    var s = outros;
    for (var k in tamanhos) s += tamanhos[k];
    return s / LIMITE_ESPACO;
  }
  function medirOutros() {
    outros = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k in tamanhos) continue;
        var t = localStorage.getItem(k);
        outros += k.length + (t ? t.length : 0);
      }
    } catch (e) {}
  }
  /* Guarda à parte o que veio estragado numa chave (o texto como estava, ou os itens que não deu para usar).
     Se não couber, a chave fica protegida: o app abre, mas não grava por cima (nada se perde). */
  function guardarEstragado(chave, coisa) {
    var lista = ler(K.estragadosOutros, []);
    if (!Array.isArray(lista)) lista = [lista];
    var t = JSON.stringify(coisa);
    if (lista.some(function (x) { return x && x.chave === chave && JSON.stringify(x.valor) === t; })) return;
    lista.push({ chave: chave, em: U.hoje(), valor: coisa });
    try {
      var texto = JSON.stringify(lista);
      localStorage.setItem(K.estragadosOutros, texto);
      tamanhos[K.estragadosOutros] = K.estragadosOutros.length + texto.length;
    } catch (e) { protegidas[chave] = true; }
  }
  /* Lê uma chave que deve ser uma lista. Texto que não é JSON (ou não é lista) vai para estragadosOutros.
     valido(item): itens que não passam vão para estragadosOutros; devolve só os bons (ou null se não tinha nada). */
  function lerLista(chave, valido) {
    var r = analisar(chave), v = r.v;
    if (r.cru != null && r.cru !== "null" && !Array.isArray(v)) { guardarEstragado(chave, r.cru); return null; }
    if (!Array.isArray(v)) return null;
    if (!valido) return v;
    var ruins = v.filter(function (x) { return !valido(x); });
    if (ruins.length) guardarEstragado(chave, ruins);
    return ruins.length ? v.filter(valido) : v;
  }
  /* R-13: o que não foi guardado também sai da memória (senão contava nos totais até fechar o app
     e sumia depois). Volta ao que está guardado no celular. Só depois de o app abrir. */
  function voltarAoGuardado(chave) {
    if (!estado.iniciado) return;
    lerDeNovo(chave);
  }
  /* Lê de novo uma chave para a memória (depois de gravar que falhou, ou quando outra janela do app mudou) */
  function lerDeNovo(chave) {
    var lista0 = function (k, valido) { var v = ler(k, []); return Array.isArray(v) ? v.filter(valido) : []; };
    if (chave === K.gastos) { D.gastos = lista0(K.gastos, gastoValido); C.darFaturas(D.gastos, D.gastos, D); }
    else if (chave === K.pagamentos) D.pagamentos = lista0(K.pagamentos, VALIDOS.pagamentos);
    else if (chave === K.contas) D.contas = lista0(K.contas, VALIDOS.contas);
    else if (chave === K.lista) D.lista = lista0(K.lista, VALIDOS.lista);
    else if (chave === K.categorias) { var c = lista0(K.categorias, VALIDOS.categorias); if (c.length) D.categorias = c; }
    else if (chave === K.ajustes) { var a = ler(K.ajustes, {}); D.ajustes = a && typeof a === "object" && !Array.isArray(a) ? a : {}; }
    else { ler(chave, null); return false; }
    if (chave === K.gastos) lembrarNomesDeContas();
    return true;
  }

  /* Duas janelas (abas) do app abertas ao mesmo tempo: quando a outra grava, esta lê de novo o que mudou,
     na hora (antes de qualquer toque aqui), para nunca gravar por cima com dados velhos. A tela é redesenhada
     logo depois (MG.app.mudouEmOutraJanela). Tudo apagado na outra (clear): abre tudo de novo. */
  window.addEventListener("storage", function (e) {
    if (!estado.iniciado) return;
    try { if (e.storageArea && e.storageArea !== localStorage) return; } catch (er) { return; }
    if (e.key != null && String(e.key).indexOf("meusGastos.") !== 0) { medirOutros(); return; }
    var dados = e.key == null ? (carregar(), true) : lerDeNovo(e.key);
    if (e.key === K.aparencia && window.MGAparencia) window.MGAparencia.aplicar(window.MGAparencia.ler());
    if (dados && MG.app && MG.app.mudouEmOutraJanela) MG.app.mudouEmOutraJanela();
  });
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

  /* Itens que dá para usar em cada lista (o resto vai para estragadosOutros ao abrir) */
  var VALIDOS = {
    categorias: function (c) { return !!c && typeof c === "object" && U.ehTexto(c.id, 40) && typeof c.nome === "string" && c.nome !== ""; },
    contas: function (c) { return !!c && typeof c === "object" && typeof c.id === "string" && typeof c.nome === "string"; },
    pagamentos: function (p) {
      return !!p && typeof p.contaId === "string" && typeof p.mesConta === "string" && typeof p.valor === "number" && isFinite(p.valor) &&
        typeof p.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.data);
    },
    lista: function (i) { return !!i && typeof i === "object" && typeof i.texto === "string" && i.texto !== ""; }
  };
  // Gasto que dá para mostrar: valor em número, data AAAA-MM-DD e tipo (QA-10).
  function gastoValido(g) {
    return !!g && typeof g === "object" && typeof g.valor === "number" && isFinite(g.valor) &&
      typeof g.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.data) && typeof g.cat === "string";
  }

  /* ---------------- Abrir: ler tudo, consertar e migrar ---------------- */
  function carregar() {
    protegidas = Object.create(null);
    var rg = analisar(K.gastos);
    D.gastos = rg.v;
    if (!Array.isArray(D.gastos)) {
      // texto estragado (ou que não é lista): guarda como estava antes de qualquer gravação por cima
      if (rg.cru != null && rg.cru !== "null") guardarEstragado(K.gastos, rg.cru);
      D.gastos = [];
    }
    if (!D.gastos.every(gastoValido)) {
      // Guarda os estragados à parte (nada se perde) e abre o app só com os bons.
      var estragados = ler(K.estragados, []);
      if (!Array.isArray(estragados)) estragados = [estragados];
      gravar(K.estragados, estragados.concat(D.gastos.filter(function (g) { return !gastoValido(g); })));
      D.gastos = D.gastos.filter(gastoValido);
      gravar(K.gastos, D.gastos);
    }
    var categoriasMudaram = false;
    D.categorias = lerLista(K.categorias, VALIDOS.categorias);
    if (D.categorias) D.categorias.forEach(function (c) {
      if (typeof c.emoji !== "string" || !c.emoji) { c.emoji = "✨"; categoriasMudaram = true; }
      if (typeof c.cor !== "string") { c.cor = "#9E9E9E"; categoriasMudaram = true; }
    });
    if (!D.categorias || !D.categorias.length) {
      D.categorias = (CFG.categorias || []).map(function (c) {
        return { id: c.id, nome: c.nome, emoji: c.emoji, cor: c.cor };
      });
      if (!D.categorias.length) D.categorias = [{ id: "outros", nome: "Outros", emoji: "✨", cor: "#9E9E9E" }];
      categoriasMudaram = true;
    }
    if (categoriasMudaram) gravar(K.categorias, D.categorias);
    D.contas = lerLista(K.contas, VALIDOS.contas);
    var contasMudaram = false;
    if (!D.contas) {
      D.contas = [];
      (CFG.contasIniciais || []).forEach(function (c) {
        var id = C.idFixo(c);
        if (!id || D.contas.some(function (x) { return x.id === id; })) id = U.novoId();
        D.contas.push({ id: id, nome: c.nome, emoji: c.emoji || "🧾", valor: Math.round((+c.valor || 0) * 100), dia: +c.dia === 0 ? 0 : U.limitarDia(c.dia), tipo: C.tipoDeConta(c), criada: U.hoje() });
      });
      gravar(K.contas, D.contas);
    } else {
      D.contas.forEach(function (c) {
        if (c.tipo !== "fixa" && c.tipo !== "compras") { c.tipo = C.tipoPeloNome(c); contasMudaram = true; }
        // campos estragados viram o padrão (desenho, valor e dia que dá para mostrar)
        if (typeof c.emoji !== "string" || !c.emoji) { c.emoji = "🧾"; contasMudaram = true; }
        if (typeof c.valor !== "number" || !isFinite(c.valor) || c.valor < 0) { c.valor = Math.max(0, Math.round(+c.valor) || 0); contasMudaram = true; }
        if (c.dia !== 0 && !U.ehInteiro(c.dia, 1, 31)) { c.dia = +c.dia === 0 ? 0 : U.limitarDia(c.dia); contasMudaram = true; }
        if (c.criada != null && !U.ehData(c.criada)) { delete c.criada; contasMudaram = true; }
      });
    }
    D.pagamentos = lerLista(K.pagamentos, VALIDOS.pagamentos) || [];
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
    D.lista = lerLista(K.lista, VALIDOS.lista) || [];
    var listaMudou = false;
    D.lista.forEach(function (i) {
      if (typeof i.id !== "string" || !i.id) { i.id = U.novoId(); listaMudou = true; }
      if (typeof i.feito !== "boolean") { i.feito = !!i.feito; listaMudou = true; }
    });
    if (listaMudou) gravar(K.lista, D.lista);
    var ra = analisar(K.ajustes);
    D.ajustes = ra.v;
    if (!D.ajustes || typeof D.ajustes !== "object" || Array.isArray(D.ajustes)) {
      if (ra.cru != null && ra.cru !== "null") guardarEstragado(K.ajustes, ra.cru);
      D.ajustes = {};
    }
    // limite estragado ("abc") mostrava "R$ NaN": sai, e a data dele também
    if ("limite" in D.ajustes && !(typeof D.ajustes.limite === "number" && isFinite(D.ajustes.limite) && D.ajustes.limite > 0)) {
      guardarEstragado(K.ajustes, { limite: D.ajustes.limite, limiteDesde: D.ajustes.limiteDesde });
      delete D.ajustes.limite; delete D.ajustes.limiteDesde; gravar(K.ajustes, D.ajustes);
    } else if ("limiteDesde" in D.ajustes && !U.ehMes(D.ajustes.limiteDesde)) { delete D.ajustes.limiteDesde; gravar(K.ajustes, D.ajustes); }
    // desde quando ela usa o app (para o lembrete de cópia): o gasto mais antigo ou hoje
    if (!/^\d{4}-\d{2}-\d{2}$/.test(D.ajustes.inicio || "")) {
      D.ajustes.inicio = D.gastos.reduce(function (m, g) { return g.data < m ? g.data : m; }, U.hoje());
      gravar(K.ajustes, D.ajustes);
    }
    D.nomesDeContasPagas = Object.create(null); // R-14: chave vinda do arquivo ("__proto__") não mexe em nada
    lembrarNomesDeContas();
    ler(K.aparencia, null); ler(K.presente, null); ler(K.estragados, null); ler(K.estragadosOutros, null); // para o tamanho
    medirOutros();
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
  /* W-13: cada conta com a sua cor na rosca (antes todas eram o mesmo laranja: Luz e "Jorjão (não anotado)" pareciam
     um pedaço só). Tons quentes e frios que não repetem os dos tipos de gasto do config.js. */
  var CORES_CONTAS = ["#F9A825", "#26A69A", "#FF7043", "#7E57C2", "#9CCC65", "#29B6F6", "#C2185B", "#6D4C41"];
  function categoria(id) {
    for (var i = 0; i < D.categorias.length; i++) if (D.categorias[i].id === id) return D.categorias[i];
    if (id && id.indexOf("conta:") === 0) {
      var cid = id.slice(6);
      // U-06: no cartão e no crediário o gasto "conta:" é só o que ela pagou além das compras anotadas
      for (var j = 0; j < D.contas.length; j++) if (D.contas[j].id === cid) return { id: id, nome: D.contas[j].nome + (D.contas[j].tipo === "compras" ? " (não anotado)" : ""), emoji: D.contas[j].emoji, cor: CORES_CONTAS[j % CORES_CONTAS.length] };
      var antigo = D.nomesDeContasPagas[cid];
      if (antigo) return { id: id, nome: antigo.nome, emoji: antigo.emoji, cor: CORES_CONTAS[cid.length % CORES_CONTAS.length] };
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
    espacoUsado: espacoUsado, LIMITE_ESPACO: LIMITE_ESPACO,
    salvarGastos: salvarGastos, salvarCategorias: salvarCategorias, salvarContas: salvarContas,
    salvarLista: salvarLista, salvarAjustes: salvarAjustes, salvarPagamentos: salvarPagamentos,
    contaPorId: contaPorId, contasDeCompras: contasDeCompras, formaValida: formaValida,
    categoria: categoria, categoriasVisiveis: categoriasVisiveis, lembrarNomesDeContas: lembrarNomesDeContas,
    descreverForma: descreverForma, somaDeTudo: somaDeTudo
  };
})(window.MG = window.MG || {});
