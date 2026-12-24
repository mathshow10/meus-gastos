# Relatório de QA — Meus Gastos

Data: 24/12/2026 · Branch: `qa/testes-automaticos` · Código do app testado sem nenhuma mudança (versão 3, `sw.js` v3).

## Como rodar

```
node tests/rodar.cjs              # testes jsdom (≈15 s)
node tests/rodar.cjs . "" --e2e   # + Chromium em tamanho de celular (≈30 s a mais)
node tests/rodar.cjs . contas     # só os arquivos com "contas" no nome
node tests/e2e-celular.mjs        # só o teste de celular (gera tests/prints/)
node tests/funcional.test.cjs .   # teste antigo, continua funcionando
```

- `tests/rodar.cjs`: mini-executor sem dependências novas. Roda cada `*.test.cjs` num processo separado, soma OK / FALHOU / PENDENTE e sai com código 1 se algo falhar. **PENDENTE** = bug já conhecido (listado abaixo): o teste roda mesmo assim e avisa "agora passa, pode tirar o pendente" quando o bug for corrigido.
- `tests/lib/app.cjs`: abre `index.html` + `config.js` + `app.js` no jsdom com **data e hora controladas** (troca `Date` dentro da janela do jsdom), fuso `America/Sao_Paulo`, armazenamento pré-carregado e funções de ajuda (`digitar('12,5')`, `anotar(valor, tipo, 'ontem')`, `recarregar()`, etc.).
- `tests/lib/teste.cjs`: `teste(nome, fn)` e `pendente(nome, motivo, fn)` usando só o `assert` do Node.

## Rodada de usabilidade e acessibilidade (branch `feat/usabilidade`, 24/12/2026)

Corrige os problemas de interface do teste como usuária (`docs/revisao/teste-usuaria.md`, T-xx) e da revisão de código
(`docs/revisao/revisao-codigo.md`, R-xx) que não são da lógica de dinheiro. Conferido no Chromium em 360×640 e 393×851,
nas três letras e com Mais contraste.

Testes: `node tests/rodar.cjs` → **22 arquivos, 325 testes, 325 passaram**; `--e2e` → **82 de 82** (sem pendentes).
Novos: `tests/usabilidade.test.cjs` (valor alto, Limpar, aviso, Por tipo, botão voltar) e `tests/demo.test.cjs` (demonstração).

| Nº | O que mudou |
|---|---|
| T-09 | Valor de R$ 1.000,00 ou mais pergunta "Confirma R$ 3.450,00?" [Sim, anotar] [Corrigir] (também ao criar tipo na hora). Botão "✕ Limpar" ao lado do visor quando há valor, em todos os teclados; número comprido encolhe para caber. |
| T-10 | A manchete do mês atual diz "(até o dia N)". |
| T-11 | Faixa de contas em até 2 linhas, sem reticências no meio do texto. |
| T-12 | Letra "Muito grande" em 360×640: uma linha de tipos à vista no "Foi com o quê?"; a vírgula do teclado não é mais cortada. |
| T-13 | Aviso embaixo, acima da barra de abas; sai ao tocar no teclado, nele mesmo ou ao trocar de aba; com ele à vista as telas que rolam e as janelas ganham espaço embaixo. |
| T-14 | Em Por tipo, tocar na linha ou na fatia abre os gastos daquele tipo no mês, com total; tocar num gasto abre "Mudar este gasto". |
| T-15 | `voltar.js`: o voltar do Android fecha janela, "Como usar" e mensagem; no "Foi com o quê?" volta ao valor; nas outras abas volta para Anotar; em Anotar sai do app. |
| T-16 | "Começar" da mensagem fica sempre à vista, preso embaixo enquanto o texto rola. |
| T-21 | Título quebra em 2 linhas em vez de "Meus Ga…". |
| T-22 | Desenhos do "Como usar" com tamanho fixo (não quebram com letra grande); o texto mostra que continua atrás dos botões. |
| T-23 | Grade de desenhos sem rolagem dentro da janela; os botões (Salvar) ficam presos embaixo; nada cortado com letra grande. |
| T-24 | 99,6% aparece "99%"; "Igual" sem seta para baixo; a média diz de quantos dias é. |
| T-25 | Item repetido na lista avisa "já está na lista". |
| T-26 (parte) | "À vista" numa linha só. |
| R-09 | "Como usar" com 5 telas (nova: "Comprou no cartão ou no Jorjão?") e boas-vindas ensinam "Pagou como?" e parcelas; o Como usar fala de Limpar, anotação, tocar no tipo e Procurar. |
| R-19 | Bloco CSS da frente de dados com as variáveis (espaços, cantos, cores, `--sombra-1`), sem azul fora da paleta e sem regras repetidas (`.aviso` z-index, `.parcela-opcao small`); "Mais contraste" cobre Pagou como?, parcelas, Já paguei/Ver compras, Procurar, Repetir, anotação, lembrete de cópia, Limpar e o aviso. |
| R-20 | `sw.js` v5 com `voltar.js` e os ícones 192 dos atalhos. |
| R-22 | Cores com nome para leitor de tela; o campo de data some de novo depois de usado. |
| R-23 | `node tools/montar-demo.cjs` gera `dist-demo/` (fora do git) com a página de teste e o app (MG_LS, demo.js antes de tudo, sem service worker); dados de exemplo e roteiro de 8 passos atualizados. |
| R-24 | CLAUDE.md aponta para `node tests/rodar.cjs`. |
| Código | Um só jeito de montar o gasto numa lista (`conteudoDoGasto`/`botaoDoGasto`) em Dia a dia, Procurar e Por tipo. |

Ficaram para a frente de contas/pagamentos (mexem na lógica dela ou na mesma parte do `app.js`):
T-17 (concordância "Jorjão paga/desmarcada"), T-18 ("acerto"), T-19 (dia de vencimento só com − / +), T-20 (conta paga pula para o fim),
T-26 (até 12x para qualquer valor), R-21 (cópia sem a aparência) e o `verCompras`, que ainda monta o item de gasto do jeito antigo.
T-27 (seletor de data nativo, instalação e vibração) continua sem teste automático.
(Todos esses foram resolvidos na rodada de pendências, logo abaixo; a instalação continua sem teste automático.)

## Rodada de pendências (branch `feat/pendencias`, 24/12/2026)

O que sobrou da revisão de código e do teste como usuária, mais duas melhorias pequenas da pesquisa.
Conferido no Chromium em 360×640 (letra normal, Muito grande e Mais contraste).

Testes: `node tests/rodar.cjs` → **24 arquivos, 377 testes, 377 passaram**; com `--e2e` → **25 arquivos, 463 testes**
(e2e 86 de 86). Novo: `tests/pendencias.test.cjs` (28 testes). O e2e ganhou o passo "Outro dia" com o seletor de data do Chromium.

| Nº | O que mudou |
|---|---|
| R-10 | Topo, limite, comparação e Meu mês contam só até hoje: parcela com data mais adiante no mês conta no dia dela. Contas continua pela fatura. |
| R-11 | Procurar soma só o que já chegou e diz à parte "E 2 parcelas que ainda vão vir: R$ X"; cada uma tem "· ainda vai vir". |
| R-13 | Se não deu para guardar (celular cheio), a mudança sai da memória também (`voltarAoGuardado`); o aviso de erro continua. |
| R-14 | `nomesDeContasPagas` com `Object.create(null)`; `contaId` da cópia (gasto e pagamento) só com `ehIdSimples`. |
| R-16 | Cartão ou crediário com compras anotadas não troca para "conta que chega todo mês": aparece uma explicação e o tipo fica. |
| R-17 | Conta antiga sem tipo chamada Carnê, Crediário ou Loja, **sem valor fixo**, vira de compras. Com valor fixo continua fixa (ela usava como conta do mês; virar compras tiraria o aviso de vencimento). |
| R-18 | Apagar conta de compras grava o nome e o desenho nas compras (`nomeConta`/`emojiConta`), que vão também na cópia. |
| R-21 | A cópia leva `aparencia` (letra, contraste, ajuda vista); ao recuperar, só preenche o que o celular ainda não escolheu e aplica na hora. |
| T-17, T-18 | Já estavam certos ("Pagamento de Jorjão anotado/desmarcado", sem "acerto"); ganharam teste que percorre pagar a mais, Dia a dia e desmarcar. |
| T-19 | "Dia que vence": tocar no dia abre "Que dia vence?" com 1 a 31 e "Sem dia certo" (um toque). − e + continuam. |
| T-20 | Enquanto ela está em Contas, a conta que acabou de pagar fica no mesmo lugar; ao voltar para a aba, as pagas vão para baixo. |
| T-26 | Só aparecem as vezes com parcela de R$ 5,00 ou mais; abaixo de R$ 10,00 no cartão anota à vista sem perguntar. |
| T-27 | Testes do "Outro dia": com seletor do sistema, com seletor que falha e sem seletor (jsdom) e no Chromium; vibração e aparelho sem vibração. |
| Código | `verCompras` usa `conteudoDoGasto`/`botaoDoGasto`, como Dia a dia, Procurar e Por tipo. |
| Pesquisa | Conta fixa sem valor fixo: o "Já paguei" já vem com o valor da última vez ("Da última vez (novembro) você pagou R$ 81,20."). Botão da cópia diz "mandar pelo WhatsApp ou salvar" quando o celular deixa compartilhar o arquivo. |

Não feito: o resumo "Maior gasto do mês" em Meu mês. A visão Por tipo já abre com a rosca e o tipo maior em cima,
com a porcentagem; uma linha a mais repetiria isso e empurraria a lista para baixo em 360×640.

## Resultado (primeira rodada, versão 3)

| Arquivo | Passou | Pendente (bug) |
|---|---|---|
| teclado.test.cjs | 14 | 0 |
| anotar.test.cjs | 16 | 0 |
| limite.test.cjs | 13 | 0 |
| mes.test.cjs (comparação, dia a dia, editar/apagar) | 22 | 3 |
| contas.test.cjs | 29 | 3 |
| lista.test.cjs | 12 | 0 |
| tipos.test.cjs | 11 | 2 |
| copia.test.cjs (cópia de segurança) | 11 | 4 |
| presente-e-dados.test.cjs (Natal, persistência, robustez) | 11 | 2 |
| funcional.test.cjs (teste antigo) | 39 | 0 |
| **jsdom total** | **178** | **14** |
| e2e-celular.mjs (Pixel 5 + 360×640) | 52 | 6 |
| **Total** | **230** | **20** |

Nenhum teste falhando fora os pendentes. Nenhum erro de JS no console (jsdom e Chromium).

## O que foi testado

**Teclado:** começa em 0; vírgula (inclusive vírgula primeiro → "0,"); segunda vírgula ignorada; no máximo 2 casas; no máximo 6 dígitos inteiros (R$ 999.999); ponto de milhar no visor; zeros à esquerda; apagar até o fim; teclado físico (números, ponto, Backspace, Enter); teclado físico bloqueado com janela aberta ou mensagem de Natal; valor inicial certo nas janelas (50,5 / 0,01 / 1.000 / 50,05).

**Anotar:** hoje, ontem, outro dia (05/12 aparece no botão), data futura vira hoje, "outro dia" igual a ontem marca "Ontem", volta para "Hoje" no gasto seguinte, **ontem em 1º de janeiro = 31/12 do ano anterior** (e não soma no topo de janeiro), Desfazer (só o último), voltar mantém o valor, "Novo tipo" já anota, nome vazio não salva.

**Limite:** pôr / mudar / tirar; aviso de 80% (uma vez só) e de estouro; exatamente no limite; topo amarelo/vermelho; gasto em outro mês não avisa; pagar conta também avisa; mês passado usa o total daquele mês.

**Meu mês:** comparação até o mesmo dia; mais / menos / igual; mês fechado compara com o anterior inteiro; **virada de ano** (janeiro × dezembro do ano anterior, visto em janeiro e depois em março; dezembro não pega o dezembro do ano anterior); navegação sem ir pro futuro; Por tipo ordenado e com "Mês passado"; Dia a dia ordenado, total por dia, média por dias até hoje / dias do mês (30, 28) e arredondamento; editar valor/tipo/dia, Desfazer, Cancelar, data futura, tipo já tirado; apagar pelo lixinho e pela janela, com Desfazer e "Não".

**Contas:** contas iniciais do config; atrasada (ontem, há N dias); vence hoje / amanhã / em 2 e 3 dias (com selo e faixa) / em 4 dias (sem aviso); sem dia certo; **dia 31 em mês de 30 dias**, **fevereiro 28 e 29 (bissexto)**; fevereiro visto de março; ordem (atrasada → logo → aberta → paga); faixa com 2 contas; pagar (valor de costume, gasto `conta:<id>` com `mesConta`, "Todas pagas!", resumo pago/falta); valor zero não deixa pagar; Desfazer; desmarcar com confirmação e Desfazer; pagamento de um mês não vale pro outro; pagar mês passado; só até o mês que vem e ano no nome em janeiro; nova conta por chip, contador do dia (1 → sem dia certo → 31 e volta), sem nome não salva, mudar conta, apagar conta (pagamentos continuam); conta apagada mostra o nome depois de reabrir.

**Lista:** vazia; adicionar escrevendo (maiúscula, campo limpa, selo); vazio não entra; sugestão some depois de usada; duplicado sem diferença de maiúscula; duplicado de comprado volta a "por comprar"; marcar/desmarcar e ordem; limpar comprados + Desfazer; tirar um + Desfazer na mesma posição; máx. 12 sugestões; 60 letras.

**Tipos:** lista, criar (nome, desenho, cor), 16 letras, renomear tipo usado (histórico muda junto), tirar não usado (some), tirar usado (fica oculto, histórico continua), "Não", **mínimo 1** (contando só os visíveis), lista vazia volta pro config, persistência.

**Cópia de segurança:** guardar gera JSON completo; guardar → recuperar em "outro celular" traz tudo (inclusive conta paga); recuperar JSON válido (gastos, tipo, conta, lista, limite); formato antigo (só array); recuperar duas vezes não duplica; não troca limite existente; arquivo não-JSON e JSON sem gastos (objeto, null, número, texto); gastos inválidos ignorados e valor arredondado; **campos com HTML** (`<img onerror>`, `<script>`, `<iframe>`, emoji `<i>`) aparecem como texto em todas as telas, nenhum elemento novo é criado, cor inválida vira cinza, valor/dia inválidos viram padrão; textos longos recusados.

**Natal e dados:** mensagem na primeira vez (nome, texto e assinatura do config, neve), "Começar" grava e não mostra mais, reaparece se fechar sem tocar em Começar, "Ver a mensagem de novo"; título do config; **tudo continua depois de recarregar** (gastos, conta paga, lista, tipo novo, limite); centavos inteiros e datas AAAA-MM-DD; gasto às 23h50 do dia 31/12 fica no dia certo (hora local); armazenamento com JSON estragado não derruba o app.

**Celular (Chromium, Pixel 5 393×727 e 360×640, toque):** fluxo completo (mensagem → anotar → tipo → Meu mês → dia a dia → mudar gasto → tipos → limite → contas → pagar → nova conta → lista); nenhum erro no console; nenhum alvo de toque menor que 44×44 px (**passou** nas duas telas, todas as telas e janelas); nada mais largo que a tela (**passou**); botão "Foi com o quê?" visível sem rolar; todo botão do fluxo alcançável; **offline**: service worker registra, controla a página, e sem internet o app abre com visual, dados e dá para anotar (**passou**). Prints em `tests/prints/`.

## Bugs encontrados

### Alta

**QA-01 — Em celular pequeno (360×640) o botão "Foi com o quê? ➜" fica atrás da barra de abas e não dá para tocar.**
- Passos: abrir no tamanho 360×640 (Android pequeno comum) → tela Anotar. Com a faixa de contas aparecendo (caso da primeira abertura, ver QA-05) o botão vai de 555 a 613 px e a barra começa em 557 px: fica totalmente coberto. Sem a faixa ainda passa 2 px da barra. Como a página não rola além disso (QA-02), ela **não consegue anotar nada**.
- Print: `tests/prints/pequeno-360x640-2-anotar.png`.
- Causa provável: `estilo.css` linhas 303-309 (`@media (max-height: 680px)` diminui teclas e visor), mas as regras da seção "ajustes de tela" mais abaixo (linhas 485-486, `.tecla { height: 58px }` e `.visor { min-height: 74px }`) vêm depois com a mesma força e desfazem o media query. Somado a QA-02.
- Teste: `e2e-celular.mjs` (pendente "QA-01").

**QA-02 — O fim das telas compridas fica escondido atrás da barra de abas e não dá para rolar mais.**
- Passos: Pixel 5 → anotar 2 gastos → Meu mês → rolar até o fim. "⚙️ Mais opções" fica embaixo da barra; tocar ali toca na barra. Com isso ficam **inalcançáveis**: mudar tipos, ver a mensagem de novo, guardar/recuperar cópia (o limite ainda abre pelo cartão verde). Em 360×640 o mesmo acontece com "➕ Adicionar conta", com o último tipo ("✨ Outros") na tela "Foi com o quê?" e com o botão "Foi com o quê?".
- Causa provável: `estilo.css` linha 16-18, `html, body { height: 100% }`: o body fica com a altura da tela, o conteúdo transborda e o `padding-bottom: calc(84px …)` (linha 30) fica no fim do body, não no fim do conteúdo. Conferido no Chromium: injetando `html, body { height: auto }` (mantendo o `min-height: 100dvh` do body) o "Mais opções" volta a ficar tocável.
- Teste: `e2e-celular.mjs` (pendente "QA-02").

### Média

**QA-03 — Depois de apagar uma conta, os pagamentos dela aparecem como "🧾 Conta" (sem o nome) até fechar e abrir o app.**
- Passos: Contas → pagar Luz → lápis → Apagar esta conta → Meu mês: aparece "Conta" em vez de "Luz". Fechando e abrindo, volta a "Luz". O mesmo acontece com pagamentos de contas que vêm numa cópia recuperada.
- Causa: `app.js` linha 98/111 — `nomesDeContasPagas` só é montado ao abrir; `categoria()` (linhas 99-110) não usa o `nomeConta` guardado no próprio gasto.
- Testes: `contas.test.cjs` e `copia.test.cjs` (pendentes "QA-03").

**QA-04 — Se o celular estiver sem espaço, o aviso "Não consegui guardar" é escondido pelo "✔ Anotado!"; o gasto some ao fechar o app.**
- Passos: simular `localStorage.setItem` lançando QuotaExceededError → anotar R$ 10. Aparece "✔ Anotado! R$ 10,00 em Casa" e o topo soma; nada foi guardado.
- Causa: `app.js` linhas 40-43 (`gravar` avisa) e 381-384 (`anotar` chama `avisar("✔ Anotado!…")` logo depois, por cima). Mesmo padrão em `pagarConta` (709-712), editar, lista, tipos.
- Teste: `presente-e-dados.test.cjs` (pendente "QA-04").

**QA-05 (usabilidade) — Na primeira abertura o Cartão de crédito já aparece atrasado.**
- Passos: abrir pela primeira vez em 24/12 → selo vermelho "1" em Contas, faixa vermelha "Conta de Cartão de crédito: venceu há 14 dias" no Anotar (e ela pode já ter pago). Também: olhando meses anteriores em Contas, contas que nem existiam aparecem como "Venceu há N dias".
- Causa: `config.js` `contasIniciais` (dia 10) + `situacaoConta()` em `app.js` 632-645 não sabe quando a conta foi criada.
- Print: `tests/prints/pixel5-6-contas.png`. Teste: `contas.test.cjs` (pendente "QA-05").

### Baixa

**QA-06 — A comparação fala de dias que não existem.** No dia 31/12 aparece "Até o dia 31 de novembro"; em 30/03, "Até o dia 30 de fevereiro". Os números estão certos, só a frase. `app.js` 501-503 (usar `Math.min(dia, diasNoMes(anterior))` na frase). Testes: `mes.test.cjs` (2 pendentes).

**QA-07 — Editar um gasto e passar do limite não avisa** (ao anotar avisa). O topo muda de cor, mas sem aviso. `app.js` 430-438 (`editarGasto` não usa `avisoDeLimite`). Teste: `mes.test.cjs`.

**QA-08 — Recuperar cópia aceita dados estranhos:**
- data impossível (`2026-13-45`): entra no armazenamento mas nunca aparece em nenhum mês (`app.js` 1049 só confere o formato);
- dois gastos com o mesmo `id` dentro do arquivo entram os dois, e apagar um apaga os dois (`app.js` 1046-1048 só compara com os que já estavam);
- tipo com `id` `"__novo"` (ou `"conta:…"`) é aceito; o botão desse tipo abre "Novo tipo" em vez de anotar (`app.js` 1060-1062). Também aceita ids como `__proto__` (sem efeito grave encontrado).
- Testes: `copia.test.cjs` (3 pendentes).

**QA-09 — Com teclado físico, Enter anota um valor diferente do mostrado.** Tocar na tecla "4" (fica com foco), apertar 4 no teclado e Enter: a tela mostra R$ 4,00 mas anota R$ 44,00 (o Enter também "clica" no botão focado). `app.js` 284-290: falta `e.preventDefault()` no Enter. Só afeta teclado físico. Teste: `e2e-celular.mjs`.

**QA-10 — Um gasto estragado no armazenamento (sem `data`) derruba o app ao abrir** ("Cannot read properties of undefined (reading 'slice')"). Hoje o app nunca grava isso (a cópia valida), mas uma versão futura ou edição manual quebraria tudo. `app.js` 45-46 (filtrar itens inválidos) / 113-117. Teste: `presente-e-dados.test.cjs`.

**QA-11 (usabilidade) — Conta que vence no dia 1º não avisa antes da virada do mês.** Em 30/12, com dezembro pago, a conta de 01/01 só aparece como "vence hoje" no próprio dia 1º. `app.js` 646-650 (`contasPreocupantes` olha só o mês atual). Teste: `contas.test.cjs`.

**QA-12 (usabilidade) — Dá para criar dois tipos com o mesmo nome** ("Roupas" e "roupas"); os gastos se dividem. `app.js` 918-926. Teste: `tipos.test.cjs`.

**QA-13 (usabilidade) — Tipo tirado por engano não volta:** "Tirar este tipo" não tem Desfazer e não há como mostrar um tipo oculto de novo. `app.js` 928-937. Teste: `tipos.test.cjs`.

## Usabilidade e acessibilidade (sem teste automático)

- **Janelas (modais)** (`app.js` 200-224): sem `role="dialog"`/`aria-modal`, sem foco no título ao abrir, sem fechar com Voltar/Esc. Tocar fora da janela fecha e **perde o que foi mudado** sem perguntar (ex.: no meio de "Mudar este gasto").
- **Desfazer some rápido:** 6 s, e some na hora ao trocar de aba (`irParaAba`, linha 953). Para quem não é de tecnologia, pouco tempo. Enquanto aparece, o aviso cobre o topo da tela (navegação do mês, botão ◀) (`estilo.css` `.aviso`, `top: 74px`).
- **Teclado das janelas começa com o valor antigo e digitar acrescenta no fim** (85 → 855). Para corrigir um valor é preciso apagar antes. Sugestão: o primeiro toque substitui o valor.
- **Cores dos tipos:** todos os botões têm `aria-label="Cor"` (`app.js` 909); leitor de tela não diferencia.
- **Segmentos "Por tipo / Dia a dia"** têm `role="tablist"` (`index.html` 65) mas os botões não têm `role="tab"` / `aria-selected`. Abas da barra sem `aria-current`.
- **"📥 Recuperar uma cópia" é um `<label>`** (`index.html` 80): não recebe foco por teclado/leitor de tela como botão.
- **Itens da lista e contas:** o estado marcado/pago só aparece visualmente (sem `aria-pressed`/`aria-checked` no botão da lista).
- **Comparação "Por tipo" × manchete:** a manchete compara "até o mesmo dia", o "Mês passado" de cada tipo compara com o mês inteiro. Os números não batem entre si e podem confundir.
- **Mensagem de Natal** aparece na primeira abertura em qualquer época do ano (se ela instalar depois, em março, verá "Feliz Natal").
- **Campo de data** (quando o celular não tem `showPicker`) fica visível para sempre depois da primeira vez (`app.js` 312).
- Pontos positivos conferidos: letras grandes (base 20 px), todos os alvos de toque ≥ 44 px, nada estoura a largura, funciona offline, todo texto vindo de dados entra como texto (sem risco de HTML injetado), centavos inteiros, datas locais.

## Prints (`tests/prints/`)

`pixel5-1-mensagem`, `pixel5-2-anotar`, `pixel5-3-foi-com-o-que`, `pixel5-4-meu-mes` (o "Mais opções" está embaixo da barra), `pixel5-6-contas` (cartão atrasado na primeira abertura), `pixel5-7-lista`, `pixel5-8-sem-internet`, `pequeno-360x640-2-anotar` (botão atrás da barra), `pequeno-360x640-5-mudar-gasto`.

Observação: o Chromium de teste (headless) mostra o campo de data como `12/24/2026`; num Android em português deve aparecer `24/12/2026`. Não foi possível confirmar no aparelho.
