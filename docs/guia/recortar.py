"""Recorta as fotos tiradas por fazer-prints.mjs (em /tmp/guia-raw) e põe os números (1, 2, 3) em cima.
Uso: python3 docs/guia/recortar.py   (grava em docs/guia/img/)"""
import json
import os
from PIL import Image, ImageDraw, ImageFont

RAW = "/tmp/guia-raw"
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "img")
os.makedirs(SAIDA, exist_ok=True)
E = 2  # deviceScaleFactor
CX = json.load(open(os.path.join(RAW, "caixas.json")))
FONTE = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 40)
COR = (198, 40, 40)


def caixa(foto, nome):
    b = CX[foto][nome]
    return b["x"], b["y"], b["width"], b["height"]


def ponto(foto, nome, onde="direita"):
    x, y, w, h = caixa(foto, nome)
    if onde == "direita":
        return x + w - 6, y + h / 2
    if onde == "esquerda":
        return x + 6, y + h / 2
    if onde == "cima":
        return x + w / 2, y + 4
    if onde == "acima":
        return x + w / 2 + 22, y - 13
    if onde == "canto":
        return x + w - 10, y + 10
    return x + w / 2, y + h / 2


def envolta(foto, nomes, folga=8, x0=4, x1=389):
    """recorte (x0, y0, x1, y1) que pega de cima do primeiro ao fim do último pedaço marcado"""
    ys = [caixa(foto, n) for n in nomes]
    return (x0, min(y for _, y, _, _ in ys) - folga, x1, max(y + h for _, y, _, h in ys) + folga)


def numero(d, cx, cy, n):
    r = 30
    d.ellipse((cx - r - 5, cy - r - 5, cx + r + 5, cy + r + 5), fill="white")
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=COR)
    d.text((cx, cy + 1), str(n), font=FONTE, fill="white", anchor="mm")


def anel(d, foto, nome, folga=4):
    """contorno vermelho em volta do botão"""
    x, y, w, h = caixa(foto, nome)
    d.rounded_rectangle(((x - folga) * E, (y - folga) * E, (x + w + folga) * E, (y + h + folga) * E), radius=28, outline=COR, width=7)


def fazer(nome_saida, foto, recorte, aneis=(), numeros=(), partes=None):
    """recorte = (x0, y0, x1, y1) em px CSS. numeros = [(n, (x, y))] em px CSS.
    partes = lista de faixas verticais (y0, y1) para juntar (tira o meio da tela)."""
    im = Image.open(os.path.join(RAW, foto + ".png")).convert("RGB")
    d = ImageDraw.Draw(im)
    for a in aneis:
        anel(d, foto, a)
    for n, (x, y) in numeros:
        numero(d, x * E, y * E, n)
    x0, y0, x1, y1 = recorte
    if partes:
        pedacos = [im.crop((x0 * E, a * E, x1 * E, b * E)) for a, b in partes]
        alt = sum(p.height for p in pedacos) + 16 * (len(pedacos) - 1)
        out = Image.new("RGB", (pedacos[0].width, alt), (255, 248, 240))
        yy = 0
        for i, p in enumerate(pedacos):
            out.paste(p, (0, yy))
            yy += p.height
            if i < len(pedacos) - 1:
                dd = ImageDraw.Draw(out)
                for xx in range(20, out.width - 20, 28):
                    dd.line((xx, yy + 8, xx + 14, yy + 8), fill=(190, 170, 150), width=4)
                yy += 16
    else:
        out = im.crop((x0 * E, y0 * E, x1 * E, y1 * E))
    # reduz um pouco (a impressão fica com ~250 dpi) e guarda com poucas cores
    out = out.resize((round(out.width * 0.8), round(out.height * 0.8)), Image.LANCZOS)
    caminho = os.path.join(SAIDA, nome_saida + ".png")
    out.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(caminho, optimize=True)
    print(nome_saida, out.size, os.path.getsize(caminho) // 1024, "KB")


# 0) barra de baixo
fazer("abas", "11-mes-topo", (0, 772, 393, 851))

# 1) Anotar
fazer("1-valor", "01-valor", (8, 190, 385, 762), aneis=["botao"],
      numeros=[(1, ponto("01-valor", "visor", "esquerda")), (2, ponto("01-valor", "botao", "esquerda"))])
fazer("1-tipo", "02-tipos", (8, 312, 385, 576), aneis=["farmacia"],
      numeros=[(3, ponto("02-tipos", "farmacia", "canto"))])

# 2) Cartão / Jorjão
fazer("2-cartao", "03-cartao", (8, 218, 385, 476), aneis=["cartao", "roupas"],
      numeros=[(1, ponto("03-cartao", "cartao", "acima")), (2, ponto("03-cartao", "roupas", "canto"))])
fazer("2-vezes", "04-vezes", (14, 246, 379, 606), aneis=["vezes3"],
      numeros=[(3, ponto("04-vezes", "vezes3", "canto"))])

# 3) Meu mês
fazer("3-mes", "16-mes-total", (8, 84, 385, 532))
fazer("3-rosca", "17-mes-rosca", (8, 462, 385, 768))

# 4) Contas
# W-03: a Luz com o seu "✔ Já paguei o de <mês>" (1) e a janela com o mês no título e o "✔ Já paguei" (2)
fazer("4-conta", "12-contas", envolta("12-contas", ["luz", "paguei"]), aneis=["paguei"],
      numeros=[(1, ponto("12-contas", "paguei", "canto"))])
_t = caixa("13-ja-paguei", "titulo")
_b = caixa("13-ja-paguei", "botao")
fazer("4-quanto", "13-ja-paguei", (14, 0, 379, 0), aneis=["botao"],
      numeros=[(2, ponto("13-ja-paguei", "botao", "esquerda"))],
      partes=[(_t[1] - 10, _t[1] + _t[3] + 10), (_b[1] - 10, _b[1] + _b[3] + 10)])

# 5) Lista
fazer("5-lista", "14-lista", (4, 116, 391, 580), aneis=["chinelo"],
      numeros=[(1, (338, 136)), (2, ponto("14-lista", "chinelo", "esquerda")), (3, ponto("14-lista", "tirar", "esquerda"))])

# 6) Errei
fazer("6-desfazer", "05-anotado", (4, 68, 391, 172), aneis=["desfazer"])
fazer("6-mudar", "08-mudar-gasto", (14, 14, 379, 835), aneis=["salvar", "apagar"],
      partes=[(14, 210), (618, 760)])

# 7) Letra
fazer("7-letra", "09-mais-opcoes", (28, 244, 365, 596), aneis=["muito"])

# 8) Cópia
fazer("8-copia", "11-mes-topo", envolta("11-mes-topo", ["faixa"], 6, 8, 385), aneis=["guardar"])
