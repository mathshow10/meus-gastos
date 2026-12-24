# Teste exploratório, 4ª rodada (olhar novo) — "Meus Gastos" (`feat/teste4` = `melhorias-2`) — agente TESTADOR


## O que foi resolvido (branch `feat/contas-claras`)

| Item | Como ficou | Teste |
|---|---|---|
| **W-01** pagar dois meses juntos | No "✔ Já paguei" de uma conta de compras, o que passa do que falta no mês quita primeiro o que "Ficou sem pagar" (do mês mais antigo para o mais novo); antes de gravar, a janela "Pagou mais de um mês?" diz "Você pagou R$ 126,60. Isso paga Jorjão de janeiro (R$ 63,30) e Jorjão de fevereiro (R$ 63,30)." com "✔ Sim, paguei os dois", "Não, foi só o de fevereiro" e "Cancelar". Grava um pagamento em cada mês; Desfazer tira todos. A janela de pagar também avisa "Jorjão de janeiro (R$ 63,30) também está sem pagar." Regra pura: `faturasAtrasadas`, `repartirPagamento`, `descreverPartes` (`js/contas.js`). **Conta fixa não reparte**: cada mês tem o seu valor (a luz muda todo mês) e o seu botão "✔ Já paguei o de <mês>"; repartir seria adivinhar quanto foi cada mês. A janela da conta fixa lembra "Luz de janeiro também está sem pagar: marque na linha dela." | `contas-puras` (6 testes W-01, inclusive desmarcar e marcar janeiro depois), `cenarios-dinheiro` (3 pela tela, com Desfazer, "Não", desmarcar fevereiro e cópia de segurança) |
| **W-02** toque duplo e "Digite primeiro" | `MG.toque.vale(e)` aplica a trava também a `pointerup`/`pointerdown`/`touch` (o `pointerup` do "Foi com o quê?" desligado e o "dedo em cima" do aviso). A dica não troca um "✔ Anotado" com menos de 2 s (`MG.aviso.recente`). Não há outros handlers de ponteiro no app. | `e2e-fluxos` (toque duplo de dedo, 150 ms, nos tipos que caem no lugar do botão com o "Repetir" à vista; falha no código antigo) |
| **W-03** pagou a conta errada | Em Contas, primeiro as contas do mês; depois "Ficou sem pagar (meses passados)". Todo botão diz o mês: "✔ Já paguei o de dezembro"; janela "Jorjão de dezembro: quanto você pagou?"; faixa de uma conta só leva até a linha dela e a destaca | `cenarios-dinheiro`, `pagamentos`, `contas` |
| **W-04** Contas sem conta na 1ª tela | Resumo numa linha; "Quanto ainda devo" embaixo da lista, fechado numa linha ("Quanto ainda devo R$ 314,90 ›") que abre num toque. Em 360x640 aparecem 2 contas inteiras (com letra Muito grande, 1) | prints em 360x640 e 393x851 |
| **W-05** aviso da compra parcelada | "👕 Jorjão em 3x de R$ 63,30 · este mês entra R$ 63,30" | `anotar`, `parcelas`, `e2e-celular` |
| **W-06** "Pagou como?" escondido | "Mudar este gasto": Valor → Pagou como? → Dia → Foi com o quê? → Anotação | prints do e2e |
| **W-07** visor falado errado | `definir()` atualiza o texto do leitor na hora (sem anunciar): a janela de pagar lê "Valor: 125 reais", e depois de anotar volta a "zero reais" | `acessibilidade` (W-07) |
| Polimento 1 (W-05) | feito | |
| Polimento 2 (W-03, W-10) | feito: "<Conta> de <mês>: quanto você pagou?", "✔ Já paguei o de <mês>" | |
| Polimento 3 (W-10) | "✔ Já paguei" também na conta fixa (botão na linha e na janela); "Pagamento anotado: Luz de fevereiro, R$ 128,90"; "Desmarcar o pagamento de Luz de fevereiro (R$ 128,90)? Os R$ 128,90 saem dos gastos de fevereiro."; guia impresso e Como usar acompanham | |
| Polimento 4 (W-15) | "Falta pagar 1 conta: R$ 63,30"; "Já pagou R$ X" só se pagou; "mais ou menos" só com conta sem valor; "Com R$ 63,30 de meses passados" | `contas`, `pagamentos` |
| Polimento 5 (W-09) | "Atrasado desde janeiro" (e "Termina em março · atrasado desde janeiro"); subtítulo "Tudo que falta pagar, com as parcelas dos próximos meses" | |
| Polimento 6 (W-04) | feito | |
| Polimento 7 (W-06) | feito | |
| Polimento 8 (W-07) | feito | |
| Polimento 9 (W-11, W-14) | faixa com a seta fixa à direita, fora do texto (até 2 linhas, como no T-11); Como usar: "no aviso escuro" e "Pagou dois meses juntos? Digite o total no mês mais novo." | |
| Polimento 10 (W-12, W-13) | lembrete de cópia depois do total e da comparação; cada conta com a sua cor na rosca | |

Não feitos (baixa, fora desta rodada): W-08 (comparação no 1º mês), W-11 parte 2 (o "Repetir" atrás da barra com a faixa em 360x640), W-16 (alinhamento do valor pago).

## Como foi feito

- Servidor `npx http-server /home/user/wt-t4 -p 11000 -s -c-1`. Playwright com @sparticuz/chromium, isMobile, toque, pt-BR, America/Sao_Paulo.
- Um contexto por browser. Entre os roteiros, o estado do celular passa por `estado.json`.
- Cada sessão abre uma página nova com o `Date` trocado por `addInitScript` e fecha a anterior, como "abrir o app, anotar uma coisa, fechar".
- Ela começou do zero em 25/12/2026 e foi até 27/02/2027. Foram 28 sessões, quase todas em 360x640 e as últimas em 393x851.
- Li só o LEIA-ME e o guia impresso (`docs/guia/guia-rapido.pdf`). As revisões anteriores só depois de terminar.
- **Nenhum arquivo do repositório foi alterado** (`git status` limpo). Nenhum erro de JavaScript no console em nenhuma sessão.
- Scripts em `/home/user/relatorios/testador4/`:
  - `lib.mjs`: ajudas;
  - `s01`…`s11`: as sessões em ordem;
  - `dbg-duplo.mjs`: o toque duplo;
  - `a11y.mjs`: leitor de tela.
- Prints: os 12 escolhidos estão em `prints/` e os outros 47 em `prints-extras/`.

### O que ela fez (resumo das sessões)

| Data | O que fez | Erro natural |
|---|---|---|
| 25/12 | Abriu, leu a mensagem e o Como usar (5 telas). Anotou Lanche R$ 12,50 | — |
| 26/12 | Roupas no Jorjão R$ 189,90 em 3x | Digitou "18990" sem vírgula. O app perguntou "Confirma R$ 18.990,00?" e ela tocou em Corrigir e Limpar |
| 27/12 | Farmácia R$ 45 | Esqueceu de tocar em Cartão. Corrigiu em Meu mês → Farmácia → gasto → Pagou como |
| 28/12 | Beleza R$ 60, "Ontem", anotação "unha" | — |
| 29/12 | Contas: pôs o dia 5 no cartão (lápis) e cadastrou a Luz (dia 10, sem valor) | — |
| 30/12 | Lista: arroz, Perfume, Chinelo; riscou o arroz | Escreveu "perfume" de novo. Resposta: "já está na lista" |
| 31/12 | Presentes R$ 80 no cartão em 2x | — |
| 02/01 | Lanche R$ 12,50. O "Repetir com um toque" apareceu | — |
| 03/01 | Tocou na faixa "2 contas pra pagar" para pagar o cartão (a fatura veio R$ 70) | **Pagou o Jorjão de dezembro por engano** (W-03). Desmarcou em Contas ◀ dezembro e pagou o cartão (R$ 25 "não anotado") |
| 05/01 | Pagou o Jorjão de dezembro (R$ 63,30) | — |
| 10/01 | Pagou a Luz, R$ 132,47 | — |
| 12/01 | Farmácia R$ 23,90 | **Toque duplo** (W-02): achou que não tinha anotado e anotou de novo. Apagou um pelo 🗑️ do Dia a dia |
| 15 e 18/01 | Roupas R$ 99,90 no cartão em 2x; devolveu ("↩ Devolvi / cancelei") | — |
| 20/01 | Limite de R$ 800 | — |
| 23/01 | Lanche R$ 8 do dia 21 ("Outro dia") | — |
| 25/01 | Procurar: "jorjao", "unha", "luz" | — |
| 28/01 | Seguiu o guia (parte 7): letra Muito grande. Anotou Transporte R$ 4,40 | — |
| 02/02 | Lanche pelo Repetir | — |
| 03/02 | Pagou o cartão (R$ 40). Beleza R$ 35 no cartão | — |
| 06/02 | **Pagou o Jorjão de janeiro e o de fevereiro juntos na loja (R$ 126,60)** pelo "Já paguei" do Jorjão de fevereiro | W-01 |
| 07/02 | Viu "Jorjão de janeiro: falta pagar" e marcou também (tentativa natural de arrumar) | piora W-01 |
| 10/02 | Pagou a Luz, R$ 128,90 (o app sugeriu R$ 132,47 da última vez) | — |
| 14/02 | Guardou a cópia pelo lembrete | — |
| 20/02 | Presentes R$ 150 no cartão em 3x, anotação "aniversário da Ana" | — |
| 27/02 | Olhou tudo; voltou a letra para Normal; ligou e desligou Mais contraste | — |

---

## Dinheiro: esperado x mostrado

O "esperado" segue as regras do app (LEIA-ME): parcela conta no dia dela; cartão com dia 5 e regra dos 7 dias; Jorjão sem dia certo cai no mês da compra.

| Quando | Onde | Esperado | Mostrado | |
|---|---|---|---|---|
| 25/12 | Topo | R$ 12,50 | R$ 12,50 | ✅ |
| 26/12 (Jorjão 3x) | Topo | R$ 75,80 | R$ 75,80 | ✅ |
| 28/12 | Topo | R$ 180,80 | R$ 180,80 | ✅ |
| 29/12 | Cartão Deve / Jorjão Deve | 45,00 / 63,30 | 45,00 / 63,30 | ✅ |
| 29/12 | Quanto ainda devo / Falta | 234,90 / ~108,30 | 234,90 / ~108,30 | ✅ |
| 31/12 | Quanto ainda devo | Cartão 125,00 (até março) + Jorjão 189,90 (até fevereiro) = 314,90 | igual | ✅ |
| **Dez fechado** | Meu mês | R$ 220,80 | R$ 220,80 | ✅ |
| 03/01 | Cartão Deve / Jorjão de dez / Jorjão jan / Falta | 45,00 / 63,30 / 63,30 / ~171,60 | igual | ✅ |
| 03/01 (cartão pago R$ 70) | Topo jan / Quanto devo | 37,50 (25,00 não anotado) / 269,90 | 37,50 / 269,90 | ✅ |
| 05/01 (Jorjão dez pago) | Quanto devo | 206,60 | 206,60 | ✅ |
| 12/01 (duplicado apagado) | Meu mês | 193,87 | 193,87 | ✅ |
| 18/01 (devolução 2x) | Meu mês | 193,87 | 193,87 | ✅ |
| 28/01 | Topo | 269,57 | 269,57 | ✅ |
| **Jan fechado** | Meu mês / limite / comparação | 309,57 / sobram 490,43 / +88,77 | igual | ✅ |
| 01/02 | Cartão Deve / Jorjão jan / Jorjão fev / Falta / Quanto devo | 40,00 / 63,30 / 63,30 / ~166,60 / 206,60 | igual | ✅ |
| 03/02 | Quanto devo cartão | 75,00 | 75,00 | ✅ |
| 06/02 (pagou jan+fev juntos, R$ 126,60) | Topo fev | **47,50** | **110,80** | ❌ W-01 |
| 06/02 | Jorjão em Quanto devo | **0** (total 75,00) | **63,30 "Termina em janeiro"** (total 138,30) | ❌ W-01 |
| 06/02 | "Ficou sem pagar: Jorjão de janeiro" | some | continua (R$ 63,30) | ❌ W-01 |
| 07/02 (ela marca janeiro também) | Pagos ao Jorjão no total | 189,90 (o que saiu do bolso) | 253,20 | ❌ W-01 |
| 27/02 | Meu mês fev | **289,70** | **353,00** ("Jorjão (não anotado) R$ 63,30" a mais) | ❌ W-01 |
| 27/02 | Limite fev | sobram 510,30 | sobram 447,00 | ❌ W-01 |
| 27/02 | Comparação | +24,53 que até 27/01 | +87,83 | ❌ W-01 |
| 27/02 | Quanto devo / Contas de março | Cartão 225,00 (até maio) / Deve 125,00 | igual | ✅ |

**Resumo:** as contas do app batem em todos os pontos onde ela usou um mês de cada vez. O único erro de dinheiro vem de um jeito muito comum de pagar crediário, dois meses juntos no balcão. Esse caso o app não tem como registrar, e ainda empurra a usuária a marcar errado.

---

## Problemas

### Gravidade ALTA

**W-01: Pagar dois meses juntos (Jorjão de janeiro + fevereiro) conta R$ 63,30 em dobro e o "Ficou sem pagar" não sai** · Contas
- Passos:
  1. Jorjão de janeiro sem pagar (aparece em "Ficou sem pagar") e o de fevereiro com Deve R$ 63,30.
  2. Ela paga os dois na loja, R$ 126,60.
  3. Toca na linha do Jorjão de fevereiro e digita 126,60.
  4. Toca em ✔ Já paguei.
- Esperado: as duas faturas pagas, nada a mais nos gastos, o Jorjão fora do "Quanto ainda devo".
- Visto:
  - aviso "R$ 63,30 que não estavam anotados entraram nos gastos" (print 08);
  - fevereiro ganha "👕 Jorjão (não anotado) R$ 63,30", e esse valor já estava em janeiro;
  - "Jorjão de janeiro: falta pagar R$ 63,30" continua na faixa, no número vermelho e no topo de Contas;
  - "Quanto ainda devo" diz "Jorjão R$ 63,30 · Termina em janeiro", em fevereiro.
- A saída natural dela piora: marcar também o de janeiro.
  - A faixa some, mas o "não anotado" fica.
  - O app passa a ter R$ 253,20 pagos ao Jorjão, e só saíram R$ 189,90.
  - Fevereiro fecha em R$ 353,00 em vez de R$ 289,70.
- Sugestão: no ✔ Já paguei de uma conta de compras, quando o valor passa do que falta nesta fatura **e** há fatura anterior da mesma conta com falta, perguntar antes de gravar:
  - pergunta: "Você pagou também o Jorjão de janeiro (R$ 63,30)?";
  - botões: **"Sim, paguei os dois"** (grava um pagamento em cada fatura, das mais antigas para a mais nova) e **"Não, foi outra compra"** (como hoje);
  - na linha de info da janela, quando houver fatura anterior aberta: "O Jorjão de janeiro (R$ 63,30) ainda está sem pagar.";
  - paliativo no guia, parte 4: "Pagou dois meses juntos? Marque cada mês na sua linha."

**W-02: Toque duplo num tipo da 1ª linha some com o "✔ Anotado / Desfazer" e mostra "Digite primeiro quanto gastou."** · Anotar · 360x640 com "Repetir" na tela
- Passos:
  1. Ter um "Repetir com um toque" (dois Lanches iguais bastam).
  2. Digitar 23,90 → Foi com o quê? → toque duplo (150 ms) em Farmácia, Roupas ou Beleza.
- Esperado: anota uma vez e o aviso "✔ Anotado… Desfazer" fica.
- Visto:
  - anota uma vez (certo);
  - com o Repetir na tela, o teclado fica mais baixo e o "Foi com o quê? ➜" apagado cai no lugar da 1ª linha de tipos;
  - o 2º toque dispara o `pointerup` do V-16 (fora da trava do `js/toque.js`, que só pega `click`);
  - o visor balança e o aviso vira **"Digite primeiro quanto gastou."** (print 04).
- Consequência: ela perde a confirmação e lê que não digitou o valor. Na minha sessão de 12/01 ela anotou de novo e ficou duplicado.
- Sugestão:
  - no `pointerup` do `btnProximo`, perguntar à trava se o toque vale (expor `MG.toque.vale(e)`) ou ignorar até 600 ms depois de `MG.toque.mudou()`;
  - não deixar uma dica trocar um aviso de "✔ Anotado" com menos de 2 s.

### Gravidade MÉDIA

**W-03: Em Contas, o primeiro "✔ Já paguei" é o do mês passado; ela pagou a conta errada** · Contas, 03/01
- Passos:
  1. Faixa "🧾 2 contas pra pagar (1 atrasada)". Ela queria pagar o cartão, que vencia em 2 dias.
  2. Tocou na faixa e no primeiro "✔ Já paguei" que viu.
  3. Digitou 70 e confirmou.
- Visto:
  - o botão era do "Jorjão de dezembro" (Ficou sem pagar, que fica em cima);
  - aviso "Pagamento de Jorjão anotado: R$ 70,00 · R$ 6,70 que não estavam anotados entraram nos gastos";
  - o título da janela ("Quanto você pagou de Jorjão?") era a única pista;
  - para desfazer depois do aviso, foi preciso ir em Contas ◀ dezembro e desmarcar.
- Sugestão:
  - em "Ficou sem pagar", botão **"✔ Já paguei o de dezembro"**;
  - título da janela com o mês: **"Jorjão de dezembro: quanto você pagou?"**;
  - com faixa de uma conta só, o toque leva e destaca a linha dela.

**W-04: Contas em 360x640 não mostra nenhuma conta na primeira tela** · Contas (print 07)
- "Quanto ainda devo" (5 a 7 linhas) + o resumo "0 de 4 pagas" ocupam a tela toda: nenhum "Já paguei" à vista sem rolar. Com letra Muito grande, ainda mais.
- Sugestão: "Quanto ainda devo" fechado numa linha (**"Ainda devo no cartão e no Jorjão: R$ 314,90 ›"**), que abre o detalhe; ou essa caixa embaixo da lista. O resumo numa linha só.

**W-05: Compra parcelada: o aviso diz R$ 189,90 e o topo sobe R$ 63,30** · Anotar (print 03)
- Ela vê "✔ Anotado: R$ 189,90 em Roupas · 👕 Jorjão 3x" e o "Este mês" vai de 12,50 para 75,80. Pode achar que o app errou a conta.
- Sugestão de detalhe: **"👕 Jorjão em 3x de R$ 63,30 · este mês entra R$ 63,30"**.

**W-06: "Mudar este gasto": o "Pagou como?" fica escondido, sem rolar** · Meu mês → gasto (print 05)
- A correção mais comum ("esqueci de tocar no Cartão") exige rolar dentro da janela, abaixo dos 9 tipos. A janela só mostra um esmaecido no fim.
- Sugestão: ordem Valor → **Pagou como?** → Dia → Foi com o quê? → Anotação.

**W-07 (leitor de tela): o visor fala um valor errado** · janela de pagar e Anotar
- Na janela "Quanto você pagou de Cartão de crédito?", o visor mostra R$ 125,00, mas a região falada é **"Valor: zero reais"**.
  - O número na tela está escondido do leitor (A-11), então o TalkBack lê o valor errado.
  - Motivo: o primeiro texto é posto antes do `definir(inicial)`, e depois só muda com o foco no teclado.
- Depois de anotar, o visor volta a R$ 0,00, mas continua "Valor: 23 reais e 90 centavos".
- Sugestão: no `definir()` (e ao abrir), atualizar o texto falado na hora, sem conferir o foco. Fica só o anúncio por tecla dependendo do foco.

### Gravidade BAIXA

- **W-08: Comparação no primeiro mês engana.**
  - Ela começou em 25/12. Em janeiro o Meu mês diz "📈 R$ 193,87 a mais que até o dia 20 de dezembro · você tinha gasto R$ 0,00".
  - Em dezembro, "Média de R$ 7,12 por dia (do dia 1 até hoje)", mas ela só anotou desde o dia 25.
  - Sugestão: se `ajustes.inicio` cai depois do começo do pedaço comparado, trocar por **"Em dezembro você começou a anotar no dia 25."**, sem ▲/📈, e fazer a média a partir do dia 25.
- **W-09: "Quanto ainda devo" diz "Termina em janeiro" em fevereiro** para dívida atrasada de crediário.
  - Sugestão: **"Atrasado desde janeiro"**.
  - O subtítulo "No cartão e no crediário, contando este mês" é ambíguo e aparece igual em "Contas de março". Sugestão: **"Tudo que falta pagar no cartão e no Jorjão"**.
- **W-10: Nomes diferentes para a mesma coisa:**
  - "✔ Já paguei" (cartão) e "✔ Marcar como paga" (Luz), para o mesmo gesto;
  - "Desmarcar a conta de Luz? O gasto de R$ 128,90 **sai da lista**" e "Desmarcar o pagamento de Jorjão (R$ 70,00)?";
  - "Este mês" (topo), "Total gasto" (cartão verde) e "Total do mês" (rosca), um embaixo do outro;
  - "Pagamento de Cartão de crédito anotado", "Quanto você pagou de Cartão de crédito / de Jorjão / de Luz".
  - Sugestão: "✔ Já paguei" nas duas janelas; **"Cartão de crédito: quanto você pagou?"** (evita do/da); **"Pagamento anotado: Cartão de crédito, R$ 70,00"**; **"Desmarcar a Luz? Os R$ 128,90 saem dos gastos de fevereiro."**
- **W-11: A faixa de contas quebra e deixa o "›" sozinho na 2ª linha** (print 06).
  - Com a faixa, o botão do "Repetir com um toque" fica atrás da barra de abas em 360x640: só o rótulo aparece.
  - Sugestão: seta fixa à direita (fora do texto) e faixa de uma linha com reticências.
- **W-12: O lembrete de cópia fica acima do mês e do total.** Com letra Muito grande ocupa meia tela (print 09). O guia diz "Em cima aparece o total do mês". Sugestão: pôr o lembrete abaixo da comparação, ou numa linha com o botão.
- **W-13: Na rosca, todas as contas têm a mesma cor** (`#F9A825` em `js/armazem.js`): Luz e "Jorjão (não anotado)" são dois pedaços laranja iguais (print 11). Sugestão: tom por conta, ou listrado no "não anotado".
- **W-14: O Como usar diz "Toque em Desfazer no aviso que aparece embaixo"**, mas na tela de anotar o aviso aparece em cima (U-03). Sugestão: **"no aviso escuro"**, como no guia impresso.
- **W-15: Resumo de Contas com textos de máquina:**
  - "0 de 1 pagas";
  - "Pago: R$ 0,00 · …";
  - "Falta mais ou menos R$ 63,30" quando o valor é exato.
  - Sugestão: **"Falta pagar 1 conta: R$ 63,30"**; mostrar "Pago" só se for maior que 0; "mais ou menos" só com conta fixa sem valor.
- **W-16: Pago "Cartão de crédito — Paga dia 3/02 R$ 40,00" fica numa linha, e "Luz — Paga dia 10/02" com o valor embaixo** (print 12): alinhamento muda de um cartão para o outro. Sugestão: valor sempre na mesma posição (à direita ou embaixo).

---

## Avaliação de design e produto

**Primeira impressão (prints 01 e 02): boa.**
- A mensagem de Natal é calorosa, sem jargão, com um botão só.
- O "Como usar" de 5 passos tem desenhos e passa sem pressa.
- O verde, o creme e os cartões brancos com sombra suave são coerentes, e o tipo de letra é grande e firme.
- Parece um app de loja, não um protótipo.

**O que transmite confiança:**
- confirmação de valor alto, com o "Confirma R$ 18.990,00?" no momento certo;
- Desfazer em toda ação;
- "↩ Devolvi / cancelei" com explicação;
- texto "Tudo fica só neste celular";
- nenhum erro no console;
- números sempre com R$ e vírgula, sem quebra entre R$ e o número.

**Comparado ao Monefy:**
- O Anotar é tão rápido quanto: digitar e tocar no tipo, 2 toques.
- O "Pagou como?" e as parcelas, que o Monefy não tem, entraram sem pesar.
- Onde o Monefy ganha: uma tela, um número, uma rosca. Aqui o Meu mês tem 5 blocos antes da rosca (total, limite, comparação, Procurar, segmentos), e o Contas tem dois resumos antes das contas (W-04).

**Hierarquia:** Anotar está ótimo. Contas e Meu mês empilham informação de resumo acima da ação. Vale "resumo em uma linha, detalhe num toque".

**Ícones:** emojis consistentes; a barra de abas é clara. O lápis ✏️ é o mesmo para "mudar conta" e para "limite", o que funciona.

**Estados vazios:** bons ("A lista está vazia. Escreva acima ou toque nas sugestões.", "Nada anotado ainda este mês. Toque em ✏️ Anotar para começar.").

**Mensagens de erro:** só vi "Digite primeiro quanto gastou." (no lugar errado, W-02) e "Perfume já está na lista." (boa).

## Guia impresso, seguido como ela

- Bateu com o app, conferido:
  - parte 1: os números grandes, "Foi com o quê?" e "Ontem";
  - parte 2: Cartão/Jorjão e "À vista ou em quantas vezes";
  - parte 3: Meu mês e ◀ ▶;
  - parte 4: Luz com "✔ Marcar como paga" e cartão com "✔ Já paguei" duas vezes; dia pelo ✏️;
  - parte 5: Lista e "Tirar os já comprados";
  - parte 6: Desfazer no aviso escuro e "Salvar / Apagar este gasto";
  - parte 7: Mais opções → Muito grande;
  - parte 8: "Guardar uma cópia agora" no 31º dia (apareceu em 25/01; ela começou em 25/12).
- Faltam dois pontos que ela encontrou:
  - pagar dois meses juntos (W-01);
  - o que é o "Ficou sem pagar" (W-03).
- Com o lembrete de cópia aberto, "em cima aparece o total do mês" deixa de ser verdade (W-12).

## Comparação com as revisões anteriores (lidas depois do teste)

`docs/revisao/teste-usuaria-3.md`:

| Item marcado como resolvido | Hoje |
|---|---|
| V-04 (toque duplo esconde a confirmação e ela anota de novo) | ⚠️ **voltou por outro caminho** (W-02): a trava do `js/toque.js` cobre `click`, mas a dica do V-16 usa `pointerup` no botão apagado. A consequência é a mesma do V-04 (confirmação some, risco de duplicado) |
| V-07 (590 / valor alto) | ✅ ok: "Confirma R$ 18.990,00?" e o ",00" cinza no visor |
| V-08 (devolução) | ✅ ok: "Tirar as 2 parcelas que faltam (R$ 99,90)?" |
| V-11 (dia mantido ao voltar) | ✅ não vi problema |
| V-16 ("Foi com o quê?" sem valor) | ✅ funciona, mas causa W-02 |
| V-17 (guia) | ✅ bate |

`docs/revisao/acessibilidade.md`:

| Item marcado como resolvido | Hoje |
|---|---|
| A-11 (visor falado) | ⚠️ **incompleto** (W-07): na janela de pagar fala "zero reais" com R$ 125,00 na tela; depois de anotar fala o valor antigo |
| A-03 (aviso inerte), A-08 (nomes nos botões das contas), A-19 ("Lista, 2 para comprar") | ✅ conferidos no DOM |

Nenhum outro item resolvido voltou nos fluxos que usei.

## Polimentos de alto impacto e baixo esforço

1. **Aviso da compra parcelada:** detalhe "👕 Jorjão em 3x de R$ 63,30 · este mês entra R$ 63,30" (W-05).
2. **Janela de pagar com o mês e sem do/da:** "Jorjão de dezembro: quanto você pagou?"; em "Ficou sem pagar", o botão "✔ Já paguei o de dezembro" (W-03, W-10).
3. **Um verbo só para pagar:** "✔ Já paguei" também na janela da Luz, e o guia acompanha (W-10).
4. **Resumo de Contas humano:** sem "Pago: R$ 0,00", sem "0 de 1 pagas", "mais ou menos" só quando falta valor (W-15).
5. **Atrasado:** trocar "Termina em janeiro" por "Atrasado desde janeiro" e o subtítulo por "Tudo que falta pagar no cartão e no Jorjão" (W-09).
6. **"Quanto ainda devo" fechado numa linha** com "›" para abrir (W-04).
7. **"Pagou como?" logo abaixo do Valor** no "Mudar este gasto" (W-06).
8. **Visor falado sempre atualizado** no `definir()` (W-07).
9. **Faixa de contas com a seta fixa à direita**, numa linha (W-11), e **Como usar** com "no aviso escuro" (W-14).
10. **Lembrete de cópia abaixo do total** do Meu mês (W-12), e **cor própria por conta** na rosca (W-13).

## Notas

- **"Ela usaria sozinha?" 7/10.**
  - O dia a dia (anotar, repetir, ver o mês, lista, letra grande) ela faz sozinha e com prazer.
  - Os tropeços estão no Contas:
    - pagar o mês errado (W-03);
    - pagar dois meses juntos (W-01), que deixa os números errados sem ela saber arrumar;
    - o toque duplo que some com o "Anotado" (W-02).
  - Com W-01 a W-03 resolvidos, vai a 8,5.
- **"Parece profissional?" 8/10.**
  - Visual coerente e caprichado, textos calorosos, nada quebrado.
  - Perde pontos pelos textos de máquina em Contas (W-10, W-15) e pelas telas de resumo empilhado (W-04).
