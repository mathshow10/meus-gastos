/*
  ============================================================
  PERSONALIZE AQUI 🎁
  Este é o único arquivo que você precisa mexer.
  Troque os textos entre aspas e salve.
  (Depois que ela começar a usar, os tipos de gasto e as contas
   ficam guardados no celular dela e ela mesma pode mudar no app.)
  ============================================================
*/
window.CONFIG = {
  // Como o app vai chamar ela
  nomeDela: "Mãe",

  // Nome do app (aparece no topo e embaixo do ícone no celular)
  nomeDoApp: "Meus Gastos",

  // A mensagem que aparece na primeira vez que ela abrir o app.
  mensagem:
    "Fiz este aplicativo pra você anotar seus gastos de um jeito bem fácil.\n\n" +
    "É só digitar quanto gastou e tocar no que foi. Em Contas ficam o cartão e o Jorjão, " +
    "pra você marcar quando pagar. E tudo dá pra mudar do seu jeito.\n\n" +
    "Obrigado por tudo que você faz por nós. Te amo!",

  // Como você assina a mensagem
  assinatura: "Com carinho, seu filho",

  // Tipos de gasto iniciais (ela pode mudar, criar e tirar no próprio app)
  categorias: [
    { id: "roupas",     nome: "Roupas",     emoji: "👗", cor: "#EC407A" },
    { id: "beleza",     nome: "Beleza",     emoji: "💇", cor: "#AB47BC" },
    { id: "farmacia",   nome: "Farmácia",   emoji: "💊", cor: "#42A5F5" },
    { id: "presentes",  nome: "Presentes",  emoji: "🎁", cor: "#E57373" },
    { id: "lanche",     nome: "Lanche",     emoji: "🍰", cor: "#D4A056" },
    { id: "casa",       nome: "Casa",       emoji: "🏠", cor: "#8D6E63" },
    { id: "transporte", nome: "Transporte", emoji: "🚌", cor: "#5C6BC0" },
    { id: "outros",     nome: "Outros",     emoji: "✨", cor: "#9E9E9E" }
  ],

  // Contas que ela paga todo mês. Já vêm cadastradas; ela muda no app (lápis ✏️).
  // valor em reais (0 = muda todo mês), dia = dia do vencimento (0 = sem dia certo).
  // tipo: "compras" = lugar onde ela compra e paga depois (cartão, crediário):
  //         as compras já entram nos gastos e pagar só dá baixa (não conta duas vezes);
  //       "fixa" = conta que chega todo mês (luz, água): pagar vira um gasto.
  // id: não mude (é o que liga as compras e a cópia de segurança a esta conta).
  // No cartão, a compra feita até 7 dias antes do vencimento entra na conta desse mês; depois disso, na do mês seguinte.
  contasIniciais: [
    { id: "cartao", nome: "Cartão de crédito", emoji: "💳", valor: 0, dia: 0, tipo: "compras" },
    { id: "jorjao", nome: "Jorjão", emoji: "👕", valor: 0, dia: 0, tipo: "compras" }
  ],

  // Botões rápidos ao cadastrar uma conta
  contasSugeridas: [
    { nome: "Cartão de crédito", emoji: "💳", tipo: "compras" },
    { nome: "Jorjão", emoji: "👕", tipo: "compras" },
    { nome: "Carnê", emoji: "🧾", tipo: "compras" },
    { nome: "Celular", emoji: "📱" },
    { nome: "Luz", emoji: "💡" },
    { nome: "Água", emoji: "🚿" },
    { nome: "Internet", emoji: "🌐" },
    { nome: "Gás", emoji: "🔥" }
  ],

  // Lista de compras do mercado: cada setor tem os botões rápidos (itens) e outras palavras
  // que fazem um item escrito à mão cair nesse setor (palavras). O que não for de nenhum
  // setor fica em "Outras coisas", no fim.
  listaSetores: [
    { nome: "Mercearia", icone: "🥫",
      itens: ["Arroz", "Feijão", "Açúcar", "Café", "Óleo", "Macarrão", "Sal", "Farinha de trigo",
              "Molho de tomate", "Biscoito", "Leite condensado", "Fubá"],
      palavras: ["farinha", "molho", "bolacha", "milho", "ervilha", "sardinha", "atum", "vinagre",
                 "azeite", "tempero", "achocolatado", "gelatina", "fermento", "creme de leite", "aveia", "granola"] },
    { nome: "Frutas e verduras", icone: "🍌",
      itens: ["Banana", "Maçã", "Laranja", "Tomate", "Cebola", "Alho", "Batata", "Alface", "Cenoura", "Limão"],
      palavras: ["fruta", "verdura", "legume", "mamão", "melancia", "abacaxi", "uva", "pera", "manga",
                 "abobrinha", "chuchu", "pepino", "pimentão", "couve", "mandioca", "repolho", "cheiro verde"] },
    { nome: "Carnes", icone: "🥩",
      itens: ["Carne moída", "Frango", "Linguiça", "Bife", "Peixe", "Costela"],
      palavras: ["carne", "filé", "coxa", "sobrecoxa", "peito de frango", "salsicha", "bacon", "acém", "patinho", "músculo"] },
    { nome: "Padaria, frios e leite", icone: "🥛",
      itens: ["Pão", "Leite", "Ovos", "Queijo", "Presunto", "Manteiga", "Margarina", "Iogurte"],
      palavras: ["ovo", "requeijão", "mortadela", "muçarela", "mussarela", "bolo", "torrada", "pão de forma"] },
    { nome: "Bebidas", icone: "🧃",
      itens: ["Água", "Refrigerante", "Suco"],
      palavras: ["cerveja", "vinho", "chá"] },
    { nome: "Limpeza", icone: "🧽",
      itens: ["Detergente", "Sabão em pó", "Amaciante", "Água sanitária", "Desinfetante", "Esponja", "Saco de lixo"],
      palavras: ["sabão", "multiuso", "lustra", "álcool", "pano", "vassoura", "rodo", "limpador", "alvejante", "cloro", "palha de aço", "bombril"] },
    { nome: "Higiene", icone: "🧼",
      itens: ["Papel higiênico", "Sabonete", "Pasta de dente", "Shampoo", "Condicionador", "Desodorante"],
      palavras: ["escova de dente", "creme dental", "absorvente", "fio dental", "algodão", "cotonete", "papel toalha", "guardanapo"] }
  ]
};
