# Plano da rodada de melhorias (24/12/2026)

Base: pesquisa de apps (Monefy, Organizze, Mobills, Money Lover, Minhas Economias, Spendee),
boas práticas para pessoas mais velhas (NN/g, W3C/WAI, WCAG 2.2, Android 48dp) e o relatório de QA.

## Decisão de modelo: sem contar duas vezes
- Gasto ganha `forma` opcional: ausente = dinheiro/Pix; `"<contaId>"` = comprou no Cartão ou no Jorjão.
- Compra pode ser parcelada (2x a 12x): vira uma parcela por mês (`grupo`, `parcela`, `parcelas`).
- Conta ganha `tipo`: `"fixa"` (luz, água: pagar vira gasto, como hoje) ou `"compras"` (Cartão, Jorjão).
- Conta de compras mostra quanto deve no mês (parcelas/compras daquele mês com essa forma).
  "Já paguei" grava o pagamento em `meusGastos.pagamentos`. Se ela pagou mais do que o anotado,
  só a diferença vira gasto "acerto" (assim funciona anotando cada compra ou não anotando nenhuma).
- Pagamentos antigos (gasto `cat: "conta:<id>"`) continuam valendo.

## Frentes
- Dados (branch feat/dados): modelo acima + migração, "Pagou como?" e parcelado, painel "Quanto ainda devo",
  observação opcional, busca, atalhos "Repetir", lembrete de cópia mensal, persist() ao salvar, bugs QA-03..13.
- Visual (branch feat/visual): bugs QA-01/02 (layout), letra maior (A/A+/A++) e alto contraste, rosca SVG,
  "Como usar" com botão ?, janelas acessíveis, Desfazer 10 s, atalho no ícone, acabamento geral.
- QA: testes das funções novas, e2e no celular. Revisão: análise do trabalho da equipe e correções.
