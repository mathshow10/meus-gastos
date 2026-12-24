/* Meus Gastos — utilidades sem estado: reais, datas, textos, ids e o "el" que cria elementos.
   Todos os arquivos do app ficam em window.MG (MG.util, MG.contas, MG.armazem…), na ordem do index.html. */
(function (MG) {
  "use strict";

  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var contadorId = 0;

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = juntarReais(texto);
    return e;
  }
  /* U-09: na tela, o "R$" e o número nunca ficam em linhas diferentes. O espaço depois do "R$" vira um que não
     quebra (U+00A0). Feito na hora de mostrar (aqui no "el" e onde o app escreve um valor direto na tela), para
     as regras de dinheiro e o formatarReais continuarem devolvendo "R$ 12,50". */
  function juntarReais(t) { return typeof t === "string" && t.indexOf("R$ ") >= 0 ? t.replace(/R\$ (?=-?\d)/g, "R$\u00a0") : t; }

  /* ---------------- Reais (valores em centavos) ---------------- */
  function formatarReais(centavos) {
    var negativo = centavos < 0;
    centavos = Math.abs(Math.round(centavos));
    var inteiro = Math.floor(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (negativo ? "-" : "") + "R$ " + inteiro + "," + String(centavos % 100).padStart(2, "0");
  }

  /* U-09: o mesmo valor, sem quebrar a linha entre o "R$" e o número (textos que quebram linha na tela) */
  function reaisJuntos(centavos) { return formatarReais(centavos).replace(" ", "\u00a0"); }

  /* ---------------- Datas (AAAA-MM-DD em hora local; mês como { ano, mes } com mes de 0 a 11) ---------------- */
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
  function somarMesChave(chave, k) {
    var p = chave.split("-"), m = somarMes({ ano: +p[0], mes: +p[1] - 1 }, k);
    return chaveMes(m.ano, m.mes);
  }
  function diasEntre(a, b) {
    var pa = a.split("-"), pb = b.split("-");
    return Math.round((new Date(+pb[0], +pb[1] - 1, +pb[2]) - new Date(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
  }
  function diasDesde(data) {
    var p = data.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var h = new Date(); h.setHours(0, 0, 0, 0);
    return Math.round((h - d) / 86400000);
  }
  /* "quarta-feira, 23 de dezembro". O formatador é criado uma vez e cada data é lembrada (o toLocaleDateString
     criava um formatador a cada chamada: lento no Dia a dia de um mês cheio, em celular fraco) */
  var formatoDia = null, diasDescritos = Object.create(null), nDescritos = 0;
  function descreverDia(data) {
    if (data === hoje()) return "hoje";
    if (data === diasAtras(1)) return "ontem";
    var t = diasDescritos[data];
    if (t) return t;
    var p = data.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
    try {
      formatoDia = formatoDia || new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });
      t = formatoDia.format(d);
    } catch (e) { t = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }); }
    if (++nDescritos > 2000) { diasDescritos = Object.create(null); nDescritos = 0; }
    return (diasDescritos[data] = t);
  }
  function dataCurta(data) { var p = data.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }

  /* ---------------- Textos e ids ---------------- */
  function novoId() { return Date.now().toString(36) + (contadorId++).toString(36) + Math.random().toString(36).slice(2, 7); }
  /* Para comparar textos: sem acento e sem maiúsculas */
  function semAcento(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function maiuscula(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function vibrar(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }

  /* ---------------- Conferir valores (cópia, migrações) ---------------- */
  function ehTexto(v, max) { return typeof v === "string" && v.length > 0 && v.length <= (max || 60); }
  /* QA-08: data que existe de verdade (2026-13-45 não) */
  function ehData(v) {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var p = v.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.getFullYear() === +p[0] && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2];
  }
  function ehMes(v) { return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v); }
  function ehInteiro(v, min, max) { return typeof v === "number" && Math.floor(v) === v && v >= min && v <= max; }
  /* id de tipo ou conta: só letras, números, - e _ (nada de "__novo", "conta:x", "__proto__") */
  function ehIdSimples(v) { return typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(v); }


  /* ---------------- Leitor de tela (TalkBack): o que é falado, sem mudar o que aparece ----------------
     docs/revisao/acessibilidade.md (A-01, A-07, A-11, A-20) */
  /* 1250 -> "12 reais e 50 centavos"; o "R$" pode ser lido como "R cifrão" */
  function falarReais(centavos) {
    var c = Math.abs(Math.round(centavos || 0)), r = Math.floor(c / 100), k = c % 100;
    var t = r ? r + (r === 1 ? " real" : " reais") : "";
    if (k) t += (t ? " e " : "") + k + (k === 1 ? " centavo" : " centavos");
    return (centavos < 0 ? "menos " : "") + (t || "zero reais");
  }
  /* desenhos (emoji) e setas que só enfeitam: o leitor de tela não lê */
  var SIMBOLOS = "\\p{Extended_Pictographic}\\u2190-\\u21FF\\u2300-\\u23FF\\u25A0-\\u25FF\\u2600-\\u27BF\\u2B00-\\u2BFF\\u203A\\uFE0F\\u200D";
  var reSimbolos = null, reInicio = null, reFim = null;
  try {
    reSimbolos = new RegExp("[" + SIMBOLOS + "]", "gu");
    reInicio = new RegExp("^[\\s\\u00a0]*[" + SIMBOLOS + "][" + SIMBOLOS + "\\s\\u00a0]*", "u");
    reFim = new RegExp("[\\s\\u00a0]*[" + SIMBOLOS + "][" + SIMBOLOS + "\\s\\u00a0]*$", "u");
  } catch (e) { /* navegador antigo: fica como está */ }
  /* Texto da tela como deve ser falado: sem desenhos, "·" vira pausa, "R$ 12,50" vira "12 reais e 50 centavos",
     "03/01/2027" vira "3 de janeiro de 2027", "3x" vira "em 3 vezes". */
  function textoFalado(t) {
    t = String(t == null ? "" : t);
    if (reSimbolos) t = t.replace(reSimbolos, "");
    t = t.replace(/(-?)R\$[\s\u00a0]?(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/g, function (x, menos, inteiro, cent) {
      return falarReais((menos ? -1 : 1) * (parseInt(inteiro.replace(/\./g, ""), 10) * 100 + parseInt(cent, 10)));
    });
    t = t.replace(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g, function (x, d, m, a) {
      var mes = MESES[+m - 1];
      return mes ? +d + " de " + mes + (a ? " de " + a : "") : x;
    });
    t = t.replace(/\b(\d+)x\b/g, "em $1 vezes");
    return t.replace(/\s*\u00b7\s*/g, ", ").replace(/[\s\u00a0]+/g, " ").replace(/\s+([,.])/g, "$1").replace(/^[,\s]+|[,\s]+$/g, "");
  }
  /* Põe os desenhos do começo e do fim dos textos de um elemento num <span aria-hidden="true">: na tela fica igual
     (o textContent também), e o TalkBack não lê "lápis", "seta para a direita". Devolve o elemento. */
  function esconderIcones(e) {
    if (!e || !reInicio) return e;
    Array.prototype.slice.call(e.childNodes).forEach(function (n) {
      if (n.nodeType !== 3) return;
      var t = n.nodeValue, ini = t.match(reInicio), fim = ini && ini[0].length === t.length ? null : t.match(reFim);
      function icone(texto) { var s = document.createElement("span"); s.className = "icone"; s.setAttribute("aria-hidden", "true"); s.textContent = texto; return s; }
      if (ini) { e.insertBefore(icone(ini[0]), n); t = t.slice(ini[0].length); }
      if (fim) t = t.slice(0, t.length - fim[0].length);
      if (t !== n.nodeValue) n.nodeValue = t; // só quando muda (cada troca avisa quem observa a página)
      if (fim) e.insertBefore(icone(fim[0]), n.nextSibling);
    });
    return e;
  }

  MG.util = {
    MESES: MESES, $: $, el: el, juntarReais: juntarReais, formatarReais: formatarReais, reaisJuntos: reaisJuntos,
    dataLocal: dataLocal, hoje: hoje, diasAtras: diasAtras, chaveMes: chaveMes, mesAtual: mesAtual, somarMes: somarMes,
    nomeMes: nomeMes, diasNoMes: diasNoMes, limitarDia: limitarDia, somarMesesData: somarMesesData,
    nomeMesChave: nomeMesChave, somarMesChave: somarMesChave, diasEntre: diasEntre, diasDesde: diasDesde,
    descreverDia: descreverDia, dataCurta: dataCurta,
    novoId: novoId, semAcento: semAcento, maiuscula: maiuscula, vibrar: vibrar,
    ehTexto: ehTexto, ehData: ehData, ehMes: ehMes, ehInteiro: ehInteiro, ehIdSimples: ehIdSimples
  };
  MG.util.falarReais = falarReais;
  MG.util.textoFalado = textoFalado;
  MG.util.esconderIcones = esconderIcones;
})(window.MG = window.MG || {});
