/* Só para a demonstração (tools/montar-demo.cjs põe este arquivo antes de tudo no app copiado):
   guarda os dados no navegador com o prefixo "demo." (ou na memória, se não der)
   e carrega gastos de exemplo quando a página pede (#exemplo) ou começa do zero (#zero). */
(function () {
  "use strict";
  var memoria = {};
  var real = null;
  try {
    real = window.localStorage;
    real.setItem("mg.teste", "1"); real.removeItem("mg.teste");
  } catch (e) { real = null; }
  var PREFIXO = "demo.";
  window.MG_LS = {
    getItem: function (k) {
      if (real) { try { return real.getItem(PREFIXO + k); } catch (e) {} }
      return Object.prototype.hasOwnProperty.call(memoria, k) ? memoria[k] : null;
    },
    setItem: function (k, v) {
      memoria[k] = String(v);
      if (real) { try { real.setItem(PREFIXO + k, String(v)); } catch (e) {} }
    },
    removeItem: function (k) {
      delete memoria[k];
      if (real) { try { real.removeItem(PREFIXO + k); } catch (e) {} }
    }
  };
  var CHAVES = ["meusGastos.v1", "meusGastos.categorias", "meusGastos.contas", "meusGastos.lista", "meusGastos.ajustes",
    "meusGastos.presenteVisto", "meusGastos.pagamentos", "meusGastos.estragados", "meusGastos.aparencia"];
  function limpar() { CHAVES.forEach(function (k) { window.MG_LS.removeItem(k); }); }

  var pedido = (location.hash || "").slice(1);
  if (pedido === "zero") limpar();
  if (pedido === "exemplo" || (!real && pedido !== "zero")) {
    limpar();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var h = new Date();
    var data = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
    var noMes = function (n) { return data(new Date(h.getFullYear(), h.getMonth(), Math.max(1, Math.min(n, h.getDate())))); };
    var dd = function (n) { return noMes(h.getDate() - n); };              // n dias atrás, sem sair deste mês
    var mesMais = function (k, dia) { return data(new Date(h.getFullYear(), h.getMonth() + k, dia)); };
    var ant = new Date(h.getFullYear(), h.getMonth() - 1, 1);
    var pk = ant.getFullYear() + "-" + pad(ant.getMonth() + 1);
    var daqui = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getDate(); };
    var g = [], i = 0;
    var add = function (v, c, d, extra) {
      var x = { id: "ex" + (i++), valor: v, cat: c, data: d, criado: Date.now() - (1000 - i) * 60000 };
      if (extra) for (var k in extra) x[k] = extra[k];
      g.push(x);
    };
    // Este mês, em dinheiro ou Pix (só até hoje)
    add(1250, "lanche", dd(0));
    add(4500, "farmacia", dd(2), { nota: "remédio da pressão" });
    add(6000, "beleza", dd(4));
    add(12000, "presentes", dd(5), { nota: "presente da Ana" });
    add(2000, "transporte", dd(7));
    add(1800, "lanche", dd(8));
    // Este mês no cartão (à vista) e no Jorjão
    add(8990, "roupas", dd(1), { forma: "cartao", nota: "blusa azul" });
    add(3500, "casa", dd(3), { forma: "jorjao" });
    // Ventilador no cartão em 3x (uma parcela por mês, a partir deste)
    [0, 1, 2].forEach(function (k) {
      add(k === 0 ? 6668 : 6666, "casa", mesMais(k, Math.min(3, h.getDate())), { forma: "cartao", grupo: "exv", parcela: k + 1, parcelas: 3, nota: "ventilador" });
    });
    // Mês passado: gastos, compras no cartão e no Jorjão, Luz paga e o cartão pago pelo "Já paguei"
    [[12000, "roupas", 6], [6000, "farmacia", 11], [5000, "presentes", 18], [7000, "beleza", 20], [2400, "lanche", 25]].forEach(function (x) {
      add(x[0], x[1], pk + "-" + pad(x[2]));
    });
    add(15990, "roupas", pk + "-" + pad(9), { forma: "cartao" });
    add(9000, "roupas", pk + "-" + pad(14), { forma: "jorjao", nota: "calça" });
    add(11850, "conta:luz", pk + "-" + pad(15), { contaId: "luz", mesConta: pk });
    window.MG_LS.setItem("meusGastos.v1", JSON.stringify(g));
    window.MG_LS.setItem("meusGastos.pagamentos", JSON.stringify([
      { id: "exp1", contaId: "cartao", mesConta: pk, valor: 15990, data: pk + "-" + pad(10) },
      { id: "exp2", contaId: "jorjao", mesConta: pk, valor: 9000, data: pk + "-" + pad(15) }
    ]));
    window.MG_LS.setItem("meusGastos.contas", JSON.stringify([
      { id: "cartao", nome: "Cartão de crédito", emoji: "💳", valor: 0, dia: 10, tipo: "compras" },
      { id: "jorjao", nome: "Jorjão", emoji: "👕", valor: 0, dia: 15, tipo: "compras" },
      { id: "luz", nome: "Luz", emoji: "💡", valor: 12000, dia: daqui(2), tipo: "fixa" }
    ]));
    window.MG_LS.setItem("meusGastos.lista", JSON.stringify([
      { id: "l1", texto: "Arroz", feito: false }, { id: "l2", texto: "Leite", feito: false },
      { id: "l3", texto: "Detergente", feito: true }, { id: "l4", texto: "Banana", feito: false },
      { id: "l5", texto: "Papel higiênico", feito: false }
    ]));
    window.MG_LS.setItem("meusGastos.ajustes", JSON.stringify({ limite: 150000, inicio: pk + "-01", ultimaCopia: data(h) }));
    window.MG_LS.setItem("meusGastos.aparencia", JSON.stringify({ ajudaVista: true }));
    window.MG_LS.setItem("meusGastos.presenteVisto", "1");
  }
})();
