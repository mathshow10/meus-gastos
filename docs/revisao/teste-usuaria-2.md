# Teste exploratório, 2ª rodada — "Meus Gastos" (branch `melhorias-24-12`) — agente TESTADOR

## Correções depois deste teste (branch `feat/teste2`)

| Item | Situação | O que mudou |
|---|---|---|
| U-01 Quanto ainda devo | ✔ resolvido | Entra a conta de compras com falta só neste mês (Jorjão R$ 50) e as contas fixas atrasadas (em vermelho, com o mês), com Total. Some só quando não deve nada. Regra pura `quantoAindaDevo` (js/contas.js) com teste |
| U-02 Mudar este gasto | ✔ resolvido | Toda janela cabe na tela: título e botões sempre à vista, só o corpo rola (com esmaecido embaixo). Em 360x640 Normal e Muito grande os 3 botões ficam à vista (e2e) |
| U-03 aviso tampa o teclado | ✔ resolvido | Na tela do valor o aviso fica em cima, logo abaixo do topo. "✔ Anotado: R$ X em Roupas" e, menor embaixo, "👕 Jorjão 3x · ontem · ⚠️ limite". Tocar no 0 com o aviso à vista chega na tecla (e2e) |
| U-04 resumo de Contas | ✔ resolvido | "0 de 4 pagas · Falta mais ou menos R$ 405,00" e a linha "Com R$ 225,00 que ficou sem pagar". Regra pura `resumoDoMes` com teste |
| T-12 Muito grande | ✔ resolvido | Em "Foi com o quê?" os tipos viram lista (desenho e nome na mesma linha): 4–5 inteiros em 360x640 (antes 2). Letra Normal: 6 (antes 3) |
| T-16 / U-10 cartão de Natal | ✔ resolvido | O bloco "Como usar" virou "💡 Para ver como usar, é só tocar no ? lá em cima." Em 360x640 (Normal) a assinatura aparece acima do Começar. Muito grande ainda precisa rolar o cartão |
| U-05 Pagou como? | ✔ resolvido | Botões mais compactos em tela estreita (no máximo 2 linhas, desenho junto do nome) |
| U-06 "a mais" como tipo | ✔ resolvido | Aparece como "Cartão de crédito (não anotado)" e, no Dia a dia, "pago além das compras anotadas" |
| U-07 faixa | ✔ resolvido | "🧾 2 contas atrasadas ›" ou "3 contas pra pagar (1 atrasada) ›" |
| U-08 Jorjão "Nada pra pagar" | ✔ resolvido | O botão virou "Chegou conta? Anotar pagamento", discreto (tracejado) |
| U-09 R$ separado | ◐ em parte | Espaço que não quebra (`reaisJuntos`) no resumo de Contas, limite, "Confirma R$?" e aviso de pagamento. Não mudei o `formatarReais` de todo o app: mexeria em todas as telas e em ~120 testes |
| U-11 apagar parcela | ✔ resolvido | "Só esta parcela (R$ 30,00)" / "Esta e as próximas (2 parcelas, R$ 60,00)" |
| U-12 limite em dezembro | ✔ resolvido | `ajustes.limiteDesde` (AAAA-MM, opcional): o limite vale do mês em que foi posto em diante; dados antigos continuam iguais |
| U-13 "8 contas pagas" | ✔ resolvido | "E 8 pagamentos de contas." |
| U-14 Muito grande | ◐ em parte | Cancelar da janela de pagar à vista (U-02), "À vista" com folga, valor do passo 2 numa linha. "Quanto você gastou?" continua escondido em 360x640 com letra Muito grande (de propósito, para o "Foi com o quê?" caber; o visor mostra R$) |
| U-15 Luz repete o valor | ✔ resolvido | Na linha de "Ficou sem pagar" da conta fixa o valor não se repete ao lado |
| T-13 aviso cobre | ✔ resolvido | ver U-03 |


Fiz de conta que sou ela: senhora de uns 60 anos, Android barato, começando do zero, e usei o app por um trimestre inteiro.
Chromium (Playwright) em **393x851** (uso principal) e **360x640** (letra Normal e Muito grande + Mais contraste), isMobile, toque, pt-BR, fuso de São Paulo.
Relógio fixado e avançado: **24/12 → 28/12/2026 → 05/01 → 06/01 → 10/01 → 15/01 → 20/01 → 25/01 → 28/01 → 08/02 → 10/02 → 15/02 → 28/02 → 06/03 → 12/03 → 25/03 → 26/03/2027**.
Nenhum arquivo do repositório foi alterado (`git status` limpo).

- Scripts: `/home/user/relatorios/testador2/*.mjs` (ajudantes em `lib.mjs`; fases `a` dez, `b` jan, `c` fev, `d` mar, `e` celular novo, `f`/`g` letra Muito grande e 360x640, `h`/`h2` conferências soltas, `i` tipos)
- Logs: `/home/user/relatorios/testador2/*.log`; estados salvos `estado-a..d.json`; cópias baixadas `copia-baixada.json` (25/03) e `copia2.json` (26/03, com letra e contraste)
- 12 prints: `/home/user/relatorios/testador2/prints/`

## O que eu fiz (o trimestre dela)

1. **24/12** — Mensagem de Natal → Começar → "Como usar" abriu sozinho (5 passos) → Entendi. Em Contas: cartão no **dia 5** (lápis → tocar no dia → grade → 5), Jorjão **sem dia certo**, conta fixa **Luz R$ 120, dia 15**.
   Gastos: Lanche R$ 12 e Farmácia R$ 34,50 em dinheiro; **Roupas R$ 150 no Jorjão em 3x** ("blusa e saia"); **Presentes R$ 89,90 no cartão à vista**; **Beleza R$ 240 no cartão em 4x**.
   Paguei o Jorjão de dezembro com o **valor certo** (R$ 50). **28/12** Lanche R$ 12 (apareceu "Repetir com um toque").
2. **Janeiro** — 05/01 a fatura do cartão vence: paguei **a mais** (R$ 160 no lugar de R$ 149,90). 06/01 lembrei da compra esquecida (Casa R$ 10,10 no cartão, "Outro dia" 28/12): o "a mais" sumiu sozinho.
   Limite R$ 300; Roupas R$ 80 (dinheiro); Farmácia R$ 45 no cartão; 15/01 paguei a Luz; 20/01 **Roupas R$ 90 no Jorjão em 3x**; 25/01 paguei o Jorjão **a menos** (R$ 50 de R$ 80) e 28/01 **o resto** (R$ 30). Procurar "jorjao", "cartão", "blusa".
3. **Fevereiro** — "Repetir" do Lanche; devolvi a roupa de R$ 90: Ver compras do Jorjão → parcela 2 de 3 → Apagar → **Todas as parcelas que faltam**; paguei o Jorjão; Farmácia R$ 30. **Esqueci de pagar o cartão e a Luz.**
4. **Março** — 06/03 apareceu **"Ficou sem pagar"** (cartão e Luz de fevereiro). Mudei o valor da parcela 3 de 4 da Beleza (R$ 60 → R$ 65, **Só esta parcela**), paguei as duas atrasadas, paguei o cartão de março em **duas partes** (R$ 40 + R$ 25).
   12/03 criei o tipo **Igreja** pela tela de anotar (dízimo R$ 20). 25/03 Lista (digitado, sugestões, repetido, marcar, tirar); **Guardar uma cópia** pelo lembrete. Tipos: renomear Outros → Diversos, tirar Lanche, mostrar de novo.
5. **26/03** — Letra **Muito grande + Mais contraste** ligados pelo app e todas as telas e janelas percorridas em 360x640; **botão voltar** (`page.goBack`) em cada situação; nova cópia.
6. **"Celular novo"** — contexto limpo, mensagem de Natal, Recuperar a cópia; comparei **tudo** (4 meses do Meu mês, 4 meses de Contas, Quanto ainda devo, topo, faixa, contas, tipos, lista) com o celular antigo. Recuperei de novo e uma cópia mais velha por cima.

Nenhum erro de JavaScript do app no console. Nada mais largo que a tela em nenhuma tela ou janela, nos dois tamanhos e nas duas letras.

## Conferência do dinheiro (calculado à mão × mostrado)

Regra usada para o esperado: cartão dia 5 → compra até 7 dias antes do vencimento vai na fatura desse mês; Jorjão sem dia → fatura = mês da compra; parcela k = fatura + k e data + k meses; Meu mês e topo contam pela data e só até hoje; pagar a mais vira gasto só com a diferença.

| Quando | Tela | O quê | Esperado | Mostrado | OK |
|---|---|---|---|---|---|
| 24/12 | Topo / Meu mês dez | 12 + 34,50 + 50 (Jorjão 1/3) + 89,90 + 60 (Beleza 1/4) | R$ 246,40 | R$ 246,40 | ✔ |
| 24/12 | Contas dez | Jorjão Deve / Cartão / Luz | 50,00 / nada (jan 149,90) / 1º venc. 15/01 | "Deve: R$ 50,00" / "Nada pra pagar este mês. Em janeiro: R$ 149,90" / "Primeiro vencimento: 15 de janeiro" | ✔ |
| 24/12 | Contas dez | Falta mais ou menos (Luz não entra) | R$ 50,00 | R$ 50,00 | ✔ |
| 24/12 | Quanto ainda devo | Cartão 149,90+60+60+60 · Jorjão 3×50 | 329,90 (abril) · 150,00 (fev) | 329,90 abril · 150,00 fevereiro | ✔ |
| 24/12 | Pagar Jorjão dez 50 | Jorjão no Quanto devo · total dez | 100,00 · 246,40 | 100,00 · 246,40 | ✔ |
| 28/12 | Topo | + Lanche 12 | R$ 258,40 | R$ 258,40 | ✔ |
| 05/01 | Contas jan | Cartão Deve · Falta (149,90+120+50) | 149,90 · 319,90 | 149,90 · 319,90 | ✔ |
| 05/01 | Pagar cartão R$ 160 | gasto a mais · topo jan · Quanto devo cartão | 10,10 · 10,10 · 180,00 | "R$ 10,10 que não estavam anotados entraram" · 10,10 · 180,00 | ✔ |
| 06/01 | Compra esquecida 28/12 R$ 10,10 | topo jan · Meu mês dez · cartão jan | 0,00 · 268,50 · paga | 0,00 · 268,50 · "✔ Paga dia 5/01 R$ 160,00" | ✔ |
| 10/01 | Topo | 80 + 45 | R$ 125,00 | R$ 125,00 | ✔ |
| 15/01 | Pagar Luz | topo · aviso de limite | 245,00 · 82%, sobram 55 | 245,00 · "Já usou 82%… Sobram R$ 55,00" | ✔ |
| 20/01 | Topo | + Jorjão 30 (1/3) | R$ 275,00 | R$ 275,00 | ✔ |
| 25/01 | Topo / Meu mês jan | + parcelas de 24/01 (50 + 60) | 385,00, passou 85 | "Passou do limite" 385,00, "passou R$ 85,00" | ✔ |
| 25/01 | Comparação | 385 − 246,40 (até 25/12) | 138,60 a mais | "R$ 138,60 a mais que até o dia 25 de dezembro" | ✔ |
| 25/01 | Contas jan | Jorjão Deve (50+30) · devo cartão (105+60+60) · devo Jorjão (80+80+30) | 80 · 225 · 190 | 80 · 225 · 190 | ✔ |
| 25/01 | Pagar Jorjão R$ 50 | Falta · devo Jorjão · Falta mais ou menos | 30 · 140 · 30 | "Falta: R$ 30,00" · 140 · 30 | ✔ |
| 28/01 | Pagar o resto | Jorjão · devo Jorjão · Pago | paga 80 · 110 · 360 | "✔ Paga hoje R$ 80,00" · 110 · 360 | ✔ |
| 28/01 | Procurar "jorjao" / "cartão" | até hoje + futuras | 130 + 110 / 265 + 120 | 130 + 110 / 265 + 120 | ✔ |
| 08/02 | Contas fev | Cartão Deve (60+45) · Jorjão Deve (50+30) | 105 · 80 | 105 · 80 | ✔ |
| 08/02 | Apagar as parcelas que faltam (90 em 3x) | Jorjão Deve | 50 | 50 | ✔ (ver U-01) |
| 28/02 | Meu mês fev | 12 + 30 + 50 + 60 | R$ 152,00 | R$ 152,00 | ✔ |
| 28/02 | Contas fev | Falta (105 + 120) | 225,00 | 225,00 | ✔ |
| 06/03 | Contas mar | Ficou sem pagar: cartão fev · Luz fev · cartão mar | 105 · 120 · 60 | 105 · 120 · 60 | ✔ |
| 06/03 | Mudar parcela 3/4 para 65 | cartão mar · devo cartão · Meu mês fev | 65 · 230 · 157 | 65 · 230 · 157 | ✔ |
| 06/03 | Pagar atrasadas (105 e 120) | devo cartão · topo mar | 125 · 120 | 125 · 120 | ✔ |
| 06/03 | Cartão mar 40 + 25 | Falta · devo | 25 → paga 65 · 85 → 60 | 25 → "✔ Paga hoje R$ 65,00" · 85 → 60 | ✔ |
| 12/03 | Topo | + Igreja 20 | R$ 140,00 | R$ 140,00 | ✔ |
| 25/03 | Meu mês mar | 120 + 60 (4/4) + 20 · limite | 200,00 · sobram 100 | 200,00 · sobram 100 | ✔ |
| 26/03 | Celular novo | os 4 meses, as 4 telas de Contas, Quanto devo, topo, faixa | igual ao celular antigo | igual (0 diferenças); recuperar 2× ou cópia velha por cima não duplica | ✔ |

**Nenhuma diferença de dinheiro.** Os 30 pontos conferidos bateram, inclusive pagar a mais, a menos, o resto, compra esquecida, parcela apagada e mudada, conta atrasada e cópia num celular novo.

## Os T-xx da 1ª rodada marcados como resolvidos

| T | Situação nesta rodada |
|---|---|
| T-01 fatura conta duas vezes | ✔ resolvido: a fatura de janeiro cobre as compras de dezembro; pagar só dá baixa e só a diferença vira gasto |
| T-02 "Pagou como?" preso | ✔ resolvido: o gasto seguinte volta para "💵 Dinheiro ou Pix" |
| T-03 cópia duplica contas | ✔ resolvido: 1 cartão e 1 Jorjão; o dia 5 veio da cópia |
| T-04 conta esquecida some | ✔ resolvido: "Ficou sem pagar" no topo de Contas, faixa e número na aba |
| T-05 "Venceu" sem nada | ✔ resolvido: "Nada pra pagar este mês", sem aviso |
| T-06 dezembro contraditório | ✔ resolvido: "Nada pra pagar este mês. Em janeiro: R$ 149,90"; a Luz não entra no "Falta" |
| T-07 pagar a menos | ✔ resolvido: "Falta: R$ 30,00" e "✔ Paguei o resto" |
| T-08 Quanto ainda devo | ✔ resolvido (conta o mês atual), mas ver U-01 |
| T-09 valor alto | ✔ resolvido: "Confirma R$ 3.450,00?" com Corrigir; botão ✕ Limpar |
| T-10 comparação | ✔ resolvido: "a mais que até o dia 25 de dezembro" |
| T-11 faixa cortada | ✔ resolvido: quebra em 2 linhas |
| T-12 letra Muito grande | ◐ em parte: a vírgula aparece inteira; em "Foi com o quê?" agora aparecem 2 tipos inteiros de 10 (antes 0). Ver U-05 |
| T-13 aviso cobre | ◐ em parte: o aviso sai ao tocar numa tecla, mas em 360x640 ainda cobre "Foi com o quê?" e, com 3 linhas, a última fileira do teclado (U-03) |
| T-14 tocar no tipo | ✔ resolvido: abre a lista dos gastos do tipo |
| T-15 botão voltar | ✔ resolvido (testado com o histórico no Chromium): fecha janela, "Como usar" e mensagem de Natal; no passo 2 volta ao valor (sem perder o valor); nas outras abas volta para Anotar; em Anotar sem nada aberto sai do app |
| T-16 primeira abertura | ◐ em parte: Começar sempre à vista (393 e 360); o bloco "Como usar" do cartão continua repetindo a ajuda (U-10) |
| T-17, T-18 palavras | ✔ "Pagamento de Jorjão anotado/desmarcado"; "Os R$ 20,00 que não estavam anotados saem dos gastos" |
| T-19 dia de vencimento | ✔ grade 1–31 e "Sem dia certo" |
| T-20 conta paga pula | ✔ o Jorjão ficou no mesmo lugar depois de pago |
| T-21 título cortado | ✔ em Muito grande quebra em "Meus / Gastos", sem reticências |
| T-22 "Como usar" Muito grande | ✔ desenho inteiro; o texto rola com um esmaecido embaixo |
| T-23 grade de desenhos | ✔ Salvar e Cancelar presos embaixo em Novo tipo e Nova conta |
| T-24 números estranhos | ✔ "(do dia 1 até hoje)", "🟰 Igual ao que gastou até o dia 6 de dezembro" |
| T-25 item repetido na lista | ✔ "Shampoo já está na lista." |
| T-26 vezes | ✔ R$ 25,90 vai até 5x de R$ 5,18; "À vista" numa linha (em Muito grande encosta na borda) |
| T-27 data "Outro dia" | ◐ o seletor nativo não abre sem tela; preenchendo o campo o botão mostra "28/12" e o gasto cai no dia certo |

## Problemas encontrados

### Gravidade ALTA
Nenhum. Nenhum número de dinheiro errado no trimestre.

### Gravidade MÉDIA

**U-01 — "Quanto ainda devo" diz "Tudo que falta pagar", mas deixa coisas de fora (média)** · Tela: Contas
- Passos: 08/02, devolvi a roupa (apaguei as parcelas que faltavam). O Jorjão ficou "Deve: R$ 50,00" este mês.
  Também em 06/03, com a Luz de fevereiro (R$ 120) atrasada.
- Esperado: o quadro "Quanto ainda devo — Tudo que falta pagar, contando este mês" listar o Jorjão (R$ 50) e a Luz atrasada.
- Mostrado: o Jorjão some do quadro (a conta só entra se tiver dívida em **outro** mês). A Luz atrasada nunca entra, porque só conta cartão e crediário.
  Se todas as dívidas forem do mês atual, o quadro inteiro desaparece (print `d02-contas-esquecidas.png`).
- Sugestão: listar toda conta de compras com falta, mesmo só no mês atual. Trocar o subtítulo por "No cartão e no crediário, contando este mês", ou somar as contas fixas atrasadas numa linha.

**U-02 — "Mudar este gasto": Salvar e Apagar ficam escondidos lá embaixo (média)** · Telas: Dia a dia, Ver compras, Procurar → Mudar este gasto
- Passos: em 360x640, tocar num gasto e mudar o valor.
- Esperado: o botão Salvar à vista, como em "Novo tipo" e "Nova conta" (botões presos embaixo).
- Mostrado: a janela é comprida: 10 tipos, "Pagou como?", Anotação e Dia. O Salvar fica a **921 px** com letra Normal e a **1.217 px** em Muito grande, numa tela de 640.
  Nada indica que é preciso rolar a janela (print `g-muito-mudar-gasto-fim.png`). Ela muda o valor e não acha onde confirmar. Tocar fora não fecha.
- Sugestão: usar os botões presos embaixo em todas as janelas compridas (hoje só `.janela:has(.grade-emoji)`). Ou pôr "Salvar" logo abaixo do Valor.

**U-03 — Aviso depois de anotar tampa a última fileira do teclado em 360x640 (média)** · Tela: Anotar
- Passos: em 360x640, anotar "R$ 150 Roupas no Jorjão em 3x, ontem". O aviso fica com 4 linhas: "✔ Anotado! R$ 150,00 em Roupas · 👕 Jorjão em 3x de R$ 50,00 (ontem)". Com o aviso de limite fica maior ainda.
- Esperado: poder digitar o próximo valor logo em seguida.
- Mostrado: o aviso (441–551 px) cobre ",", "0" e "⌫", além do "Foi com o quê?" (print `h05-aviso-alto-tampa-teclas.png`).
  Tocar no "0" só fecha o aviso, e o número não entra. A parte de baixo do "⌫" fica debaixo do botão **Desfazer**: ela pode desfazer sem querer a compra que acabou de anotar.
  Com aviso curto (1–2 linhas) só o "Foi com o quê?" fica coberto, e o aviso sai na 1ª tecla.
- Sugestão: na tela do valor, aviso de no máximo 2 linhas (ex.: "✔ Anotado: Roupas R$ 150,00 (3x)"), sem o "· 👕 Jorjão". Ou um toque numa tecla tampada valer como toque na tecla.
  Ou afastar o Desfazer do teclado.

**U-04 — O resumo de Contas ignora o "Ficou sem pagar" logo abaixo (média)** · Tela: Contas
- Passos: 06/03, com o cartão (R$ 105) e a Luz (R$ 120) de fevereiro sem pagar.
- Mostrado: o quadro de cima diz "**0 de 2 pagas** · Pago: R$ 0,00 · Falta mais ou menos R$ 180,00". Logo embaixo vêm mais 2 contas atrasadas (R$ 225) que não entram nem na contagem nem no "Falta" (print `d02`).
  Ela lê "falta R$ 180" e deve R$ 405.
- Sugestão: mudar o quadro para "Contas de março: 0 de 2 pagas…" e acrescentar uma linha vermelha "E R$ 225,00 de fevereiro sem pagar". Ou pôr o resumo depois do título "Contas de março".

### Gravidade BAIXA

- **U-05 — "Foi com o quê?" em 360x640:** só **3 de 10** tipos aparecem inteiros com letra Normal e **2** em Muito grande (print `f-anotar-tipo.png`). A linha "Pagou como?" ocupa muito espaço ("💳 Cartão de crédito" em 3 linhas).
  Lanche, Casa, Outros e Igreja precisam de rolagem (o corte da 2ª fileira até sugere que rola).
  Sugestão: botões curtos "💵 Dinheiro", "💳 Cartão", "👕 Jorjão", numa linha só.
- **U-06 — O "a mais" da fatura vira um tipo "💳 Cartão de crédito":** em janeiro ela pagou R$ 160 e o Meu mês mostra "Cartão de crédito 100% R$ 10,10". No Dia a dia aparece "Cartão de crédito · conta paga" (print `b03-meu-mes-acerto.png`).
  Ela pode achar que o app anotou errado o pagamento. Sugestão: chamar de "Cartão: não anotado" e, ao tocar, explicar "pagou R$ 160,00; as compras anotadas eram R$ 149,90".
- **U-07 — "3 contas pra pagar logo (tem atrasada)"** quando duas venceram há um mês (print `d01-anotar-6mar.png`). Sugestão: "3 contas atrasadas ›" ou "Tem conta de fevereiro sem pagar ›".
- **U-08 — Jorjão "Nada pra pagar este mês" com o botão grande "✔ Já paguei"** logo embaixo (print `d03-cartao-parte.png`). Confunde: pagar o quê?
  Sugestão: botão discreto "Chegou conta? Anotar pagamento".
- **U-09 — "R$" separado do número na quebra de linha:** "Falta mais ou menos R$ / 50,00", "anotado: R$ / 120,00", "Confirma R$ / 3.450,00?", "passou R$ / 85,00", "sobram R$ / 100,00".
  Sugestão: espaço que não quebra (U+00A0) no `formatarReais` (o Procurar já faz isso).
- **U-10 — Mensagem de Natal em 360x640:** a assinatura "Com carinho, seu filho" fica escondida abaixo do Começar, e só aparece rolando o cartão (print `h01-natal-360.png`). Ela pode tocar em Começar sem ver quem assina.
  O bloco "Como usar" do cartão repete a ajuda de 5 passos que abre logo depois. Sugestão: tirar o bloco "Como usar" do cartão.
- **U-11 — Apagar parcela:** o botão verde (principal) é "Só esta parcela". Para quem devolveu a roupa, o certo é "Todas as parcelas que faltam", e o botão não diz quanto sai (print `c03-apagar-parcela.png`).
  Sugestão: "Esta e as próximas (2 parcelas, R$ 60,00)".
- **U-12 — Limite posto em janeiro aparece em dezembro** ("Limite R$ 300,00 · sobram R$ 31,50"). Sugestão: o limite valer a partir do mês em que foi posto.
- **U-13 — Recuperar: "E 8 contas pagas"** conta os pagamentos em partes (eram 6 contas pagas). Sugestão: "8 pagamentos".
- **U-14 — Muito grande em 360x640:**
  - "Quanto você gastou?" some quando tem faixa de conta.
  - No passo 2, "R$ 3.450,00" quebra em duas linhas e corta.
  - "À vista" encosta nas bordas do botão.
  - Na janela de pagar, o Cancelar fica abaixo da tela.
- **U-15 — Luz de fevereiro repete o valor:** "Falta pagar R$ 120,00 · venceu dia 15/02" e de novo "R$ 120,00" ao lado.

## O que funcionou bem (para não mexer)

- **Dinheiro certo do começo ao fim**: pagar no valor certo, a mais, a menos e o resto, compra esquecida que diminui o "a mais" sozinha, parcelas futuras que só contam no dia, parcela apagada e mudada, conta atrasada e cópia. Os avisos explicam cada caso:
  - "R$ 10,10 que não estavam anotados entraram nos gastos."
  - "R$ 10,10 já estavam no que você pagou do Cartão de crédito (janeiro)."
  - "Ainda falta R$ 30,00."
- "Ficou sem pagar" com "Cartão de crédito de fevereiro · Venceu dia 5/02" é muito claro. Tocar na faixa leva direto a Contas.
- A janela de pagar já vem com o valor certo e diz o que está anotado ("Compras anotadas: R$ 80,00. Já pagou R$ 50,00.").
- O próximo gasto volta para Dinheiro ou Pix. "Repetir com um toque" funciona.
- Cópia num celular novo: tudo igual, sem duplicar, e a letra e o contraste vieram junto. Recuperar duas vezes diz "Esses gastos já estavam aqui."
- O botão voltar se comporta como em qualquer app Android.
- Muito grande + Mais contraste: nada vaza para o lado e a vírgula fica inteira.

## Não testado

- O seletor de data nativo e o pedido de instalar, porque o Chromium roda sem tela.
- O compartilhar do Android: sem `navigator.canShare`, o app baixou o arquivo, como no PC.
- A vibração.
- O botão voltar do aparelho foi simulado pelo histórico (`page.goBack`), não testado num Android real.

## Nota: **8 / 10** — "ela conseguiria usar sozinha?" (1ª rodada: 6/10)

Anotar, ver o mês, cartão e Jorjão, pagar e ver o que deve: **sim, sozinha**. Os números agora merecem a confiança dela, e esse era o motivo da nota 6.
O que falta é de tela e de palavra, não de conta. No celular pequeno, o Salvar escondido em "Mudar este gasto" (U-02) e o aviso que tampa o teclado (U-03) vão fazer ela pedir ajuda às vezes.
Em Contas, "Quanto ainda devo" e "Falta mais ou menos" não contam tudo o que ela deve (U-01, U-04). Corrigindo U-01 a U-04, a nota sobe para 9.
