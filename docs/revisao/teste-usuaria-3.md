# Teste exploratório, 3ª rodada — "Meus Gastos" (branch `feat/teste3` = `melhorias-2`) — agente TESTADOR

## O que foi feito (branch `feat/fluxos`)

| Item | Situação | Como |
|---|---|---|
| V-01, V-02, V-04, V-05, V-10 toque duplo | ✅ resolvido | `js/toque.js`: toque no mesmo lugar até 400 ms depois do anterior não vale se o botão mudou ou se o 1º toque trocou de tela, abriu/fechou janela ou anotou. A mesma tecla duas vezes ("55") continua valendo. Testes: `tests/toque.test.cjs` e `tests/e2e-fluxos.mjs` (dois cliques a 80 ms em 360x640) |
| V-03 letra grande do Android | ✅ resolvido | `html.baixo` quando o "Foi com o quê?" não cabe: passo 1 e 2 mais justos, a faixa de contas e o Repetir vão para baixo do botão, o botão gruda no fim. Conferido em 277x492, 302x655, texto 130% (normal e Muito grande): botão à vista e pelo menos uma linha de tipos |
| V-09 paisagem | ✅ resolvido | deitado (`min-aspect-ratio: 1/1` e altura ≤ 600 px): duas colunas (visor e botão / teclado; valor, dia e "Pagou como?" / tipos), barra de abas mais baixa. 640x360 e 851x393 |
| V-06 apagar o Jorjão | ✅ resolvido | a confirmação diz quanto falta ("Jorjão ainda tem R$ X pra pagar (até junho). Apagar mesmo assim?"); cadastrar de novo com o mesmo nome e tipo usa o id antigo e a dívida volta na hora (`C.contaApagadaComNome`, `C.dividaDaConta`) |
| V-07 "590" | ✅ resolvido | o visor mostra os centavos que faltam em cinza (590 → R$ 590**,00**) e a confirmação de valor alto vale a partir de R$ 500 (antes R$ 1.000) |
| V-08 devolução | ✅ resolvido | "↩ Devolvi / cancelei" no Mudar este gasto: saem as parcelas não pagas, ficam as de fatura com pagamento (sem "não anotado") e, se a fatura já venceu sem pagamento marcado, pergunta "Já pagou alguma parcela?". Em dinheiro, só apaga. Nada negativo (`C.devolucao`, `C.devolverCompra`) |
| V-11 voltar desfaz o Ontem | ✅ resolvido | o dia escolhido fica ao voltar para corrigir o valor; anotar volta para Hoje |
| V-12 2º cartão | 🟡 em parte | conta nova "Lugar onde compro e pago depois" ganha 💳 (se ela não escolheu outro desenho). O "Pagou como?" em 2 linhas com 4 contas continua (botões curtos pediriam mudar os nomes que ela escreve) |
| V-13 conta fixa mudou de valor | ✅ resolvido | o mesmo valor diferente dois meses seguidos pergunta "Usar R$ X daqui pra frente?" (`C.valorNovoDaConta`) |
| V-14 dívida de mais de 3 meses | ⏳ não feito | mexe no "Quanto ainda devo" e na regra das esquecidas (dinheiro): fica para uma rodada com teste de cenário |
| V-15 virada do mês com o app aberto | ✅ resolvido | ao voltar ao app ou no próximo toque, Meu mês e Contas que mostravam o mês de hoje passam para o mês novo |
| V-16 "Foi com o quê?" sem valor | ✅ resolvido | o visor balança e aparece "Digite primeiro quanto gastou." |
| V-17 guia impresso | ✅ resolvido | parte 4: Luz e água com "✔ Marcar como paga", cartão e Jorjão com "✔ Já paguei", "Dia que vence: toque no ✏️"; prints e PDF refeitos (2 páginas) |

---

Foco: situações **diferentes** das rodadas 1 e 2. O dinheiro já tinha sido conferido de ponta a ponta na rodada 2 (30 pontos, nenhuma diferença), então quase não repeti contas. Olhei:
- os primeiros minutos de quem nunca viu o app;
- erros de mão e de costume: toque duplo, voltar no meio, girar o celular, letra grande do Android, "590" pensando em R$ 5,90, devolução, compra cancelada;
- viradas de data, um segundo cartão, apagar o Jorjão, 10 anos de dados, instalar como app;
- o guia impresso seguido passo a passo.

Ambiente: Chromium (Playwright + @sparticuz/chromium), isMobile, toque, pt-BR, America/Sao_Paulo, relógio fixado. Telas de 360x640, 393x851, 412x915, tablet 800x1280 e paisagem 851x393 e 640x360. Para a letra grande do Android simulei duas coisas:
- só o texto 30% maior (`html{font-size:26px}`);
- o zoom de página 130%: 360x640 vira 277x492 CSS px, e 393x851 vira 302x655. É assim que o Chrome recente do Android aplica o tamanho de fonte do sistema.

Servidor: `npx http-server -p 10300 -s -c-1`. **Nenhum arquivo do repositório foi alterado** (`git status` limpo).

- Scripts: `/home/user/relatorios/testador3/*.mjs` (`lib.mjs` vem da rodada 2; `base.mjs` tem o estado inicial: cartão dia 5, Jorjão dia 10, Luz R$ 120 dia 15, dois Lanches de R$ 12)
  - `a` primeiros minutos e toque duplo; `b`, `k`, `k2`, `k3` toques duplos; `c` voltar
  - `d` paisagem, tablet e letra grande; `e` viradas; `f` apagar o Jorjão; `g` 2º cartão, Luz, "590" e devolução
  - `h` 10 anos e espaço; `i` instalar; `j` guia; `l` girar com janela aberta; `m` compra cancelada
- Logs: `*.log` na mesma pasta
- 12 prints: `/home/user/relatorios/testador3/prints/` (os outros em `prints-extras/`)

Nenhum erro de JavaScript no console em nenhum roteiro. Nada mais largo que a tela em nenhum tamanho.

---

## Problemas

### Gravidade ALTA

**V-01: Toque duplo em "Foi com o quê?" anota um gasto num tipo que ela não escolheu** · Anotar · 360x640
- Passos: digitar 25,90 e dar um toque duplo (90 ms) em "Foi com o quê? ➜".
- Esperado: ir para o passo 2 e esperar ela escolher o tipo.
- Visto: o 1º toque abre o passo 2. Em 360x640, no mesmo lugar do botão fica o tipo **🍰 Lanche**, então o 2º toque anota "R$ 25,90 em Lanche" e volta para o teclado (print `a02-duplo-foi-com-o-que-360.png`).
  - Ela nem chega a ver o passo 2.
  - O aviso some no próximo toque no teclado.
  - O gasto fica errado sem ela perceber.
  - Em 393, 412 e 800 o lugar fica vazio e nada acontece.
- Sugestão: ignorar toques por uns 400 ms depois de trocar de tela ou abrir janela (uma trava geral no `mostrarTela`/`abrirJanela`). Ou deixar o passo 2 sem tipo no lugar do botão.

**V-02: Toque duplo no "Repetir com um toque" anota duas vezes** · Anotar
- Passos: com "🍰 Lanche R$ 12,00" no Repetir, toque duplo no botão.
- Visto: **2 gastos de R$ 12,00**, e o aviso diz só "✔ Anotado: R$ 12,00 em Lanche" (print `b01-duplo-repetir-393.png`). O topo sobe R$ 24,00. O Desfazer tira só o segundo.
- Sugestão: a mesma trava de V-01, ou ignorar o mesmo atalho repetido em menos de 1 s.

**V-03: Com a letra do Android grande, o botão "Foi com o quê?" fica escondido e o passo 2 não mostra nenhum tipo** · Anotar · 360x640 com 130%
- Zoom de página 130% (277x492), que é o que o Chrome do Android faz com a fonte grande do sistema:
  - o "Foi com o quê? ➜" fica todo **atrás da barra de abas** (456–512 px; a barra começa em 411). Ela digita o valor e não vê como seguir (print `d-zoom130-360-valor.png`);
  - a aba "Meu mês" vira "Meu …";
  - no passo 2, **0 de 9 tipos** aparecem inteiros.
- Só o texto 130% (360x640):
  - o botão fica 4 px atrás da barra;
  - o passo 2 mostra Dia + Pagou como? + título e **nenhum tipo** (print `d-texto130-360-tipo.png`);
  - "Dinheiro ou Pix" sai cortado ("Dinheir").
- Em 393x851 com 130%: 6 de 9 tipos e o botão à vista.
- A regra do CLAUDE.md ("anotar cabe sem rolar de 360x640 para cima") não cobre esse caso, que é comum em gente de 60 anos.
- Sugestão:
  - usar o espaço como faz a letra "Muito grande" do app: tipos em lista, e o "Pagou como?" e o Dia compactos ou atrás de um toque;
  - testar no e2e com 277x492 e 302x655;
  - no guia, recomendar a letra do próprio app em vez da do Android.
- Ressalva: é emulação. Num Android real, vale conferir com Configurações → Tamanho da fonte no máximo.

### Gravidade MÉDIA

**V-04: Toque duplo em tipo, "3x" ou "Sim, anotar" deixa um número fantasma no teclado e some com a confirmação** · Anotar
- Passos: toque duplo em Beleza (393x851), em "3x" na janela de parcelas, ou em "Sim, anotar" do valor alto.
- Visto:
  - o gasto entra uma vez só (certo);
  - mas o 2º toque cai numa tecla e o visor fica "R$ 5" (ou 2, 3, 8);
  - e o aviso "✔ Anotado… Desfazer" some na hora, porque tocar no teclado tira o aviso (print `a03-duplo-tipo-393.png`).
- Risco: ela acha que não anotou e anota de novo (duplicado), ou o próximo valor vira "5" + o que digitar (30 → R$ 530,00, sem a confirmação de valor alto).
- Sugestão: a trava de V-01. Uma tecla tocada menos de ~400 ms depois de voltar ao passo 1 não conta.

**V-05: Toque duplo em "✔ Marcar como paga" abre o pagamento da conta seguinte** · Contas
- Passos: com "Luz de novembro" (Ficou sem pagar) em cima da Luz de dezembro, tocar na linha e dar toque duplo em "✔ Marcar como paga".
- Visto: paga a de novembro (certo). O 2º toque cai na linha de baixo e abre **"Quanto você pagou de Luz?" com R$ 120** para dezembro (print `b02-duplo-ja-paguei-393.png`). Se ela achar que não foi e tocar de novo, paga dezembro também.
- Sugestão: a mesma trava. Ou não abrir janela de pagar até uns 500 ms depois de fechar outra.

**V-06: Apagar o Jorjão some com a dívida dele sem avisar; cadastrar de novo traz tudo de volta só depois de fechar o app** · Contas (lápis → 🗑️ Apagar esta conta)
- Passos: 1 ano de dados (`gerar-dados`), Jorjão com R$ 4.325,52 a pagar até junho de 2027.
- Visto ao apagar:
  - a confirmação diz só "As compras e os pagamentos já anotados continuam nos gastos." (print `f01-apagar-jorjao.png`);
  - depois de apagar, "Quanto ainda devo" cai de R$ 9.148,13 para R$ 4.822,61: as 35 parcelas que faltam (R$ 1.049,74) continuam contando em Meu mês, mas somem de Contas.
- Visto ao cadastrar o Jorjão de novo (chip "Jorjão"):
  - mostra "Nada pra pagar este mês";
  - **depois de fechar e abrir o app**, o mesmo Jorjão vira "Deve: R$ 2.037,84 · Venceu há 14 dias" e volta toda a dívida antiga. A migração `idFixo` trocou o id novo por `jorjao`, e as compras velhas se ligaram nele (print `f02-jorjao-recadastrado-depois-de-abrir.png`).
- Sugestão:
  - na confirmação, dizer quanto ainda falta ("Ainda faltam R$ 4.325,52 em parcelas até junho; elas não vão mais aparecer em Contas");
  - ao recadastrar com o mesmo nome, ou religar já na hora (com aviso), ou nunca religar.

**V-07: "590" pensando em R$ 5,90 anota R$ 590,00 sem perguntar** · Anotar
- Contexto: nos apps de banco e no Pix (Nubank, PicPay), digitar 590 dá R$ 5,90. Aqui dá R$ 590,00. A confirmação só existe a partir de R$ 1.000,00.
- Passos: digitar 590 → Lanche.
- Visto: "✔ Anotado: R$ 590,00 em Lanche", sem pergunta.
- Sugestão:
  - confirmar também valores muito acima do que ela costuma gastar naquele tipo (por exemplo, mais de 5x a maior compra do tipo);
  - ou, no "Como usar" e no guia, um passo "para R$ 5,90 digite 5 , 9 0".

**V-08: Compra cancelada no Jorjão depois de pagar a 1ª parcela vira "Jorjão (não anotado)"** · Meu mês → gasto → Apagar
- Passos: R$ 150 em 3x (parcela 1 em 20/11, já paga em 10/12). Em 24/12 a loja cancela: Meu mês de novembro → Roupas → parcela 1 → Apagar → "Esta e as próximas (3 parcelas, R$ 150,00)".
- Visto: as 3 somem e os R$ 50 já pagos aparecem em dezembro como **"👕 Jorjão (não anotado) R$ 50,00"**. Novembro fica zerado. Nada avisa que a parcela 1 já tinha sido paga.
- Sem conceito de devolução, ela não tem como registrar que a loja devolveu os R$ 50. Devolução parcial (uma peça de R$ 60 numa compra de 3x) obriga a mudar cada parcela com conta de cabeça.
- Sugestão:
  - em "Esta e as próximas", não incluir parcelas de faturas já pagas, ou avisar ("a 1ª já foi paga; a loja devolveu esse dinheiro?");
  - pensar num "Devolvi / a loja cancelou" que apague as parcelas que faltam e trate a já paga.

**V-09: Paisagem: passo 1 sem o botão, passo 2 sem nenhum tipo** · Anotar · 851x393 e 640x360
- No passo 1, o "Foi com o quê?" fica abaixo da barra: precisa rolar.
- No passo 2, Dia + Pagou como? ocupam tudo e há **0 tipos à vista** (print `d-paisagem-tipo.png`).
- As janelas (parcelas, pagar) cabem bem em paisagem e nada se perde ao girar no meio (roteiro `l`).
- O app instalado trava em retrato (`"orientation": "portrait"`), então isso só acontece no Chrome antes de instalar ou se o Android ignorar a trava. Por isso é média e não alta.
- Sugestão: em paisagem, pôr os tipos ao lado do Dia/Pagou como (duas colunas). Ou pedir para "virar o celular" com uma faixa.

### Gravidade BAIXA

- **V-10: Toque duplo no "✔ Entendi" do Como usar** (360x640): o 2º toque cai na aba **Contas**, e ela começa o app na tela de Contas, no primeiro minuto de uso. Sugestão: a trava de V-01.
- **V-11: Voltar no meio desfaz o "Ontem" sem avisar, mas mantém Cartão e anotação.**
  - Passos: passo 2 → Ontem + Cartão + anotação "remédio" → voltar (⬅ ou botão do Android) para corrigir o valor → "Foi com o quê?".
  - Visto: o dia volta para **Hoje** (`reiniciarDia`), enquanto "💳 Cartão" e "📝 remédio" continuam marcados.
  - Sugestão: guardar o dia escolhido enquanto não anotar (igual à forma e à nota).
- **V-12: Com um 2º cartão, o "Pagou como?" ocupa 2 linhas** (360x640): ficam **3 tipos** inteiros à vista (antes 6). A conta nova ganha o desenho 🧾 de conta, não de cartão (print `g01-dois-cartoes-360.png`). Sugestão:
  - botões curtos ("💵 Dinheiro", "💳 Cartão", "👕 Jorjão", "💳 Caixa") numa linha que rola de lado;
  - ou sugerir 💳 quando o tipo for "Lugar onde compro e pago depois".
- **V-13: Conta fixa que mudou de valor:** a Luz de valor fixo R$ 120 veio R$ 135,40. Ela paga 135,40 (certo), mas em janeiro a janela volta a sugerir R$ 120 e nada oferece "usar R$ 135,40 daqui pra frente?". Sugestão: perguntar depois de 2 meses seguidos com o mesmo valor diferente.
- **V-14: Dívida de mais de 3 meses some de tudo.** Cartão (vence dia 31) de novembro sem pagar: em 28/02 ainda aparece em "Ficou sem pagar"; em **01/03 some** da lista, da faixa e de "Quanto ainda devo", sem aviso. É regra de propósito (`contasEsquecidas`), mas a senhora deve os R$ 100. Sugestão: depois de 3 meses, manter uma linha "Contas antigas sem pagar: R$ X" ou perguntar "Já pagou o Cartão de novembro?".
- **V-15: App aberto na virada do ano:**
  - deixado em Meu mês às 23:58 de 31/12, às 00:01 (e ao voltar ao app em 01/01 às 02:00) continua em "**Dezembro de 2026**";
  - enquanto isso, o topo já mostra "Este mês R$ 10,00" (janeiro);
  - o gasto do passo 2 aberto às 23:59 e tocado às 00:01 fica em 31/12 com o aviso "ontem" (aceitável).
  - Sugestão: no `visibilitychange`, se o mês mudou, voltar Meu mês para o mês atual.
- **V-16: "Foi com o quê?" sem valor não diz nada.** Tocar no botão apagado não faz nada (sem tremida, sem "Digite o valor primeiro"). É a primeira coisa que alguém novo tenta. Sugestão: o mesmo balanço do visor (`negar()`).
- **V-17: O guia impresso não bate em dois pontos:**
  - Parte 4 diz "Pagou? Toque em **✔ Já paguei** na conta". Na conta que chega todo mês (Luz) **não existe** esse botão: é tocar na linha, e a janela diz "✔ Marcar como paga". No cartão sem nada anotado o botão é "Chegou conta? Anotar pagamento".
  - O guia mostra "Vence dia 28", mas o cartão e o Jorjão vêm "Sem dia certo", e o guia não explica como pôr o dia (lápis ✏️).
  - O resto bateu, conferido no app (roteiro `j`): as partes 1, 2, 3 (tocar num pedaço da rosca abre os gastos; print `j01`), 5, 6, 7 e 8 ("Faz tempo que você não guarda uma cópia… Guardar uma cópia agora / Depois", aparece no 31º dia).
  - Sugestão: na parte 4, uma linha para conta de luz/água ("toque na conta → confira o valor → ✔ Marcar como paga") e uma nota "o dia do vencimento: toque no ✏️" (ou o filho já deixa configurado).

---

## O que funcionou (não mexer)

- **Instalar:**
  - manifest sem erro;
  - `Page.getInstallabilityErrors` vazio;
  - os 4 ícones (192/512, normal e máscara) e os 4 dos atalhos carregam no tamanho certo;
  - service worker ativo, e com a internet desligada o app abre com os dados;
  - os atalhos `?abrir=anotar` e `?abrir=contas` abrem a tela certa e limpam o endereço.
- **Botão voltar:** fecha a janela de parcelas, depois volta ao valor sem perder o número, e depois sai do app.
- **Girar no meio:** janela de parcelas e de pagar inteiras em paisagem. Ao voltar para retrato, tudo no lugar.
- **Vencimento dia 31 em mês de 30 e em fevereiro:** "Vence hoje" em 30/11 e 28/02, "Venceu dia 30/11" e "Venceu dia 28/02". A fatura da compra de 21/02 cai em fevereiro e a de 22/02 em março (regra dos 7 dias). Certo.
- **Virada do ano anotando:** o gasto das 00:01 é de 2027-01-01, e o topo vira para janeiro na hora.
- **10 anos de dados** (32.681 gastos, 80% do espaço) com a CPU 4x lenta:
  - anotar, Meu mês, Dia a dia e Contas respondem em menos de 0,5 s, além das pausas do roteiro;
  - com 91% aparecem a faixa vermelha em Meu mês e "⚠️ Espaço quase cheio: guarde uma cópia" no aviso.
- **Tablet 800x1280:** coluna central, tudo legível, os 9 tipos à vista (print `d-tablet-contas.png`).
- **Mensagem de Natal em 360x640:** a assinatura aparece acima do Começar. O toque duplo no Começar não pula passos da ajuda.
- **Teclado:** segunda vírgula e terceiro decimal tremem e não entram. O "✕ Limpar" aparece só com valor.

## Não testado

- Android de verdade (fonte do sistema, vibração, o voltar físico, o seletor de data nativo, o pedido de instalação).
- O toque duplo do Android real tem intervalo e deslocamento variáveis: usei 90 ms no mesmo ponto.

## Nota: **7 / 10**: "ela usaria sozinha?" (rodadas anteriores: 6 e 8)

O dinheiro continua certo. A nota cai porque esta rodada mirou o jeito de uma pessoa de 60 anos usar o celular, e isso as rodadas anteriores não testaram:
- **Toque duplo:** anota no tipo errado (V-01), anota duas vezes (V-02), deixa número fantasma e esconde a confirmação (V-04), ou abre o pagamento da conta seguinte (V-05). Uma trava curta de toques depois de cada troca de tela ou janela resolve os quatro.
- **Letra grande do Android:** num celular de 360 px, o botão principal some e o passo 2 fica sem tipos (V-03).

Com a trava de toques e o passo 2 adaptado à fonte do sistema, volta para 8,5–9. V-06 a V-08 (apagar ou recadastrar o Jorjão, "590", cancelamento) são casos menos frequentes, mas podem deixar números confusos.
