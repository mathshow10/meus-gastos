# Teste exploratório, 5ª rodada (olhar novo): "Meus Gastos" (`/home/user/wt-t5` = `melhorias-2`), agente TESTADOR


## O que foi resolvido (branch `feat/contas-5`)

| Item | Como ficou | Teste |
|---|---|---|
| **X-01** janela espremida pelo aviso | Janela aberta com o aviso à vista: o aviso fica **atrás** dela (escurecido, sem toque nem leitor; `aviso-atras`) e a janela usa a tela toda; ao fechar a última janela, o aviso volta com o Desfazer (se ainda estiver no tempo). Aviso dado com a janela aberta fica na frente. Em celular baixo (≤ 700 px) a janela de pagar ficou mais justa (título 21 px, explicação 16 px, teclas de 48 px): o teclado inteiro, até ", 0 ⌫", cabe **sem rolar** em 360x640 Normal, Grande e Muito grande, e em 393x851 | `teste-usuaria-5` (2), `e2e-celular` (`conferirContas`: 6 tamanhos/letras, pagar o cartão e logo abrir a Internet) |
| **X-02** dívida sumia depois de 3 meses | Cartão e crediário: toda fatura com falta fica em "Ficou sem pagar", na faixa, no resumo e no "Quanto ainda devo" **até ser paga**; "Pagou dois meses juntos" também alcança as antigas. Conta fixa com valor de costume: até 24 meses desde o cadastro (ou de quando ela começou); **sem valor** (só lembrete, não soma nada): os 3 meses de antes, como antes, para a lista não crescer com algo que ela talvez pague sem marcar. 3 meses ou mais da mesma conta viram um cartão ("Jorjão: 5 meses sem pagar · Falta pagar: R$ 200,00 · Desde janeiro") com "Ver os 5 meses" (aria-expanded). Desempenho com 5 anos: Contas 44 → 48 ms (CPU 6x mais lenta) | `teste-usuaria-5` (Jorjão de dezembro visto em março, abril e maio; 5 meses sem pagar, pagar um e depois os 4 juntos; fixa sem valor), `cenarios-dinheiro`, `contas-puras` |
| **X-03** "digite o total no mês mais novo" na luz | Como usar: "Cartão ou Jorjão: pagou dois meses juntos? Digite o total no mês mais novo. Luz, água: cada mês no seu “✔ Já paguei”." Guia impresso: "Dois meses juntos? Cartão e Jorjão: o total no mês mais novo. Luz e água: um “Já paguei” por mês." (PDF com 2 páginas). **Não feito:** perguntar "Pagou também a Internet de fevereiro?" quando o valor é o dobro do de costume (mudaria o W-01, que decidiu não repartir conta fixa) | `teste-usuaria-5` |
| **X-04** "Já pagou · ainda não foi paga" | "Já pagou R$ 100,00 · falta o resto" (sem dia certo) ou "· venceu dia 5/02" | `teste-usuaria-5` |
| **X-05** "Já pagou" misturava meses | O resumo não tem mais "Já pagou"; no fim da lista, "Das contas de março, já pagou R$ X." só com o que foi pago **das contas de março** (o pagamento parcial de um mês passado não entra) | `contas-puras`, `contas`, `teste-usuaria-5` |
| **X-06** faixa x resumo | Faixa: "🧾 5 contas atrasadas", "🧾 1 conta atrasada e 1 vence logo", "🧾 2 contas vencem logo". Resumo: "Falta pagar R$ 404,80" + "6 contas: 5 atrasadas" (os mesmos números; o número vermelho é a soma) | `teste-usuaria-5`, `contas`, `pagamentos` |
| **X-07** compra depois de pagar reabria o mês | Jorjão sem dia certo: compra feita **depois** do pagamento de um mês já pago vai para o mês seguinte (`faturaParaCompra`; compra de antes do pagamento, anotada depois, fica no mês dela e diminui o "não anotado", R-03). Com dia certo (mês pago adiantado): a linha diz "Falta R$ 30,00 da compra nova" e só fica vermelha depois de vencer | `teste-usuaria-5` (2) |
| **X-08** "Já paguei o de dezembro" antes de existir | Mês antes de a conta existir (fixa cadastrada depois do vencimento, ou cartão/crediário de antes do cadastro): sem botão, sem quadradinho, sem toque, e a linha vai para o fim | `teste-usuaria-5`, `pagamentos` (QA-05) |
| **X-09** Contas com letra Grande | Grande e Muito grande: título do mês numa linha, resumo em 2 linhas curtas, conta compacta (sem o quadradinho; o "✔ Já paguei" e o toque na conta fazem o mesmo), três botões com o de pagar sozinho na 1ª linha. Em 360x640 a 1ª conta inteira, com o botão, aparece sem rolar (print `tests/prints/contas-360x640-grande.png`) | `e2e-celular` |
| **X-10** Deve / Falta / Falta pagar | "Falta pagar: R$ X" em todas as linhas (cartão, Jorjão, pagou parte, conta fixa atrasada); "Quanto ainda devo" só para o total | vários |
| **X-11** Atrasada/Atrasado | "Atrasada desde fevereiro" e "Termina em maio · atrasada desde fevereiro" | `teste-usuaria-5` |
| **X-12** ano no título | Mês sem o ano até 11 meses para trás (título da janela, aviso, "Não, foi só o de…") | `teste-usuaria-5` |
| **X-13** "Conta de Cartão de crédito" | Faixa: "🧾 Cartão de crédito vence hoje", "🧾 Internet venceu há 7 dias" | `contas`, `cenarios-dinheiro`, `qa-correcoes` |
| **X-14** Como usar diferente do app | "💵 Dinheiro ou Pix", "💳 Cartão de crédito", "R$ 40,00 a menos que até o dia 20 de janeiro", conta de exemplo "Luz · Vence em 3 dias" | `teste-usuaria-5` |
| **X-15** três nomes para o total | O cartão verde do Meu mês diz "Total do mês" (como a rosca e o Como usar); o topo continua "Este mês" (falta espaço) | `teste-usuaria-5` |
| **X-16** pra/para | Só os mais à vista: "Toque pra anotar", "Toque pra pôr na lista", "conta pra pagar" (Como usar). O resto fica: são dezenas de frases, pouco ganho e risco de quebrar testes | |
| **X-17** notas longas | Uma frase por tipo: "Toque em ✔ Já paguei quando pagar uma conta. Ela entra nos gastos do mês." e "No cartão e no crediário, as compras anotadas já estão nos gastos." | |
| **X-18** valor do "Quanto ainda devo" | O nome quebra dentro da sua coluna; o valor fica sempre à direita, na mesma linha | |
| **X-19** "Nova conta do mês" | "Nova conta" | `teste-usuaria-5` |
| **X-20** ".." no leitor | Cada pedaço da frase termina com um ponto só ("Tirei os já comprados. Para voltar atrás, toque em Desfazer.") | `teste-usuaria-5` (falhava antes) |
| **X-21** (W-08) comparação no 1º mês | Começou a anotar no mês passado depois do dia de hoje: "Você começou a anotar no dia 25 de dezembro. Dezembro inteiro: R$ 173,40. No mês que vem dá pra comparar." (sem "você tinha gasto R$ 0,00") | `teste-usuaria-5` |
| **X-22** conta atrasada na comparação por tipo | **Não feito:** a Internet de fevereiro paga em março é dinheiro que saiu em março (Meu mês conta pela data do pagamento, como todo gasto); separar "conta de outro mês" na comparação por tipo seria outra regra para ela entender | |

## Como foi feito

- Servidor: `npx http-server /home/user/wt-t5 -p 11300 -s -c-1`.
- Playwright com @sparticuz/chromium, um contexto por browser.
- Celular: isMobile, toque, pt-BR, America/Sao_Paulo, `Date` trocado por página.
- Ela usou o app de 25/12/2026 a 30/04/2027, com **letra Grande** desde o 1º dia.
  - 45 aberturas curtas, quase todas em 360x640; as últimas em 393x851.
  - Entre os roteiros, o estado do celular passa por `estado-*.json`.
- Antes de testar, li só o LEIA-ME. Comparei com `docs/revisao/teste-usuaria-4.md` só no fim.
- **Nada foi alterado no repositório** (`git status` limpo). Nenhum erro de JavaScript em nenhuma sessão.
- Scripts em `/home/user/relatorios/testador5/`:
  - `lib.mjs`: ajudas;
  - `s01`…`s06`: dezembro a abril;
  - `s07-horizonte.mjs`: dívida antiga;
  - `s08-duplo.mjs`: toque duplo, W-02;
  - `dbg-*.mjs`: investigação das janelas.
- Saídas:
  - `log.txt`: tudo o que a tela mostrou;
  - `textos.json`: os textos de cada tela;
  - `prints/`: os 12 prints escolhidos;
  - `extras/`: os outros prints.

### O que ela fez

| Data | O que fez | Erro natural |
|---|---|---|
| 25/12 | Abriu, leu a mensagem e o Como usar (5 passos). Lanche R$ 15. Pôs a letra **Grande** | — |
| 26/12 | Roupas R$ 150 no Jorjão em 3x | Digitou "1500". O app perguntou "Confirma R$ 1.500,00?"; ela tocou em Corrigir e em ✕ Limpar |
| 27/12 | Cartão com dia 5 (lápis). Cadastrou a Luz (dia 10, sem valor) e a Internet (dia 15, R$ 99,90) | — |
| 28 e 30/12 | Farmácia R$ 38,50 no cartão; Presentes R$ 120 no cartão em 2x; Lanche R$ 9,90 | Digitou "990" e corrigiu |
| 02/01 | Pagou o Jorjão de dezembro (R$ 50) pela faixa | — |
| 05/01 | Pagou o cartão de janeiro: **a mais** (R$ 52,40; anotado R$ 38,50) | — |
| 08/01 | Casa R$ 85, Transporte R$ 4,50, Beleza R$ 70 | **Esqueceu o Cartão** na Beleza; corrigiu em Meu mês → Mudar este gasto |
| 12/01 | Pagou a Luz **atrasada** (R$ 143,27) | — |
| 15/01 | Pagou a Internet no dia | — |
| 20/01 | Limite de R$ 600; Calça R$ 89,90 no Jorjão ("calça jeans") | — |
| 27/01 | Pagou o Jorjão de janeiro **a menos** (R$ 100 de R$ 139,90) | — |
| 30/01 | Lanche R$ 12 (passou do limite) | — |
| 03/02 | Pagou o cartão (R$ 130) | — |
| 10/02 | Pagou a Luz (R$ 128,40). **Pagou o Jorjão de janeiro e o de fevereiro juntos** (R$ 89,90) | — |
| 14/02 | Lista de compras; Procurar "jorjao", "calça", "luz" | Escreveu "perfume" repetido |
| 20/02 | Roupas R$ 240 no Jorjão em 4x; Farmácia R$ 25 no cartão | — |
| 22 e 26/02 | Pagou a Internet e **desmarcou** (o boleto não passou) | — |
| 02/03 | Lanche R$ 10. **Depois sumiu 3 semanas** | — |
| 25/03 | Voltou: Casa R$ 300 no cartão em 3x. Pagou o cartão, a Luz e a Internet de fevereiro e de março (atrasados). Pagou o **Jorjão de fevereiro e o de março juntos** (R$ 120) | Digitou **R$ 199,80 na Internet de março** (as duas juntas); desmarcou e marcou mês a mês |
| 03/04 | Pagou o cartão **a mais** (R$ 110; anotado R$ 100) | — |
| 10 a 28/04 | Pagou a Luz e a Internet (subiu para R$ 109,90). Comprou um sapato no Jorjão em 3x e **devolveu** 2 dias depois. Pagou o Jorjão de abril | — |
| 30/04 | Olhou tudo em 360x640 e 393x851 | — |

---

## 2. Contas: esperado x mostrado

O "esperado" vem das regras do LEIA-ME, calculadas à mão:
- cartão com dia 5 e regra dos 7 dias;
- Jorjão sem dia certo cai no mês da compra;
- parcela conta no dia dela.

| Quando | Onde | Esperado | Mostrado | |
|---|---|---|---|---|
| 26/12 | Topo (Jorjão 3x) | 65,00 | 65,00 | ✅ |
| 31/12 | Cartão de dezembro | "Nada pra pagar · Em janeiro: R$ 38,50" (28/12 → fatura jan) | igual | ✅ |
| 31/12 | Quanto ainda devo | Cartão 38,50 + 60 + 60 = 158,50; Jorjão 150,00; total 308,50 | igual | ✅ |
| **Dez fechado** | Meu mês | 173,40 | 173,40 | ✅ |
| 02/01 | Resumo | 5 contas, ~238,40 (38,50 + 99,90 + 50 + 50 de dez.) | igual | ✅ |
| 02/01 | Quanto devo depois de pagar o Jorjão de dez. | 258,50 | 258,50 | ✅ |
| 05/01 | Cartão de jan. pago a mais | 13,90 "não anotado"; topo 13,90; devo 220,00 | igual | ✅ |
| 08/01 | Beleza passou para o cartão | fatura de fev.; devo 290,00 | 290,00 | ✅ |
| 12/01 | Luz atrasada paga | "Venceu há 2 dias (dia 10)"; topo 316,67 | igual | ✅ |
| 15/01 | Internet | "Vence hoje"; valor de costume na janela; topo 416,57 | igual | ✅ |
| 20/01 | Calça + limite | aviso 84%, sobram 93,53 | igual | ✅ |
| 27/01 | Jorjão de jan. a menos (100 de 139,90) | "Falta: R$ 39,90", "✔ Paguei o resto de janeiro", devo 279,90 | igual | ✅ |
| **Jan fechado** | Meu mês / limite / comparação | 628,47 / passou 28,47 / +455,07 | igual | ✅ |
| 03/02 | Cartão de fev. | Deve 130,00 (60 + 70); pago sem acerto | igual | ✅ |
| 03/02 | Resumo "Já pagou" (nada pago em fevereiro ainda) | **0** | **"Já pagou R$ 100,00"** (era de janeiro) | ❌ X-05 |
| 10/02 | Jorjão jan. + fev. (89,90) | "Isso paga Jorjão de janeiro (R$ 39,90) e Jorjão de fevereiro (R$ 50,00)."; os dois pagos; devo 60,00 | igual | ✅ (W-01 ok) |
| 20/02 | Jorjão fev. depois da compra em 4x | Falta 60 (regra: mês da compra); devo 424,90 | igual | ✅ (ver X-07) |
| 26/02 | Desmarcar Internet | "Os R$ 99,90 saem dos gastos de fevereiro."; topo 263,40 | igual | ✅ |
| **Fev fechado** | Meu mês / limite / comparação | 263,40 / sobram 336,60 / −293,07 | igual | ✅ |
| 25/03 (volta) | Faixa / resumo | 6 contas para pagar | faixa **"5 contas atrasadas"**, resumo **"Falta pagar 6 contas"** | ⚠️ X-06 |
| 25/03 | Internet de março com R$ 199,80 (fev. + mar.) | perguntar se pagou fevereiro também | grava 199,80 em março e fevereiro continua atrasada | ❌ X-03 |
| 25/03 | Jorjão fev. + mar. (120) | Fev 60 + Mar 60 | igual | ✅ |
| **Mar fechado** | Meu mês | 520,90 | 520,90 | ✅ |
| 03/04 | Cartão de abr. a mais (110) | 10,00 "não anotado" | igual | ✅ |
| 14/04 | Devolução do sapato (3x, nada pago) | "Saíram 3 parcelas (R$ 180,00)"; topo volta a 149,00 | igual | ✅ |
| 30/04 | Topo / comparação | 418,90 / −102,00 até 30/03 | igual | ✅ |
| 30/04 | Quanto devo | Cartão 200 (maio, junho) + Jorjão 60 (maio) = 260,00 | igual | ✅ |
| 30/04 | Contas de maio | 4 contas, ~259,90 | igual | ✅ |
| **Teste à parte** (s07) | Jorjão de dez. (R$ 100) nunca pago, visto em 15/04 | continua devendo | **some de tudo** | ❌ X-02 |

**Resumo:** os números batem em todos os casos de um mês por vez, inclusive pagar a mais, a menos, atrasado, dois meses juntos no cartão/Jorjão, desmarcar e devolver. O que falha:
- dívida com mais de 3 meses some (X-02);
- conta fixa paga em dois meses juntos (X-03);
- o "Já pagou" do resumo mistura meses (X-05).

---

## Problemas

### Gravidade ALTA

**X-01: logo depois de um pagamento, a janela do próximo "Já paguei" esconde o teclado** · Contas · todas as letras · prints 01, 02 e 03

- Passos:
  1. Em Contas, pagar uma conta (aparece "✔ Pagamento anotado… Desfazer", que fica 10 s).
  2. Em menos de 10 s, tocar no "✔ Já paguei" da próxima conta. Na volta de 25/03 ela pagou 5 seguidas.
- Esperado: valor, teclado inteiro e botão à vista.
- Visto:
  - com o aviso, `html.com-aviso` empurra a janela para cima dele;
  - a parte que rola encolhe e a linha "," "0" "⌫" fica escondida.

  | Letra e tela | Corpo visível (sem aviso → com aviso) | "0" à vista? |
  |---|---|---|
  | Normal 360x640 | 383 → 194 px | não |
  | Grande 360x640 | 391 → 177 px | não (só uma fresta da 1ª linha) |
  | Muito grande 360x640 | 374 → 160 px | não, nem sem aviso |
  | Grande 393x851 | 436 → 384 px | não |

- Consequências:
  - ela vê "R$ 99,90" já preenchido e o "✔ Já paguei" grande, e não vê o teclado para mudar o valor;
  - a Internet que subiu para R$ 109,90 vai como R$ 99,90;
  - "Pagou mais de um mês?" corta a frase no meio ("…e Jorjão de fevereiro" sumiu, print 03): ela confirma sem ler o que paga;
  - rolando para achar o "0", o valor some lá em cima.
- Sugestão:
  - ao abrir uma janela, esconder o aviso (ou passá-lo para o topo, como na tela do valor), ou não reservar o espaço dele na janela;
  - com letra Muito grande, diminuir o teclado da janela (teclas de 52 px, como em Anotar deitado) para caber sem rolar.

**X-02: dívida de cartão ou crediário com mais de 3 meses some sem ser paga** · Contas · print 04 (s07)

- Passos:
  1. Compra de R$ 100 no Jorjão em 01/12 e Água de R$ 80, dia 10. Nada pago.
  2. Abrir Contas em 20/01, 15/03, 15/04 e 15/05.
- Visto:
  - Até 15/03:
    - "Jorjão de dezembro · Deve: R$ 100,00" e "Quanto ainda devo R$ 420,00";
    - "Água R$ 320,00 · Atrasada desde dezembro de 2026 (4 meses)".
  - Em 15/04:
    - o Jorjão de dezembro **some** do "Ficou sem pagar", do resumo, da faixa e do "Quanto ainda devo" (R$ 320,00 só de Água);
    - a Água passa a "Atrasada desde janeiro (4 meses)" (eram 5);
    - em 15/05, o mesmo com janeiro.
- Causa: `contasEsquecidas`, `quantoAindaDevo` e `faturasAtrasadas` (`js/contas.js`) só olham `somarMes(agora, -3)`.
- Consequência: no crediário de loja de bairro, ficar meses devendo é comum. O app diz que ela deve menos do que deve e nunca mais lembra.
- Sugestão: para conta de compras, olhar todas as faturas com falta. Se quiser limitar, limitar a tela, não o "Quanto ainda devo", e mostrar "e mais R$ 100,00 de antes de janeiro". Na conta fixa, contar todos os meses desde `criada`.

### Gravidade MÉDIA

**X-03: Luz/Internet paga em dois meses juntos conta tudo num mês e o outro continua atrasado** · Contas, 25/03 · print 02

- O Como usar (passo 4) e o guia impresso (parte 4) ensinam: "Pagou dois meses juntos? Digite o total no mês mais novo."
  - No guia, a frase vem logo depois de "Vale para a luz, o cartão e o Jorjão".
  - Ela fez isso na Internet: R$ 199,80 em março.
- Visto:
  - grava R$ 199,80 em "Internet de março", sem perguntar;
  - a Internet de fevereiro continua "Falta pagar R$ 99,90" na faixa e no "Quanto ainda devo";
  - se ela marcar fevereiro também, conta R$ 99,90 a mais nos gastos de março.
- A janela até diz "Internet de fevereiro também está sem pagar: marque na linha dela.", mas em letra cinza, acima do valor, e ela segue o que aprendeu.
- Sugestão:
  - na conta fixa **com valor de costume**, quando o valor é cerca de N vezes o de costume e há mês atrasado, perguntar: "Você pagou R$ 199,80. Pagou também a Internet de fevereiro (R$ 99,90)?" e dar "Sim, paguei as duas";
  - corrigir o Como usar e o guia: **"Cartão ou Jorjão: pagou dois meses juntos? Digite o total no mês mais novo. Luz, água: marque cada mês na sua linha."**

**X-04: "Já pagou R$ 100,00 · ainda não foi paga" na mesma linha** · Contas, "Ficou sem pagar" · 03/02, 25/03 e 28/03

- Linha: "Jorjão de janeiro | Falta: R$ 39,90 | Já pagou R$ 100,00 · ainda não foi paga". A frase se contradiz.
- Sugestão: **"Já pagou R$ 100,00 · falta o resto"**, ou só "Pagou uma parte em janeiro".

**X-05: o "Já pagou R$ X" do resumo mistura meses e não bate com nada** · Contas · print 05

| Data | Resumo diz | O que ela pagou no mês | Por quê |
|---|---|---|---|
| 03/02, nada pago em fevereiro | "Já pagou R$ 100,00" | 0 | era o pagamento de janeiro do Jorjão de janeiro |
| 03/02, depois do cartão | "Já pagou R$ 230,00" | 130 | — |
| 10/02, depois de mais R$ 218,30 | "Já pagou R$ 308,40" | — | o de janeiro saiu da soma |
| 25/03 | "Já pagou R$ 50,00" | 0 | — |
| 28/03 | "Você pagou R$ 396,00" | R$ 555,90 | ficam de fora a Internet de fev. e o Jorjão de fev., pagos em março |

- Sugestão: escolher um sentido e dizer qual:
  - **"Pago em março: R$ 555,90"**, que é o dinheiro que saiu no mês; ou
  - **"Das contas de março, já pagou R$ 396,00"**;
  - nunca somar o pagamento parcial de um mês passado.

**X-06: a faixa, o número vermelho e o resumo contam contas diferentes** · Anotar e Contas · print 07

| Data | Faixa | Resumo de Contas |
|---|---|---|
| 12/01 | "2 contas pra pagar (1 atrasada)" | "Falta pagar 3 contas" |
| 25/03 | "5 contas atrasadas" | "Falta pagar 6 contas" |

- O Jorjão "Sem dia certo" do mês nunca entra na faixa.
- Ela lê "2" num lugar e "3" no outro e não sabe qual vale.
- Sugestão: a faixa diz o que preocupa, e o resumo também separa: **"Falta pagar 3 contas (2 vencendo ou atrasadas)"**. Ou contar igual nos dois.

**X-07: compra no Jorjão depois de pagar o mês reabre o mês e vira "atrasada"** · Contas, 20/02 a 25/03

- Passos:
  1. Ela pagou o Jorjão de fevereiro em 10/02.
  2. Comprou em 4x em 20/02.
- Visto:
  - a 1ª parcela cai em fevereiro: "Falta: R$ 60,00 · Já pagou R$ 50,00";
  - em março, "Jorjão de fevereiro … ainda não foi paga" entra em "Ficou sem pagar";
  - "Quanto ainda devo" diz "atrasado desde fevereiro", em vermelho.
- Na loja, a 1ª parcela de uma compra de 20/02 se paga em março. O app chama de atraso o que não é.
- Sugestão: no crediário sem dia certo, a 1ª parcela vai para o mês seguinte quando o mês da compra já está pago. Ou perguntar no 1º uso: "No Jorjão, a 1ª parcela é paga no mês da compra ou no mês seguinte?"

**X-08: conta nova mostra "✔ Já paguei o de dezembro" num mês em que ela nem existia** · Contas, 27 a 31/12 · print 06

- Luz e Internet cadastradas em 27/12 mostram "Primeiro vencimento: 10 de janeiro" e, logo embaixo, o botão verde "✔ Já paguei o de dezembro".
- Em 31/12 elas sobem para o topo da lista, acima do Jorjão que deve R$ 50,00.
- Sugestão:
  - sem botão quando `fora` (ou "Pagar a de janeiro adiantado");
  - ordenar essas linhas por último.

**X-09: Contas com letra Grande em 360x640: uma conta, com o botão cortado pela barra** · print 05

- O resumo ocupa 3 linhas grandes ("Falta pagar 6 contas: mais ou menos R$ 404,80" + linha vermelha).
- Aparece só o cartão, e o "✔ Já paguei" fica atrás da barra.
- O W-04 resolveu para a letra Normal. Com a Grande, que é a letra dela, voltou a faltar.
- Sugestão: resumo numa linha só com letra Grande (**"Falta R$ 404,80 · 6 contas"**). A linha miúda pode ir para dentro do "Quanto ainda devo".

### Gravidade BAIXA

- **X-10: o mesmo valor com nomes diferentes em Contas**, às vezes um embaixo do outro:
  - "Deve: R$ X" (linha do cartão);
  - "Falta: R$ X" (pagou parte);
  - "Falta pagar R$ X" (luz atrasada);
  - "falta pagar R$ X" (faixa);
  - "Quanto ainda devo".
  - Sugestão: "Falta pagar: R$ X" na linha, em todos os casos, e "Quanto ainda devo" só para o total.
- **X-11: "Atrasada" e "Atrasado desde" na mesma caixa.**
  - Um é para a conta, o outro para o Jorjão: "Atrasada desde janeiro (4 meses)" / "Termina em maio · atrasado desde fevereiro".
  - Sugestão: sempre "Atrasada desde…" (é a conta).
- **X-12: o título de dezembro tem ano e o botão não.**
  - Botão: "✔ Já paguei o de dezembro". Janela e aviso: "Jorjão de dezembro **de 2026**: quanto você pagou?" e "Pagamento anotado: Jorjão de dezembro de 2026".
  - Sugestão: sem ano até 11 meses para trás.
- **X-13: a faixa diz "Conta de Cartão de crédito: vence hoje" e "Conta de Internet…"**, mas "Jorjão de fevereiro: falta pagar…".
  - Sugestão: **"Cartão de crédito vence hoje"**, **"Internet venceu há 7 dias"**.
- **X-14: o Como usar não bate com o app.**
  - Passo 2: "💵 Dinheiro" e "💳 Cartão"; o app diz "Dinheiro ou Pix" e "Cartão de crédito".
  - Passo 3: "Total do mês" e "R$ 40 a menos que no mês passado"; no app, o cartão diz **"Total gasto"** e a comparação diz "a menos que até o dia 27 de janeiro".
  - Passo 4: X-03.
- **X-15: três nomes para o total, numa tela só.**
  - Topo "Este mês" (que vira "Passou do limite"), cartão verde "Total gasto", rosca "Total do mês".
  - Sugestão: "Total do mês" nos três, e "Passou do limite" só como cor e linha abaixo.
- **X-16: "pra" e "para" misturados.**
  - "pra": "Nada pra pagar este mês", "Colocar um limite pro mês", "contas pra pagar".
  - "para": "Toque para pôr na lista", "conta para pagar" (Como usar).
  - Sugestão: escolher um (sugiro "pra", que é o tom da mensagem).
- **X-17: as notas de Contas são longas e técnicas** (5 frases no fim da tela, "só entra o que não estava anotado", "7 dias antes do vencimento").
  - Ela não lê, e com letra Grande são meia tela.
  - Sugestão: uma frase ("No cartão e no Jorjão, as compras já estão nos gastos.") e o resto no Como usar.
- **X-18: no "Quanto ainda devo", o valor da linha do cartão quebra para baixo do nome e o do Jorjão fica ao lado** (print 08). Sugestão: valor sempre na linha de baixo, ou nome com reticências.
- **X-19: "Nova conta do mês" é o título também para cadastrar um cartão/crediário** ("Lugar onde compro e pago depois"). Sugestão: **"Nova conta"**.
- **X-20 (leitor de tela): "Tirei os já comprados.. Para voltar atrás…"**, com ponto duplo no texto falado (`#falaLeitor`).
- **X-21: o W-08 continua.** Em 20/01, "R$ 416,57 a mais que até o dia 20 de dezembro · você tinha gasto R$ 0,00" (ela começou dia 25).
- **X-22: conta paga atrasada distorce a comparação por tipo.** Internet de março "R$ 199,80" (fev. + mar. pagas em março); em abril, "▼ R$ 89,90 a menos". Pequeno, mas confunde.

---

## 3. Linguagem: textos por tela (resumo de `textos.json`)

| Tela | Textos principais | Confuso ou repetido com outro nome |
|---|---|---|
| Presente | Feliz Natal, Mãe! · mensagem · "Para ver como usar, é só tocar no ? lá em cima." · Começar | ok |
| Como usar (5) | Anotar um gasto · Comprou no cartão ou no Jorjão? · Ver o seu mês · Contas e "Já paguei" · Lista de compras · Fechar/Voltar/Próximo/Entendi | "Dinheiro", "Cartão", "Total do mês" (X-14); "Pagou dois meses juntos?" (X-03) |
| Anotar 1 | Quanto você gastou? · ✕ Limpar · Foi com o quê? ➜ · faixa "🧾 2 contas pra pagar (1 atrasada)" · "Confirma R$ 1.500,00? É um valor alto. Se digitou errado, toque em Corrigir." Sim, anotar / Corrigir | faixa x resumo (X-06); "Conta de Cartão de crédito" (X-13) |
| Anotar 2 | Hoje/Ontem/Outro dia · Pagou como? Dinheiro ou Pix · Cartão de crédito · Jorjão · Foi com o quê? Toque para anotar · + anotação · ➕ Novo tipo · Em quantas vezes? À vista/2x… · "✔ Anotado: R$ 150,00 em Roupas · 👕 Jorjão em 3x de R$ 50,00 · este mês entra R$ 50,00" | ok |
| Meu mês | Total gasto · Limite R$ 600,00 · sobram/passou · "📉 R$ 293,07 a menos que até o dia 27 de janeiro 👏" · Procurar · Por tipo / Dia a dia · Total do mês · "Cartão de crédito (não anotado)" · "pago além das compras anotadas" · Faz tempo que você não guarda uma cópia… | Total gasto / Total do mês / Este mês (X-15) |
| Mais opções | 🎯 Limite de gastos do mês · 🏷️ Mudar os tipos de gasto · Tamanho da letra · Mais contraste · Como usar o app · Ver a mensagem de novo · Guardar uma cópia de tudo · Recuperar uma cópia | "Colocar um limite pro mês" x "Limite de gastos do mês" x "Guardar limite" (3 nomes, aceitável) |
| Mudar este gasto | Valor · Pagou como? · Dia · Foi com o quê? · Anotação (se quiser) · Salvar · ↩ Devolvi / cancelei · 🗑️ Apagar este gasto · "✔ Gasto mudado." | ok |
| Devolver | "Devolveu ou cancelou? · Já pagou alguma parcela? · O que já foi pago fica nos gastos… · Não, nenhuma / Já paguei a 1ª parcela" · "↩ Saíram 3 parcelas (R$ 180,00)." | ok |
| Contas | Contas de março · Falta pagar 6 contas: mais ou menos R$ X · Já pagou R$ X · com R$ X de meses passados · Deve: / Falta: / Falta pagar · Sem dia certo · Venceu há 20 dias (dia 5) · Vence hoje · ✔ Paga dia 3/02 · ✔ Já paguei o de março · ✔ Paguei o resto de fevereiro · ↩ Desmarcar · 🛍️ Ver compras (2) · Chegou conta? Anotar pagamento · Ficou sem pagar (meses passados) · "Ainda não foi paga" · Primeiro vencimento: 10 de janeiro · Quanto ainda devo · Termina em maio · atrasado desde · Atrasada desde · Todas pagas! 🎉 · Você pagou R$ X | X-04, X-05, X-08, X-10, X-11 |
| Janela pagar | "Luz de março: quanto você pagou?" · "Da última vez (fevereiro) você pagou R$ 128,40." · "Compras anotadas no Jorjão para março: R$ 60,00. Jorjão de fevereiro (R$ 60,00) também está sem pagar." · ✔ Já paguei · "Pagou mais de um mês? · Isso paga … · ✔ Sim, paguei os dois / Não, foi só o de março" · "Desmarcar o pagamento de Internet de fevereiro (R$ 99,90)? Os R$ 99,90 saem dos gastos de fevereiro." Sim, desmarcar / Não | X-12 (ano) |
| Conta (nova/mudar) | Nova conta do mês · Escolha uma ou escreva o nome · Que tipo de conta é? · Conta que chega todo mês (luz, água…) · Lugar onde compro e pago depois (cartão, crediário) · Nome da conta · Desenho · Dia que vence (toque no dia para escolher) · Valor de costume (se muda todo mês, pode deixar sem) · Sem valor fixo · "Quanto costuma vir a conta?" Usar este valor · Salvar · Apagar esta conta · "✔ Conta cadastrada" / "✔ Conta mudada" | X-19 |
| Lista | Lista de compras · O que precisa comprar? · A lista está vazia. Escreva acima ou toque nas sugestões. · Tirar os já comprados (1) · Toque para pôr na lista: · "Perfume já está na lista." · "Tirei os já comprados." | ok |
| Procurar | Procurar gastos · "Escreva o tipo, a anotação ou o nome do cartão." · "3 gastos · Total: R$ 189,90. E 1 parcela que ainda vai vir: R$ 50,00" · "ainda vai vir" | ok, bom |

---

## 4. Guia impresso (`docs/guia/guia-rapido.pdf`, 2 páginas) x app

| Parte | Bate? |
|---|---|
| 1 Anotar | ✅ números, "Foi com o quê?", "Ontem", "✕ Limpar" |
| 2 Cartão/Jorjão | ✅ "Dinheiro ou Pix? Já vem marcado"; "À vista ou em quantas vezes" |
| 3 Meu mês | ✅ ◀ ▶ e o desenho redondo; o print mostra "Total gasto" como o app (o Como usar diz "Total do mês") |
| 4 Pagar uma conta | ✅ "✔ Já paguei o de (mês)", "Luz de dezembro: quanto você pagou?", número vermelho, ✏️ para o dia. ❌ **"Pagou dois meses juntos? Digite o total no mês mais novo"** logo depois de "Vale para a luz, o cartão e o Jorjão": na luz/internet dá o erro do X-03. Não fala de "Ficou sem pagar", "Paguei o resto" nem "Quanto ainda devo" (aceitável num guia de 2 páginas) |
| 5 Lista | ✅ |
| 6 Errei | ✅ "Desfazer no aviso escuro", Meu mês → tipo → gasto → Salvar/Apagar |
| 7 Letra | ✅ |
| 8 Cópia | ✅ "Faz tempo que você não guarda uma cópia…" / "Guardar uma cópia agora" / "Depois" |

---

## 5. Comparação com o teste 4 (o que foi marcado como resolvido)

| Item | Agora |
|---|---|
| W-01 dois meses juntos (cartão/Jorjão) | ✅ continua resolvido (10/02 e 25/03; número certo e aviso "Jorjão de janeiro e de fevereiro") |
| W-01 na conta fixa | Não reparte, como decidido. Mas o Como usar e o guia ensinam o contrário: **X-03** |
| W-02 toque duplo | ✅ continua (`s08-duplo`: 3 gastos, o "✔ Anotado" fica) |
| W-03 botão com o mês | ✅ (só o ano no título, X-12) |
| W-04 Contas na 1ª tela | ✅ na letra Normal; **com a Grande, 1 conta e o botão cortado** (X-09) |
| W-05 aviso da parcela | ✅ |
| W-06 Pagou como? em cima | ✅ |
| W-07 visor falado | ✅ "Valor: 99 reais e 90 centavos" ao abrir |
| W-09 "Atrasado desde" | ✅ (gênero misturado, X-11) |
| W-10 / W-15 textos | ✅ em geral; **"Já pagou" voltou a confundir** (X-05) e "Já pagou · ainda não foi paga" (X-04) |
| W-11 faixa com seta fixa | ✅ |
| W-12 lembrete de cópia depois da comparação | ✅ |
| W-14 "aviso escuro" | ✅ |
| W-16 alinhamento do valor pago | ✅ nas contas pagas; parecido no "Quanto ainda devo" (X-18) |
| W-08 | não feito (X-21) |

**Nada que foi marcado como resolvido voltou a quebrar.** Há três efeitos colaterais da reorganização:
- a janela de pagar espremida pelo aviso (X-01);
- o "Já pagou" do resumo (X-05);
- a frase "Pagou dois meses juntos?" generalizada (X-03).

---

## Notas

- **Ela usaria sozinha? 6/10** (antes 7).
  - Anotar é ótimo, mesmo com a letra Grande.
  - Contas ficou mais certo nos números. Mas com a letra dela mostra uma conta por tela, e logo depois de pagar uma conta o teclado some.
  - Na volta depois de 3 semanas, ela viu "5 atrasadas", "6 contas" e "Já pagou R$ 50,00", sem ter pago nada.
- **Parece profissional? 8/10** (igual).
  - Visual coerente e sem erros no console.
  - Textos cuidadosos.
  - Perde pontos pelas contradições de texto (X-04) e pela janela espremida.

## Prints (`/home/user/relatorios/testador5/prints/`)

1. `01-janela-pagar-normal-com-aviso.png`: letra Normal, depois de pagar o cartão: teclado só com 1-2-3 (X-01).
2. `02-janela-grande-sem-teclado-internet.png`: letra Grande: nenhuma tecla à vista; informação do X-03 em cinza.
3. `03-pagou-mais-de-um-mes-cortado.png`: a frase do que ela está confirmando cortada (X-01).
4. `04-divida-de-dezembro-sumiu.png`: 15/04, o Jorjão de dezembro (R$ 100) sumiu do "Quanto ainda devo" (X-02).
5. `05-contas-volta-ja-pagou-50.png`: volta de 25/03: "Já pagou R$ 50,00" sem ter pago; uma conta na tela (X-05, X-09).
6. `06-ja-paguei-dezembro-antes-de-existir.png`: "Primeiro vencimento: 15 de janeiro" + "✔ Já paguei o de dezembro" (X-08).
7. `07-faixa-2-contas.png`: faixa "2 contas"; Contas dizia 5 (X-06).
8. `08-quanto-devo-alinhamento.png`: valores em posições diferentes (X-18).
9. `09-meu-mes-janeiro.png`: limite estourado, comparação, letra Grande (ok).
10. `10-dois-meses-ok.png`: W-01 resolvido.
11. `11-contas-30-04-393.png`: fim de abril em 393x851 (ok).
12. `12-janela-pagar-sem-aviso.png`: a mesma janela sem aviso, cabendo inteira (para comparar com 01 e 02).
