# Meus Gastos — auditoria de acessibilidade (WCAG 2.2 AA)

Data: 24/12/2026 · Código auditado: `/home/user/wt-t3` (só leitura, nada mudado no repositório).
Ferramentas: Chromium (Playwright + @sparticuz/chromium), celular 393x851, um contexto por browser, dados do `demo/demo.js`.
Material: `/home/user/relatorios/a11y/` (scripts `auditar.mjs`, `dinamico.mjs`, `reflow.mjs`, `reflow150.mjs`;
árvores de acessibilidade `ax-<letra>-<tela>.txt`; números em `resultado.json`, `dinamico.json`, `reflow*.json`; 199 prints em `prints/`).

## O que já foi resolvido (branch `feat/a11y`, 24/12/2026)

Conferido com `tests/acessibilidade.test.cjs` (19 testes, jsdom), o e2e no Chromium e os scripts da auditoria copiados em
`tools/a11y-*.mjs` (`npx http-server . -p 10650 -s -c-1 &` e `node tools/a11y-auditar.mjs`; resultados em `/tmp/a11y-auditoria`).
Quase tudo do leitor de tela fica em `acessibilidade.js` (um MutationObserver que só põe atributos: nada do comportamento muda).

| Item | Situação | O que foi feito |
|---|---|---|
| A-01 | resolvido | Dia a dia: "Lanche, 12 reais, hoje. Toque para mudar" / "Apagar Lanche de 12 reais, hoje"; nas janelas (Procurar, Ver compras, gastos do tipo) cada gasto diz valor, tipo e dia por extenso. `U.textoFalado`, `U.falarReais` (js/util.js). |
| A-02 | resolvido | Rótulos das janelas ligados ao campo (`<label for>`; botão de valor com `aria-labelledby` "Valor R$ 12,50"; grades viram `role=group` com nome). Campo da Lista com rótulo escondido. Placeholder `--texto-dica` #6E665E: 5,4:1 (era 3,85:1). |
| A-03 | resolvido | Aviso fora da tela: `inert` + `aria-hidden` + `visibility: hidden` (depois de esmaecer). O texto vai para a região viva `#falaLeitor`, uma vez, sem desenhos e com "reais", mais "Para voltar atrás, toque em Desfazer". Some de lá 1,5 s depois do aviso. |
| A-04 | resolvido | 150% (262 px) e 200% (196 px), Normal e Muito grande: nada sai da tela nem é cortado (`tools/a11y-reflow150.mjs`). Número do visor e totais encolhem pela largura (cqi); ≤ 300 px: setas ◀ ▶ na linha de baixo do mês, abas sem desenho e com 2 linhas, nome do app sai do topo, botões do Como usar um embaixo do outro. |
| A-05 | resolvido | Janela, "Como usar" ou mensagem de Natal aberta: o resto da página fica `inert`. Natal é `role=dialog` com nome, foco no título, 🎄 escondido. |
| A-06 | resolvido | `aria-pressed` em Hoje/Ontem/Outro dia, tipos e formas do "Mudar este gasto", desenhos e cores; item da Lista é `role=checkbox` com `aria-checked`. |
| A-07 | resolvido | Desenhos e setas do começo e do fim dos textos num `span aria-hidden` (`U.esconderIcones`, aplicado pelo observador em tudo que aparece); grade de desenhos com nomes em português; ✔ do tamanho da letra com texto alternativo vazio. |
| A-08 | resolvido | "Marcar Luz como paga", "Mudar a conta Luz", "Tirar Blusa da lista", "Pôr Calça na lista". |
| A-09 | resolvido | Degradê do topo e do total começa no `--verde` (#2E7D5B, sem o #34895F); névoa branca trocada por escura (`--nevoa-no-verde`). Medido em pixel atrás do texto: "Este mês" 4,35 → 8,2:1; total do topo 4,2 → 7,9:1; "Total gasto" 4,3 → 5,4:1; limite 4,2–4,4 → 7,1:1; nome do app 5,1:1. |
| A-10 | resolvido | `--borda-forte` #8C7B69 (campos, caixinha da lista: 3,9–4,1:1; era 1,8–1,9:1); `--borda-controle` #9A8A78 em Hoje/Ontem/Pagou como e no trilho do interruptor (3,2–3,3:1; era 1,3 e 2,3:1); segmento escolhido com borda verde (5:1). |
| A-11 | resolvido | Região viva discreta no visor: "Valor: 12 reais e 50 centavos", 0,4 s depois da última tecla e só com o foco no teclado; "R$" e número escondidos do leitor; tecla "," se chama "vírgula". |
| A-12 | resolvido | Campo de data escondido com `tabindex=-1` e `aria-hidden`; quando aparece, volta. |
| A-13 | resolvido | Nome vazio (tipo e conta): "Escreva o nome do tipo/da conta." em texto, `aria-invalid` e `aria-describedby`. |
| A-14 | resolvido | ◀ ▶ falam o mês novo pela região viva (sem `aria-live` no título, que repetiria a cada redesenho). |
| A-15 | resolvido | Abas sem `overflow: hidden`; em tela estreita quebram em 2 linhas. |
| A-16 | resolvido | Perguntas da tela de anotar `role=heading` nível 2; título das janelas é `h2`; "Ficou sem pagar", "Contas de…" e "Quanto ainda devo" são títulos nível 3. |
| A-17 | resolvido | "Por tipo / Dia a dia": dois botões com `aria-pressed` (sem tablist pela metade). |
| A-18 | resolvido | A linha do tipo tem `aria-describedby` com a porcentagem e o "Mês passado" (por extenso). |
| A-19 | resolvido | "Contas, 2 para pagar", "Lista, 3 para comprar". |
| A-20 | em parte | "3x" → "em 3 vezes", datas "03/01/2027" e "9/11" por extenso, "Outro dia: 23 de dezembro", "R$" por extenso no topo, no total do mês e no passo 2. Falta conferir no aparelho a voz do TalkBack. |
| A-21 | não feito | Mexe no layout com letra Muito grande em tela baixa (o que some e o tamanho dos botões): fica com quem cuida do layout. |
| A-22 | não feito | Paisagem: mesmo motivo (layout). |
| A-23 | resolvido | Ao abrir, o foco vai para o título (ou a pergunta) da janela. |

Medido de novo com os scripts da auditoria (393x851): nenhum texto abaixo de 4,5:1 em Normal, Muito grande, Mais contraste e
Muito grande + Mais contraste; nenhum alvo de toque < 44 px (os únicos "pequenos" são rótulos de campo, que não são alvo);
nenhum Tab em elemento invisível; Natal: Tab fica no "Começar".

## Como foi feito
- 27 telas/janelas (anotar vazio e com valor, Foi com o quê?, Pagou como?, anotação, parcelas, valor alto, aviso "Anotado",
  Meu mês Por tipo e Dia a dia, gastos do tipo, Mudar este gasto, confirmar apagar, Procurar, Limite, Mais opções, Tipos,
  Mudar o tipo, Contas, Já paguei, Ver compras, Mudar a conta, Nova conta, Que dia vence?, Lista, Como usar (passo 1 e 3),
  mensagem de Natal) × 4 aparências (Normal, Muito grande, Mais contraste, Muito grande + Mais contraste).
- Em cada uma: árvore completa (`Accessibility.getFullAXTree`), contraste calculado com as cores computadas (fundo
  composto subindo os ancestrais; degradê = pior cor) e, nos fundos com degradê, **medido em pixel** com o texto escondido;
  alvos de toque; botões com cara de escolhido sem estado ARIA; corte/transbordo.
- Dinâmico: ordem de Tab e foco visível, Esc/foco preso nas janelas, região viva do aviso, Natal e Como usar,
  `prefers-reduced-motion`, zoom (320 px, 262 px = 150 %, 196 px = 200 %), paisagem, espaçamento de texto (1.4.12),
  contraste de bordas e indicadores (1.4.11).

## O que já está bom (não mexer)
- Todos os alvos ≥ 48x48 px nas 27 telas e 4 aparências (393 px); nenhum < 44 px.
- Janelas (`acessibilidade.js`): `role="dialog"`, `aria-modal`, `aria-labelledby`, Esc fecha, Tab preso dentro (70 Tabs na
  "Mudar a conta" sem sair), foco volta ao botão que abriu. "Como usar" também.
- Foco visível: contorno 3 px `#1A1A1A` (no verde: branco + sombra escura). Teclas, abas, linhas de tipo, tudo com indicador.
- `prefers-reduced-motion`: neve, telas e janelas viram 0,001 s (neve normal: 6 s infinito).
- Reflow a 320 px (Normal e Muito grande) e a 320 px de altura em paisagem: sem rolagem horizontal, botões das janelas à vista.
- Mais contraste: nenhum texto abaixo de 4,5:1; bordas escuras (#4F4336) nos campos e botões.
- Aviso "Anotado": região viva (`role=status`) já existe ao abrir e é anunciada **uma vez** por gasto (1 mutação).
- Teclas "⌫" (Apagar), "✕ Limpar", "−/+" do dia, "◀ ▶", "?" têm `aria-label`; parcelas leem "2 vezes de R$ 60,00";
  rosca tem `role="img"` com o resumo; interruptor de contraste é `role="switch"` com `aria-checked`;
  botões de letra com `aria-pressed`; "Pagou como?" na tela de anotar com `aria-pressed`.

---

## Problemas

### Gravidade alta

**A-01 — Dia a dia: todo gasto se chama "Mudar este gasto" e toda lixeira "Apagar"**
- WCAG 1.3.1, 2.4.6, 2.5.3 (rótulo no nome), 4.1.2. Gravidade: **alta**.
- Onde: `js/tela-mes.js`, `desenharPorDia()`: `toque.setAttribute("aria-label", "Mudar este gasto")` e
  `apagar.setAttribute("aria-label", "Apagar")`.
- O `aria-label` substitui o conteúdo (valor, tipo, forma, anotação). Na árvore aparecem 9× "Mudar este gasto" e 9× "Apagar"
  (`ax-normal-mes-dia-a-dia.txt`). Com TalkBack ela não sabe qual gasto vai mudar ou apagar.
- Verificar: TalkBack em Meu mês › Dia a dia, deslizar pelos gastos.
- Correção: tirar o `aria-label` do botão do gasto (o texto já diz tudo) ou montar um completo; a lixeira diz o quê.
  ```js
  var fala = U.formatarReais(g.valor) + ", " + c.nome + descreverForma(g);
  toque.setAttribute("aria-label", fala + ". Mudar");
  apagar.setAttribute("aria-label", "Apagar " + fala);
  ```

**A-02 — Campos sem rótulo ligado (nome só pelo placeholder; o "Dia" fica sem nome)**
- WCAG 1.3.1, 3.3.2, 4.1.2 (e 1.4.3 para o placeholder). Gravidade: **alta**.
- Onde: `js/janelas.js` `rotulo()` cria `<label>` sem `for`; usado em Anotação, Mudar o tipo (Nome), Nova/Mudar conta
  (Nome da conta), Mudar este gasto (Valor, Anotação, **Dia**). `index.html` `#campoItem` (Lista) só tem placeholder.
- Na árvore: `LabelText ""` solto e logo depois `textbox "Ex.: presente da Ana"`; o campo de data de "Mudar este gasto"
  é `Date ""` (sem nome nenhum); o botão de valor é só "R$ 12,50" sem "Valor". O placeholder da Lista
  (#857D74) tem 3,85:1 sobre o creme e 4,05:1 no branco, e ele é o único rótulo do campo.
- Verificar: `ax-normal-editar-gasto.txt`, `ax-normal-anotacao.txt`, `ax-normal-lista.txt`.
- Correção:
  ```js
  function rotulo(texto, campo) {
    var l = el("label", "rotulo", texto);
    if (campo) { if (!campo.id) campo.id = "campo" + U.novoId(); l.htmlFor = campo.id; }
    return l;
  }
  // botão de valor: bValor.setAttribute("aria-label", "Valor: " + formatarReais(novo.valor) + ". Toque para mudar");
  ```
  Lista: `<label for="campoItem" class="so-leitor">O que precisa comprar?</label>` e placeholder `#6E665E` (≥ 4,5:1).

**A-03 — "Desfazer" fantasma: invisível mas lido pelo TalkBack e focado pelo Tab**
- WCAG 2.4.7, 1.3.2, 4.1.2. Gravidade: **alta**.
- Onde: `index.html` `#aviso`/`#avisoDesfazer`; `js/aviso.js` `tirarAviso()`; `estilo.css` `.aviso` (só `opacity: 0`).
- Desde a abertura o botão "Desfazer" está na árvore (`status > button "Desfazer"` em todas as telas) e é parada de Tab com
  opacidade 0 (foco some). Depois que o aviso sai, o texto antigo ("✔ Anotado: R$ 12,50 em Lanche") e o botão continuam
  lá: deslizando, ela ouve um aviso velho e um "Desfazer" que não faz nada.
- Verificar: `dinamico.json` → `desfazerInvisivelNoTab`, `avisoDepoisDeSumir` (opacity 0, visibility visible, desfazerHidden false).
- Correção: esconder de verdade quando não está à vista, sem perder o anúncio (texto entra depois de ficar visível):
  ```css
  .aviso { visibility: hidden; transition: transform .2s, opacity .2s, visibility 0s linear .2s; }
  .aviso.visivel { visibility: visible; transition: transform .2s, opacity .2s; }
  ```
  ```html
  <button id="avisoDesfazer" hidden>Desfazer</button>   <!-- começa escondido -->
  ```
  e em `tirarAviso()`: `$("avisoDesfazer").hidden = true;`. Para o anúncio continuar confiável, manter um
  `<p id="avisoFala" class="so-leitor" role="status"></p>` sempre visível para o leitor e escrever nele o mesmo texto
  (o `#aviso` visual perde o `role=status`).

**A-04 — Letra grande do Android / zoom da página: conteúdo some ou é cortado**
- WCAG 1.4.4 (e 1.4.12, ver A-15). Gravidade: **alta** para o perfil dela (o Chrome do Android segue o tamanho de fonte
  do sistema com zoom da página, o que estreita a tela em px CSS).
- A 320 px passa (1.4.10 ok). Mas a **150 % (262 px) com "Muito grande"**: no "Já paguei"/pedir valor o visor corta o
  valor ("R$ 66,68" vira "66,6", sem o R$, e "Limpar" cortado) — ela confirmaria um valor que não vê inteiro;
  o ▶ "Próximo mês" fica fora da tela em Meu mês e Contas; "Próximo ➜" do Como usar passa da borda; o título vira "Meu Gas".
  A **200 % (196 px)**: total do mês cortado dos dois lados, "R$ 12,5…" no passo 2, abas viram "An…/M…/Co…",
  rolagem horizontal, ◀▶ e "Dezembro de 2026" saem da tela.
- Onde: `estilo.css` `.visor`/`.visor-numero` e `data-tamanho` (`js/teclado.js` `acompanhar()` olha só o nº de dígitos,
  não a largura), `.mes-nav`, `.topo h1` (`-webkit-line-clamp` + `overflow:hidden`), `.aba span` (ellipsis), `.cartao-total strong`.
- Verificar: prints `prints/z150-262x567-muito-jaPaguei.png`, `z150-262x567-muito-mes.png`, `tam-zoom200-*.png`; `reflow150.json`.
- Correção:
  ```css
  .visor { container-type: inline-size; }
  .visor-numero { font-size: clamp(1.4rem, 16cqi, 3rem); }        /* encolhe pela largura, não pelo nº de dígitos */
  .mes-nav { display: grid; grid-template-columns: var(--alvo) minmax(0,1fr) var(--alvo); }
  .mes-nav h2 { overflow-wrap: anywhere; }
  .aba span:not(.aba-icone):not(.selo) { white-space: normal; text-overflow: clip; line-height: 1.1; }
  @media (max-width: 280px) { .topo-marca h1 { display:none } }  /* o nome já está no título da página */
  ```
  Testar em 262x567 e 196x425 com Muito grande (dá para pôr no `tests/e2e-celular.mjs`).

### Gravidade média

**A-05 — Fundo continua acessível com janela aberta; mensagem de Natal não é janela**
- WCAG 1.3.1, 2.4.3, 4.1.2. Gravidade: **média**.
- Janelas: com `aria-modal="true"` o Chromium ainda deixa topo, `main` e barra na árvore (não ignorados em
  `ax-normal-editar-gasto.txt` etc.): no TalkBack, deslizar sai da janela para os botões de trás.
- Natal (`#presente`, `js/app.js` `mostrarPresente`): sem `role="dialog"`, sem nome, o foco fica no `body`; o Tab vai para
  "Como usar", "Este mês" e o teclado **atrás** da mensagem (`dinamico.json` → `natal`, `natalTab`). Emoji 🎄 não é `aria-hidden`.
- Correção (em `acessibilidade.js` ao abrir/fechar, e no presente):
  ```js
  function travarFundo(sim) { ["header.topo","main","nav.barra"].forEach(function (s) { var e = document.querySelector(s); if (e) e.inert = sim; }); }
  ```
  ```html
  <div class="presente" id="presente" role="dialog" aria-modal="true" aria-labelledby="presenteTitulo" hidden>
    <div class="presente-emoji" aria-hidden="true">🎄</div>
  ```
  e focar `#presenteTitulo` (tabindex=-1) ou `#btnComecar` ao mostrar; devolver o foco ao fechar.

**A-06 — Estado "escolhido" só visual (sem aria-pressed/aria-checked)**
- WCAG 4.1.2, 1.3.1. Gravidade: **média**.
- Onde e o que falta:
  - `index.html`/`js/tela-anotar.js` `marcarDia()`: **Hoje / Ontem / Outro dia** (só classe `ativo`).
  - `js/gasto.js` `editarGasto()`: categorias (`escolhida`) e `linhaDeFormas()` (`ativo`) na janela "Mudar este gasto".
  - `js/janelas.js` `escolherEmoji()` (`escolhido`), `js/tipos.js` cores (`escolhida`).
  - `js/tela-lista.js`: item da lista é botão "Blusa" / "✔ Creme"; o riscado é só visual e o "✔" é lido como "marca de seleção".
- Correção: `b.setAttribute("aria-pressed", escolhido ? "true" : "false")` sempre que trocar a classe; na lista usar caixa:
  ```js
  marca.setAttribute("role", "checkbox");
  marca.setAttribute("aria-checked", item.feito ? "true" : "false");
  // e o "✔" da caixinha com aria-hidden="true"
  ```

**A-07 — Emojis e setas lidos em voz alta nos nomes dos botões**
- WCAG 1.1.1 (decorativo exposto), 2.4.6. Gravidade: **média** nas abas e tipos; baixa no resto.
- O TalkBack lê os emojis: "lápis Anotar", "gráfico de barras Meu mês", "recibo Contas 2", "carrinho Lista 3",
  "pílula Farmácia", "brilhos Outros", "Foi com o quê? seta para a direita", "Limite … lápis", "Mais opções engrenagem",
  "📝 presente da Ana", "› " na faixa de contas, "▲/▼" no Por tipo. Lista completa: `resultado.json` → `ax.achados` (tipo `emoji-no-nome`).
- Onde: `index.html` (`.aba-icone`, `#btnProximo`, `.botao-opcao`, `summary`), `js/tipos.js` `botaoCategoria()`
  (`.categoria-emoji`), `js/gasto.js` (`.item-emoji`), `js/tela-contas.js` (`.conta-emoji`), textos com "➜ ✔ ✏️ ›".
- Correção: envolver todo emoji/símbolo decorativo num `<span aria-hidden="true">`. Ex.:
  `<span class="aba-icone" aria-hidden="true">✏️</span>`; em `botaoCategoria`: `em.setAttribute("aria-hidden","true")`.
  Um ajudante no `util.js` resolve os textos montados:
  ```js
  function comIcone(icone, texto) { var f = document.createDocumentFragment(); var s = el("span", "icone", icone); s.setAttribute("aria-hidden","true"); f.appendChild(s); f.appendChild(document.createTextNode(" " + texto)); return f; }
  ```
  Na grade "Desenho" (só emoji) manter o nome, mas em português e curto: `aria-label="carrinho de compras"` (mapa ao lado de `EMOJIS`).

**A-08 — Botões com o mesmo nome em cada linha (não diz de quem é)**
- WCAG 2.4.6, 2.4.4 (por analogia). Gravidade: **média**.
- "Marcar como paga" ×3 e "Mudar conta" ×3 (`js/tela-contas.js` `desenharLinhaConta`), "Tirar da lista" ×4 (`js/tela-lista.js`).
- Correção: `"Marcar " + c.nome + " como paga"`, `"Mudar a conta " + c.nome`, `"Tirar " + item.texto + " da lista"`.
  Na conta, o botão da marca e o do meio fazem a mesma coisa: a marca pode ficar `aria-hidden="true"` + `tabindex="-1"`.

**A-09 — Texto branco sobre o verde claro do degradê abaixo de 4,5:1**
- WCAG 1.4.3. Gravidade: **média** (só na aparência normal; Mais contraste resolve).
- Medido em pixel (texto escondido, pior pixel do fundo):
  - "Este mês" (`#topoRotulo`, 14–15 px, peso 600): **4,35–4,40:1** (fundo rgb(70,132,106) = degradê + branco 14 %).
  - "Total gasto" (`.cartao-total > span`, 18 px/600, opacidade 0,95): **≈ 4,3:1**.
  - "Limite R$ 1.500,00 · sobram …" (`.limite-texto`, 18 px/800 = ainda texto normal, < 18,66 px): **≈ 4,2–4,4:1**.
  - "R$ 467,08" do topo (22 px/800, texto grande): 4,2:1 — passa (3:1).
- Onde: `estilo.css` `.topo` e `.cartao-total` (`linear-gradient(… #34895F 0% …)`), `.topo-total` e `.limite-texto`
  (`background: rgba(255,255,255,.14)`), `opacity: 0.95` nos spans.
- Correção: começar o degradê no próprio verde e tirar a névoa branca/opacidade:
  ```css
  .topo { background: linear-gradient(135deg, var(--verde) 0%, var(--verde-escuro) 100%); }   /* branco: 5,1–7,9:1 */
  .cartao-total { background: linear-gradient(150deg, var(--verde) 0%, var(--verde-escuro) 100%); }
  .topo-total, .limite-texto { background: rgba(0,0,0,.12); }
  .topo-total-rotulo, .cartao-total span, .cartao-total small { opacity: 1; }
  ```

**A-10 — Bordas e indicadores de controle com pouco contraste (não-texto)**
- WCAG 1.4.11. Gravidade: **média**.
- Medido (normal): borda do campo da Lista e dos campos das janelas `#C9B9A8` sobre creme **1,82:1**; caixinha da lista
  (estado "não comprado") **1,91:1**; trilho do interruptor desligado **2,33:1**; borda de "Ontem"/"Outro dia"/"Pagou como"
  não escolhidos `#E6DACB` **1,31:1** (o botão branco quase some no creme); aba "Por tipo/Dia a dia" ativa = branco sobre
  `#F6EEE5` **1,15:1** (a diferença é só a cor do texto e uma sombra leve); faixa do mês no "Muito grande" igual.
- Mais contraste passa tudo (bordas `#4F4336`).
- Correção: usar `--borda-forte` mais escura no modo normal para campos e caixas (`#8C7B69` ≈ 3,4:1 no creme) e
  marcar o segmento ativo com borda: `.segmento.ativo { box-shadow: inset 0 0 0 2px var(--verde); }`.

**A-11 — O valor digitado não é anunciado**
- WCAG 4.1.3, 1.3.1. Gravidade: **média**.
- Onde: `js/teclado.js` `criarTeclado()` (`.visor` sem `aria-live`/nome). O "R$" e o número são nós separados
  (`StaticText "R$"` + `StaticText "1.250"`); ao tocar "1","2",",","5","0" ela ouve só as teclas, nunca "12 reais e 50".
  A tecla "," se chama ",".
- Correção:
  ```js
  visor.setAttribute("role", "status"); visor.setAttribute("aria-live", "polite"); visor.setAttribute("aria-atomic", "true");
  var fala = el("span", "so-leitor"); visor.appendChild(fala);          // e as partes visuais com aria-hidden
  // em mostrar(): fala.textContent = c ? "Valor: " + reaisFalados(c) : "Valor: zero";
  function reaisFalados(c){ var r=Math.floor(c/100), k=c%100; return (r? r+(r===1?" real":" reais"):"") + (r&&k?" e ":"") + (k? k+(k===1?" centavo":" centavos"):""); }
  // tecla vírgula: b.setAttribute("aria-label", "vírgula")
  ```

**A-12 — Campo de data escondido é focável (4 paradas invisíveis)**
- WCAG 2.4.7, 1.3.2. Gravidade: **média**.
- Onde: `index.html` `#campoData.campo-data-escondido` (1x1 px, opacidade 0, mas focável). O Tab passa por
  mês/dia/ano/seletor sem nada visível depois de "Outro dia"; o TalkBack acha "Escolher o dia" invisível.
- Correção: `tabindex="-1"` e `aria-hidden="true"` enquanto escondido; tirar os dois quando `showPicker` falhar e o campo aparecer
  (`js/tela-anotar.js`, bloco `qual === "outro"` e `blur`).

**A-13 — Erro de nome vazio só pela cor**
- WCAG 3.3.1, 1.4.1. Gravidade: **média**.
- Onde: `js/tipos.js` (Salvar com nome vazio) e `js/tela-contas.js` `editarConta()` (Salvar): só `classList.add("erro")`
  (borda vermelha) e foco. Sem texto, sem `aria-invalid`. (O erro de nome repetido já tem texto + `role=alert`: bom.)
- Correção: reaproveitar o `erroNome`:
  ```js
  if (!nome) { erroNome.textContent = "Escreva o nome."; erroNome.hidden = false;
    campo.setAttribute("aria-invalid", "true"); campo.setAttribute("aria-describedby", erroNome.id = erroNome.id || "erroNome"); campo.focus(); return; }
  ```

### Gravidade baixa

**A-14 — Trocar de mês não é anunciado.** WCAG 4.1.3. `#mesNome`, `#contasMesNome` mudam em silêncio após ◀/▶ (o foco
fica no botão). Correção: `aria-live="polite"` nos dois `h2` (ou `aria-describedby` do botão apontando para eles).

**A-15 — Espaçamento de texto corta os nomes das abas.** WCAG 1.4.12. Com line-height 1,5 / letter-spacing 0,12em os
rótulos "Anotar/Meu mês/Contas/Lista" ficam cortados embaixo (`prints/esp-anotar-barra.png`). Onde: `.aba span`
(`overflow:hidden`, altura fixa `--alt-aba`). Correção: `min-height` em vez de `height` na `.aba` e sem `overflow:hidden` vertical.

**A-16 — Títulos.** WCAG 1.3.1, 2.4.6. Anotar e "Foi com o quê?" não têm `h2` ("Quanto você gastou?" é `<p>`); janelas
usam `h3` sem `h2` acima; "Ficou sem pagar"/"Contas de dezembro" são `<p>`. Correção: `.pergunta` → `<h2>`,
`janela-titulo` → `<h2>`, `.contas-grupo` → `<h3>`. Com TalkBack, navegar por títulos passa a funcionar.

**A-17 — "Por tipo / Dia a dia" é `tablist` incompleto.** WCAG 4.1.2. `role="tab"` + `aria-selected` sem `tabpanel`,
`aria-controls` nem setas (`acessibilidade.js` `sincronizar`). Correção mais simples: tirar `role="tablist/tab"` e usar
`aria-pressed` (são dois botões de escolha), ou completar o padrão.

**A-18 — Linha do tipo esconde "%" e "Mês passado".** WCAG 1.3.1. `js/tela-mes.js` `desenharPorTipo()`: o `aria-label`
"Presentes, R$ 120,00. Toque para ver os gastos" apaga "26%" e "Mês passado: R$ 50,00 · ▲ R$ 70,00 a mais".
Correção: tirar o `aria-label` e pôr `aria-describedby` no `small.tipo-antes`, ou incluir os dois no label.

**A-19 — Selos das abas ambíguos.** WCAG 2.4.6. "Contas 2", "Lista 3". Correção: `aria-label="Contas, 2 para pagar"`,
`"Lista, 3 para comprar"` (atualizar em `atualizarAvisosContas()` e `desenharLista()`), `aria-current` já existe.

**A-20 — Textos que soam estranhos no leitor de tela (pt-BR).** WCAG 3.1.x (boa prática). Conferir no aparelho com a
voz do Google:
- "R$" separado do número no visor e no mini-visor do Como usar ("R cifrão" / "R dólar") — ver A-11.
- "💳 Cartão de crédito **3x**" no detalhe do aviso (`js/tela-anotar.js`): escrever "em 3 vezes".
- Datas "03/01/2027" (Procurar, `dataCurta`) e "dia 9/11" (Ver compras), e o botão "Outro dia" que vira "23/12":
  dar `aria-label` por extenso ("23 de dezembro").
- Separadores "·" e "›", setas "▲ ▼ ➜", "✔ Anotado": esconder (A-07) ou trocar por vírgula.
- "+ anotação" já tem label "Pôr uma anotação" (bom); "+ Calça" nas sugestões: `aria-label="Pôr Calça na lista"`.

**A-21 — "Muito grande" diminui ou esconde coisas.** Com Muito grande em telas baixas some "Quanto você gastou?" e
"Toque para anotar" (`estilo.css` ~linhas 741 e 879) e os botões de "Pagou como?"/dias ficam com letra menor que no
"Grande" (`.forma` 0,62–0,68rem, `.dia` 0,75rem ≈ 16–19 px). Sugestão: quebrar em 2 linhas em vez de encolher.

**A-22 — Paisagem apertada.** WCAG 1.3.4 passa, mas topo + barra fixos levam ~50 % da altura (sobra 161–252 px);
em "Já paguei" com Muito grande o valor some e só o botão "✔ Já paguei" fica à vista (`prints/reflow-320x256-paisagem-jaPaguei.png`).
Sugestão: em `(orientation: landscape) and (max-height: 450px)` reduzir o topo e a barra.

**A-23 — Foco inicial das janelas.** Vai para o 1º botão do corpo (ex.: "Conta que chega todo mês" na Mudar a conta),
não para o título. O TalkBack lê o nome do diálogo, mas ela ouve um botão antes do título. Sugestão: focar o `h2/h3`
da janela (`tabindex=-1`) em `acessibilidade.js`.

---

## Resumo por gravidade
- Alta: A-01, A-02, A-03, A-04.
- Média: A-05, A-06, A-07, A-08, A-09, A-10, A-11, A-12, A-13.
- Baixa: A-14 a A-23.

Pendente de conferir no aparelho (não dá para medir no Chromium): como a voz do TalkBack em pt-BR lê "R$ 12,50",
emojis e datas; se o Chrome do Android dela segue o tamanho de fonte do sistema (zoom da página) — se sim, A-04 acontece
a partir de ~130–150 %.
