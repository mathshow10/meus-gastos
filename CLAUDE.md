# Meus Gastos

App de controle de gastos (PWA, HTML/CSS/JS puro, sem build) feito de presente pra mãe do Showzik.
Ela não é de tecnologia: tudo em português do Brasil, letras e botões grandes, poucos toques.

## Arquivos
- `index.html`, `estilo.css`, `app.js`: o app. `config.js`: textos e itens iniciais (o único que o Showzik edita).
- Em arquivos à parte (ordem do `index.html`): `rosca.js` (gráfico do Meu mês; `aoEscolher` abre os gastos do tipo),
  `acessibilidade.js` (janelas: dialog, foco, Esc, `fecharDeCima`), `aparencia.js` (letra e contraste em
  `meusGastos.aparencia`, atalhos `?abrir=`), `ajuda.js` ("Como usar", 5 telas), `voltar.js` (botão voltar do Android).
- `sw.js`: offline. Ao mudar qualquer arquivo do app, aumente a VERSAO e ponha arquivo novo na lista.
- `demo/` + `tools/montar-demo.cjs`: página de teste; `node tools/montar-demo.cjs` gera `dist-demo/` (fora do git).

## Regras
- Português do Brasil; alvos de toque ≥ 48 px; contraste ≥ 4,5:1; nada de gesto escondido (segurar, deslizar);
  dado sempre por `textContent`; funciona offline. Tela nova: conferir letra Muito grande, Mais contraste, 360x640
  e pôr no "Como usar" e no LEIA-ME.
- Layout: só o `main` rola (topo e barra fixos); a tela de anotar cabe sem rolar de 360x640 para cima.
  O aviso (Desfazer) fica acima da barra de abas e sai ao tocar no teclado.
- CSS com as variáveis do topo de `estilo.css` (`--e*`, `--raio*`, cores, `--sombra-1`), nada de cor solta.
- Dados só no celular (localStorage, chaves `meusGastos.*`). Nunca mude chaves ou formato sem migração.
- Valores em centavos (inteiros). Datas como `AAAA-MM-DD` em hora local. Valor ≥ R$ 1.000,00 pede confirmação.
- Cartão de crédito e Jorjão ficam em Contas, nunca como tipo de gasto. Conta tem `tipo`: `"fixa"` (luz, água:
  pagar vira gasto `cat: "conta:<id>"`) ou `"compras"` (cartão, crediário: a compra é gasto com `forma: "<contaId>"`,
  parcelada vira um gasto por mês com `grupo/parcela/parcelas`; pagar grava em `meusGastos.pagamentos` e só o que
  passar do anotado vira gasto `acerto`). Nada conta duas vezes. Pagamento antigo (gasto com `contaId`/`mesConta`) vale.

## Testes e fluxo
- `node tests/rodar.cjs` (jsdom, precisa de jsdom); `PORTA_INICIAL=8950 node tests/rodar.cjs . "" --e2e` também roda o
  Chromium em celular. O e2e regrava `tests/prints/`: desfaça com `git checkout -- tests/prints/` se não for de propósito.
- Fluxo: cada mudança num branch, PR, entra quando o Showzik autorizar.
