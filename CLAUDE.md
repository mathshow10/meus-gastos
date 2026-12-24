# Meus Gastos

App de controle de gastos (PWA, HTML/CSS/JS puro, sem build) feito de presente pra mãe do Showzik.
Ela não é de tecnologia: tudo em português do Brasil, letras e botões grandes, poucos toques.

- `index.html`, `estilo.css`, `app.js`: o app. `config.js`: textos e itens iniciais (o único que o Showzik edita).
- Visual em arquivos à parte (carregados no `index.html`): `rosca.js` (gráfico do Meu mês), `acessibilidade.js` (janelas: dialog, foco, Esc), `aparencia.js` (tamanho da letra e contraste em `meusGastos.aparencia`, atalhos `?abrir=`), `ajuda.js` ("Como usar").
- Layout: só o `main` rola (topo e barra fixos); a tela de anotar cabe sem rolar de 360x640 para cima. Conferir com prints em 360x640 e nas 3 letras.
- `sw.js`: offline. Ao mudar qualquer arquivo do app, aumente a VERSAO lá.
- Dados só no celular (localStorage, chaves `meusGastos.*`). Nunca mude chaves ou formato sem migração.
- Valores em centavos (inteiros). Datas como `AAAA-MM-DD` em hora local.
- Cartão de crédito e Jorjão ficam em Contas, nunca como tipo de gasto. Conta tem `tipo`: `"fixa"` (luz, água:
  pagar vira gasto `cat: "conta:<id>"`) ou `"compras"` (cartão, crediário: a compra é gasto com `forma: "<contaId>"`,
  parcelada vira um gasto por mês com `grupo/parcela/parcelas`; pagar grava em `meusGastos.pagamentos` e só o que
  passar do anotado vira gasto `acerto`). Nada conta duas vezes. Pagamento antigo (gasto com `contaId`/`mesConta`) vale.
- `demo/`: página de teste (o app em moldura de celular, com dados de exemplo).
- Testes: `node tests/funcional.test.cjs .` (precisa de jsdom).
- Fluxo: cada mudança num branch, PR, entra quando o Showzik autorizar.
