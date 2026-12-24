# Meus Gastos 🎁 (presente pra mãe)

App de controle de gastos feito pra ser fácil, com letras e botões grandes.

- ✏️ **Anotar:** digita o valor, toca no que foi (Roupas, Beleza, Farmácia…) e pronto. Dá pra escolher hoje, ontem ou outro dia.
  O botão **➕ Novo tipo** cria um tipo na hora e já anota nele. Digitou errado? **✕ Limpar** (ao lado do valor) zera de um toque,
  e valor de **R$ 500,00 ou mais** pergunta "Confirma?" antes de anotar. O visor mostra os centavos que faltam em
  cinza ("590" aparece como R$ 590**,00**), para ela ver que são reais e não R$ 5,90. Toque duplo sem querer não anota
  duas vezes nem cai no botão que aparece no lugar (`js/toque.js`). Com a letra grande do Android ou o celular deitado,
  a tela fica mais justa (deitado: duas colunas) e o "Foi com o quê?" continua à vista. Depois de anotar aparece em cima
  "✔ Anotado: R$ X em Roupas" (com **Desfazer**), longe do teclado; ela já pode digitar o próximo.
  Com letra **Muito grande**, os tipos aparecem em lista (desenho e nome na mesma linha).
  - **Pagou como?** Na mesma tela dos tipos tem uma linha com **💵 Dinheiro ou Pix** (já marcado) e um botão para cada
    cartão/crediário. Em dinheiro continua com 2 toques. No cartão ou no Jorjão ela escolhe **Em quantas vezes?**
    (À vista até 12x, com parcela de pelo menos R$ 5,00; abaixo de R$ 10,00 anota à vista sem perguntar): parcelado vira
    uma parcela em cada mês. A cada gasto novo volta para Dinheiro ou Pix.
  - **+ anotação:** um lembrete curto opcional (até 40 letras), ex. "presente da Ana".
  - **Repetir com um toque:** embaixo do botão aparecem até 3 gastos que ela repete (ex. "🍰 Lanche R$ 12,00"); um toque anota.
- 📊 **Meu mês:** total do mês, quanto foi em cada coisa, **comparação com o mês passado**
  (no mês atual, "a mais/a menos que até o dia 6 de dezembro"; e o mês passado inteiro), e a visão **dia a dia**.
  Tocando num tipo aparece a lista dos gastos dele no mês. Tocando num gasto dá pra **mudar ou apagar**
  (numa parcela, pergunta se é só esta ou "esta e as próximas", com quantas e quanto).
  **↩ Devolvi / cancelei** (ao lado do Apagar): no cartão ou no crediário tira as parcelas que ainda não foram pagas e
  mantém as já pagas (pergunta "Já pagou alguma parcela?" quando a conta já venceu e não está marcada); em dinheiro, só apaga.
  **🔎 Procurar** acha gastos de todos os meses pelo tipo, pela anotação ou pelo cartão, com o total.
  Parcela que ainda não chegou só conta no dia dela (no topo, no limite e no Meu mês); o Procurar diz à parte
  "E 2 parcelas que ainda vão vir: R$ X".
- 🎯 **Limite do mês:** ela escolhe um valor; o app avisa quando passar de 80% e quando estourar
  (o total no topo fica amarelo e depois vermelho). Vale a partir do mês em que foi posto.
- 🧾 **Contas:** já vêm **Cartão de crédito** e **Jorjão** (sem dia certo; ela põe o dia pelo lápis ✏️, tocando no dia
  e escolhendo de 1 a 31 ou "Sem dia certo") e ela cadastra outras. A conta que ela acabou de pagar fica no lugar até sair da tela.
  Mostra o que está atrasado ou vence em até 3 dias (com aviso na tela de anotar). Dois tipos de conta:
  - **Conta que chega todo mês** (luz, água…): no **"✔ Já paguei o de <mês>"**, o valor entra nos gastos. Sem valor fixo,
    o "Já paguei" já vem com o que ela pagou da última vez. A janela diz a conta e o mês ("Luz de fevereiro: quanto você pagou?").
  - **Lugar onde compro e pago depois** (cartão, crediário): cada compra vai para a **conta do mês em que
    vai ser paga**: a compra feita até 7 dias antes do vencimento entra na conta desse mês; depois disso, na do
    mês seguinte (sem dia certo: no mês da compra). Ex.: cartão que vence dia 5, as compras de dezembro vão na
    conta de janeiro. Em Meu mês o gasto continua no dia da compra.
    A conta mostra **"Falta pagar: R$ X"**, **Ver compras** e **✔ Já paguei o de <mês>**. Pagar só dá baixa; se pagou mais do que
    estava anotado, só a diferença entra nos gastos (e diminui sozinha se ela anotar depois a compra esquecida).
    Se pagou menos, a conta continua com **"Falta pagar: R$ X"** e "Já pagou R$ Y" até pagar o resto. Pagou o mês e
    comprou de novo: no Jorjão (sem dia certo) a compra nova vai para o mês seguinte; com dia certo, a conta diz
    **"Falta R$ X da compra nova"**. Sem nada anotado: "Nada pra pagar
    este mês" (sem aviso; um botão discreto "Chegou conta? Anotar pagamento"). Assim nada conta duas vezes,
    anotando cada compra ou nenhuma. O que ela pagou além das compras anotadas aparece em Meu mês como
    "Cartão de crédito (não anotado)".
  - **Ficou sem pagar:** conta de mês passado que não foi paga aparece logo depois das contas do mês, com o seu
    botão **"✔ Já paguei o de dezembro"**, e no aviso da tela de anotar ("Cartão de crédito de dezembro: falta pagar R$ X")
    até ser paga. Cartão e crediário: **até ser paga, por mais antiga que seja** (dívida não some sozinha); conta que chega
    todo mês com valor de costume: até 24 meses; sem valor (só lembrete): os 3 meses de antes. Três meses ou mais da mesma
    conta viram um cartão só ("Jorjão: 5 meses sem pagar", com o total) e um botão "Ver os 5 meses".
    Tocar no aviso de uma conta só leva até a linha dela. Conta cadastrada depois não tem botão nos meses em que não existia.
  - **Pagou dois meses juntos** (comum no crediário; só no cartão e no crediário): ela digita o total no "Já paguei" do mês mais novo; o app mostra
    "Isso paga Jorjão de janeiro (R$ 63,30) e Jorjão de fevereiro (R$ 63,30)." e, no "Sim, paguei os dois", grava um
    pagamento em cada mês, do mais antigo para o mais novo. O que ainda passar entra como "não anotado". Na conta que
    chega todo mês não reparte (cada mês tem o seu valor e o seu "Já paguei"): a janela lembra o mês atrasado. O Como usar
    e o guia impresso ensinam assim.
  - **Quanto ainda devo:** embaixo da lista, numa linha ("Quanto ainda devo R$ X ›") que abre num toque: tudo que falta
    pagar no cartão e no crediário (este mês, os próximos e o que ficou para trás) e quando termina ("Atrasada desde
    janeiro" se já passou), mais as contas fixas atrasadas (em vermelho) e o total. Some só quando ela não deve nada.
    O resumo de cima diz "Falta pagar R$ X" ("mais ou menos" só se alguma conta não tem valor) e "6 contas: 5 atrasadas"
    (os mesmos números da faixa da tela de anotar e do número vermelho). No fim da lista: "Das contas de março, já pagou R$ X".
  - **Letra Grande ou Muito grande** (a dela): cada conta fica compacta (sem o quadradinho), e em 360x640 uma conta inteira,
    com o botão, aparece sem rolar. Logo depois de pagar uma conta, a janela da próxima usa a tela toda (o aviso com o
    Desfazer fica atrás e volta quando ela fecha a janela), com o teclado inteiro à vista.
- 🛒 **Lista:** lista de compras com sugestões de um toque; marca o que já comprou e tira tudo de uma vez.
- 🏷️ **Tipos de gasto:** ela pode criar, renomear, trocar o desenho e a cor (Meu mês → Mais opções).
- 💾 **Cópia de segurança:** uma vez por mês aparece em Meu mês um lembrete discreto pra guardar uma cópia.
  No Android o botão diz "Guardar uma cópia (mandar pelo WhatsApp ou salvar)". A cópia leva também a letra e o contraste.
  Ao salvar o primeiro gasto, o app pede ao Chrome pra não apagar os dados sozinho.
- ↩️ O **botão voltar** do celular fecha a janela aberta (ou o "Como usar") e, nas outras abas, volta para Anotar.
- ❓ **Como usar** (botão **?** no topo): 5 telas com desenhos; aparece sozinho uma vez depois da mensagem.
  Em **Mais opções** ela muda o **tamanho da letra** e liga **Mais contraste**.
- Sem login, sem conta, sem anúncio. Tudo fica **só no celular dela** e funciona sem internet.
- Na primeira vez que abrir, aparece a sua mensagem de Natal (com "Para ver como usar, é só tocar no ? lá em cima").

## 1. Personalizar (5 minutos)

Abra o arquivo **`config.js`** e troque:

- `mensagem`: a mensagem de Natal (escreva do seu jeito)
- `assinatura`: como você assina
- `nomeDela`, `nomeDoApp`: se quiser
- `categorias`: os tipos de gasto iniciais. Hoje são 8.
- `contasIniciais`: as contas que já vêm (cartão e Jorjão, do tipo `"compras"`). Se quiser, ponha o dia de vencimento
  do cartão (`dia`). Não mude o `id` (`"cartao"`, `"jorjao"`): é ele que faz a cópia de segurança num celular novo
  juntar com essas contas em vez de duplicar.
- `listaSugestoes`: os botões rápidos da lista de compras.

## 2. Testar no PC

Na pasta do app, rode um destes e abra http://localhost:8080 no Chrome
(aperte F12 e escolha a visão de celular pra ver do tamanho certo):

```
npx serve -l 8080
```
ou
```
python -m http.server 8080
```

Dica: pra ver a mensagem de novo, vá em **Meu mês → Mais opções → Ver a mensagem de novo**.

**Página de teste** (o app numa moldura de celular, com dados de exemplo e um roteiro de 8 passos):

```
node tools/montar-demo.cjs
npx serve dist-demo -l 8081
```

e abra http://localhost:8081. Os dados da demonstração ficam separados (prefixo `demo.`) e não se misturam com os do app.
A pasta `dist-demo/` é gerada e não vai pro Git.

## 3. Publicar (escolha um)

O app precisa de um endereço `https://` pra ser instalado no celular.

**GitHub Pages** (no seu GitHub):
1. Crie um repositório, por exemplo `meus-gastos`, e suba estes arquivos na raiz.
2. No repositório: **Settings → Pages → Branch: main / (root) → Save**.
3. Em 1 ou 2 minutos fica em `https://SEU-USUARIO.github.io/meus-gastos/`.

**Netlify** (sem Git): entre em https://app.netlify.com/drop e arraste a pasta do app.

O endereço fica público, mas ele só tem o app vazio: os gastos dela nunca saem do celular.

## 4. Instalar no Android dela

1. Abra o endereço no **Chrome** do celular dela.
2. Toque nos **três pontinhos ⋮** e em **Instalar app** (ou **Adicionar à tela inicial**).
3. O ícone verde com R$ aparece na tela inicial, como qualquer app.

Pode instalar no seu celular antes pra testar. No celular dela, abra o link só na hora de
instalar, assim ela começa sem gastos de teste.

## Cuidados

- **Não limpar os dados do Chrome** no celular dela, senão os gastos somem.
- Se ela for trocar de celular: **Meu mês → Mais opções → Guardar uma cópia**,
  e no celular novo **Recuperar uma cópia**.
- Se você mudar algum arquivo depois de publicado, aumente o número em
  `sw.js` (ex.: `meus-gastos-v6` → `meus-gastos-v7`) pra o celular pegar a versão nova.
- **Espaço:** o navegador dá ao app uns 5 milhões de letras (dá uns 10 anos anotando 8 gastos por dia).
  Se passar de 80%, aparece em Meu mês uma faixa vermelha "espaço quase cheio": guarde uma cópia e veja
  `docs/ROBUSTEZ.md`. Se o celular ficar sem espaço, o app avisa "Não consegui guardar" e não perde nada.
  Outros sites publicados no mesmo endereço (`seunome.github.io`) dividem esse espaço.
- **Dados estragados** (raro): o app abre assim mesmo e guarda o que não conseguiu usar em
  `meusGastos.estragados` (gastos) e `meusGastos.estragadosOutros` (o resto), para recuperar à mão.
- Pode abrir o app em duas abas: o que uma anota aparece na outra (nada é gravado por cima).
- Quem já usava a versão anterior não perde nada: ao abrir a versão nova, o cartão e o Jorjão viram
  "lugar onde compro e pago depois" e os pagamentos antigos continuam marcados.

## Arquivos

| Arquivo | O que é |
|---|---|
| `config.js` | **o único que você precisa mexer** (mensagem, tipos, contas, sugestões) |
| `index.html`, `estilo.css`, `js/` | o app (`js/contas.js` tem as regras de dinheiro; mapa em `docs/ARQUITETURA.md`) |
| `rosca.js`, `acessibilidade.js`, `aparencia.js`, `ajuda.js`, `voltar.js` | gráfico do mês, janelas acessíveis, letra e contraste, "Como usar", botão voltar |
| `demo/`, `tools/montar-demo.cjs` | página de teste (gera `dist-demo/`) |
| `tools/gerar-dados.cjs`, `tools/medir-desempenho.mjs` | anos de dados de mentira e a medição de velocidade (`docs/ROBUSTEZ.md`) |
| `tests/` | testes automáticos (`node tests/rodar.cjs`) |
| `manifest.webmanifest`, `sw.js` | deixam instalar e funcionar sem internet |
| `icones/` | ícone do app |
| `previa/` | fotos de como ficou (não precisa publicar) |
