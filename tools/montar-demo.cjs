#!/usr/bin/env node
/* Monta a página de teste (demonstração) a partir do repositório.
   Uso: node tools/montar-demo.cjs [pasta-de-saída]   (padrão: dist-demo/, que fica fora do git)
   Gera:
     dist-demo/index.html   a página de teste (demo/pagina-de-teste.html), com o app numa moldura de celular
     dist-demo/app/         cópia do app com:
                              - demo/demo.js carregado antes de tudo (dados de exemplo, #exemplo e #zero)
                              - localStorage trocado por window.MG_LS (guarda com prefixo "demo.", sem misturar
                                com o app de verdade, e funciona na memória se o navegador bloquear)
                              - sem service worker (para a demonstração não ficar presa numa versão velha)
   Depois é só abrir dist-demo/index.html num servidor (ex.: npx http-server dist-demo). */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const SAIDA = path.resolve(process.argv[2] || path.join(RAIZ, 'dist-demo'));
const APP = path.join(SAIDA, 'app');

// só apaga a pasta de saída se ela estiver vazia ou for uma demonstração montada antes
if (fs.existsSync(SAIDA)) {
  const tem = fs.readdirSync(SAIDA);
  const ehDemo = tem.every(f => f === 'index.html' || f === 'app');
  if (!ehDemo || RAIZ.startsWith(SAIDA)) throw new Error('não apago ' + SAIDA + ': não parece uma demonstração montada antes');
  fs.rmSync(SAIDA, { recursive: true, force: true });
}
fs.mkdirSync(path.join(APP, 'icones'), { recursive: true });

const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const escrever = (f, texto) => { fs.mkdirSync(path.dirname(path.join(APP, f)), { recursive: true }); fs.writeFileSync(path.join(APP, f), texto); };
const trocarStorage = texto => texto.replace(/\b(?:window\.)?localStorage\b/g, 'window.MG_LS');

// scripts do app, na ordem do index.html
const html = ler('index.html');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
if (!scripts.includes('js/app.js') || !scripts.includes('config.js')) throw new Error('index.html sem js/app.js ou config.js');
let semSw = 0;
for (const s of scripts) {
  let texto = trocarStorage(ler(s));
  if (/navigator\.serviceWorker\.register\("sw\.js"\)/.test(texto)) semSw++;
  texto = texto.replace(/navigator\.serviceWorker\.register\("sw\.js"\)/, 'Promise.resolve() /* demo: sem service worker */');
  escrever(s, texto);
}
if (semSw !== 1) throw new Error('não achei o registro do service worker (navigator.serviceWorker.register) nos scripts');
escrever('estilo.css', ler('estilo.css'));
escrever('manifest.webmanifest', ler('manifest.webmanifest'));
for (const f of fs.readdirSync(path.join(RAIZ, 'icones'))) fs.copyFileSync(path.join(RAIZ, 'icones', f), path.join(APP, 'icones', f));
fs.copyFileSync(path.join(RAIZ, 'demo', 'demo.js'), path.join(APP, 'demo.js'));

// index.html do app: demo.js antes do script da cabeça (que já lê a letra e o contraste) e do config.js
let indice = trocarStorage(html);
const cabeca = indice.indexOf('<script>');
if (cabeca < 0) throw new Error('index.html sem o script da cabeça');
indice = indice.slice(0, cabeca) + '<script src="demo.js"></script>\n  ' + indice.slice(cabeca);
escrever('index.html', indice);

// a página de teste
fs.copyFileSync(path.join(RAIZ, 'demo', 'pagina-de-teste.html'), path.join(SAIDA, 'index.html'));

// confere: nenhum localStorage sobrou no app (fora o demo.js, que usa o de verdade por baixo)
const sobrou = fs.readdirSync(APP, { recursive: true }).filter(f => /\.(js|html)$/.test(f) && f !== 'demo.js')
  .filter(f => /\blocalStorage\b/.test(fs.readFileSync(path.join(APP, f), 'utf8')));
if (sobrou.length) throw new Error('localStorage ainda aparece em: ' + sobrou.join(', '));
console.log('Demonstração montada em ' + path.relative(process.cwd(), SAIDA) + '/ (' + (scripts.length + 1) + ' scripts). Abra index.html num servidor.');
