# Meus Gastos 🎁 (presente pra mãe)

App de controle de gastos feito pra ser fácil, com letras e botões grandes.

- ✏️ **Anotar:** digita o valor, toca no que foi (Roupas, Beleza, Farmácia…) e pronto. Dá pra escolher hoje, ontem ou outro dia.
  O botão **➕ Novo tipo** cria um tipo na hora e já anota nele.
- 📊 **Meu mês:** total do mês, quanto foi em cada coisa, **comparação com o mês passado**
  (até o mesmo dia e o mês inteiro), e a visão **dia a dia**. Tocando num gasto dá pra **mudar ou apagar**.
- 🎯 **Limite do mês:** ela escolhe um valor; o app avisa quando passar de 80% e quando estourar
  (o total no topo fica amarelo e depois vermelho).
- 🧾 **Contas:** já vêm **Cartão de crédito** (vence dia 10) e **Jorjão** (sem dia certo); ela muda pelo lápis ✏️
  e cadastra outras. Mostra o que está atrasado ou vence em até 3 dias (com aviso na tela de anotar).
  Ao marcar como paga, o valor entra nos gastos com o nome da conta, sem contar duas vezes.
- 🛒 **Lista:** lista de compras com sugestões de um toque; marca o que já comprou e tira tudo de uma vez.
- 🏷️ **Tipos de gasto:** ela pode criar, renomear, trocar o desenho e a cor (Meu mês → Mais opções).
- Sem login, sem conta, sem anúncio. Tudo fica **só no celular dela** e funciona sem internet.
- Na primeira vez que abrir, aparece a sua mensagem de Natal.

## 1. Personalizar (5 minutos)

Abra o arquivo **`config.js`** e troque:

- `mensagem`: a mensagem de Natal (escreva do seu jeito)
- `assinatura`: como você assina
- `nomeDela`, `nomeDoApp`: se quiser
- `categorias`: os tipos de gasto iniciais. Hoje são 9, que cabem na tela sem rolar.
- `contasIniciais`: as contas que já vêm (cartão e Jorjão). Ajuste o dia de vencimento do cartão.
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
- Se ela for trocar de celular: **Meu mês → Mais opções → Guardar uma cópia de tudo**,
  e no celular novo **Recuperar uma cópia**.
- Se você mudar algum arquivo depois de publicado, aumente o número em
  `sw.js` (`meus-gastos-v3` → `meus-gastos-v4`) pra o celular pegar a versão nova.

## Arquivos

| Arquivo | O que é |
|---|---|
| `config.js` | **o único que você precisa mexer** (mensagem, tipos, contas, sugestões) |
| `index.html`, `estilo.css`, `app.js` | o app |
| `manifest.webmanifest`, `sw.js` | deixam instalar e funcionar sem internet |
| `icones/` | ícone do app |
| `previa/` | fotos de como ficou (não precisa publicar) |
