/* Só para a demonstração: guarda os dados no navegador (ou na memória, se não der)
   e carrega gastos de exemplo quando a página pede. */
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
  var CHAVES = ["meusGastos.v1", "meusGastos.categorias", "meusGastos.contas",
    "meusGastos.lista", "meusGastos.ajustes", "meusGastos.presenteVisto", "meusGastos.pagamentos", "meusGastos.estragados"];
  function limpar() { CHAVES.forEach(function (k) { window.MG_LS.removeItem(k); }); }

  var pedido = (location.hash || "").slice(1);
  if (pedido === "zero") limpar();
  if (pedido === "exemplo" || (!real && pedido !== "zero")) {
    limpar();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var h = new Date();
    var data = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
    var atras = function (n) { var d = new Date(); d.setDate(d.getDate() - n); return data(d); };
    var noMes = function (n) { var d = new Date(h.getFullYear(), h.getMonth(), Math.min(n, h.getDate())); return data(d); };
    var ant = new Date(h.getFullYear(), h.getMonth() - 1, 1);
    var pk = ant.getFullYear() + "-" + pad(ant.getMonth() + 1);
    var mk = h.getFullYear() + "-" + pad(h.getMonth() + 1);
    var g = [], i = 0;
    var add = function (v, c, d, extra) {
      var x = { id: "ex" + (i++), valor: v, cat: c, data: d, criado: Date.now() - (1000 - i) * 60000 };
      if (extra) { x.contaId = extra[0]; x.mesConta = extra[1]; }
      g.push(x);
    };
    // Este mês (só até hoje)
    var dd = function (n) { return noMes(h.getDate() - n > 0 ? h.getDate() - n : 1); };
    add(1250, "lanche", atras(0));
    add(8990, "roupas", dd(1));
    add(4500, "farmacia", dd(2));
    add(6000, "beleza", dd(4));
    add(12000, "presentes", dd(5));
    add(2000, "transporte", dd(7));
    add(1800, "lanche", dd(8));
    add(41235, "conta:cartao", noMes(Math.min(9, h.getDate())), ["cartao", mk]);
    // Mês passado
    [[38000, "conta:cartao", 9, "cartao"], [15000, "conta:jorjao", 14, "jorjao"], [12000, "roupas", 6],
     [6000, "farmacia", 11], [5000, "presentes", 18], [7000, "beleza", 20], [2400, "lanche", 25]].forEach(function (x) {
      add(x[0], x[1], pk + "-" + pad(x[2]), x[3] ? [x[3], pk] : null);
    });
    // Compras no cartão e no Jorjão (feat/dados): uma parcelada em 3x e uma à vista
    var proximo = function (k) { var d = new Date(h.getFullYear(), h.getMonth() + k, Math.min(3, h.getDate())); return data(d); };
    [0, 1, 2].forEach(function (k) {
      g.push({ id: "exp" + k, valor: k === 0 ? 6668 : 6666, cat: "casa", data: proximo(k), criado: Date.now() - 500000 + k,
        forma: "cartao", grupo: "exg", parcela: k + 1, parcelas: 3, nota: "ventilador" });
    });
    g.push({ id: "exj", valor: 7990, cat: "roupas", data: dd(3), criado: Date.now() - 400000, forma: "jorjao", nota: "blusa azul" });
    window.MG_LS.setItem("meusGastos.v1", JSON.stringify(g));
    var daqui = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getDate(); };
    window.MG_LS.setItem("meusGastos.contas", JSON.stringify([
      { id: "cartao", nome: "Cartão de crédito", emoji: "💳", valor: 0, dia: 10 },
      { id: "jorjao", nome: "Jorjão", emoji: "👕", valor: 15000, dia: 0 },
      { id: "celular", nome: "Celular", emoji: "📱", valor: 4999, dia: daqui(2) }
    ]));
    window.MG_LS.setItem("meusGastos.lista", JSON.stringify([
      { id: "l1", texto: "Blusa", feito: false }, { id: "l2", texto: "Perfume", feito: false },
      { id: "l3", texto: "Creme", feito: true }, { id: "l4", texto: "Chinelo", feito: false }
    ]));
    window.MG_LS.setItem("meusGastos.ajustes", JSON.stringify({ limite: 150000 }));
    window.MG_LS.setItem("meusGastos.presenteVisto", "1");
  }
})();
