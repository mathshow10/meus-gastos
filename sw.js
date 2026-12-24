/* Guarda o app no celular para funcionar sem internet.
   Quando mudar algum arquivo, aumente o número da versão abaixo. Arquivo novo: ponha na lista
   (os scripts na ordem do index.html; tests/visual.test.cjs confere). */
var VERSAO = "meus-gastos-v10";
var ARQUIVOS = [
  "./",
  "index.html",
  "estilo.css",
  "config.js",
  "rosca.js",
  "acessibilidade.js",
  "js/util.js",
  "js/toque.js",
  "js/contas.js",
  "js/armazem.js",
  "js/teclado.js",
  "js/janelas.js",
  "js/aviso.js",
  "js/tipos.js",
  "js/gasto.js",
  "js/tela-anotar.js",
  "js/tela-mes.js",
  "js/tela-contas.js",
  "js/tela-lista.js",
  "js/copia.js",
  "js/app.js",
  "aparencia.js",
  "ajuda.js",
  "voltar.js",
  "manifest.webmanifest",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone-mascara-192.png",
  "icones/icone-mascara-512.png",
  "icones/atalho-anotar-96.png",
  "icones/atalho-contas-96.png",
  "icones/atalho-anotar-192.png",
  "icones/atalho-contas-192.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) { return n !== VERSAO; }).map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Tenta a internet primeiro (pega atualizações); sem internet, usa o que está guardado.
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(function (resp) {
      var copia = resp.clone();
      if (resp.ok) caches.open(VERSAO).then(function (c) { c.put(e.request, copia); });
      return resp;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match("index.html"); });
    })
  );
});
