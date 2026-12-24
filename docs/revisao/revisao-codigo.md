# Revisão do "Meus Gastos" (branch `integra`)

## Situação (atualizado em 24/12/2026)

| Rodada (branch) | Resolvidos |
|---|---|
| Fatura e pagamentos (`feat/fatura`) | R-01, R-02, R-03, R-04, R-05, R-06, R-07, R-08, R-12, R-15 |
| Usabilidade (`feat/usabilidade`) | R-09, R-19, R-20, R-22, R-23, R-24 |
| Pendências (`feat/pendencias`) | R-10 (Meu mês, topo e limite contam só até hoje), R-11 (Procurar diz à parte as parcelas que vão vir), R-13 (gravar que falha volta ao guardado), R-14 (`Object.create(null)` e `ehIdSimples` no `contaId`), R-16 (cartão com compras não vira conta fixa), R-17 (Carnê, Crediário e Loja **sem valor fixo** viram de compras; com valor fixo continuam fixas, para não perder o aviso de vencimento), R-18 (compras guardam o nome da conta apagada), R-21 (cópia leva `aparencia`). Também: `verCompras` usa `conteudoDoGasto`/`botaoDoGasto`. |

Nada ficou aberto desta lista. Testes da rodada de pendências: `tests/pendencias.test.cjs`.

Revisado em 24/12/2026, como desenvolvedor sênior. Li CLAUDE.md, docs/PLANO.md, LEIA-ME.md, todo o código (`app.js`, `acessibilidade.js`, `aparencia.js`, `ajuda.js`, `rosca.js`, `sw.js`, `manifest.webmanifest`, `index.html`, `estilo.css`, `config.js`, `demo/`) e os 23 commits de `main..integra`.
Não mudei nada no repositório. As provas estão em `/home/user/relatorios/prova.cjs` e `prova2.cjs` (rodam com o harness `tests/lib/app.cjs`).

## 1. Estado dos testes

- `node tests/rodar.cjs`: **20 arquivos, 305 testes, 305 passaram, 0 pendentes** (25 s).
- `node tests/rodar.cjs . e2e --e2e`: **82 de 82 passaram** (Chromium, 29 s). Atenção: o e2e **regrava PNGs versionados** em `tests/prints/` (3 arquivos ficaram modificados). Restaurei com `git checkout -- tests/prints/`.
- Nenhum erro de JS no console.

Os testes passam, mas **não cobrem o ciclo real do cartão** (compra → fatura → pagamento no vencimento). É aí que estão os bugs mais graves (R-01, R-03 e R-06).

## 2. Bugs de lógica (com prova)

### R-01 (alta): pagar o cartão no vencimento conta as compras duas vezes
Hoje a "conta do mês" de um cartão é o mês do calendário da compra (`comprasDaConta`, app.js:1078). O vencimento é o `dia` desse mesmo mês. Isso não bate com uma fatura de verdade.
Prova (`prova.cjs`, caso R-01): cartão que vence dia 5, com R$ 800 de compras em dezembro. Em 05/01 a faixa diz "Conta de Cartão de crédito: vence hoje" e leva para **Contas de janeiro** ("Deve este mês: R$ 30,00"). Ela paga o boleto de R$ 800. O app cria um **acerto de R$ 770**.
Resultado: dezembro R$ 800 + janeiro R$ 800 = **R$ 1.600 contados, para R$ 830 gastos de verdade**.
Caso R-01b: em 24/12, as compras de 20/12 (que caem na fatura de janeiro) aparecem como "**Venceu há 19 dias**" em vermelho, com selo.

### R-02 (média): conta de compras sem nada a pagar aparece atrasada
Jorjão com dia 10, nada anotado, em 24/12: a conta fica vermelha ("Venceu há 14 dias", "Deve este mês: R$ 0,00"), com selo 1 e faixa no Anotar. A causa é `situacaoConta` (app.js:1084-1101), que não olha o valor devido.

### R-03 (média): pagar com acerto e depois anotar a compra esquecida conta duas vezes
Com 300 anotados, ela paga 500: o app cria um acerto de 200. Depois ela anota a compra de 200 (dia 10, no cartão) e **o total de dezembro vira 700, para 500 gastos de verdade**. A causa é o acerto guardado como gasto fixo na hora de pagar (app.js:1280-1287). Ele nunca é recalculado.

### R-04 (média): pagar menos que o devido marca "Paga" e a diferença some
Com 800 devidos, ela paga 300: aparece "✔ Paga hoje R$ 300,00" e "Todas pagas! 🎉". Os R$ 500 restantes não aparecem em lugar nenhum (janeiro mostra "Deve: R$ 0,00"). Isso fica em app.js:1088 e 1277-1301. O total de gastos continua certo, mas ela acha que o cartão está quitado.

### R-05 (média): mudar "todas as parcelas que faltam" altera o valor da compra
R$ 100,11 em 12x ficam 8,37 + 11 × 8,34. Ela troca **só o tipo** da 1ª parcela e escolhe "Todas": todas viram 8,37 e **a compra vira R$ 100,44**.
A causa é que `aplicar` (app.js:739-741) sempre copia `novo.valor` para todas. Com resto maior (ex.: R$ 10,00 em 3x), a diferença também é maior.

### R-06 (alta): recuperar a cópia num celular novo duplica Cartão e Jorjão
`contasIniciais` recebem `novoId()` aleatório em cada instalação (app.js:100-101). A importação só junta contas pelo `id` (app.js:1773-1777).
Prova (caso R-06): celular novo, depois de recuperar a cópia, fica com "Cartão de crédito | Jorjão | Cartão de crédito | Jorjão". Os pagamentos e as compras da cópia ficam presos às contas copiadas, e "Pagou como?" mostra dois cartões. Esse é justamente o caminho que o LEIA-ME manda seguir para trocar de celular.

### R-07 (média): no "Já paguei", digitar acrescenta ao valor sugerido
`pedirValor` começa com o valor anotado (ex.: "65,5"). Para pagar R$ 800, tocar 8, 0, 0 dá **R$ 65,58** (as teclas seguintes são negadas). Ela pode confirmar um valor errado. O problema já estava no relatório de QA e não foi corrigido (app.js:275-280 e 321-336).

### R-08 (média): "Pagou como?" fica lembrado e o próximo gasto em dinheiro cai no cartão
`ajustes.ultimaForma` (app.js:482 e 587): depois de uma compra no cartão, a seguinte (em dinheiro) também é anotada no cartão. Só o aviso mostra isso. O "Deve este mês" fica errado e o valor sugerido no "Já paguei" sai inflado.

### R-09 (média): compra do cartão anotada como "Dinheiro ou Pix" e depois paga conta duas vezes
Esse é o caminho padrão (Dinheiro já vem marcado), e nada no app avisa. O "Como usar" (ajuda.js:101-105), a lista de boas-vindas (index.html:173-179) e a mensagem não ensinam "Pagou como?" nem as parcelas. Sem isso, a promessa "nada conta duas vezes" depende de ela descobrir a função sozinha.

### Menores (baixa)
- **R-10:** uma parcela com data mais adiante no mês atual (ex.: 28/12, vista em 10/12) já entra no topo, no limite e na comparação "até o dia 10". Também aparece no topo do "Dia a dia" como um dia que ainda não chegou (`totalDoMes`, app.js:201-207, e desenharMes 834-841). Prova em `prova2.cjs`: topo R$ 250, "R$ 200,00 a mais".
- **R-11:** o total da busca soma as parcelas futuras sem dizer (app.js:987-988). Uma compra de 100 em 4x aparece como "4 gastos · Total R$ 100,00" já em dezembro.
- **R-12:** importar uma cópia com um acerto cujo pagamento já existe com outro id: o pagamento é ignorado, mas o acerto entra, e o total dobra (app.js:1755 e 1782). Prova: o total foi de R$ 200 para R$ 400.
- **R-13:** quando não dá para guardar (memória cheia), o aviso aparece, mas o gasto continua na memória e conta nos totais até fechar o app (app.js:45-53 e 585-586).
- **R-14:** `nomesDeContasPagas = {}` (app.js:172) recebe chaves vindas do arquivo (`contaId: "__proto__"` é aceito em app.js:1752). Melhor usar `Object.create(null)`. Hoje não tem efeito grave.
- **R-15:** uma conta importada aceita qualquer `id` (ehTexto, app.js:1774), mas a `forma` exige `ehIdSimples` (app.js:1761). Compras dessa conta perdem a forma.
- **R-16:** trocar uma conta de "compras" para "fixa" (app.js:1405) deixa as compras com `forma` órfãs. Pagar depois como fixa cria o gasto cheio, e conta duas vezes. O app deveria avisar ou bloquear quando há compras.
- **R-17:** a migração (app.js:93-96) só reconhece "cartão/jorjão" ou os desenhos 💳 e 👕. Um "Carnê" antigo continua "fixa", embora o config sugira Carnê como compras.
- **R-18:** apagar uma conta de compras sem acerto: depois de reabrir o app, as compras perdem o nome do cartão (`nomesDeContasPagas` só é montado a partir de gastos com `nomeConta`).

### O que conferi e está certo
- Divisão em centavos: o resto vai para a 1ª parcela e a soma fecha.
- Datas das parcelas: 31/01 em 3x dá 31/01, 28/02, 31/03; 31/01/2028 em 2x dá 29/02; 30/11 em 4x atravessa o ano certo.
- "Apagar todas as que faltam".
- Datas sempre em hora local (`dataLocal`, `ehData` local, `campoData.max`). Não achei nenhum uso de UTC para datas de gasto.
- Migração de gasto antigo `conta:<id>` com `contaId/mesConta`: continua "Paga".
- Import v1 (array) e v2: QA testou, e revi.
- O topo, o limite e a comparação incluem os acertos, de forma consistente (o acerto é um gasto com a data do pagamento).
- A busca não tem acento nem diferença de maiúscula e procura em todos os meses.
- `.aviso` (z-index 35) aparece por cima das janelas (30) e abaixo do "Como usar" (38) e do presente (40), como pretendido.

## 3. Regra de fatura proposta (resolve R-01 e R-02 e melhora R-03)

1. **A fatura é o mês do vencimento.** Para conta de compras com `dia > 0`, seja V o vencimento do mês da compra (`min(dia, diasNoMes)`):
   - se a compra foi **até 7 dias antes de V**, ela entra na fatura do mês de V;
   - se foi depois disso, entra na do **mês seguinte**.

   Exemplos: dia 10 e compra em 02/12 dá dezembro; dia 5 e compra em 20/12 dá janeiro; dia 10 e compra em 25/11 dá dezembro. Com `dia = 0`, continua o mês da compra, como hoje.
2. **Gravar `fatura: "AAAA-MM"` em cada compra** na hora de anotar. A parcela k vai para a fatura + k meses. Recalcular quando ela muda a data ou a forma. Gastos sem `fatura` continuam usando `data.slice(0,7)` (compatível, sem migração destrutiva).
3. `comprasDaConta`, `devidoNoMes`, `quantoAindaDevo` e `pagarCompras` passam a usar `g.fatura || g.data.slice(0,7)`. O **Meu mês continua pela data da compra**, então o total de gastos não muda.
4. **Conta de compras com devido 0 e sem pagamento** nunca fica "atrasada": mostra "Nada anotado nesta fatura" em cinza. "Vence em N dias" continua avisando, porque ela pode não anotar as compras. `contasPreocupantes` ignora a "atrasada" com devido 0.
5. Texto da conta: em vez de "Deve este mês", mostrar "**Fatura de janeiro · vence 05/01: R$ X**".
6. Para R-03: anotar ou mudar uma compra numa fatura já paga **desconta do acerto daquela fatura** (e apaga o acerto se chegar a 0), com um aviso como "Essa compra já estava no pagamento de dezembro". Alternativa mais simples: calcular o acerto na hora (pagamento − devido, se positivo) em vez de guardá-lo como gasto. Mas isso muda o formato e precisa de migração.
7. Para R-04: se ela pagou menos que o devido, marcar como **"Paga em parte · faltaram R$ X"** (amarelo), sem levar o resto sozinho para o mês seguinte.

## 4. Qualidade do código

- **`app.js` tem 1.825 linhas numa IIFE só.** As funções mais longas:
  - o handler de importação (app.js:1733-1800, cerca de 65 linhas);
  - `desenharContas` (app.js:1149-1237, cerca de 90 linhas);
  - `editarGasto` (app.js:685-766, cerca de 80 linhas);
  - `desenharMes` (app.js:796-867).

  Sugestão: separar `dados.js` (modelo, migração, cálculos de conta e fatura, puros e testáveis sem DOM) da interface.
- **Duplicação:**
  - O item de gasto (emoji, valor, nome, anotação) é montado 3 vezes: `desenharPorDia`, `abrirProcura` e `verCompras`.
  - `montarFormas` e `linhaDeFormas` fazem quase a mesma coisa.
  - O texto "✔ Anotado!" é montado em `anotar` e em `anotarRepetido`.
  - Funções repetidas em arquivos diferentes: `formatarReais` (app.js) e `reais` (rosca.js); `el()` em app.js e em ajuda.js.
- **Conflitos entre as frentes no CSS:**
  - O fim de `estilo.css` (linhas 865-963) é a folha da frente de dados colada depois da organização da frente visual. Usa px fixos (8px, 10px, 14px) em vez dos tokens `--e*` e `--raio*`, `var(--sombra)` (alias antigo), e azul fora da paleta (`.forma.ativo` #1565C0, `.contas-devo` #E3EEFB).
  - Regras sobrescritas: `.aviso { z-index: 35 }` (linha 961) desfaz o `z-index: 20` da linha 580, e `.parcela-opcao small` aparece em 883 e em 963.
  - **"Mais contraste" não cobre nada da frente de dados** (linhas 713-754): `.forma`, `.repetir-botao`, `.botao-nota` (borda tracejada #CDBFB1), `.conta-paguei` e `.conta-ver`, `.contas-devo`, `.compra-item`, `.parcela-opcao`, `.faixa-copia` e `.botao-procurar` ficam iguais.
- **`abrirJanela` e `avisar`:** a integração ficou boa. `app.js` chama `MGAcess.janela`, tocar fora não fecha, Esc fecha a janela de cima, e o Desfazer dura 10 s e espera o dedo sair.
- **"Como usar" × interface:** a tela "Contas e 'Já paguei'" bate ("toque na conta e confirme quanto pagou", ✔ verde). O desenho mostra "Paga ✔ R$ 350,00", enquanto o app mostra "✔ Paga hoje" (cosmético). **Falta** "Pagou como?" e as parcelas (R-09).
- **Demo desatualizada:** `demo/pagina-de-teste.html` abre `demo/app/index.html`, que não está no repositório, e `demo.js` expõe `MG_LS`, que o `app.js` não usa. A demo depende de um passo de cópia não documentado. O roteiro "toque no Jorjão… veja ele entrar nos gastos" ficou errado: agora o Jorjão é de compras e só a diferença entra.
- **Service worker** (`sw.js`): a lista não tem `icones/atalho-anotar-192.png` e `atalho-contas-192.png`, que estão no manifest (o cache em tempo de uso salva, mas o offline do primeiro uso fica incompleto). A versão é v4, coerente. Ele busca na rede primeiro **sem tempo limite**: com 3G ruim, o app pode demorar a abrir. Sugestão: cache primeiro e atualizar em segundo plano, ou limite de cerca de 3 s.
- **Manifest:** ok (ícones maskable, atalhos com 96 e 192, `id`, `scope`, `lang`).
- **Documentos:**
  - O CLAUDE.md diz "Testes: `node tests/funcional.test.cjs .`" e deveria indicar `node tests/rodar.cjs`.
  - O `tests/RELATORIO-QA.md` ainda mostra o estado de antes das correções (14 pendentes).
  - A cópia de segurança não leva `meusGastos.aparencia` (letra, contraste, ajuda vista).
- **Sobras do relatório de QA ainda abertas:**
  - o campo de data fica visível depois do primeiro uso sem `showPicker` (app.js:410);
  - todos os botões de cor têm `aria-label="Cor"` (app.js:1559);
  - "Feliz Natal" aparece em qualquer época;
  - a comparação "Por tipo" usa o mês inteiro, e a manchete usa "até o dia".

## 5. Segurança e privacidade

- **Nada sai do aparelho:** não há `fetch` para fora, nem analytics, nem fontes externas. O service worker só intercepta GET da mesma origem. Compartilhar a cópia (`navigator.share`) é ação dela.
- **`innerHTML`:** só é usado como `= ""` para limpar. Todo dado entra por `textContent` e `setAttribute`. As cores vão por `style.setProperty` e `style.background`; a rosca valida com regex, e a importação de categorias também. Não há caminho de HTML injetado.
- **Importação maliciosa:** a validação é boa (datas reais, ids simples para tipo e forma, `Object.create(null)` em `tem`, ids duplicados no arquivo ignorados, nota cortada em 40). Faltam:
  - limite de valor máximo e de tamanho do arquivo (um arquivo enorme trava a aba);
  - o caso `__proto__` em `nomesDeContasPagas` (R-14);
  - o id de conta livre (R-15).

## 6. Análise do trabalho da equipe

**QA:**
- Fez bem:
  - harness muito bom (relógio controlado, fuso de SP, `recarregar()`, `pendente` que avisa quando um bug foi corrigido);
  - e2e em dois tamanhos reais;
  - 13 bugs reais encontrados, com causa e linha.
- Faltou:
  - testes de cenário de dinheiro, como "o total do mês = o que saiu do bolso" depois de um ciclo inteiro do cartão;
  - restaurar em outro celular *com* as contas padrão (R-06);
  - editar parcelas mudando só o tipo;
  - pagar menos que o devido;
  - "Mais contraste" e letra grande nas telas novas.

  O e2e suja a árvore (regrava prints versionados) e o relatório não foi atualizado depois das correções.

**Dados:**
- Fez bem:
  - o modelo "forma + pagamentos + acerto" é bem pensado e compatível com os dados antigos;
  - a migração não destrói nada;
  - a importação v3 é bem validada;
  - corrigiu QA-03..13 com teste para cada um.
- Faltou:
  - o modelo ignora o ciclo da fatura (R-01, o problema mais grave do app);
  - o acerto é estático (R-03);
  - editar "todas" mexe no valor (R-05);
  - o CSS foi anexado no fim, fora do sistema visual;
  - o `app.js` cresceu sem separar a lógica pura.

**Visual:**
- Fez bem:
  - módulos pequenos com API clara (`MGRosca`, `MGAcess`, `MGAparencia`, `MGAjuda`), tokens, foco visível e diálogos acessíveis;
  - corrigiu QA-01 e QA-02 (só o `main` rola);
  - prints nos tamanhos e nas letras.
- Faltou:
  - "Como usar" e "Mais contraste" foram feitos sem as telas da frente de dados (R-09 e o contraste).

**Onde se atrapalharam:** as duas frentes mexeram em `estilo.css` e nas janelas e avisos do `app.js` ao mesmo tempo. A junção foi feita no fim (um único merge, 32 linhas de `app.js` e 1.132 de CSS). O resultado funciona (os testes passam), mas o CSS ficou com duas camadas, e o conteúdo da ajuda não conhece as funções novas.

**Recomendações de processo:**
1. Começar cada frente com os **invariantes de dinheiro** escritos (ex.: "cada real que saiu do bolso entra uma vez no mês da compra"; "pagar a fatura nunca cria gasto do que já foi anotado") e um teste de cenário de um mês inteiro do cartão.
2. **Integrar cedo e com frequência** (juntar em `integra` a cada função, não no fim) e ter um "dono" do `estilo.css` (visual) que revisa o CSS das outras frentes.
3. Checklist de PR para cada tela nova: letra Muito grande, Mais contraste, 360×640, texto no "Como usar" e no LEIA-ME.
4. Separar a lógica pura em `dados.js` e testá-la sem DOM (mais rápido e com mais casos).
5. O e2e deve gravar prints numa pasta fora do git (ex.: `tests/prints-saida/` no `.gitignore`) e só atualizar os versionados quando for pedido. O QA atualiza o relatório depois de cada rodada de correções.
6. PRs menores, um por função, como o Showzik pediu (branch, PR, ele aprova).

## 7. Lista de problemas

| Nº | Gravidade | Arquivo:linha | Como reproduzir | Correção sugerida |
|---|---|---|---|---|
| R-01 | **alta** | app.js:1078-1101, 1275-1301 | Cartão dia 5, R$ 800 em dez.; em 05/01 pagar R$ 800 em "Contas de janeiro" → acerto de 770, total 1.600 | Regra de fatura da seção 3 (campo `fatura`, compra a partir de 7 dias antes do vencimento vai para o mês seguinte) |
| R-02 | média | app.js:1084-1112 | Jorjão dia 10 sem compras, 24/12 → vermelho, selo, faixa | Compras com devido 0 sem pagamento: "Nada anotado", nunca "atrasada" |
| R-03 | média | app.js:1280-1287 | 300 anotados, pagar 500, depois anotar a compra de 200 → total 700 | Descontar do acerto ao anotar ou mudar compra de fatura paga, ou calcular o acerto na hora |
| R-04 | média | app.js:1088, 1277-1301 | 800 devidos, pagar 300 → "Todas pagas! 🎉" | Estado "Paga em parte · faltaram R$ X" |
| R-05 | média | app.js:739-741 | 100,11 em 12x, mudar só o tipo, "Todas" → 100,44 | Só copiar o valor se `novo.valor !== g.valor`; senão manter cada `x.valor` |
| R-06 | **alta** | app.js:100-101, 1773-1777 | Celular novo + recuperar cópia → Cartão e Jorjão duplicados | Juntar contas por nome sem acento + tipo e remapear `forma`/`contaId`/`pagamentos` para o id local; ids fixos (`cartao`, `jorjao`) nas contas iniciais |
| R-07 | média | app.js:275-280, 321-336 | "Já paguei" sugere 65,5; tocar 800 → R$ 65,58 | A primeira tecla substitui o valor sugerido (ou deixá-lo selecionado ou riscado) |
| R-08 | média | app.js:482, 587 | Anotar no cartão e depois um gasto em dinheiro → vai para o cartão | Voltar para "Dinheiro ou Pix" depois de cada anotação (ou depois de algumas horas) |
| R-09 | média | ajuda.js:101-105; index.html:173-179 | Compra do cartão anotada em Dinheiro + "Já paguei" → conta duas vezes; nada ensina "Pagou como?" | Tela "Comprou no cartão?" no Como usar; aviso no "Já paguei" ("só entram as compras marcadas no cartão") |
| R-10 | baixa | app.js:201-207, 834-841, 919 | Parcela com data 28/12 vista em 10/12 conta no topo e na comparação | Contar só até hoje no mês atual, ou datar a parcela pelo vencimento da fatura |
| R-11 | baixa | app.js:987-988 | Buscar "roupas" com 100 em 4x → total 100 já em dezembro | Separar "já pago / parcelas futuras" no resumo |
| R-12 | baixa | app.js:1755, 1782 | Importar acerto cujo pagamento já existe com outro id → total dobra | Só importar o acerto se o seu `pagamentoId` também entrar |
| R-13 | baixa | app.js:45-53, 585-586 | Armazenamento cheio → o gasto fica na memória e nos totais | Desfazer a mudança na memória quando `gravar` falhar |
| R-14 | baixa | app.js:172, 1752 | Cópia com `contaId: "__proto__"` | `Object.create(null)` e `ehIdSimples` no `contaId` |
| R-15 | baixa | app.js:1761, 1774 | Conta importada com id fora do padrão perde as compras | Usar `ehIdSimples` também no id da conta |
| R-16 | baixa | app.js:1405 | Trocar conta de compras com compras para "fixa" e pagar → conta duas vezes | Avisar ou bloquear a troca de tipo com compras anotadas |
| R-17 | baixa | app.js:93-96 | Conta antiga "Carnê" fica "fixa" | Incluir carnê, crediário e loja no reconhecimento por nome |
| R-18 | baixa | app.js:186-191, 1412 | Apagar cartão sem acerto e reabrir → compras sem o nome | Guardar `nomeForma` na compra ou manter a conta como oculta |
| R-19 | baixa | estilo.css:580/961, 883/963, 713-754, 865-963 | z-index e regras repetidas; Mais contraste não muda os botões novos | Mover o bloco de dados para as seções certas com tokens; regras de contraste para as classes novas |
| R-20 | baixa | sw.js:4-21, 34-46 | Offline no primeiro uso sem os ícones 192 dos atalhos; abertura lenta com rede ruim | Pôr os 2 PNGs na lista; cache primeiro ou limite de tempo |
| R-21 | baixa | app.js:1702-1706; aparencia.js:6 | A cópia não leva letra e contraste | Incluir `aparencia` na cópia v3 |
| R-22 | baixa | app.js:410, 1559 | Campo de data fica à mostra; cores sem nome | Esconder o campo no `change`/`blur`; aria-label com o nome da cor |
| R-23 | baixa | demo/pagina-de-teste.html:40, 57; demo/demo.js:12 | A demo aponta para `demo/app/`, que não existe, e tem roteiro antigo | Documentar ou gerar a cópia; atualizar o roteiro do Jorjão |
| R-24 | baixa | CLAUDE.md:17; tests/RELATORIO-QA.md; tests/e2e-celular.mjs:19 | Comando de teste antigo; relatório desatualizado; e2e suja o git | Apontar para `rodar.cjs`; atualizar o relatório; prints em pasta ignorada |
