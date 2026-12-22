#!/usr/bin/env python3
"""Gera a arte estática do jogo (capa, retratos, telas de chefe, ícones de UI) em estilo 'cordel sombrio'.
Uso: python3 tools/gen_art.py  -> escreve PNGs em assets/img/. Licença: MIT (arte própria do projeto)."""
import os
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img')
os.makedirs(OUT, exist_ok=True)

CARVAO = (26, 21, 18)
OSSO = (232, 220, 192)
OCRE = (194, 138, 58)
BRASA = (224, 102, 42)
SANGUE = (140, 28, 19)
CINZA = (122, 122, 114)
OURO = (230, 165, 46)


def rgba(c, a=255):
    return (c[0], c[1], c[2], a)


def vgrad(w, h, stops):
    """Gradiente vertical; stops = [(pos 0..1, (r,g,b)), ...]."""
    ys = np.linspace(0, 1, h)
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    for i in range(len(stops) - 1):
        p0, c0 = stops[i]
        p1, c1 = stops[i + 1]
        m = (ys >= p0) & (ys <= p1)
        t = np.clip((ys[m] - p0) / max(1e-6, p1 - p0), 0, 1)[:, None]
        for k in range(3):
            arr[m, :, k] = (c0[k] + (c1[k] - c0[k]) * t).astype(np.uint8)
        arr[m, :, 3] = 255
    return Image.fromarray(arr, 'RGBA')


def radial(size, center, r, color, power=2.0, maxa=255):
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.hypot(xx - center[0], yy - center[1]) / max(1.0, r)
    a = (np.clip(1 - d, 0, 1) ** power * maxa).astype(np.uint8)
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3] = color[0], color[1], color[2], a
    return Image.fromarray(arr, 'RGBA')


def grain(img, amt=9, seed=7):
    rnd = np.random.default_rng(seed)
    arr = np.array(img).astype(np.int16)
    n = rnd.integers(-amt, amt + 1, size=arr.shape[:2] + (1,))
    arr[..., :3] = np.clip(arr[..., :3] + n, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), 'RGBA')


def vignette(img, strength=170):
    w, h = img.size
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2))
    a = (np.clip((d - 0.55) / 0.75, 0, 1) ** 1.6 * strength).astype(np.uint8)
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3] = 8, 5, 4, a
    img.alpha_composite(Image.fromarray(arr, 'RGBA'))
    return img


def poly_mask(size, pts):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m


def hatch_fill(base, mask, color=OSSO, spacing=8, angle=45, width=2, alpha=165, fill=None):
    """Preenche uma máscara com cor sólida (opcional) e hachura de xilogravura."""
    w, h = base.size
    if fill is not None:
        layer = Image.new('RGBA', (w, h), rgba(fill, 255))
        a = ImageChops.multiply(layer.split()[3], mask)
        layer.putalpha(a)
        base.alpha_composite(layer)
    hl = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(hl)
    diag = int(math.hypot(w, h)) + 40
    rad = math.radians(angle)
    dx, dy = math.cos(rad), math.sin(rad)
    nx, ny = -dy, dx
    n = int(diag / spacing) + 1
    for i in range(-n, n + 1):
        ox, oy = w / 2 + nx * i * spacing, h / 2 + ny * i * spacing
        d.line([(ox - dx * diag / 2, oy - dy * diag / 2), (ox + dx * diag / 2, oy + dy * diag / 2)],
               fill=rgba(color, alpha), width=width)
    r, g, b, a = hl.split()
    hl = Image.merge('RGBA', (r, g, b, ImageChops.multiply(a, mask)))
    base.alpha_composite(hl)


def shape(base, draw_fn, fill, hatch=True, hatch_color=OSSO, hspacing=8, hangle=45, hwidth=2, halpha=140, outline=None, owidth=4):
    """Desenha uma forma por máscara (polygon/ellipse via draw_fn(mask_draw)), com hachura e contorno."""
    w, h = base.size
    m = Image.new('L', (w, h), 0)
    draw_fn(ImageDraw.Draw(m))
    if hatch:
        hatch_fill(base, m, hatch_color, hspacing, hangle, hwidth, halpha, fill)
    elif fill is not None:
        hatch_fill(base, m, fill=fill)
    if outline is not None:
        d = ImageDraw.Draw(base)
        # contorno grosso: dilata a máscara e desenha atrás
        big = m.filter(ImageFilter.MaxFilter(owidth * 2 + 1))
        ring = ImageChops.subtract(big, m)
        lay = Image.new('RGBA', (w, h), rgba(outline, 255))
        lay.putalpha(ring)
        base.alpha_composite(lay)


def finish(img, size, noise=9, vig=150, seed=7):
    """Reduz para o tamanho final (antialias) e aplica grão + vinheta."""
    if img.size != size:
        img = img.resize(size, Image.LANCZOS)
    img = grain(img, noise, seed)
    if vig:
        img = vignette(img, vig)
    return img


# === PARTE 2 ===
def make_capa():
    W, H = 1600, 900
    img = vgrad(W, H, [(0, (14, 9, 8)), (0.34, (38, 16, 12)), (0.52, (98, 30, 16)),
                       (0.64, (200, 92, 38)), (0.685, (120, 42, 20)), (0.70, (20, 13, 10)), (1, (11, 8, 7))])
    rnd = random.Random(11)
    d = ImageDraw.Draw(img)
    # estrelas
    for _ in range(170):
        x = rnd.randint(0, W); y = rnd.randint(0, int(H * 0.40)); r = rnd.choice([1, 1, 1, 2])
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgba((220, 190, 140), rnd.randint(70, 190)))
    # sol / brasa
    sx, sy, sr = 800, 600, 205
    img.alpha_composite(radial((W, H), (sx, sy), 560, (224, 110, 44), 2.2, 170))
    img.alpha_composite(radial((W, H), (sx, sy), 260, (250, 200, 110), 2.6, 200))
    # raios
    for i in range(16):
        ang = math.pi + (i + 0.5) * (math.pi / 16)
        a0, a1 = ang - 0.045, ang + 0.045
        r0, r1 = sr + 18, sr + 150
        d.polygon([(sx + math.cos(a0) * r0, sy + math.sin(a0) * r0), (sx + math.cos(a1) * r0, sy + math.sin(a1) * r0),
                   (sx + math.cos(ang) * r1, sy + math.sin(ang) * r1)], fill=rgba((210, 110, 46), 120))
    m = poly_mask((W, H), [(sx + math.cos(t) * sr, sy + math.sin(t) * sr) for t in np.linspace(0, math.tau, 90)])
    hatch_fill(img, m, (110, 40, 18), 15, 12, 3, 130, fill=(240, 196, 108))
    for rr in (sr - 34, sr - 74):
        d.ellipse([sx - rr, sy - rr, sx + rr, sy + rr], outline=rgba((150, 62, 24), 200), width=5)
    # serras ao fundo (chapadas)
    far = [(0, 660), (0, 600), (90, 560), (200, 560), (240, 600), (360, 618), (470, 585), (620, 585), (668, 630),
           (860, 646), (980, 592), (1120, 592), (1168, 640), (1320, 632), (1400, 575), (1520, 575), (1600, 612), (1600, 700), (0, 700)]
    shape(img, lambda md: md.polygon(far, fill=255), (56, 26, 17), True, (150, 70, 34), 11, 60, 2, 110, outline=(10, 6, 5), owidth=4)
    near = [(0, 700), (0, 660), (160, 640), (300, 668), (430, 640), (560, 672), (700, 686), (900, 688), (1060, 668),
            (1200, 676), (1340, 648), (1480, 660), (1600, 640), (1600, 740), (0, 740)]
    shape(img, lambda md: md.polygon(near, fill=255), (22, 13, 10), True, (72, 44, 28), 9, -35, 2, 120)
    # chão rachado
    d.rectangle([0, 700, W, H], fill=rgba((16, 10, 8), 255))
    for i in range(26):
        y = 706 + i * 8
        d.line([(0, y), (W, y + rnd.randint(-6, 6))], fill=rgba((40, 26, 18), 90), width=1 + (i % 3 == 0))
    for _ in range(28):
        x = rnd.randint(0, W); y = rnd.randint(712, 890); l = rnd.randint(30, 110)
        pts = [(x, y)]
        for k in range(1, 4):
            pts.append((x + (l * k) / 3 + rnd.randint(-14, 14), y + rnd.randint(-10, 10)))
        d.line(pts, fill=rgba((46, 28, 18), 150), width=3)
    # silhueta: mula sem cabeça com o cavaleiro degolado
    S = 1.0
    def hx(x, y): return (700 + (x - 700) * S, 720 + (y - 720) * S)
    def sil(fn, fill=(11, 7, 6), hatch=False, hc=(120, 60, 30)):
        mm = Image.new('L', (W, H), 0); md = ImageDraw.Draw(mm); fn(md)
        if hatch:
            hatch_fill(img, mm, hc, 7, 40, 2, 110, fill=fill)
        else:
            hatch_fill(img, mm, fill=fill)
    # chamas no pescoço
    flame = Image.new('RGBA', (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(flame)
    fd.polygon([(930, 520), (905, 462), (930, 480), (926, 420), (950, 462), (966, 408), (972, 470), (996, 440), (986, 500), (1004, 516), (960, 540)], fill=rgba(BRASA, 235))
    fd.polygon([(940, 520), (936, 478), (954, 496), (958, 452), (972, 494), (986, 510), (962, 530)], fill=rgba(OURO, 235))
    img.alpha_composite(flame.filter(ImageFilter.GaussianBlur(1.2)))
    def corpo(md):
        md.ellipse(hx(690, 560) + hx(890, 668), fill=255)            # tronco do animal
        md.polygon([hx(872, 590), hx(930, 505), hx(968, 512), hx(906, 650)], fill=255)  # pescoço
        md.polygon([hx(700, 640), hx(676, 712), hx(690, 716), hx(722, 650)], fill=255)  # pernas
        md.polygon([hx(742, 652), hx(728, 716), hx(744, 720), hx(764, 654)], fill=255)
        md.polygon([hx(840, 652), hx(836, 716), hx(852, 720), hx(866, 654)], fill=255)
        md.polygon([hx(880, 640), hx(906, 708), hx(922, 706), hx(902, 630)], fill=255)
        md.polygon([hx(690, 596), hx(630, 640), hx(636, 662), hx(700, 620)], fill=255)  # cauda
        # cavaleiro sem cabeça
        md.polygon([hx(790, 570), hx(806, 468), hx(856, 468), hx(868, 570)], fill=255)
        md.polygon([hx(806, 490), hx(742, 540), hx(750, 558), hx(812, 522)], fill=255)  # braço com rédea
    sil(corpo)
    # olhos de brasa no cavaleiro (pescoço) e contorno quente
    d = ImageDraw.Draw(img)
    d.ellipse([823, 466, 833, 476], fill=rgba((255, 150, 50), 255))
    d.ellipse([841, 468, 851, 478], fill=rgba((255, 150, 50), 255))
    img.alpha_composite(radial((W, H), (838, 472), 70, (255, 130, 40), 2.2, 150))
    # árvore seca (esquerda) e mandacaru (direita)
    def arvore(md):
        md.polygon([(150, 900), (160, 600), (176, 600), (188, 900)], fill=255)
        for (a, b, c, dd) in [((166, 660), (90, 560), (60, 540), (70, 564)), ((168, 630), (250, 520), (290, 500), (268, 528)),
                              ((165, 700), (230, 640), (260, 630), (244, 650)), ((164, 670), (110, 640), (86, 640), (108, 654)),
                              ((166, 620), (150, 520), (140, 480), (162, 512)), ((250, 520), (262, 470), (276, 460), (272, 486))]:
            md.line([a, b, c, dd], fill=255, width=9)
    sil(arvore, fill=(9, 6, 5))
    def cacto(md):
        md.rounded_rectangle([1370, 660, 1398, 900], 12, fill=255)
        md.rounded_rectangle([1320, 720, 1342, 830], 10, fill=255); md.rectangle([1336, 800, 1376, 822], fill=255)
        md.rounded_rectangle([1420, 700, 1442, 850], 10, fill=255); md.rectangle([1394, 822, 1428, 842], fill=255)
    sil(cacto, fill=(10, 7, 6))
    # urubus
    for (bx, by, bs) in [(360, 300, 22), (440, 250, 16), (1210, 280, 20), (1130, 230, 14)]:
        d.arc([bx - bs, by - bs * 0.5, bx, by + bs * 0.5], 200, 340, fill=rgba((14, 9, 8), 230), width=4)
        d.arc([bx, by - bs * 0.5, bx + bs, by + bs * 0.5], 200, 340, fill=rgba((14, 9, 8), 230), width=4)
    out = finish(img, (W, H), 10, 175, 3)
    out.convert('RGB').save(os.path.join(OUT, 'capa.png'), optimize=True)


def make_ui_icons():
    # ornato divisor (transparente)
    W, H = 360, 28
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    cx, cy = W // 2, H // 2
    d.line([(14, cy), (cx - 26, cy)], fill=rgba(OCRE), width=3)
    d.line([(cx + 26, cy), (W - 14, cy)], fill=rgba(OCRE), width=3)
    d.polygon([(cx, cy - 10), (cx + 18, cy), (cx, cy + 10), (cx - 18, cy)], fill=rgba(OURO), outline=rgba(CARVAO))
    d.polygon([(cx, cy - 4), (cx + 7, cy), (cx, cy + 4), (cx - 7, cy)], fill=rgba(SANGUE))
    for x in (cx - 34, cx + 34):
        d.polygon([(x, cy - 5), (x + 8, cy), (x, cy + 5), (x - 8, cy)], fill=rgba(BRASA))
    for x in (20, W - 20):
        d.ellipse([x - 3, cy - 3, x + 3, cy + 3], fill=rgba(OURO))
    img.save(os.path.join(OUT, 'ui_ornato.png'))
    # brasão: sol de brasa em selo
    S = 128
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    c = S // 2
    d.ellipse([4, 4, S - 4, S - 4], fill=rgba(CARVAO), outline=rgba(OURO), width=5)
    d.ellipse([14, 14, S - 14, S - 14], outline=rgba(SANGUE), width=4)
    for i in range(12):
        a = i * math.tau / 12
        r0, r1 = 36, 50
        d.line([(c + math.cos(a) * r0, c + math.sin(a) * r0), (c + math.cos(a) * r1, c + math.sin(a) * r1)], fill=rgba(BRASA), width=4)
    d.ellipse([c - 26, c - 26, c + 26, c + 26], fill=rgba(BRASA), outline=rgba(OURO), width=3)
    d.ellipse([c - 14, c - 16, c + 14, c + 12], fill=rgba(OURO))
    d.polygon([(c - 10, c + 2), (c, c + 24), (c + 10, c + 2)], fill=rgba(SANGUE))
    img.save(os.path.join(OUT, 'ui_brasao.png'))


# === PARTE 3 ===
def make_retratos():
    S = 384
    def base_bg(tint):
        img = vgrad(S, S, [(0, (30, 16, 11)), (0.5, tint), (1, (14, 9, 8))])
        img.alpha_composite(radial((S, S), (S * 0.5, S * 0.46), S * 0.62, (224, 110, 44), 2.0, 115))
        # hachura de fundo
        hl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); hd = ImageDraw.Draw(hl)
        for i in range(-S, S * 2, 13):
            hd.line([(i, 0), (i + S, S)], fill=rgba((220, 190, 140), 36), width=2)
        img.alpha_composite(hl)
        return img

    def sil_base(img, md, fill=(18, 12, 9), hc=(150, 90, 42), sp=9, alpha=120):
        mm = Image.new('L', (S, S), 0); md(ImageDraw.Draw(mm))
        hatch_fill(img, mm, hc, sp, 50, 2, alpha, fill=fill)

    def moldura(img):
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, S - 1, S - 1], outline=rgba((10, 7, 6), 255), width=18)
        d.rectangle([11, 11, S - 12, S - 12], outline=rgba(OCRE, 230), width=4)
        for (x, y) in [(24, 24), (S - 25, 24), (24, S - 25), (S - 25, S - 25)]:
            d.rectangle([x - 7, y - 7, x + 7, y + 7], fill=rgba(OURO), outline=rgba(CARVAO), width=2)

    # ---------- Jagunço ----------
    img = base_bg((64, 34, 18))
    def ombros_j(md):
        md.polygon([(56, 384), (84, 292), (150, 250), (234, 250), (300, 292), (328, 384)], fill=255)
    sil_base(img, ombros_j)
    # facão nas costas
    d = ImageDraw.Draw(img)
    d.polygon([(286, 360), (312, 360), (362, 96), (344, 88)], fill=rgba((226, 206, 160), 255), outline=rgba((12, 8, 7), 255))
    d.line([(300, 360), (352, 96)], fill=rgba((150, 108, 56), 255), width=5)
    d.rectangle([282, 352, 320, 372], fill=rgba((70, 40, 22), 255))  # cabo
    def cabeca_j(md):
        md.ellipse([140, 104, 244, 238], fill=255)          # rosto
        md.rectangle([166, 220, 218, 266], fill=255)        # pescoço
    sil_base(img, cabeca_j, fill=(28, 18, 13))
    def bandana(md):
        md.polygon([(144, 186), (240, 186), (226, 232), (192, 252), (158, 232)], fill=255)
    shape(img, bandana, SANGUE, True, (30, 10, 8), 6, -40, 2, 120, outline=(10, 7, 6), owidth=3)
    def chapeu_j(md):
        md.polygon([(40, 120), (344, 120), (306, 152), (78, 152)], fill=255)  # aba
        md.polygon([(126, 124), (146, 40), (238, 40), (258, 124)], fill=255)  # copa
    shape(img, chapeu_j, (54, 32, 18), True, OCRE, 9, 30, 2, 150, outline=(10, 7, 6), owidth=4)
    d = ImageDraw.Draw(img)
    d.line([(130, 112), (254, 112)], fill=rgba(OURO, 220), width=5)
    # olhos de brasa (um sob a aba)
    d.ellipse([162, 158, 176, 170], fill=rgba((255, 150, 50), 255))
    d.ellipse([206, 158, 220, 170], fill=rgba((255, 150, 50), 255))
    # cicatriz / vinco
    d.line([(226, 140), (236, 176)], fill=rgba((110, 40, 26), 200), width=3)
    moldura(img); e = finish(img, (192, 192), 6, 110, 5); e.convert('RGB').save(os.path.join(OUT, 'retrato_jagunco.png'), optimize=True)

    # ---------- Caçador ----------
    img = base_bg((52, 44, 22))
    def ombros_c(md):
        md.polygon([(64, 384), (88, 300), (154, 258), (230, 258), (296, 300), (320, 384)], fill=255)
        md.polygon([(154, 258), (138, 228), (246, 228), (230, 258)], fill=255)  # gola
    sil_base(img, ombros_c, fill=(16, 15, 10), hc=(170, 140, 70))
    def cabeca_c(md):
        md.ellipse([146, 108, 238, 232], fill=255)
        md.rectangle([170, 214, 214, 262], fill=255)
    sil_base(img, cabeca_c, fill=(26, 20, 13))
    # presas de onça no colar
    d = ImageDraw.Draw(img)
    for i, x in enumerate(range(158, 232, 12)):
        d.polygon([(x, 260), (x + 5, 282), (x + 10, 260)], fill=rgba(OSSO, 235))
    # besta (besta de caça) atravessada no peito
    def besta(md):
        md.line([(64, 300), (330, 286)], fill=255, width=14)                        # coronha
        md.arc([30, 186, 210, 396], 250, 80, fill=255, width=14)                    # braço esquerdo
        md.arc([174, 176, 354, 386], 100, 290, fill=255, width=14)                  # braço direito
        md.line([(64, 300), (330, 286)], fill=255, width=14)
    mm = Image.new('L', (S, S), 0); besta(ImageDraw.Draw(mm))
    hatch_fill(img, mm, (120, 76, 34), 7, 35, 2, 130, fill=(66, 38, 20))
    d = ImageDraw.Draw(img)
    d.line([(60, 300), (336, 286)], fill=rgba((30, 18, 10), 255), width=3)  # corda
    d.line([(40, 292), (344, 280)], fill=rgba((226, 206, 160), 255), width=3)  # virote
    d.polygon([(40, 292), (62, 282), (64, 300)], fill=rgba((200, 200, 190), 255))
    # cartucheira diagonal
    def cart(md):
        md.line([(126, 384), (250, 262)], fill=255, width=18)
    shape(img, cart, (70, 40, 22), True, OCRE, 6, 60, 2, 110, outline=(10, 7, 6), owidth=3)
    d = ImageDraw.Draw(img)
    for t in np.linspace(0.08, 0.92, 6):
        x = 126 + (250 - 126) * t; y = 384 + (262 - 384) * t
        d.ellipse([x - 4, y - 6, x + 4, y + 6], fill=rgba(OURO, 230))
    # chapéu de couro com pena
    def chapeu_c(md):
        md.polygon([(90, 122), (300, 122), (278, 146), (112, 146)], fill=255)
        md.polygon([(142, 124), (152, 56), (234, 56), (242, 124)], fill=255)
    shape(img, chapeu_c, (60, 44, 22), True, OCRE, 8, 28, 2, 150, outline=(10, 7, 6), owidth=4)
    d = ImageDraw.Draw(img)
    d.polygon([(232, 70), (318, 18), (300, 48), (244, 84)], fill=rgba(BRASA, 245))  # pena
    d.line([(232, 70), (312, 22)], fill=rgba((120, 50, 20), 255), width=3)
    d.line([(146, 112), (240, 112)], fill=rgba(SANGUE, 240), width=6)
    d.ellipse([166, 158, 180, 170], fill=rgba((255, 150, 50), 255))
    d.ellipse([204, 158, 218, 170], fill=rgba((255, 150, 50), 255))
    moldura(img); e = finish(img, (192, 192), 6, 110, 6); e.convert('RGB').save(os.path.join(OUT, 'retrato_cacador.png'), optimize=True)

    # ---------- Rezadeira ----------
    img = base_bg((40, 26, 34))
    def manto(md):
        md.polygon([(50, 384), (84, 286), (140, 236), (244, 236), (300, 286), (334, 384)], fill=255)
    sil_base(img, manto, fill=(20, 14, 18), hc=(120, 80, 130), sp=9, alpha=110)
    def veu(md):
        md.ellipse([110, 66, 274, 262], fill=255)             # véu ao redor da cabeça
        md.polygon([(110, 180), (86, 384), (300, 384), (274, 180)], fill=255)
    sil_base(img, veu, fill=(34, 22, 30), hc=(150, 110, 150), sp=8, alpha=130)
    # rosto de osso
    def rosto(md):
        md.ellipse([150, 112, 238, 226], fill=255)
    shape(img, rosto, (206, 188, 156), True, (110, 92, 70), 7, 65, 2, 90, outline=(10, 7, 6), owidth=3)
    d = ImageDraw.Draw(img)
    d.line([(150, 130), (238, 128)], fill=rgba(SANGUE, 240), width=10)  # faixa na testa
    d.ellipse([168, 154, 180, 166], fill=rgba((26, 16, 12), 255))
    d.ellipse([208, 154, 220, 166], fill=rgba((26, 16, 12), 255))
    d.line([(182, 196), (206, 196)], fill=rgba((80, 30, 22), 230), width=3)
    d.line([(176, 150), (196, 148)], fill=rgba((80, 60, 44), 220), width=4)
    d.line([(202, 148), (222, 150)], fill=rgba((80, 60, 44), 220), width=4)
    # vela na mão esquerda
    def vela(md):
        md.rectangle([58, 246, 86, 384], fill=255)
    shape(img, vela, (222, 206, 168), True, (120, 100, 70), 7, 80, 2, 100, outline=(10, 7, 6), owidth=3)
    img.alpha_composite(radial((S, S), (72, 226), 74, (255, 150, 50), 2.0, 150))
    d = ImageDraw.Draw(img)
    d.polygon([(72, 206), (60, 234), (72, 246), (86, 234)], fill=rgba(BRASA, 255))
    d.polygon([(72, 222), (67, 236), (72, 243), (78, 234)], fill=rgba(OURO, 255))
    d.line([(82, 248), (82, 236)], fill=rgba((30, 20, 14), 255), width=4)  # pavio
    # terço
    for i, t in enumerate(np.linspace(0, 1, 12)):
        x = 150 + 46 * math.sin(t * math.pi) + 10 * t; y = 248 + 120 * t
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=rgba(OURO, 240), outline=rgba((30, 18, 10), 255))
    cx, cy = 206, 372
    d.line([(cx, cy - 16), (cx, cy + 14)], fill=rgba(OURO, 255), width=6)
    d.line([(cx - 10, cy - 4), (cx + 10, cy - 4)], fill=rgba(OURO, 255), width=6)
    moldura(img); e = finish(img, (192, 192), 6, 110, 7); e.convert('RGB').save(os.path.join(OUT, 'retrato_rezadeira.png'), optimize=True)


# === PARTE 4 ===
def make_bosses():
    W, H = 1440, 720
    def scene(stops, glow_color=None, glow_pos=None, glow_r=0, glow_a=150):
        img = vgrad(W, H, stops)
        if glow_color:
            img.alpha_composite(radial((W, H), glow_pos, glow_r, glow_color, 2.2, glow_a))
        return img

    def sil(img, fn, fill=(10, 7, 6), hc=(140, 80, 40), hatch=True, sp=10, ang=45, ha=100, outline=None):
        mm = Image.new('L', (W, H), 0); fn(ImageDraw.Draw(mm))
        if hatch:
            hatch_fill(img, mm, hc, sp, ang, 3, ha, fill=fill)
        else:
            hatch_fill(img, mm, fill=fill)
        if outline is not None:
            big = mm.filter(ImageFilter.MaxFilter(9)); ring = ImageChops.subtract(big, mm)
            lay = Image.new('RGBA', (W, H), rgba(outline, 255)); lay.putalpha(ring); img.alpha_composite(lay)

    def save(img, name):
        out = finish(img, (720, 360), 8, 130, 9)
        out.convert('RGB').save(os.path.join(OUT, name), optimize=True)

    # ---------- Mula-sem-Cabeça (Vila Seca) ----------
    img = scene([(0, (16, 9, 8)), (0.4, (52, 20, 14)), (0.66, (170, 74, 32)), (0.72, (90, 32, 18)), (0.75, (18, 11, 9)), (1, (10, 7, 6))],
                (240, 130, 50), (720, 430), 420, 130)
    d = ImageDraw.Draw(img)
    d.ellipse([720 - 170, 430 - 170, 720 + 170, 430 + 170], fill=rgba((236, 186, 102), 255))
    for rr in (130, 92):
        d.ellipse([720 - rr, 430 - rr, 720 + rr, 430 + rr], outline=rgba((150, 62, 24), 210), width=7)
    for i in range(12):
        a = math.pi + (i + 0.5) * math.pi / 12
        d.line([(720 + math.cos(a) * 200, 430 + math.sin(a) * 200), (720 + math.cos(a) * 320, 430 + math.sin(a) * 320)], fill=rgba((230, 140, 60), 110), width=10)
    def casas(md):
        md.polygon([(0, 540), (0, 470), (90, 470), (130, 440), (170, 470), (250, 470), (250, 540)], fill=255)
        md.polygon([(1100, 540), (1100, 480), (1180, 480), (1210, 452), (1240, 480), (1330, 480), (1330, 440), (1360, 440), (1360, 540)], fill=255)
        md.rectangle([1230, 400, 1250, 480], fill=255); md.rectangle([1214, 416, 1266, 430], fill=255)
        md.rectangle([400, 520, 470, 540], fill=255)
    sil(img, casas, (22, 13, 10), (120, 60, 30), True, 8, -40, 90)
    img.alpha_composite(radial((W, H), (840, 360), 170, (255, 130, 40), 2.0, 190))
    # chamas do pescoço
    fd = ImageDraw.Draw(img)
    fd.polygon([(806, 372), (760, 280), (796, 306), (790, 214), (832, 286), (858, 196), (874, 290), (920, 236), (902, 340), (940, 360), (868, 404)], fill=rgba(BRASA, 240))
    fd.polygon([(820, 372), (804, 314), (832, 334), (842, 276), (862, 336), (902, 356), (864, 394)], fill=rgba(OURO, 240))
    def mula(md):
        md.ellipse([520, 330, 840, 470], fill=255)                              # corpo
        md.polygon([(780, 372), (836, 268), (900, 276), (830, 430)], fill=255)  # pescoço
        md.polygon([(540, 430), (500, 560), (528, 566), (578, 440)], fill=255)  # pernas
        md.polygon([(600, 438), (580, 566), (608, 570), (632, 440)], fill=255)
        md.polygon([(720, 440), (714, 566), (742, 570), (756, 440)], fill=255)
        md.polygon([(770, 420), (810, 550), (838, 544), (804, 400)], fill=255)
        md.polygon([(528, 368), (440, 428), (450, 462), (546, 404)], fill=255)  # cauda
        md.polygon([(650, 344), (680, 150), (736, 146), (784, 340)], fill=255)  # cavaleiro
        md.polygon([(668, 210), (560, 310), (580, 340), (684, 262)], fill=255)  # braço
    sil(img, mula, (10, 6, 5), hatch=False)
    d = ImageDraw.Draw(img)
    d.ellipse([706, 140, 724, 158], fill=rgba((255, 150, 50), 255))
    d.ellipse([744, 142, 760, 160], fill=rgba((255, 150, 50), 255))
    # chão e estrada
    d.rectangle([0, 560, W, H], fill=rgba((16, 10, 8), 255))
    for i in range(18):
        y = 566 + i * 9; d.line([(0, y), (W, y + rnd_i(i))], fill=rgba((44, 26, 18), 90), width=2)
    save(img, 'chefe_mula_sem_cabeca.png')

    # ---------- Curupira (Mata Fechada) ----------
    img = scene([(0, (5, 10, 9)), (0.4, (12, 28, 20)), (0.66, (26, 48, 34)), (0.76, (10, 16, 12)), (1, (6, 9, 7))],
                (120, 170, 120), (1120, 190), 300, 90)
    d = ImageDraw.Draw(img)
    d.ellipse([1120 - 96, 190 - 96, 1120 + 96, 190 + 96], fill=rgba((196, 210, 180), 235))
    d.ellipse([1120 - 120, 190 - 120, 1120 + 120, 190 + 120], outline=rgba((90, 110, 84), 160), width=8)
    def mato(md):
        for x, w in [(60, 70), (190, 54), (330, 84), (470, 48)]:
            md.polygon([(x, 570), (x + w * 0.3, 60), (x + w * 0.7, 60), (x + w, 570)], fill=255)
        for x, w in [(1000, 60), (1130, 90), (1290, 56), (1380, 76)]:
            md.polygon([(x, 570), (x + w * 0.3, 90), (x + w * 0.7, 90), (x + w, 570)], fill=255)
        md.ellipse([-120, -120, 520, 250], fill=255); md.ellipse([900, -140, 1560, 230], fill=255)
        md.ellipse([420, -80, 1040, 160], fill=255)
    sil(img, mato, (8, 12, 9), (60, 96, 70), True, 11, 60, 110)
    # cipós
    d = ImageDraw.Draw(img)
    for x in (250, 420, 1040, 1210):
        pts = [(x + 40 * math.sin(k * 1.1), k * 34) for k in range(1, 15)]
        d.line(pts, fill=rgba((14, 22, 16), 230), width=5)
    img.alpha_composite(radial((W, H), (720, 360), 260, (224, 90, 40), 2.0, 110))
    def curupira(md):
        md.ellipse([640, 300, 800, 500], fill=255)                                  # tronco
        md.ellipse([636, 190, 804, 336], fill=255)                                  # cabeça grande
        md.polygon([(650, 330), (560, 470), (596, 494), (682, 380)], fill=255)      # braços
        md.polygon([(760, 330), (880, 450), (910, 420), (796, 320)], fill=255)
        md.polygon([(654, 470), (630, 580), (672, 580), (700, 490)], fill=255)      # pernas
        md.polygon([(742, 490), (770, 580), (812, 580), (788, 470)], fill=255)
        md.polygon([(622, 580), (704, 566), (704, 590), (622, 598)], fill=255)      # pés virados para trás
        md.polygon([(782, 566), (864, 580), (864, 598), (782, 590)], fill=255)
    sil(img, curupira, (34, 22, 14), (150, 90, 44), True, 8, 40, 130, outline=(6, 8, 6))
    # cabelo vermelho em chamas
    d = ImageDraw.Draw(img)
    rnd = random.Random(4)
    for i in range(26):
        a = math.pi + (i + 0.5) * math.pi / 26
        x0 = 720 + math.cos(a) * 76; y0 = 250 + math.sin(a) * 68
        x1 = 720 + math.cos(a + rnd.uniform(-0.18, 0.18)) * rnd.uniform(128, 176)
        y1 = 250 + math.sin(a) * rnd.uniform(118, 172)
        d.polygon([(x0 - 9, y0 + 6), (x1, y1), (x0 + 9, y0 + 6)], fill=rgba((210, 66, 28), 245))
        d.line([(x0, y0), (x1, y1)], fill=rgba((240, 120, 44), 220), width=4)
    d.ellipse([676, 240, 700, 264], fill=rgba((255, 170, 60), 255))
    d.ellipse([748, 240, 772, 264], fill=rgba((255, 170, 60), 255))
    d.arc([682, 268, 762, 320], 20, 160, fill=rgba((10, 6, 5), 255), width=6)
    d.rectangle([0, 580, W, H], fill=rgba((8, 12, 9), 255))
    for i in range(12):
        y = 586 + i * 11; d.line([(0, y), (W, y)], fill=rgba((26, 40, 30), 110), width=2)
    save(img, 'chefe_curupira.png')

    # ---------- Boitatá (Lagoa Preta) ----------
    img = scene([(0, (5, 7, 16)), (0.45, (14, 18, 40)), (0.68, (30, 32, 68)), (0.74, (10, 12, 24)), (1, (5, 7, 14))],
                (150, 170, 230), (360, 180), 280, 110)
    d = ImageDraw.Draw(img)
    d.ellipse([360 - 86, 180 - 86, 360 + 86, 180 + 86], fill=rgba((214, 218, 236), 235))
    d.ellipse([360 - 110, 180 - 110, 360 + 110, 180 + 110], outline=rgba((110, 120, 170), 150), width=8)
    d.rectangle([0, 520, W, H], fill=rgba((8, 10, 22), 255))
    for i in range(24):
        y = 526 + i * 9; rnd = random.Random(20 + i)
        x = rnd.randint(-40, W - 100); l = rnd.randint(60, 240)
        d.line([(x, y), (x + l, y)], fill=rgba((70, 82, 130), 90), width=3)
    rnd = random.Random(31)
    for _ in range(26):
        x = rnd.randint(0, W); y = rnd.randint(540, 700)
        d.line([(x - 10, y), (x + 10, y)], fill=rgba((196, 206, 230), 120), width=3)
    # corpo da serpente em S
    trilha = []
    for k in range(60):
        t = k / 59
        x = 120 + t * 1200
        y = 520 - math.sin(t * math.pi * 2.2) * 150 - t * 110
        trilha.append((x, y))
    img.alpha_composite(radial((W, H), (720, 330), 430, (224, 90, 40), 2.0, 90))
    mm = Image.new('L', (W, H), 0); md = ImageDraw.Draw(mm)
    for i in range(len(trilha) - 1):
        w = 96 - i * 1.1
        md.line([trilha[i], trilha[i + 1]], fill=255, width=int(max(28, w)))
    md.ellipse([1036, 150, 1226, 300], fill=255)  # cabeça
    hatch_fill(img, mm, (120, 56, 26), 9, 50, 3, 130, fill=(22, 18, 22))
    big = mm.filter(ImageFilter.MaxFilter(11)); ring = ImageChops.subtract(big, mm)
    lay = Image.new('RGBA', (W, H), rgba((224, 102, 42), 220)); lay.putalpha(ring); img.alpha_composite(lay)
    # manchas de brasa ao longo do corpo
    d = ImageDraw.Draw(img)
    for i in range(0, len(trilha), 3):
        x, y = trilha[i]; r = 12 + (i % 4) * 3
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgba((224, 102, 42), 230))
        d.ellipse([x - r * 0.45, y - r * 0.45, x + r * 0.45, y + r * 0.45], fill=rgba((250, 190, 90), 250))
    # cabeça: olhos e língua de fogo
    d.ellipse([1070, 190, 1102, 220], fill=rgba((255, 200, 70), 255))
    d.ellipse([1150, 178, 1180, 206], fill=rgba((255, 200, 70), 255))
    d.polygon([(1216, 250), (1300, 286), (1232, 280), (1286, 318), (1210, 286)], fill=rgba(BRASA, 245))
    for x in (210, 520, 900, 1290):
        d.polygon([(x - 26, 528), (x, 420 - (x % 90)), (x + 26, 528)], fill=rgba((40, 44, 80), 230))
    save(img, 'chefe_boitata.png')

    # ---------- O Cramulhão (Coração do Sertão) ----------
    img = scene([(0, (12, 4, 5)), (0.35, (46, 10, 10)), (0.64, (140, 30, 16)), (0.74, (56, 14, 10)), (1, (10, 5, 5))],
                (255, 110, 40), (720, 470), 520, 140)
    d = ImageDraw.Draw(img)
    for i in range(14):
        x = 60 + i * 100; h = 120 + (i * 37) % 150
        d.polygon([(x - 34, 540), (x + ((i * 13) % 30) - 15, 540 - h), (x + 34, 540)], fill=rgba((70, 18, 10), 150))
    img.alpha_composite(radial((W, H), (720, 430), 330, (255, 140, 50), 2.2, 170))
    def cram(md):
        md.polygon([(420, 580), (520, 380), (640, 300), (800, 300), (920, 380), (1020, 580)], fill=255)  # tronco/ombros
        md.ellipse([604, 176, 836, 396], fill=255)                                                      # cabeça
        md.polygon([(470, 400), (330, 520), (360, 566), (520, 470)], fill=255)                          # braços
        md.polygon([(970, 400), (1110, 520), (1080, 566), (920, 470)], fill=255)
        for s in (-1, 1):
            bx = 720 + s * 74
            md.polygon([(bx, 232), (bx + s * 40, 150), (bx + s * 100, 80), (bx + s * 86, 150), (bx + s * 30, 262)], fill=255)  # chifres
        md.polygon([(560, 420), (480, 380), (470, 430), (540, 470)], fill=255)  # garras
        md.polygon([(880, 420), (960, 380), (970, 430), (900, 470)], fill=255)
    sil(img, cram, (14, 6, 6), (150, 44, 22), True, 9, 35, 130, outline=(60, 14, 8))
    d = ImageDraw.Draw(img)
    # coroa de espinhos
    for i in range(7):
        x = 630 + i * 30; h = 46 + (i * 17) % 30
        d.polygon([(x - 10, 196 + abs(3 - i) * 9), (x, 196 - h), (x + 10, 196 + abs(3 - i) * 9)], fill=rgba((14, 6, 6), 255))
    # olhos e boca de brasa
    d.polygon([(648, 262), (700, 280), (654, 292)], fill=rgba((255, 200, 70), 255))
    d.polygon([(792, 262), (740, 280), (786, 292)], fill=rgba((255, 200, 70), 255))
    d.polygon([(664, 330), (776, 330), (720, 372)], fill=rgba((224, 80, 30), 255))
    for x in range(672, 770, 16):
        d.polygon([(x, 331), (x + 8, 352), (x + 16, 331)], fill=rgba((246, 214, 150), 245))
    img.alpha_composite(radial((W, H), (720, 290), 190, (255, 140, 50), 2.0, 90))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 580, W, H], fill=rgba((10, 5, 5), 255))
    for i in range(12):
        y = 588 + i * 11; d.line([(0, y), (W, y)], fill=rgba((90, 22, 12), 110), width=3)
    save(img, 'chefe_cramulhao.png')


def rnd_i(i):
    return ((i * 37) % 13) - 6


def main():
    make_capa()
    make_ui_icons()
    make_retratos()
    make_bosses()
    print('Arte gerada em', OUT, '->', ', '.join(sorted(f for f in os.listdir(OUT) if f.endswith('.png'))))


if __name__ == '__main__':
    main()
