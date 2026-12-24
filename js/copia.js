/* Meus Gastos — cópia de segurança: guardar (arquivo .json), lembrete uma vez por mês e recuperar
   (confere cada campo do arquivo antes de juntar com o que já está no celular). */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas, A = MG.armazem, D = MG.dados;
  var diasDesde = U.diasDesde, $ = U.$, el = U.el, hoje = U.hoje, ehIdSimples = U.ehIdSimples, ehTexto = U.ehTexto,
    limitarDia = U.limitarDia, semAcento = U.semAcento, ehData = U.ehData, ehMes = U.ehMes, ehInteiro = U.ehInteiro,
    novoId = U.novoId;
  var tipoDeConta = C.tipoDeConta;
  var salvarAjustes = A.salvarAjustes, ler = A.ler, K = A.K, gravar = A.gravar, contaPorId = A.contaPorId,
    MAX_NOTA = A.MAX_NOTA, salvarGastos = A.salvarGastos, salvarCategorias = A.salvarCategorias,
    salvarContas = A.salvarContas, salvarLista = A.salvarLista, salvarPagamentos = A.salvarPagamentos;
  var avisar = MG.aviso.avisar;
  // regras de dinheiro (js/contas.js) com os dados do app
  function darFaturas(lista, todos) { return C.darFaturas(lista, todos, D); }
  // de outros arquivos (chamadas só depois de o app abrir)
  function montarCategorias() { return MG.telaAnotar.montarCategorias.apply(null, arguments); }
  function atualizarTudo() { return MG.app.atualizarTudo.apply(null, arguments); }
  function desenharLista() { return MG.telaLista.desenharLista.apply(null, arguments); }

  /* ---------------- Lembrete de cópia (uma vez por mês) ---------------- */
  function precisaLembrarCopia() {
    if (!D.gastos.length) return false;
    var desde = [D.ajustes.ultimaCopia, D.ajustes.copiaAdiada, D.ajustes.inicio].filter(function (d) {
      return /^\d{4}-\d{2}-\d{2}$/.test(d || "");
    }).sort().pop();
    return !desde || diasDesde(desde) >= 30;
  }
  /* Espaço quase acabando (80% do que o navegador dá ao app, docs/ROBUSTEZ.md): o aviso fica sempre
     (não tem "Depois"), porque quando acabar o app não consegue mais guardar gasto novo. */
  var ESPACO_AVISO = 0.8;
  function espacoAcabando() { return A.espacoUsado() >= ESPACO_AVISO; }
  function desenharLembreteCopia() {
    var faixa = $("faixaCopia");
    faixa.innerHTML = "";
    var cheio = espacoAcabando();
    faixa.hidden = !cheio && !precisaLembrarCopia();
    faixa.classList.toggle("faixa-espaco", cheio);
    if (faixa.hidden) return;
    if (cheio) {
      faixa.appendChild(el("span", "faixa-copia-texto", "⚠️ O espaço do app neste celular está quase cheio (" + Math.min(99, Math.round(A.espacoUsado() * 100)) +
        "%). Guarde uma cópia agora e mostre este aviso a quem te deu o app."));
      var g = el("button", "faixa-copia-sim", "Guardar uma cópia agora");
      g.type = "button";
      g.addEventListener("click", guardarCopia);
      faixa.appendChild(g);
      return;
    }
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
        if (d.ajustes && !D.ajustes.limite && +d.ajustes.limite > 0) {
          D.ajustes.limite = Math.round(+d.ajustes.limite);
          if (U.ehMes(d.ajustes.limiteDesde)) D.ajustes.limiteDesde = d.ajustes.limiteDesde;
        }
        if (d.aparencia) recuperarAparencia(d.aparencia);
        // sem gasto novo, a lista de gastos não muda: não regrava os megas dela (o acerto, se mudar com um
        // pagamento novo, é gravado pelo salvarPagamentos)
        if (novos.length) salvarGastos();
        salvarCategorias(); salvarContas(); salvarLista(); salvarAjustes(); salvarPagamentos();
        montarCategorias(); atualizarTudo(); desenharLista();
        avisar(novos.length ? "Recuperei " + novos.length + (novos.length === 1 ? " gasto." : " gastos.") +
          (novosPag ? " E " + novosPag + (novosPag === 1 ? " pagamento de conta." : " pagamentos de contas.") : "") : "Esses gastos já estavam aqui.");
      } catch (e) {
        avisar("Não consegui ler esse arquivo.");
      }
    };
    leitor.readAsText(arq);
  });

  MG.copia = { guardarCopia: guardarCopia, desenharLembreteCopia: desenharLembreteCopia, aparenciaValida: aparenciaValida, espacoAcabando: espacoAcabando };
})(window.MG = window.MG || {});
