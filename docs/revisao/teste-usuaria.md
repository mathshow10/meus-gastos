# Teste exploratório — "Meus Gastos" (branch `integra`) — agente TESTADOR

## Situação (atualizado em 24/12/2026)

| Rodada (branch) | Resolvidos |
|---|---|
| Fatura e pagamentos (`feat/fatura`) | T-01, T-02, T-03, T-04, T-05, T-06, T-07, T-08 |
| Usabilidade (`feat/usabilidade`) | T-09 a T-16, T-21 a T-25, T-26 em parte ("À vista" numa linha) |
| Pendências (`feat/pendencias`) | T-17 e T-18 (já estavam certos: "Pagamento de Jorjão anotado/desmarcado", sem "acerto"; agora com teste), T-19 (tocar no dia abre a grade 1–31 e "Sem dia certo"; − e + continuam), T-20 (a conta paga fica no lugar enquanto ela está na tela), T-26 (parcela mínima de R$ 5,00; abaixo de R$ 10,00 anota à vista sem perguntar), T-27 (seletor de data do "Outro dia" testado no jsdom e no Chromium; vibração testada no jsdom) |

A instalação na tela inicial continua sem teste automático (o Chromium sem tela não mostra o pedido de instalar).

Fiz de conta que sou ela: senhora de uns 60 anos, celular Android barato, começando do zero.
Chromium (Playwright) em **360x640** e **393x851**, isMobile, toque, pt-BR, fuso de São Paulo.
O relógio foi fixado e avançado: **24/12/2026 → 03/01 → 06/01 → 08/01 → 08/02 → 06/03/2027**.
Nenhum arquivo do repositório foi alterado.

- Scripts: `/home/user/relatorios/testador/*.mjs` (ajudantes em `lib.mjs`; cenários `a1`, `a2`, `b`…`i`)
- Logs de cada cenário: `/home/user/relatorios/testador/*.log`; estados salvos (`estado-*.json`) e a cópia baixada (`copia-baixada.json`)
- 15 prints: `/home/user/relatorios/testador/prints/`

## O que eu fiz (resumo do "mês" dela)

1. Primeira abertura: mensagem de Natal → Começar → "Como usar" (4 passos) → Fechar.
2. Dezembro: Lanche R$ 12; Farmácia digitada errado (`3450` em vez de `34,50`, virou R$ 3.450,00) e corrigida por Meu mês → Dia a dia → Mudar este gasto;
   apaguei o Lanche e usei **Desfazer**; Beleza "ontem"; Transporte em "outro dia" (10/12); "Repetir com um toque" apareceu.
3. Blusa **R$ 150 no Jorjão em 3x** (com anotação "presente da Ana") e blusa **R$ 89,90 no cartão à vista**. Vi "Deve este mês", "Ver compras" e "Quanto ainda devo".
4. Contas: dia 5 no cartão e dia 10 no Jorjão pelo lápis; criei a conta fixa **Luz R$ 120, dia 15**.
   Jorjão: **Já paguei** com valor certo (R$ 50), desmarquei, paguei **a mais** (R$ 60), desmarquei, paguei **a menos** (R$ 30).
5. Janeiro: cartão "venceu"; paguei a fatura (R$ 89,90) em Contas de janeiro. Coloquei **limite de R$ 300** e passei dele.
   Criei o tipo **Igreja** pela tela de anotar; tirei **Transporte** e mostrei de novo; Procurar ("ana", "jorjao", "blusa", "cartao");
   Lista (digitado, sugestões, item repetido, marcar, "Tirar os já comprados"); **Guardar uma cópia** (o download funcionou: `meus-gastos-2027-01-06.json`, 3.244 bytes).
6. **Letra "Muito grande" + "Mais contraste"** ligados pelo próprio app e todas as telas e janelas percorridas, nos dois tamanhos.
7. Fevereiro e março: avisos de contas, mudar e apagar parcela ("Só esta / Todas"), lembrete de cópia.
8. "Celular novo": abri o app zerado e usei **Recuperar uma cópia** com o arquivo baixado.

Nenhum erro de JavaScript no console. Nada mais largo que a tela. Todos os botões têm 44 px ou mais
(a única exceção é o campo de data escondido, de 5x4 px, que não é para ser tocado).

## Problemas encontrados

### Gravidade ALTA

**T-01 — Fatura do cartão conta duas vezes (alta)** · Tela: Contas / Meu mês
- Passos: em 24/12, anotei a blusa de R$ 89,90 "no cartão, à vista". Em 06/01 a fatura chega e ela vai em Contas (que abre em **janeiro**).
  O cartão mostra **"Deve este mês: R$ 0,00 · Venceu ontem"**. Ela toca em "Já paguei", a janela vem com **R$ 0**, ela digita 89,90 (valor do boleto).
- Resultado: aviso "O valor entrou nos gastos do mês". Os R$ 89,90 ficam em dezembro (compra) **e** em janeiro (pagamento).
  Janeiro mostra um tipo "💳 Cartão de crédito R$ 89,90" e o Procurar "cartao" soma R$ 179,80. Prints `d04-contas-6jan.png` e `d07-meu-mes-jan.png`.
- O que eu esperava: a fatura que vence em janeiro cobre as compras de dezembro (é assim que o cartão funciona). "Deve" deveria mostrar R$ 89,90 e pagar só daria baixa.
- Sugestão: a conta de compras ter "dia que fecha" (ou, mais simples, a compra no cartão cair no mês do **vencimento seguinte**).
  No mínimo, se o mês atual tem R$ 0 anotado e o mês anterior tem compras não pagas, a janela "Já paguei" deve sugerir esse valor e dar baixa no mês anterior.

**T-02 — "Pagou como?" fica preso no cartão (alta)** · Tela: Foi com o quê?
- Passos: anotei a blusa no cartão. O gasto seguinte (Lanche R$ 7, pago em dinheiro) já vem com **Cartão de crédito marcado**. Isso continua depois de fechar e abrir o app.
- Resultado: ou o lanche vai pro cartão sem ela perceber, ou aparece **"Em quantas vezes?" para R$ 7,00**, com 12 opções até "12x de R$ 0,58".
  Prints `b15-proximo-gasto-forma.png` e `b19-meu-mes-por-tipo.png` (este mostra a janela das vezes).
- O que eu esperava: na maioria dos gastos dela o padrão é dinheiro ou Pix.
- Sugestão: voltar sempre para "Dinheiro ou Pix" depois de anotar, ou lembrar a forma só dentro da mesma "sessão" (por alguns minutos).

**T-03 — Recuperar a cópia num celular novo duplica Cartão e Jorjão (alta)** · Tela: Meu mês → Mais opções → Recuperar uma cópia
- Passos: abri o app zerado (ele já vem com Cartão e Jorjão) e recuperei a cópia.
- Resultado: "Recuperei 14 gastos. E 2 contas pagas." Mas agora existem **dois** "💳 Cartão de crédito" e **dois** "👕 Jorjão" em Contas e em "Pagou como?".
  Os novos ficam "R$ 0,00 · Sem dia certo". Ela não tem como saber qual é o certo. Print `i02-formas-apos-recuperar.png`.
- Sugestão: na recuperação, juntar a conta da cópia com a que já existe e tem o mesmo nome (e se o celular ainda não tem gasto nenhum, trocar as contas iniciais pelas da cópia).

**T-04 — Conta do mês passado que ficou sem pagar some dos avisos (alta)** · Tela: Anotar (faixa), Contas
- Passos: em janeiro não marquei o Jorjão (R$ 50) nem a Luz (R$ 120). Abri o app em 08/02.
- Resultado: a faixa e o número vermelho só falam de fevereiro. As dívidas de janeiro só aparecem se ela tocar ◀ em Contas ("Venceu há 29 dias").
  Em março, também não aparecem. Print `h01-contas-fev.png`.
- O que eu esperava: conta atrasada de mês anterior aparecer no topo de Contas e na faixa até ser paga.
- Sugestão: `contasPreocupantes` olhar também os meses anteriores (pelo menos desde `criada`), com o texto "Jorjão de janeiro: venceu".

### Gravidade MÉDIA

**T-05 — "Venceu" em vermelho sem nada a pagar** · Contas, faixa, número vermelho
- Todo mês, cartão e Jorjão sem compras mostram "Deve este mês: **R$ 0,00**" e "**Venceu há 3 dias**" em vermelho, com faixa e número vermelho na aba.
  Assim ela aprende a ignorar os avisos (`d04`, `h01`).
- Sugestão: conta de compras com R$ 0 anotado não avisar. Ou mostrar "Nada anotado este mês. Chegou fatura? Toque em Já paguei".

**T-06 — Dezembro contraditório** · Contas
- O cartão mostra "Deve este mês: R$ 89,90" e, embaixo, "**Começa no mês que vem (dia 5)**".
- "Falta mais ou menos R$ 259,90" soma a Luz (R$ 120) que também "começa no mês que vem" (`c04-contas-dez.png`).
- Sugestão: não somar em "Falta" o que só começa no mês seguinte. No cartão, trocar por "Primeiro vencimento: 5 de janeiro".

**T-07 — Pagar a menos esconde o resto da dívida** · Contas
- Devia R$ 50 no Jorjão e paguei R$ 30. A conta fica "✔ Paga" verde e os R$ 20 somem: não aparecem em "Falta" nem em "Quanto ainda devo" (`c09-pagou-a-menos.png`).
- Sugestão: quando o pago for menor que o anotado, perguntar "Pagou só uma parte? Ainda faltam R$ 20,00" e manter o aviso.

**T-08 — "Quanto ainda devo" não conta a parcela deste mês** · Contas
- Em janeiro, sem pagar a parcela de janeiro, aparece "Jorjão R$ 50,00 · Termina em fevereiro". Ela ainda deve R$ 100.
- O subtítulo "Parcelas dos próximos meses" explica, mas quem lê só vê o número.
- Sugestão: incluir as parcelas não pagas do mês atual (e dos atrasados).

**T-09 — Valor absurdo sem conferência** · Anotar
- Quem digita "3450" pensando em R$ 34,50 anota **R$ 3.450,00** sem nenhuma pergunta.
- Para corrigir, a janela "Qual o valor certo?" vem com "3.450" e precisa de 4 toques no ⌫.
- Sugestão: confirmar valores muito acima do normal dela ("R$ 3.450,00 mesmo?") e ter um "Limpar" no teclado.

**T-10 — Comparação com o mês passado engana** · Meu mês
- Em 06/01 o destaque diz "📈 **R$ 309,90 a mais que em dezembro**", mas dezembro inteiro foi R$ 270,40.
- Ele compara só "até o dia 6" (em dezembro, R$ 0,00 até o dia 6) (`d07-meu-mes-jan.png`).
- Sugestão: escrever "a mais que até o dia 6 de dezembro", ou só comparar depois de alguns dias de mês.

**T-11 — Faixa de aviso cortada na parte importante** · Anotar
- "🧾 Conta de Cartão de crédito: v…" e, com letra muito grande, "Conta de Jorjão: ven…" (`d03-anotar-6jan-faixa.png`).
- O "venceu/vence quando" é justamente o que some.
- Sugestão: deixar quebrar em 2 linhas, ou texto curto "💳 Cartão venceu ontem ›".

**T-12 — Letra "Muito grande" em 360x640**
- Em "Foi com o quê?" **nenhum tipo aparece sem rolar**: só o título e "Toque para anotar", cortado pela barra (`f03-tipo.png`).
- A **vírgula** do teclado fica cortada na borda de baixo da tecla, nas duas janelas de valor (`f02-anotar.png`). Ela precisa dela para os centavos.
- Sugestão: em letra muito grande, encolher a linha "Pagou como?" e "Hoje/Ontem/Outro dia". Subir a vírgula ou usar uma vírgula maior.

**T-13 — O aviso preto cobre o valor e o topo por 10 segundos** · Anotar, janelas
- Logo depois de anotar, ao digitar o próximo gasto, o aviso cobre o valor do passo 2 (`b10-outro-dia.png`: "R$ 20,00" escondido).
- Também cobre o "?" e o total, e o título das janelas ("Conta mudada: Jorjão" em cima de "Nova conta do mês").
- Sugestão: o aviso sair ao tocar em qualquer tecla ou trocar de tela, ou ficar em cima da barra de baixo.

**T-14 — Em "Por tipo", tocar no tipo não mostra os gastos** · Meu mês
- Para achar o gasto errado ela toca em "Farmácia R$ 3.450,00". O que aparece é só "quanto ele pesa no mês".
- Para mudar, precisa descobrir a aba "Dia a dia".
- Sugestão: tocar num tipo abrir a lista dos gastos dele (como "Ver compras").

**T-15 — Botão "voltar" do Android (por leitura do código, não testado no aparelho)**
- O app não usa `history.pushState`/`popstate`. No app instalado, com uma janela aberta ("Mudar este gasto", "Em quantas vezes?"), o voltar do Android **fecha o app** em vez de fechar a janela.
- Pessoas mais velhas usam muito esse botão.
- Sugestão: empilhar um estado no histórico ao abrir cada janela e fechar no `popstate`.

### Gravidade BAIXA

- **T-16 — Primeira abertura:** em 360x640 o botão **Começar** fica 400 px abaixo da tela, sem sinal de que dá para rolar (`a04-natal-fim.png`).
  O bloco "Como usar" do cartão de Natal é repetido logo depois pelos 4 passos da ajuda.
- **T-17 — Concordância:** "✔ Jorjão **paga**", "Jorjão **desmarcada**", "Cartão de crédito **paga**".
  Sugestão: "✔ Pagamento do Jorjão anotado" / "Pagamento desmarcado".
- **T-18 — Termos de dívida:** "Deve este mês", "Quanto ainda devo", "Falta mais ou menos", "Pago" e "**acerto**" (na confirmação de desmarcar: "O acerto de R$ 10,00 sai dos gastos").
  "Acerto" é jargão. Sugestão: "os R$ 10,00 a mais saem dos gastos".
- **T-19 — Dia de vencimento só com − / +:** para o dia 25 são 15 toques a partir do 10. O rótulo "(no − antes do 1 fica 'sem dia certo')" confunde.
  Sugestão: grade de dias 1–31 com "Sem dia certo".
- **T-20 — Conta paga pula para o fim da lista:** depois do "Já paguei" o Jorjão vai lá para baixo e ela "perde" a conta que acabou de tocar.
- **T-21 — Título cortado:** "Meus Ga…" quando o total é grande ou a letra é muito grande (o topo fica com nome, "?" e total).
- **T-22 — "Como usar" com letra muito grande:** o desenho quebra ("Foi com o qu", "R$" por cima de "25,90"; `f11-ajuda.png`).
  Em todas as letras, o texto passa por baixo dos botões fixos cortado no meio da linha, sem sinal de que rola.
- **T-23 — Grade de desenhos rola dentro de uma janela que também rola** (Novo tipo, Nova conta; `e05-novo-tipo-igreja.png`).
  O "Salvar" fica fora da tela. Em letra muito grande a última coluna de desenhos corta na direita.
- **T-24 — Números estranhos:**
  - "Farmácia **100%**" com outro tipo no mês (99,65% arredondado);
  - "Média de R$ 144,25 por dia" com gastos só em um dia;
  - "📉 Igual ao mês passado" (seta para baixo com "igual").
- **T-25 — Lista:** pôr "panetone" de novo (já tinha "Panetone") não faz nada e não avisa.
- **T-26 — "Em quantas vezes?":** mostra até 12x para qualquer valor (R$ 5,00 em 12x de R$ 0,41). "À vista" quebra em duas linhas grandes.
- **T-27 — Não testado:** o seletor de data nativo do "Outro dia" (headless; eu preenchi o campo direto, e o botão passou a mostrar "10/12").
  A instalação na tela inicial e a vibração também não foram testadas.

## O que funcionou bem (para não mexer)

- Anotar em dinheiro: 2 toques depois do valor. O aviso diz exatamente o que foi anotado ("R$ 45,00 em Beleza (ontem)", "3x de R$ 50,00").
- **Desfazer** funciona: depois de apagar, o gasto volta e o total volta.
- Mudar e apagar parcela pergunta "Só esta parcela / Todas as que faltam".
- **Limite**: aviso claro aos 83% ("Sobram R$ 50,10") e ao passar. O topo vira "Passou do limite" em vermelho.
- Criar "Igreja" pela tela de anotar já anota o gasto nele. "Tirar" e "Mostrar de novo" o tipo funcionam.
- Procurar acha pela anotação e pelo nome do cartão ou crediário, sem acento.
- Cópia: o download funcionou e o aviso "Cópia guardada nos Downloads" apareceu. O lembrete de cópia aparece depois de ~2 meses, com "Depois".
- Contraste alto ficou bom em todas as telas. Nenhum botão menor que 44 px, nada vazando para o lado e nenhum erro de JS.

## Nota geral: **6 / 10** — "ela conseguiria usar sozinha?"

**Anotar e ver o mês: sim, sozinha** (8–9/10).

**Cartão e Jorjão: ainda não com segurança.** O caminho natural de pagar a fatura em janeiro conta a compra duas vezes (T-01).
A forma de pagamento fica presa no cartão (T-02). Os avisos de "venceu" aparecem quando não há nada a pagar (T-05) e somem quando há dívida antiga (T-04).
Ela vai desconfiar dos números, e isso é o que mais faz uma pessoa largar um app de gastos.

Corrigindo T-01 a T-05, a nota sobe para 8.
