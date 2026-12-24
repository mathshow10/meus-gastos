/* Mini-executor de testes, sem dependências.
   Uso em cada arquivo *.test.cjs:
     const { teste, pendente } = require('./lib/teste.cjs');
     teste('nome', async () => { ... lança erro se falhar ... });
     pendente('nome', 'motivo (bug conhecido)', async () => { ... });
   Os testes rodam em ordem, um de cada vez, quando o arquivo termina de carregar.
   Cada linha impressa começa com OK, FALHOU ou PENDENTE (o rodar.cjs conta essas linhas). */
const lista = [];
let agendado = false;

function agendar() {
  if (agendado) return;
  agendado = true;
  setImmediate(rodarTodos);
}
function teste(nome, fn) { lista.push({ nome, fn }); agendar(); }
function pendente(nome, motivo, fn) { lista.push({ nome, fn, pendente: motivo }); agendar(); }

async function rodarTodos() {
  let ok = 0, falhou = 0, pend = 0;
  for (const t of lista) {
    if (t.pendente) {
      // Roda mesmo assim, só para dizer se o bug já foi corrigido.
      let passou = false;
      try { await t.fn(); passou = true; } catch (e) { /* esperado */ }
      console.log('PENDENTE ' + t.nome + ' — ' + t.pendente + (passou ? ' (ATENÇÃO: agora passa, pode tirar o pendente)' : ''));
      pend++;
      continue;
    }
    try {
      await t.fn();
      console.log('OK  ' + t.nome);
      ok++;
    } catch (e) {
      console.log('FALHOU ' + t.nome + '\n      ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n      '));
      falhou++;
    }
  }
  console.log(`@@RESUMO ${JSON.stringify({ ok, falhou, pendente: pend })}`);
  process.exitCode = falhou ? 1 : 0;
  // as janelas do jsdom deixam timers (avisos de 6 s); não espera por eles
  setImmediate(() => process.exit());
}

module.exports = { teste, pendente };
