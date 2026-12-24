# Robustez e desempenho depois de anos de uso

O app tem que continuar rápido e seguro num Android barato depois de anos anotando. Aqui estão as medições,
o que mudou, as decisões sobre o espaço e como repetir tudo.

## Como medir

- `tools/gerar-dados.cjs`: gera dados realistas (sorteio fixo, sempre iguais) no formato que o app grava:
  6 a 10 gastos por dia nos tipos do `config.js`, compras no cartão (dia 5) e no Jorjão (dia 10), parceladas em
  2 a 6 vezes, Luz, Água e Internet pagas todo mês, pagamentos do cartão às vezes em duas partes e às vezes a mais
  (com o acerto), lista de compras e limite. **5 anos = 16.314 gastos e 134 pagamentos de cartão e Jorjão.**
- `node tools/medir-desempenho.mjs [anos=5] [lentidão=6] [porta]`: abre o app no Chromium (393x851, toque, pt-BR,
  fuso de São Paulo) com a **CPU 6x mais lenta** (`Emulation.setCPUThrottlingRate`), relógio em 24/12/2026, e mede a
  mediana de 5 vezes: abrir (até o `load`), e o trabalho de cada toque com o cálculo de estilo e posição que ele causa.
  No fim mede o espaço usado e o limite do navegador (enche uma chave até dar `QuotaExceededError`).
- `tests/e2e-robustez.mjs` (roda com `--e2e`) repete a medição com limites folgados (abrir < 1,5 s, ação < 600 ms)
  só para pegar uma piora grande.

## Números (ms, 5 anos de dados, CPU 6x mais lenta)

"Antes" é o app do commit `3ae463c` medido com o mesmo gerador e o mesmo medidor (média de 2 rodadas).

| Ação | Antes | Depois | Meta |
|---|---:|---:|---:|
| Abrir o app | 316 | 273 | < 1000 |
| Anotar um gasto (tocar no tipo) | 250 | 212 | < 300 |
| Abrir Meu mês | 82 | 39 | < 300 |
| Dia a dia | 150 | 52 | < 300 |
| Contas | 200 | 25 | < 300 |
| Procurar ("farmacia", 2 mil achados) | 95 | 60 | < 300 |
| Guardar a cópia | 157 | 159 | < 300 |
| Recuperar a mesma cópia (nada novo) | 590 | 243 | < 300 |

Com **10 anos** (32.681 gastos): abrir 359, anotar 427, Meu mês 50, Dia a dia 56, Contas 35, Procurar 89,
guardar cópia 291, recuperar 385. Aí o que pesa é gravar a lista inteira (ver "O que ficou" abaixo).

Onde ia o tempo antes (perfil do Chromium): em Contas, `comprasDaConta`/`pagamentoAntigo`/`situacaoConta` passavam
pela lista toda várias vezes por conta e por mês ("Quanto ainda devo" sozinho: 109 ms); no Dia a dia, o
`toLocaleDateString` criava um formatador a cada dia e o mês inteiro (uns 200 gastos) era desenhado de uma vez;
no Procurar, tirar os acentos de 16 mil textos a cada letra; ao anotar, gravar a lista (`JSON.stringify` + `setItem`
de 4 MB) é ~70% do tempo.

## O que mudou

1. **Índice nas consultas de contas** (`js/contas.js`): `comIndice(dados, fn)` monta uma vez um índice (compras por
   conta+fatura, pagamentos por conta+mês, pagamento antigo, faturas de cada conta) e as consultas de dentro usam ele.
   O índice só existe durante a chamada e sai no fim (mesmo com erro): as funções continuam puras e o resultado é o
   mesmo com ou sem índice (teste compara os dois em todos os meses e contas). `situacaoConta`, `contasEsquecidas`,
   `contasPreocupantes`, `quantoAindaDevo` e `resumoDoMes` já usam sozinhas; `atualizarTudo` e `desenharContas`
   envolvem o desenho inteiro.
2. **Dia a dia por partes**: primeiro os dias mais novos até ter uns 40 gastos, e o botão "Mostrar mais dias (faltam N
   dias)" desenha os próximos. **Procurar** mostra 50 de cada vez com "Mostrar mais" (antes parava nos 50).
3. `descreverDia` cria o formatador de data uma vez e lembra cada dia; o Procurar lembra o texto sem acento de cada
   combinação tipo + anotação + conta.
4. **Recuperar uma cópia** sem gasto novo não regrava a lista de gastos (4 MB). Abrir o app não grava nada quando os
   dados já estão certos (teste conta as gravações: abrir = 0, anotar = 1 da lista).

## Espaço

- Limite medido no Chromium: **5.242.880 caracteres por site** (chave + valor; o Chrome conta 2 bytes por
  caractere, ~10 MB). Firefox e Safari dão ~5 MB. O app usa `LIMITE_ESPACO = 5 * 1024 * 1024` caracteres.
- 5 anos = **3,96 MB em UTF-16 (2,08 milhões de caracteres) = 40% do limite**; quase tudo em `meusGastos.v1`
  (~120 caracteres por gasto). 10 anos = 80%.
- **Decisão: não mudar o formato.** 5 anos ficam abaixo de 60%, então um formato mais compacto (com migração e a
  cópia aceitando os dois) não vale o risco agora. Em vez disso:
  - `A.espacoUsado()` sabe quanto está usado (tamanho de cada chave lido ao abrir e atualizado a cada gravação, mais o
    que outros apps do mesmo endereço usam: no GitHub Pages, `seunome.github.io` é um site só).
  - A partir de **80%**, Meu mês mostra uma faixa vermelha fixa (sem "Depois"): "O espaço do app neste celular está
    quase cheio (N%). Guarde uma cópia agora e mostre este aviso a quem te deu o app." A partir de 90%, o aviso de
    "Anotado" ganha a linha "Espaço quase cheio: guarde uma cópia".
  - Celular cheio de verdade (`QuotaExceededError`): o aviso de erro fica (o "Anotado" não esconde), o gasto não
    guardado sai da memória e dos totais, o que estava guardado continua igual, e acima de 95% a mensagem diz que o
    espaço do app acabou. Testado de ponta a ponta no jsdom (limite real de 5 milhões) e no Chromium (enche o site
    até o limite): nada some em silêncio e, liberado o espaço, volta a anotar.
- Se um dia chegar perto: o próximo passo seria "guardar e tirar anos antigos" (depois de uma cópia) ou o formato
  compacto, sempre com migração e testes.

## Dados estragados

Nenhuma chave `meusGastos.*` estragada derruba o app (teste: 10 chaves x 15 valores ruins, cada um abre, passa por
todas as abas e anota, sem "NaN"/"undefined" na tela). O que não dá para usar vai para fora **antes** de qualquer
gravação por cima:
- gastos inválidos: `meusGastos.estragados` (como antes);
- texto que não é JSON (ou não é lista) em qualquer chave, e itens ruins de contas, pagamentos, tipos e lista:
  `meusGastos.estragadosOutros` (`[{ chave, em, valor }]`, sem repetir);
- se nem isso couber, a chave fica protegida: o app abre, mas não grava por cima dela (avisa "Não consegui guardar");
- campos estragados viram o padrão: conta sem desenho/valor/dia, tipo sem desenho, item da lista sem id; limite que
  não é número sai (antes aparecia "R$ NaN").

## Duas janelas (abas) do app

Quando outra aba grava, o navegador manda o evento `storage`. Esta aba lê de novo só a chave que mudou, na hora
(`lerDeNovo`, antes de qualquer toque aqui), e redesenha logo depois (uma vez para várias chaves). Janelas (modais)
abertas fecham, porque mexiam nos dados de antes, com o aviso "Os dados mudaram no app aberto em outra janela. Já
atualizei aqui." Tudo apagado na outra aba: lê tudo de novo. Evento de chave de outro app: ignora. Testado no jsdom e
no Chromium com duas abas: o que uma anota não some quando a outra anota depois.

## Relógio e fuso

- Relógio adiantado e depois acertado: nada se perde; o gasto "do futuro" fica no Procurar como "ainda vai vir" e
  conta quando o dia chega (é a mesma regra das parcelas, R-10). Ids continuam diferentes mesmo com o relógio voltando.
- Relógio muito adiantado (2031): abre sem erro, lembra da cópia.
- Fuso: em São Paulo, UTC, Tóquio, Kiritimati (+14), Pago Pago (−11), Nova York, Lisboa e Lord Howe (horário de verão
  de 30 min), o gasto das 23h50 é do dia de hoje, o da 0h10 de 1º de janeiro é do ano novo, e contas de dias, fatura e
  "mesma data no mês seguinte" não mudam com o horário de verão (teste em processos com `TZ` diferente).

## U-09 e U-14

- **U-09 resolvido em todo o app**: na tela, o espaço depois de "R$" vira um que não quebra (U+00A0). Feito na hora
  de mostrar: `el()` aplica `U.juntarReais`, e os pontos que escrevem um valor direto usam `U.reaisJuntos`; o gráfico
  (`rosca.js`) e os valores iniciais do `index.html` também. O `formatarReais` e as regras de dinheiro continuam
  devolvendo "R$ 12,50", e os testes do jsdom leem o texto com o espaço comum (`tests/lib/app.cjs`), então nenhum dos
  ~120 testes precisou ser reescrito; um teste novo percorre as telas e janelas lendo o texto de verdade
  (`textoCru`). A anotação que ela escreveu fica guardada como ela escreveu.
- **U-14** continua como estava ("Quanto você gastou?" escondido em 360x640 com letra Muito grande quando há faixa de
  conta, de propósito, para o "Foi com o quê?" caber). Não achei solução simples que não tire outra coisa da tela.

## O que ficou

- Gravar a lista inteira a cada mudança custa ~150 ms com 5 anos e ~300 ms com 10 anos (CPU 6x lenta). Separar a
  lista por ano exigiria saber exatamente quais gastos mudaram em cada gravação (há muitas mudanças feitas direto
  nos objetos), com risco de perder dado; não vale com 5 anos dentro da meta.
- A faixa de espaço pede uma cópia, mas o app ainda não tem como liberar espaço sozinho (ver "Espaço").
