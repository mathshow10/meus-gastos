#!/usr/bin/env node
/* Gera dados realistas de anos de uso do app (para medir velocidade e espaço; tests/robustez e docs/ROBUSTEZ.md).
   Uso como módulo: const { gerar } = require('./gerar-dados.cjs'); const storage = gerar({ anos: 5, ate: '2026-12-24' });
   Uso no terminal: node tools/gerar-dados.cjs [anos] [ate AAAA-MM-DD] > dados.json
   Devolve { 'meusGastos.v1': '[...]', ... } (os textos como o app guarda no localStorage).
   Tudo com sorteio fixo (semente), então o resultado é sempre o mesmo. Formato igual ao que o app grava:
   gastos em centavos, datas AAAA-MM-DD, compras no cartão/crediário com forma e fatura, parcelas com grupo,
   pagamentos em meusGastos.pagamentos e o acerto (pago a mais que as compras) como o app refaz. */
'use strict';

const CATS = ['lanche', 'farmacia', 'roupas', 'beleza', 'casa', 'transporte', 'presentes', 'outros']; // os tipos do config.js
const NOTAS = ['', '', '', '', 'feira', 'remédio da pressão', 'presente da neta', 'pão e leite', 'uber', 'blusa azul', 'açougue', 'gás'];

function sorteio(semente) {
  let s = semente >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const pad = n => String(n).padStart(2, '0');
const data = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function somarMesChave(chave, k) {
  let a = +chave.slice(0, 4), m = +chave.slice(5, 7) - 1 + k;
  a += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return a + '-' + pad(m + 1);
}
function diasNoMes(chave) { return new Date(+chave.slice(0, 4), +chave.slice(5, 7), 0).getDate(); }
function faturaDe(d, dia) {
  const chave = d.slice(0, 7);
  if (!dia) return chave;
  for (let k = 0; k < 3; k++) {
    const f = somarMesChave(chave, k);
    const venc = new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, Math.min(dia, diasNoMes(f)));
    const p = d.split('-');
    if (Math.round((venc - new Date(+p[0], +p[1] - 1, +p[2])) / 86400000) >= 7) return f;
  }
  return somarMesChave(chave, 3);
}

function gerar(op = {}) {
  const anos = op.anos || 5;
  const ate = op.ate || '2026-12-24';
  const porDia = op.porDia || [6, 10];
  const r = sorteio(op.semente || 42);
  const entre = (a, b) => a + Math.floor(r() * (b - a + 1));
  let n = 0;
  const id = () => (1.7e12 + n).toString(36) + (n++).toString(36) + 'abcde';

  const pAte = ate.split('-').map(Number);
  const fim = new Date(pAte[0], pAte[1] - 1, pAte[2], 12);
  const ini = new Date(fim); ini.setFullYear(ini.getFullYear() - anos); ini.setDate(ini.getDate() + 1);
  const inicio = data(ini);

  const contas = [
    { id: 'cartao', nome: 'Cartão de crédito', emoji: '💳', valor: 0, dia: 5, tipo: 'compras', criada: inicio },
    { id: 'jorjao', nome: 'Jorjão', emoji: '👕', valor: 0, dia: 10, tipo: 'compras', criada: inicio },
    { id: 'luz' + id(), nome: 'Luz', emoji: '💡', valor: 12000, dia: 15, tipo: 'fixa', criada: inicio },
    { id: 'agua' + id(), nome: 'Água', emoji: '🚿', valor: 6500, dia: 20, tipo: 'fixa', criada: inicio },
    { id: 'net' + id(), nome: 'Internet', emoji: '🌐', valor: 9990, dia: 8, tipo: 'fixa', criada: inicio }
  ];
  const [cartao, jorjao] = contas;
  const gastos = [], pagamentos = [];

  // gastos do dia a dia
  for (const d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) {
    const hoje = data(d);
    const q = entre(porDia[0], porDia[1]);
    for (let i = 0; i < q; i++) {
      const cat = CATS[Math.floor(Math.pow(r(), 1.6) * CATS.length)];
      const valor = cat === 'lanche' ? entre(400, 2500) : cat === 'roupas' ? entre(2000, 25000) : entre(500, 12000);
      const criado = d.getTime() - 4 * 3600000 + i * 600000;
      const nota = NOTAS[entre(0, NOTAS.length - 1)];
      const sorte = r();
      if (sorte < 0.12 || (cat === 'roupas' && sorte < 0.6)) {
        // compra no cartão ou no Jorjão, às vezes parcelada
        const conta = cat === 'roupas' && r() < 0.7 ? jorjao : cartao;
        const vezes = valor >= 6000 && r() < 0.35 ? entre(2, 6) : 1;
        const fatura = faturaDe(hoje, conta.dia);
        if (vezes === 1) {
          const g = { id: id(), valor, cat, data: hoje, criado, forma: conta.id, fatura };
          if (nota) g.nota = nota;
          gastos.push(g);
        } else {
          const grupo = id(), base = Math.floor(valor / vezes), resto = valor - base * vezes;
          for (let k = 0; k < vezes; k++) {
            const dk = new Date(d); dk.setDate(1); dk.setMonth(dk.getMonth() + k);
            dk.setDate(Math.min(d.getDate(), new Date(dk.getFullYear(), dk.getMonth() + 1, 0).getDate()));
            const g = { id: id(), valor: base + (k === 0 ? resto : 0), cat, data: data(dk), criado, forma: conta.id,
              fatura: somarMesChave(fatura, k), grupo, parcela: k + 1, parcelas: vezes };
            if (nota) g.nota = nota;
            gastos.push(g);
          }
        }
      } else {
        const g = { id: id(), valor, cat, data: hoje, criado };
        if (nota) g.nota = nota;
        gastos.push(g);
      }
    }
  }

  // pagamentos: contas fixas viram gasto conta:<id>; cartão e Jorjão dão baixa (às vezes em duas partes, às vezes a mais)
  const ultimoMes = ate.slice(0, 7);
  for (let m = inicio.slice(0, 7); m < ultimoMes; m = somarMesChave(m, 1)) {
    for (const c of contas) {
      const dia = String(Math.min(c.dia, diasNoMes(m))).padStart(2, '0');
      const dataPag = m + '-' + dia;
      if (dataPag < inicio) continue;
      if (c.tipo === 'fixa') {
        // conta fixa paga = um gasto "conta:<id>" com contaId e mesConta (como o app grava)
        const valor = c.valor + entre(-1500, 1500);
        gastos.push({ id: id(), valor, cat: 'conta:' + c.id, data: dataPag, criado: new Date(dataPag + 'T12:00').getTime(), contaId: c.id, mesConta: m });
      } else {
        const devido = gastos.reduce((s, g) => s + (g.forma === c.id && g.fatura === m ? g.valor : 0), 0);
        if (!devido) continue;
        const aMais = r() < 0.1 ? entre(500, 3000) : 0;
        if (r() < 0.15) {
          const metade = Math.floor(devido / 2);
          pagamentos.push({ id: id(), contaId: c.id, mesConta: m, valor: metade, data: dataPag });
          pagamentos.push({ id: id(), contaId: c.id, mesConta: m, valor: devido - metade + aMais, data: dataPag });
        } else pagamentos.push({ id: id(), contaId: c.id, mesConta: m, valor: devido + aMais, data: dataPag });
        if (aMais) {
          const ult = pagamentos[pagamentos.length - 1];
          gastos.push({ id: id(), valor: aMais, cat: 'conta:' + c.id, data: dataPag, criado: new Date(dataPag + 'T12:00').getTime(),
            acerto: true, pagamentoId: ult.id, nomeConta: c.nome, emojiConta: c.emoji });
        }
      }
    }
  }

  const lista = ['arroz', 'feijão', 'óleo', 'sabão em pó', 'café', 'papel higiênico', 'detergente', 'leite', 'ovos', 'tomate',
    'batata', 'cebola', 'alho', 'açúcar', 'sal', 'macarrão', 'frango', 'carne moída', 'pão de forma', 'manteiga']
    .map((texto, i) => ({ id: id(), texto, feito: i % 3 === 0 }));
  const ajustes = { inicio, limite: 300000, limiteDesde: inicio.slice(0, 7), ultimaCopia: ate };
  const categorias = [['roupas', 'Roupas', '👗', '#EC407A'], ['beleza', 'Beleza', '💇', '#AB47BC'], ['farmacia', 'Farmácia', '💊', '#42A5F5'],
    ['presentes', 'Presentes', '🎁', '#E57373'], ['lanche', 'Lanche', '🍰', '#D4A056'], ['casa', 'Casa', '🏠', '#8D6E63'],
    ['transporte', 'Transporte', '🚌', '#5C6BC0'], ['outros', 'Outros', '✨', '#9E9E9E']].map(([id, nome, emoji, cor]) => ({ id, nome, emoji, cor }));
  const storage = {
    'meusGastos.v1': JSON.stringify(gastos),
    'meusGastos.categorias': JSON.stringify(categorias),
    'meusGastos.contas': JSON.stringify(contas),
    'meusGastos.pagamentos': JSON.stringify(pagamentos),
    'meusGastos.lista': JSON.stringify(lista),
    'meusGastos.ajustes': JSON.stringify(ajustes),
    'meusGastos.presenteVisto': '1'
  };
  return storage;
}

/* Tamanho que o Chrome conta: chave + valor, em UTF-16 (2 bytes por unidade) */
function tamanho(storage) {
  let s = 0;
  for (const [k, v] of Object.entries(storage)) s += (k.length + v.length) * 2;
  return s;
}

module.exports = { gerar, tamanho };
if (require.main === module) {
  const s = gerar({ anos: +process.argv[2] || 5, ate: process.argv[3] || undefined });
  const g = JSON.parse(s['meusGastos.v1']);
  process.stderr.write(`${g.length} gastos, ${JSON.parse(s['meusGastos.pagamentos']).length} pagamentos, ${(tamanho(s) / 1048576).toFixed(2)} MB (UTF-16)\n`);
  process.stdout.write(JSON.stringify(s));
}
