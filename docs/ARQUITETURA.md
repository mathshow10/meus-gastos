# Arquitetura do Meus Gastos

PWA de HTML, CSS e JavaScript puro, **sem build**: o `index.html` carrega scripts clássicos (`<script src>`, sem `import`), abre direto de qualquer servidor estático e funciona sem internet pelo `sw.js`. Os dados ficam só no celular (`localStorage`, chaves `meusGastos.*`).

## Arquivos

Cada arquivo de `js/` é uma função que roda na hora e se registra em `window.MG`. A ordem do `index.html` importa: um arquivo só usa, ao carregar, o que veio antes. Chamadas para arquivos que vêm depois (por exemplo, uma tela chamando `MG.app.atualizarTudo`) só acontecem depois que o app abriu.

| Ordem | Arquivo | Linhas | Em `MG` | O que faz |
|---|---|---|---|---|
| 1 | `config.js` | 68 | `window.CONFIG` | textos, tipos, contas e sugestões iniciais (o Showzik edita) |
| 2 | `rosca.js` | 131 | `window.MGRosca` | gráfico de rosca do Meu mês |
| 3 | `acessibilidade.js` | 129 | `window.MGAcess` | janelas como dialog: foco, Esc, leitor de tela |
| 4 | `js/util.js` | 105 | `MG.util` | reais, datas (`AAAA-MM-DD` local), textos, ids, `$` e `el`, conferir valores |
| 4b | `js/toque.js` | 60 | `MG.toque` | trava de toque duplo: toque no mesmo lugar até 400 ms depois de trocar de tela, abrir/fechar janela ou anotar não vale (`MG.toque.mudou()`); handler de pointerup/pointerdown/touch pergunta `MG.toque.vale(e)` (W-02) |
| 5 | `js/contas.js` | 592 | `MG.contas` | **regras de dinheiro**, funções puras (abaixo) |
| 6 | `js/armazem.js` | 331 | `MG.armazem`, `MG.dados` | ler e gravar, `carregar()` com consertos e migrações, `salvar*`, nomes de tipos e contas |
| 7 | `js/teclado.js` | 146 | `MG.teclado` | teclado de números com visor e "Limpar" |
| 8 | `js/janelas.js` | 113 | `MG.janelas` | abrir janela (botões sempre à vista, corpo rola), confirmar, pedir valor, escolher desenho |
| 9 | `js/aviso.js` | 93 | `MG.aviso` | aviso com Desfazer (embaixo; na tela do valor, em cima) e linha de detalhe; `recente(ms)`: um "✔ Anotado" acabou de aparecer; janela aberta depois: fica atrás (`janelaAbriu`, `janelasFecharam`, X-01) |
| 10 | `js/tipos.js` | 142 | `MG.tipos` | botão do tipo, "Tipos de gasto", novo, mudar, tirar |
| 11 | `js/gasto.js` | 257 | `MG.gasto` | linha de um gasto, "Mudar este gasto", apagar (parcelas, acerto) |
| 12 | `js/tela-anotar.js` | 317 | `MG.telaAnotar` | valor, dia, "Pagou como?", anotação, parcelas, "Repetir" |
| 13 | `js/tela-mes.js` | 291 | `MG.telaMes` | Meu mês: total, limite, comparação, Por tipo, Dia a dia, Procurar |
| 14 | `js/tela-contas.js` | 667 | `MG.telaContas` | Contas: contas do mês, "Ficou sem pagar" (3 meses ou mais da mesma conta num cartão, `desenharGrupo`), "Quanto ainda devo" (uma linha que abre), pagar (dois meses juntos: `gravarPagamento` com as partes), desmarcar, cadastrar, faixa de aviso e resumo com os mesmos números (`contarPreocupantes`) |
| 15 | `js/tela-lista.js` | 75 | `MG.telaLista` | lista de compras |
| 16 | `js/copia.js` | 192 | `MG.copia` | guardar cópia, lembrete mensal, recuperar (confere cada campo) |
| 17 | `js/app.js` | 124 | `MG.app` | abre o app: `carregar()`, abas, topo, presente, instalar, service worker |
| 18 | `aparencia.js`, `ajuda.js`, `voltar.js` | | `MGAparencia`, `MGAjuda`, `MGVoltar` | letra e contraste, "Como usar", botão voltar do Android |

## Fluxo dos dados

1. `js/app.js` chama `MG.armazem.carregar()`: lê as chaves `meusGastos.*` para `MG.dados` (`gastos`, `categorias`, `contas`, `pagamentos`, `lista`, `ajustes`, `nomesDeContasPagas`), separa gastos estragados em `meusGastos.estragados`, dá id fixo a Cartão e Jorjão, põe a fatura nas compras antigas e refaz os acertos.
2. As telas leem `MG.dados` e desenham com `el(...)` e `textContent` (nunca HTML vindo dos dados).
3. Ao mudar algo, a tela altera `MG.dados` e chama `salvarGastos()`, `salvarPagamentos()` etc. (`js/armazem.js`). `salvarGastos` refaz os acertos antes de gravar. Se gravar falhar (celular cheio), a memória volta ao que está guardado (`voltarAoGuardado`) e aparece o aviso de erro.
4. Depois, `MG.app.atualizarTudo()` redesenha topo, avisos de contas, "Pagou como?", "Repetir" e a tela aberta.

## Onde fica cada regra de dinheiro (`js/contas.js`)

Funções sem estado: recebem os dados (`{ gastos, contas, pagamentos, ajustes }`) e, quando precisam, a data de hoje. Não tocam na tela nem no celular. As telas usam versões curtas ligadas a `MG.dados` (no topo de cada arquivo).

| Regra | Função |
|---|---|
| fatura de uma compra (vencimento pelo menos 7 dias depois) | `faturaDe`, `faturaDoGasto` |
| fatura das compras antigas, sem o campo | `darFaturas` |
| parcelas (centavos na 1ª, dia 31 vira o último dia) e vezes possíveis (mínimo R$ 5,00) | `criarGastos`, `vezesPossiveis` |
| acerto = max(0, pago − compras da fatura), refeito sempre | `recalcularAcertos` |
| situação de uma conta no mês (paga, falta, atrasada, vence logo, nada) | `situacaoConta`, `prazoConta` |
| contas esquecidas (compras: até pagar; fixa com valor: 24 meses; sem valor: 3; X-02), avisos, quanto ainda devo (compras + fixas atrasadas) | `contasEsquecidas`, `contasPreocupantes`, `quantoAindaDevo` |
| fatura de uma compra nova: Jorjão sem dia certo com o mês já pago vai para o mês seguinte (X-07) | `faturaParaCompra` |
| resumo de Contas no mês (pagas de quantas, pago só deste mês, falta com o que ficou sem pagar, `semValor`) | `resumoDoMes` |
| pagou mais que a fatura e há mês anterior sem pagar (W-01): o que passa quita as de antes, da mais antiga para a mais nova; a frase da confirmação | `faturasAtrasadas`, `repartirPagamento`, `descreverPartes` |
| totais do mês (só até hoje), limite e aviso de 80% e 100% | `totalDoMes`, `gastosDoMes`, `nivelLimite`, `avisoDeLimite` |
| tipo e id fixo das contas | `tipoPeloNome`, `tipoDeConta`, `idFixo` |

## Testes e demonstração

- `node tests/rodar.cjs`: todos os testes no jsdom (~30 s). `tests/lib/app.cjs` lê a lista de scripts do `index.html` (assim não fica desatualizado) e carrega `config.js` e `js/*.js`; os arquivos de visual entram só nos testes que pedem (`abrir({ completo: true })` carrega todos).
- `tests/contas-puras.test.cjs`: as regras de dinheiro direto, sem tela. `tests/cenarios-dinheiro.test.cjs`: meses inteiros pela tela. `tests/arquivos.test.cjs`: `index.html`, `sw.js` e `js/` com a mesma lista. `tests/teste-usuaria-5.test.cjs`: as correções do 5º teste (X-01 a X-21); a parte de tamanho de tela (Contas e a janela de pagar com cada letra em 360x640 e 393x851) está no `tests/e2e-celular.mjs` (`conferirContas`).
- `PORTA_INICIAL=9500 node tests/rodar.cjs . "" --e2e`: também abre no Chromium em tamanho de celular, inclusive sem internet. Ele regrava `tests/prints/`; desfaça com `git checkout -- tests/prints/` se for só diferença de pixels.
- `node tools/montar-demo.cjs`: gera `dist-demo/` (o app numa moldura de celular, com dados de exemplo, sem service worker e com `window.MG_LS` no lugar do `localStorage`). Abra com `npx http-server dist-demo`.
- Arquivo novo em `js/`: ponha no `index.html` (na ordem certa), na lista do `sw.js` e aumente a `VERSAO`.
