#!/usr/bin/env node
/* Roda todos os tests/*.test.cjs (cada um num processo separado) e mostra os totais.
   Uso: node tests/rodar.cjs [pasta-do-app] [filtro] [--e2e]
   --e2e também roda tests/e2e-celular.mjs (Chromium em tamanho de celular, ~1 minuto), tests/e2e-robustez.mjs e tests/e2e-fluxos.mjs
   (duas abas, celular cheio e 5 anos de dados com a CPU 6x mais lenta).
   Sai com código 1 se algum teste falhar. Testes "PENDENTE" (bugs conhecidos) não deixam vermelho. */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const pastaTestes = __dirname;
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const comE2e = process.argv.includes('--e2e');
const pastaApp = path.resolve(args[0] || path.join(pastaTestes, '..'));
const filtro = args[1] || '';
const arquivos = fs.readdirSync(pastaTestes).filter(f => f.endsWith('.test.cjs') && f.includes(filtro)).sort();
if (comE2e) arquivos.push('e2e-celular.mjs', 'e2e-robustez.mjs', 'e2e-fluxos.mjs');

let tot = { ok: 0, falhou: 0, pendente: 0 };
const falhas = [], pendentes = [];
const inicio = Date.now();
for (const f of arquivos) {
  const r = spawnSync(process.execPath, [path.join(pastaTestes, f), pastaApp], {
    encoding: 'utf8', env: Object.assign({}, process.env, { TZ: process.env.TZ || 'America/Sao_Paulo', APP_DIR: pastaApp }), timeout: f.endsWith('.mjs') ? 600000 : 120000
  });
  const saida = (r.stdout || '') + (r.stderr ? '\n' + r.stderr : '');
  const linhas = saida.split('\n');
  let c = { ok: 0, falhou: 0, pendente: 0 };
  const resumo = linhas.find(l => l.startsWith('@@RESUMO '));
  if (resumo) c = JSON.parse(resumo.slice(9));
  else {
    // arquivo no formato antigo (só imprime OK / FALHOU)
    c.ok = linhas.filter(l => l.startsWith('OK ')).length;
    c.falhou = linhas.filter(l => l.startsWith('FALHOU ')).length;
  }
  if (r.status !== 0 && c.falhou === 0) { c.falhou = 1; linhas.push('FALHOU o arquivo terminou com erro (código ' + r.status + (r.signal ? ', ' + r.signal : '') + ')'); }
  console.log(`\n▶ ${f}  (${c.ok} ok, ${c.falhou} falhou, ${c.pendente} pendente)`);
  for (const l of linhas) {
    if (l.startsWith('@@RESUMO')) continue;
    if (process.env.VERBOSO || l.startsWith('FALHOU') || l.startsWith('PENDENTE') || l.startsWith('      ')) console.log('  ' + l);
  }
  linhas.filter(l => l.startsWith('FALHOU')).forEach(l => falhas.push(f + ': ' + l.slice(7)));
  linhas.filter(l => l.startsWith('PENDENTE')).forEach(l => pendentes.push(f + ': ' + l.slice(9)));
  tot.ok += c.ok; tot.falhou += c.falhou; tot.pendente += c.pendente;
}
const total = tot.ok + tot.falhou + tot.pendente;
console.log('\n════════════════════════════════════════');
console.log(`${arquivos.length} arquivos, ${total} testes: ${tot.ok} passaram, ${tot.falhou} falharam, ${tot.pendente} pendentes (bugs conhecidos)  [${((Date.now() - inicio) / 1000).toFixed(1)}s]`);
if (falhas.length) { console.log('\nFalharam:'); falhas.forEach(x => console.log('  ✗ ' + x)); }
process.exitCode = tot.falhou ? 1 : 0;
