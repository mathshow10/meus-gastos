/* Proteção dos dados: armazenamento persistente e lembrete mensal de cópia */
const assert = require('assert');
const { teste } = require('./lib/teste.cjs');
const { abrir, gasto } = require('./lib/app.cjs');

function comApp(op, fn) { return async () => { const a = abrir(op); try { await fn(a); } finally { a.fechar(); } }; }
const espera = ms => new Promise(r => setTimeout(r, ms));
function comStorage(reg) {
  return w => Object.defineProperty(w.navigator, 'storage', { configurable: true, value: {
    persisted: () => { reg.persisted++; return Promise.resolve(reg.ja); },
    persist: () => { reg.persist++; return Promise.resolve(true); }
  } });
}

teste('navigator.storage.persist() só é pedido quando ela salva o primeiro gasto (uma vez)', async () => {
  const reg = { persisted: 0, persist: 0, ja: false };
  const a = abrir({ agora: '2026-12-10', antes: comStorage(reg) });
  try {
    await espera(5);
    assert.strictEqual(reg.persist, 0, 'não pede ao abrir');
    a.anotar('5', 'casa');
    await espera(5);
    assert.strictEqual(reg.persist, 1);
    a.anotar('6', 'casa');
    await espera(5);
    assert.strictEqual(reg.persist, 1, 'só uma vez');
  } finally { a.fechar(); }
});

teste('se já está persistente, não pede de novo', async () => {
  const reg = { persisted: 0, persist: 0, ja: true };
  const a = abrir({ agora: '2026-12-10', antes: comStorage(reg) });
  try { a.anotar('5', 'casa'); await espera(5); assert.strictEqual(reg.persisted, 1); assert.strictEqual(reg.persist, 0); } finally { a.fechar(); }
});

teste('sem navigator.storage o app funciona normal', comApp({ agora: '2026-12-10', antes: w => Object.defineProperty(w.navigator, 'storage', { configurable: true, value: undefined }) }, a => {
  a.anotar('5', 'casa');
  assert.strictEqual(a.gastos().length, 1);
  assert.deepStrictEqual(a.erros, []);
}));

/* ---------- Lembrete de cópia ---------- */
function guardarPelaFaixa(a) {
  a.w.URL.createObjectURL = () => 'blob:teste';
  a.d.querySelector('#faixaCopia .faixa-copia-sim').click();
}

teste('quem acabou de começar não vê o lembrete; guarda a data de início', comApp({ agora: '2026-12-10' }, a => {
  a.anotar('5', 'casa');
  a.aba('mes');
  assert.strictEqual(a.$('faixaCopia').hidden, true);
  assert.strictEqual(a.ler('meusGastos.ajustes').inicio, '2026-12-10');
}));

teste('quem usa há mais de 30 dias e nunca guardou cópia vê o lembrete em Meu mês', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-11-05')] } }, a => {
  assert.strictEqual(a.ler('meusGastos.ajustes').inicio, '2026-11-05', 'início = gasto mais antigo');
  a.aba('mes');
  assert.strictEqual(a.$('faixaCopia').hidden, false);
  assert.match(a.texto('faixaCopia'), /Faz tempo que você não guarda uma cópia/);
}));

teste('"Guardar uma cópia agora" guarda, grava a data e o lembrete some', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-11-05')] } }, a => {
  a.aba('mes');
  guardarPelaFaixa(a);
  assert.strictEqual(a.ler('meusGastos.ajustes').ultimaCopia, '2026-12-10');
  assert.strictEqual(a.$('faixaCopia').hidden, true);
  assert.match(a.aviso(), /Cópia guardada/);
}));

teste('guardar pelo "Mais opções" também conta', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-11-05')] } }, a => {
  a.aba('mes');
  a.w.URL.createObjectURL = () => 'blob:teste';
  a.$('btnCopia').click();
  assert.strictEqual(a.$('faixaCopia').hidden, true);
  assert.strictEqual(a.ler('meusGastos.ajustes').ultimaCopia, '2026-12-10');
}));

teste('compartilhar cancelado não conta como cópia guardada', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-11-05')] },
  antes: w => { w.navigator.canShare = () => true; w.navigator.share = () => Promise.reject(new Error('cancelou')); } }, async a => {
  a.aba('mes');
  a.d.querySelector('#faixaCopia .faixa-copia-sim').click();
  await espera(5);
  assert.strictEqual(a.ler('meusGastos.ajustes').ultimaCopia, undefined);
  assert.strictEqual(a.$('faixaCopia').hidden, false);
}));

teste('compartilhar que deu certo conta como cópia guardada', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-11-05')] },
  antes: w => { w.navigator.canShare = () => true; w.navigator.share = () => Promise.resolve(); } }, async a => {
  a.aba('mes');
  a.d.querySelector('#faixaCopia .faixa-copia-sim').click();
  await espera(5);
  assert.strictEqual(a.ler('meusGastos.ajustes').ultimaCopia, '2026-12-10');
}));

teste('"Depois" esconde por 30 dias; volta a lembrar depois disso', comApp({ agora: '2026-12-10', storage: { 'meusGastos.v1': [gasto(1000, 'casa', '2026-11-05')] } }, a => {
  a.aba('mes');
  a.d.querySelector('#faixaCopia .faixa-copia-depois').click();
  assert.strictEqual(a.$('faixaCopia').hidden, true);
  const s = a.storage();
  const b = abrir({ agora: '2027-01-05', storage: s });
  try { b.aba('mes'); assert.strictEqual(b.$('faixaCopia').hidden, true, '26 dias depois'); } finally { b.fechar(); }
  const c = abrir({ agora: '2027-01-09', storage: s });
  try { c.aba('mes'); assert.strictEqual(c.$('faixaCopia').hidden, false, '30 dias depois'); } finally { c.fechar(); }
}));

teste('última cópia há 10 dias: sem lembrete; há 31 dias: com lembrete', () => {
  const st = d => ({ 'meusGastos.v1': [gasto(1000, 'casa', '2026-06-05')], 'meusGastos.ajustes': { ultimaCopia: d, inicio: '2026-06-05' } });
  const a = abrir({ agora: '2026-12-10', storage: st('2026-11-30') });
  try { a.aba('mes'); assert.strictEqual(a.$('faixaCopia').hidden, true); } finally { a.fechar(); }
  const b = abrir({ agora: '2026-12-10', storage: st('2026-11-09') });
  try { b.aba('mes'); assert.strictEqual(b.$('faixaCopia').hidden, false); } finally { b.fechar(); }
});
