# Guia rápido para imprimir (vai junto com o presente)

1. Abra o **`guia-rapido.pdf`** (está nesta pasta) e mande imprimir: papel **A4**, **colorido** de preferência, tamanho **100%** (não "ajustar à página").
2. São **2 páginas**: imprima em 2 folhas, ou numa folha só frente e verso.
3. Antes de entregar, escreva à caneta no espaço do topo o seu WhatsApp ("Qualquer dúvida, me chama: ___").
4. Mudou o app? Refaça: sirva a pasta (`npx http-server . -p 10250 -s -c-1`), rode `node docs/guia/fazer-prints.mjs` (outra porta: `BASE=http://127.0.0.1:PORTA/`), `python3 docs/guia/recortar.py` e `node docs/guia/fazer-pdf.mjs`. Confira que o PDF tem 2 páginas.
