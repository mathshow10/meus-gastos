# Meus Gastos

App de controle de gastos (PWA, HTML/CSS/JS puro, sem build) feito de presente pra mãe do Showzik.
Ela não é de tecnologia: tudo em português do Brasil, letras e botões grandes, poucos toques.

- `index.html`, `estilo.css`, `app.js`: o app. `config.js`: textos e itens iniciais (o único que o Showzik edita).
- Visual em arquivos à parte (carregados no `index.html`): `rosca.js` (gráfico do Meu mês), `acessibilidade.js` (janelas: dialog, foco, Esc), `aparencia.js` (tamanho da letra e contraste em `meusGastos.aparencia`, atalhos `?abrir=`), `ajuda.js` ("Como usar").
- Layout: só o `main` rola (topo e barra fixos); a tela de anotar cabe sem rolar de 360x640 para cima. Conferir com prints em 360x640 e nas 3 letras.
- `sw.js`: offline. Ao mudar qualquer arquivo do app, aumente a VERSAO lá.
- Dados só no celular (localStorage, chaves `meusGastos.*`). Nunca mude chaves ou formato sem migração.
- Valores em centavos (inteiros). Datas como `AAAA-MM-DD` em hora local.
- Cartão de crédito e Jorjão ficam em Contas, nunca como tipo de gasto (ids fixos `cartao` e `jorjao`). Conta tem `tipo`:
  `"fixa"` (luz, água: pagar vira gasto `cat: "conta:<id>"`) ou `"compras"` (cartão, crediário: a compra é gasto com
  `forma: "<contaId>"` e `fatura: "AAAA-MM"`, parcelada vira um gasto por mês com `grupo/parcela/parcelas`).
  Fatura = a primeira cujo vencimento cai pelo menos 7 dias depois da compra (dia 0: o mês da compra); parcela k = fatura + k.
  Meu mês, limite e comparação usam a `data`; só Contas usa a `fatura`. Pagar grava em `meusGastos.pagamentos` (pode
  ter várias partes por fatura; menos que o devido fica "Falta R$ X"); o gasto `acerto` = max(0, pago − compras da
  fatura) é refeito por `recalcularAcertos()` a cada gravação, nunca editado à mão. Nada conta duas vezes.
  Pagamento antigo (gasto com `contaId`/`mesConta`) vale. Contas não pagas de até 3 meses atrás aparecem como esquecidas.
  Cenários de dinheiro (mês inteiro do cartão, a mais, a menos, cópia, migração): `tests/cenarios-dinheiro.test.cjs`.
- Teclado: `criarTeclado(aoMudar, { substituirAoDigitar: true })` faz o valor sugerido ser trocado pela 1ª tecla (usado em `pedirValor`).
- `demo/`: página de teste (o app em moldura de celular, com dados de exemplo).
- Testes: `node tests/funcional.test.cjs .` (precisa de jsdom).
- Fluxo: cada mudança num branch, PR, entra quando o Showzik autorizar.
