# Meus Gastos

App de controle de gastos (PWA, HTML/CSS/JS puro, sem build) feito de presente pra mãe do Showzik.
Ela não é de tecnologia: tudo em português do Brasil, letras e botões grandes, poucos toques.

## Arquivos (mapa completo em `docs/ARQUITETURA.md`)
- `index.html`, `estilo.css`, `config.js` (textos e itens iniciais; o único que o Showzik edita).
- `js/`: o app, scripts clássicos (sem build, sem import) em `window.MG`, na ordem do `index.html`:
  `util` (reais, datas, `el`) → `toque` (trava de toque duplo) → `contas` (regras de dinheiro, funções puras) → `armazem` (localStorage, migrações,
  `MG.dados`) → `teclado`, `janelas`, `aviso` → telas: `tipos`, `gasto`, `tela-anotar`, `tela-mes`, `tela-contas`,
  `tela-lista`, `copia` → `app` (abre: `A.carregar()`, abas, topo, presente, service worker).
- Na raiz, à parte (ordem do `index.html`): `rosca.js` (gráfico do Meu mês), `acessibilidade.js` (janelas: dialog,
  foco, Esc, `fecharDeCima`), `aparencia.js` (letra e contraste, atalhos `?abrir=`), `ajuda.js` ("Como usar"),
  `voltar.js` (botão voltar do Android).
- `sw.js`: offline. Ao mudar qualquer arquivo do app, aumente a VERSAO; arquivo novo vai no `index.html` e na lista
  do `sw.js` (`tests/arquivos.test.cjs` confere).
- `demo/` + `tools/montar-demo.cjs`: página de teste; `node tools/montar-demo.cjs` gera `dist-demo/` (fora do git).

## Regras
- Português do Brasil; alvos de toque ≥ 48 px; contraste ≥ 4,5:1; nada de gesto escondido (segurar, deslizar);
  dado sempre por `textContent`; funciona offline. Tela nova: conferir letra Muito grande, Mais contraste, 360x640
  e pôr no "Como usar" e no LEIA-ME.
- Layout: só o `main` rola (topo e barra fixos); a tela de anotar cabe sem rolar de 360x640 para cima.
  O aviso (Desfazer) fica acima da barra de abas; na tela do valor fica em cima (logo abaixo do topo, U-03) e sai ao
  tocar no teclado. Janela aberta depois do aviso: ele fica atrás dela (`aviso-atras`, X-01) e a janela usa a tela toda;
  ao fechar a última, volta. Janela de pagar: teclado inteiro sem rolar em 360x640 com qualquer letra (e2e). Aviso de "Anotado" curto: `avisar(texto, desfazer, { detalhe })` (linha menor embaixo: forma, dia, limite).
  Janela (`abrirJanela`) nunca passa da tela: título e botões sempre à vista, só o corpo rola (U-02).
- CSS com as variáveis do topo de `estilo.css` (`--e*`, `--raio*`, cores, `--sombra-1`), nada de cor solta.
- Dados só no celular (localStorage, chaves `meusGastos.*`). Nunca mude chaves ou formato sem migração.
- Valores em centavos (inteiros). Datas como `AAAA-MM-DD` em hora local. Valor ≥ R$ 500,00 pede confirmação (V-07);
  o visor mostra os centavos que faltam em cinza (`.visor-centavos`).
- Toque duplo (V-01): `js/toque.js` ignora um toque no mesmo lugar (50 px) até 400 ms depois do anterior quando o botão
  mudou ou o 1º toque chamou `MG.toque.mudou()` (já chamado em `mostrarTela`, abrir/fechar janela, `avisar`, ajuda).
  Só toque de verdade (`isTrusted`); no jsdom `MG.toque.contarTodos = true`. O e2e toca como gente (espera antes de
  tocar de novo no mesmo lugar). Ação nova que troca a tela sem passar por esses: chame `MG.toque.mudou()`.
  A trava só pega `click`: handler de `pointerup`/`pointerdown`/`touch*` (botão desligado não recebe click) começa com
  `if (!MG.toque.vale(e)) return;` (W-02). Dica que não pode tampar um "✔ Anotado" recente: `MG.aviso.recente(2000)`.
- Altura pequena (letra grande do Android = zoom; celular deitado): `html.baixo` (posto pelo `verAltura` do `js/app.js`
  quando o "Foi com o quê?" não cabe, ou deitado) deixa o passo 1 e o 2 justos; deitado, duas colunas (bloco
  `feat/fluxos` do `estilo.css`). Conferido no `tests/e2e-fluxos.mjs` (277x492, 302x655, texto 130%, 640x360, 851x393).
- Cartão de crédito e Jorjão ficam em Contas, nunca como tipo de gasto (ids fixos `cartao` e `jorjao`). Conta tem `tipo`:
  `"fixa"` (luz, água: pagar vira gasto `cat: "conta:<id>"`) ou `"compras"` (cartão, crediário: a compra é gasto com
  `forma: "<contaId>"` e `fatura: "AAAA-MM"`, parcelada vira um gasto por mês com `grupo/parcela/parcelas`).
  Fatura = a primeira cujo vencimento cai pelo menos 7 dias depois da compra (dia 0: o mês da compra); parcela k = fatura + k.
  O limite vale a partir do mês em que foi posto (`ajustes.limiteDesde`, opcional; sem ele vale sempre; U-12).
  "Quanto ainda devo" (`quantoAindaDevo`) = cartão/crediário com falta (deste mês, próximos e todas as de antes, X-02) +
  contas fixas atrasadas; o resumo de Contas (`resumoDoMes`) conta também as de "Ficou sem pagar" (U-01, U-04), mas o
  "pago" é só das contas do mês da tela (X-05). "Ficou sem pagar" (`contasEsquecidas`): compras até pagar; fixa com valor
  até 24 meses (desde `criada`/`inicio`); fixa sem valor 3 meses. 3 meses ou mais da mesma conta: cartão "Ver os N meses".
  Tela de Contas (W-03/W-04, X-06/X-09): resumo "Falta pagar R$ X" ("mais ou menos" só com `semValor`) + "6 contas:
  5 atrasadas" (mesmos números da faixa e do selo: `contarPreocupantes`), as contas do mês, "Ficou sem pagar", "Das contas
  de <mês>, já pagou R$ X", "Quanto ainda devo" fechado numa linha (`#devoAbrir`, aria-expanded). Linha: "Falta pagar: R$ X"
  (X-10). Toda conta não paga tem "✔ Já paguei o de <mês>" (menos no mês antes de existir: `s.fora`, X-08); janela
  "<Conta> de <mês>: quanto você pagou?"; avisos e perguntas com "<Conta> de <mês>" (mês sem ano até 11 meses atrás,
  `mesCurto`). Letra Grande/Muito grande: conta compacta sem o quadradinho; em 360x640 uma conta inteira com o botão sem rolar.
  Compra nova (X-07, `faturaParaCompra`): Jorjão sem dia certo com o mês pago e compra depois do pagamento vai para o mês
  seguinte; com dia, "Falta R$ X da compra nova".
  Pagar dois meses juntos (W-01, `repartirPagamento`): numa conta de compras, o que passa do que falta na fatura quita
  primeiro as faturas de "Ficou sem pagar" (mais antiga primeiro), depois de uma confirmação em palavras ("Isso paga
  Jorjão de janeiro (R$ 63,30) e Jorjão de fevereiro (R$ 63,30)."); grava um pagamento por fatura. Conta fixa não reparte.
  Meu mês, limite e comparação usam a `data` e só contam até hoje (parcela com data mais adiante conta no dia dela; R-10);
  só Contas usa a `fatura`. Parcela mínima R$ 5,00 (`PARCELA_MINIMA`); abaixo de R$ 10,00 anota à vista sem perguntar. Pagar grava em `meusGastos.pagamentos` (pode
  ter várias partes por fatura; menos que o devido fica "Falta R$ X"); o gasto `acerto` = max(0, pago − compras da
  fatura) é refeito por `recalcularAcertos()` (`js/contas.js`) a cada gravação, nunca editado à mão. Nada conta duas vezes.
  Pagamento antigo (gasto com `contaId`/`mesConta`) vale. Conta apagada e cadastrada de novo com o mesmo nome e tipo usa o
  id antigo (`contaApagadaComNome`): as compras e pagamentos voltam na hora (V-06). Devolução (V-08, `devolucao` e
  `devolverCompra`): saem as parcelas não pagas, ficam as de fatura com pagamento e as que ela diz que já pagou.
  Cenários de dinheiro (mês inteiro do cartão, a mais, a menos, cópia, migração): `tests/cenarios-dinheiro.test.cjs`.
- Gravar que falha (celular cheio) volta a variável ao que está guardado (`voltarAoGuardado`, R-13).
- Robustez e velocidade com anos de dados: `docs/ROBUSTEZ.md` (números, decisões). Consultas de contas usam um índice
  só durante a chamada (`C.comIndice(dados, fn)`; as funções continuam puras). Dia a dia e Procurar desenham por partes
  ("Mostrar mais"). Não regrave `meusGastos.v1` sem precisar (cada gravação de 5 anos ≈ 4 MB). Dado estragado em
  qualquer chave vai para `meusGastos.estragados`/`estragadosOutros` antes de gravar por cima. Outra aba gravou
  (evento `storage`): `lerDeNovo(chave)` + `MG.app.mudouEmOutraJanela()`. Espaço: `A.espacoUsado()`, faixa a partir de 80%.
- U-09: valor na tela sempre com "R$" grudado no número: `el()` já aplica `U.juntarReais`; ao escrever direto
  (`textContent =`) use `U.reaisJuntos(c)` ou `U.juntarReais(texto)`. Os testes do jsdom leem com espaço comum
  (`tests/lib/app.cjs`); o texto de verdade: `textoCru(elemento)`.
- Leitor de tela (docs/revisao/acessibilidade.md): `acessibilidade.js` observa a página e só põe atributos (fundo `inert`
  com janela aberta, `aria-pressed` nas escolhas, rótulos `label.rotulo` ligados ao campo de baixo, desenhos do começo/fim do
  texto em `span aria-hidden`, aviso inerte fora da tela). Frase falada: `MGAcess.falar(texto)` (região `#falaLeitor`).
  Nome falado montado à mão: `U.textoFalado(texto)` ("R$ 12,50" → "12 reais e 50 centavos"). Cor nova: contraste ≥ 4,5:1
  (texto) e ≥ 3:1 (bordas de campos e botões de escolha: `--borda-forte`, `--borda-controle`).
- Cópia v3 leva `aparencia` (letra, contraste, ajuda vista); na recuperação só preenche o que o celular ainda não escolheu.
- Teclado: `criarTeclado(aoMudar, { substituirAoDigitar: true })` faz o valor sugerido ser trocado pela 1ª tecla (usado em `pedirValor`).
- `demo/`: página de teste (o app em moldura de celular, com dados de exemplo).

## Testes e fluxo
- Regra de dinheiro nova ou mudada: em `js/contas.js` (sem tela nem localStorage), com teste em `tests/contas-puras.test.cjs`.
- `node tests/rodar.cjs` (jsdom, precisa de jsdom); `PORTA_INICIAL=8950 node tests/rodar.cjs . "" --e2e` também roda o
  Chromium em celular (e `tests/e2e-robustez.mjs`, `tests/e2e-fluxos.mjs`: toque duplo, letra grande e paisagem). Medir velocidade: `node tools/medir-desempenho.mjs [anos] [lentidão]`. O e2e regrava `tests/prints/`: desfaça com `git checkout -- tests/prints/` se não for de propósito.
- Fluxo: cada mudança num branch, PR, entra quando o Showzik autorizar.
