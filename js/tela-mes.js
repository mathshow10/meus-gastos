/* Meu mês — total, limite, comparação com o mês passado, Por tipo (com a rosca), Dia a dia e Procurar. */
(function (MG) {
  "use strict";
  var U = MG.util, C = MG.contas, A = MG.armazem, J = MG.janelas, D = MG.dados;
  var mesAtual = U.mesAtual, $ = U.$, somarMes = U.somarMes, chaveMes = U.chaveMes, nomeMes = U.nomeMes,
    formatarReais = U.formatarReais, el = U.el, MESES = U.MESES, diasNoMes = U.diasNoMes, maiuscula = U.maiuscula,
    descreverDia = U.descreverDia, semAcento = U.semAcento, hoje = U.hoje, dataCurta = U.dataCurta;
  var somar = C.somar;
  var categoria = A.categoria, descreverForma = A.descreverForma, contaPorId = A.contaPorId,
    salvarAjustes = A.salvarAjustes;
  var abrirJanela = J.abrirJanela, pedirValor = J.pedirValor;
  var avisar = MG.aviso.avisar;
  // regras de dinheiro (js/contas.js) com os dados do app
  function gastosDoMes(chave) { return C.gastosDoMes(D.gastos, chave); }
  function nivelLimite(total) { return C.nivelLimite(total, D.ajustes.limite); }
  function totalDoMes(chave, ateDia) { return C.totalDoMes(D.gastos, chave, ateDia); }
  // de outros arquivos (chamadas só depois de o app abrir)
  function desenharLembreteCopia() { return MG.copia.desenharLembreteCopia.apply(null, arguments); }
  function botaoDoGasto() { return MG.gasto.botaoDoGasto.apply(null, arguments); }
  function conteudoDoGasto() { return MG.gasto.conteudoDoGasto.apply(null, arguments); }
  function editarGasto() { return MG.gasto.editarGasto.apply(null, arguments); }
  function pedirApagar() { return MG.gasto.pedirApagar.apply(null, arguments); }
  function atualizarTudo() { return MG.app.atualizarTudo.apply(null, arguments); }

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
    $("mesTotal").textContent = U.reaisJuntos(total);

    // Limite
    var caixaLim = $("mesLimite");
    caixaLim.innerHTML = "";
    // U-12: o limite vale a partir do mês em que foi posto (limiteDesde, AAAA-MM); sem a data (antigo), vale sempre
    var limiteVale = D.ajustes.limite && !(U.ehMes(D.ajustes.limiteDesde) && chave < D.ajustes.limiteDesde);
    if (limiteVale) {
      var pct = total / D.ajustes.limite;
      var barra = el("div", "limite-barra " + nivelLimite(total));
      var enche = el("div"); enche.style.width = Math.min(100, Math.round(pct * 100)) + "%";
      barra.appendChild(enche);
      caixaLim.appendChild(barra);
      var resto = D.ajustes.limite - total;
      caixaLim.appendChild(el("button", "limite-texto",
        "Limite " + formatarReais(D.ajustes.limite) + " · " +
        (resto >= 0 ? "sobram " + U.reaisJuntos(resto) : "passou " + U.reaisJuntos(-resto)) + " ✏️"));
    } else if (!D.ajustes.limite) {
      caixaLim.appendChild(el("button", "limite-texto", "🎯 Colocar um limite pro mês"));
    }

    // Comparação com o mês passado
    var anterior = somarMes(mesVisto, -1);
    var chaveAnt = chaveMes(anterior.ano, anterior.mes);
    var totalAnt = totalDoMes(chaveAnt);
    var comp = $("mesComparacao");
    comp.innerHTML = "";
    // X-21 (W-08): no mês de hoje, se ela começou a anotar no mês passado depois do dia de hoje, não há o que comparar
    // ("você tinha gasto R$ 0,00" quando nem usava o app): diz só quando começou e o total daquele mês
    var inicio = D.ajustes.inicio || "", diaComp = Math.min(new Date().getDate(), diasNoMes(anterior));
    var semComparar = ehAtual && totalAnt > 0 && inicio > chaveAnt + "-" + String(diaComp).padStart(2, "0") && inicio.slice(0, 7) === chaveAnt;
    if (semComparar) {
      comp.appendChild(el("small", null, "Você começou a anotar no dia " + (+inicio.slice(8)) + " de " + MESES[anterior.mes] + ". " +
        maiuscula(MESES[anterior.mes]) + " inteiro: " + formatarReais(totalAnt) + ". No mês que vem dá pra comparar."));
    } else if (totalAnt > 0) {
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
      linha.setAttribute("aria-label", c.nome + ", " + U.falarReais(somas[id]) + ". Toque para ver os gastos");
      linha.addEventListener("click", function () { verGastosDoTipo(id, chave); });
      linha.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); verGastosDoTipo(id, chave); }
      });
      if (somasAnt[id]) {
        var d = somas[id] - somasAnt[id];
        var antes = linha.appendChild(el("small", "tipo-antes", "Mês passado: " + formatarReais(somasAnt[id]) +
          (d === 0 ? "" : d > 0 ? " · ▲ " + formatarReais(d) + " a mais" : " · ▼ " + formatarReais(-d) + " a menos")));
        // A-18: o "Mês passado" também é lido (o aria-label apagava); a rosca junta o "26%"
        antes.id = "tipoAntes" + U.novoId();
        antes.setAttribute("aria-label", U.textoFalado(antes.textContent));
        linha.setAttribute("aria-describedby", antes.id);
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

    /* Mês cheio (8 gastos por dia, celular fraco): desenha por partes. Primeiro os dias mais novos até
       ter uns 40 gastos na tela; o botão "Mostrar mais dias" desenha os próximos (ver docs/ROBUSTEZ.md). */
    var proximo = 0;
    function desenharDia(i) {
      var d = dias[i];
      var cab = el("div", "dia-cabeca");
      var cima = el("div", "dia-cima");
      cima.appendChild(el("span", "dia-nome", maiuscula(descreverDia(d))));
      cima.appendChild(el("strong", null, formatarReais(totais[i])));
      cab.appendChild(cima);
      var barra = el("div", "dia-barra");
      var enche = el("div"); enche.style.width = Math.max(3, Math.round(totais[i] / maior * 100)) + "%";
      barra.appendChild(enche);
      cab.appendChild(barra);
      caixa.insertBefore(cab, botaoMais);

      porDia[d].sort(function (a, b) { return b.criado - a.criado; }).forEach(function (g) {
        var c = categoria(g.cat);
        var item = el("div", "item");
        var toque = el("button", "item-toque");
        toque.type = "button";
        var detalheDia = c.nome + descreverForma(g) + (g.acerto ? " · pago além das compras anotadas" : g.contaId ? " · conta paga" : "");
        // A-01: cada gasto com um nome só dele no leitor de tela ("Lanche, 12 reais, hoje. Toque para mudar")
        toque.setAttribute("aria-label", U.textoFalado(c.nome + " · " + formatarReais(g.valor) + " · " + descreverDia(g.data) +
          detalheDia.slice(c.nome.length) + (g.nota ? " · " + g.nota : "")) + ". Toque para mudar");
        conteudoDoGasto(toque, g, detalheDia + " · toque para mudar");
        toque.addEventListener("click", function () { editarGasto(g); });
        var apagar = el("button", "item-apagar", "🗑️");
        apagar.type = "button";
        apagar.setAttribute("aria-label", "Apagar " + U.textoFalado(c.nome + " de " + formatarReais(g.valor) + " · " + descreverDia(g.data)));
        apagar.addEventListener("click", function () { pedirApagar(g); });
        item.appendChild(toque); item.appendChild(apagar);
        caixa.insertBefore(item, botaoMais);
      });
    }
    function desenharParte() {
      var n = 0;
      while (proximo < dias.length && (n < POR_PARTE || proximo === 0)) { n += porDia[dias[proximo]].length; desenharDia(proximo++); }
      var faltam = dias.length - proximo;
      botaoMais.hidden = !faltam;
      botaoMais.textContent = "Mostrar mais dias (" + (faltam === 1 ? "falta 1 dia" : "faltam " + faltam + " dias") + ")";
    }
    var botaoMais = el("button", "botao-grande botao-secundario botao-mais");
    botaoMais.type = "button";
    botaoMais.addEventListener("click", desenharParte);
    caixa.appendChild(botaoMais);
    desenharParte();
  }
  var POR_PARTE = 40; // gastos desenhados de cada vez no Dia a dia e no Procurar

  /* ---------------- Procurar (todos os meses) ---------------- */
  /* O texto sem acento de cada combinação (tipo + anotação + conta) é lembrado: com anos de gastos, tirar os
     acentos de 15 mil textos a cada letra digitada deixava o Procurar lento num celular fraco. */
  var semAcentoVisto = Object.create(null), nSemAcento = 0;
  function textoDoGasto(g) {
    var conta = g.forma ? (contaPorId(g.forma) || D.nomesDeContasPagas[g.forma]) : null;
    var t = [categoria(g.cat).nome, g.nota || "", conta ? conta.nome : "", g.nomeConta || ""].join(" ");
    var r = semAcentoVisto[t];
    if (r == null) {
      if (++nSemAcento > 5000) { semAcentoVisto = Object.create(null); nSemAcento = 0; }
      r = semAcentoVisto[t] = semAcento(t);
    }
    return r;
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
      resumo.textContent = U.juntarReais((qtd ? qtd + (qtd === 1 ? " gasto" : " gastos") + " · Total: " + formatarReais(total) : "Nenhum gasto até hoje") +
        // espaço que não quebra: "R$" e o número ficam na mesma linha (U-09)
        (futuras.length ? ". E " + (futuras.length === 1 ? "1 parcela que ainda vai vir: " : futuras.length + " parcelas que ainda vão vir: ") + formatarReais(somar(futuras)) : ""));
      // por partes, como no Dia a dia: os 50 mais novos e "Mostrar mais" para os próximos
      var mostrados = 0, nota = el("p", "nota"), mais = el("button", "botao-grande botao-secundario botao-mais", "Mostrar mais");
      mais.type = "button";
      function parte() {
        achados.slice(mostrados, mostrados + LIMITE).forEach(function (g) {
          lista.insertBefore(botaoDoGasto(g, categoria(g.cat).nome + " · " + dataCurta(g.data) + descreverForma(g) + (g.data > h ? " · ainda vai vir" : ""), j), nota);
        });
        mostrados = Math.min(achados.length, mostrados + LIMITE);
        nota.hidden = mais.hidden = mostrados >= achados.length;
        nota.textContent = "Mostrando os " + mostrados + " mais novos. O total conta todos.";
      }
      mais.addEventListener("click", parte);
      lista.appendChild(nota); lista.appendChild(mais);
      parte();
    }
    campo.addEventListener("input", mostrar);
    campo.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); try { campo.blur(); } catch (er) {} } });
    mostrar();
    j.botao("Fechar", "botao-secundario", j.fechar);
    try { campo.focus(); } catch (e) {}
    return { campo: campo, mostrar: mostrar };
  }
  $("btnProcurar").addEventListener("click", function () { abrirProcura(""); });

  /* ---------------- Limite do mês ---------------- */
  function mudarLimite() {
    pedirValor("Quanto você quer gastar por mês, no máximo?", D.ajustes.limite || 0, "Guardar limite", function (c) {
      if (!D.ajustes.limite) D.ajustes.limiteDesde = hoje().slice(0, 7);
      D.ajustes.limite = c; salvarAjustes(); atualizarTudo();
      avisar("✔ Limite do mês: " + formatarReais(c) + ". Eu aviso quando chegar perto.");
    }, D.ajustes.limite ? { texto: "Tirar o limite", acao: function () {
      delete D.ajustes.limite; delete D.ajustes.limiteDesde; salvarAjustes(); atualizarTudo(); avisar("Limite tirado.");
    } } : null);
  }
  $("btnLimite").addEventListener("click", mudarLimite);
  $("mesLimite").addEventListener("click", function (e) { if (e.target.closest(".limite-texto")) mudarLimite(); });

  MG.telaMes = {
    desenharMes: desenharMes, verGastosDoTipo: verGastosDoTipo, abrirProcura: abrirProcura,
    abrir: function () { mesVisto = mesAtual(); desenharMes(); }
  };
})(window.MG = window.MG || {});
