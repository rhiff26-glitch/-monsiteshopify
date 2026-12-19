#!/usr/bin/env python3
"""Vidéo TikTok drôle « Chef Chat » : animation 2D + bruitages, rendue par code.

Usage : python3 make_video.py [sortie.mp4]
Dépendances : Pillow, numpy, ffmpeg.
"""
import math
import os
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
SS = 2  # suréchantillonnage pour l'anticrénelage
FPS = 30
DUR = 12.5
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "chef_chat_tiktok.mp4")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

# Couleurs
ORANGE = (244, 163, 64)
ORANGE_D = (201, 111, 30)
CREAM = (255, 236, 205)
PINK = (242, 150, 160)
WALL = (190, 226, 222)
TILE = (170, 210, 206)
COUNTER = (120, 84, 60)
COUNTER_TOP = (235, 225, 210)
PAN = (55, 58, 64)
PAN_IN = (85, 88, 96)
CAKE = (232, 179, 90)
CAKE_D = (196, 132, 54)
WHITE = (255, 255, 255)
BLACK = (20, 20, 24)


# --------------------------------------------------------------------------
# Outils
# --------------------------------------------------------------------------
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def ease_in(x):
    x = clamp(x)
    return x ** 2


def lerp(a, b, x):
    return a + (b - a) * x


def seg(t, a, b):
    """Progression 0→1 de t entre a et b."""
    return clamp((t - a) / (b - a))


class Pen:
    """Dessine en coordonnées 1080x1920, rendu à SS fois la taille."""

    def __init__(self, img):
        self.d = ImageDraw.Draw(img)

    def _b(self, cx, cy, rx, ry):
        return [(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS]

    def ellipse(self, cx, cy, rx, ry, fill, outline=None, width=0):
        self.d.ellipse(self._b(cx, cy, rx, ry), fill=fill, outline=outline, width=int(width * SS))

    def circle(self, cx, cy, r, fill, outline=None, width=0):
        self.ellipse(cx, cy, r, r, fill, outline, width)

    def rect(self, x0, y0, x1, y1, fill, radius=0, outline=None, width=0):
        self.d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], radius=radius * SS,
                                 fill=fill, outline=outline, width=int(width * SS))

    def poly(self, pts, fill, outline=None, width=0):
        self.d.polygon([(x * SS, y * SS) for x, y in pts], fill=fill)
        if outline:
            p = [(x * SS, y * SS) for x, y in pts]
            self.d.line(p + [p[0]], fill=outline, width=int(width * SS), joint="curve")

    def line(self, pts, fill, width):
        self.d.line([(x * SS, y * SS) for x, y in pts], fill=fill, width=int(width * SS), joint="curve")
        r = width / 2
        for x, y in (pts[0], pts[-1]):
            self.circle(x, y, r, fill)

    def arc(self, cx, cy, rx, ry, a0, a1, fill, width):
        self.d.arc(self._b(cx, cy, rx, ry), a0, a1, fill=fill, width=int(width * SS))


# --------------------------------------------------------------------------
# Décor
# --------------------------------------------------------------------------
def draw_background(p):
    p.rect(0, 0, W, 1300, WALL)
    for y in range(0, 1300, 90):
        for x in range(-45 if (y // 90) % 2 else 0, W, 90):
            p.rect(x + 4, y + 4, x + 86, y + 86, TILE, radius=8)
    # fenêtre
    p.rect(90, 330, 400, 700, (255, 255, 255), radius=14)
    p.rect(105, 345, 385, 685, (150, 205, 250), radius=8)
    p.rect(240, 345, 252, 685, WHITE)
    p.rect(105, 508, 385, 520, WHITE)
    p.circle(330, 410, 35, (255, 230, 120))
    # étagère et pots
    p.rect(700, 520, 1010, 540, COUNTER)
    p.rect(730, 430, 800, 520, (230, 110, 90), radius=10)
    p.rect(830, 450, 890, 520, (120, 170, 110), radius=10)
    p.rect(920, 410, 980, 520, (250, 210, 110), radius=10)


def draw_counter(p):
    p.rect(-20, 1240, W + 20, 1300, COUNTER_TOP, radius=10)
    p.rect(0, 1300, W, H, COUNTER)
    for x in (60, 560):
        p.rect(x, 1380, x + 460, 1820, (138, 98, 72), radius=16)
        p.rect(x + 200, 1420, x + 260, 1440, (210, 190, 160), radius=8)
    # brûleur
    p.ellipse(820, 1255, 140, 22, (70, 70, 75))


# --------------------------------------------------------------------------
# Personnage
# --------------------------------------------------------------------------
def draw_hat(p, hx, hy, squash):
    """squash 1 = normal, 0.3 = écrasé."""
    band_top = hy - 225
    p.rect(hx - 125, band_top, hx + 125, band_top + 60, WHITE, radius=10, outline=(210, 210, 215), width=4)
    base = band_top + 5
    h = 150 * squash
    for dx, r in ((-85, 75), (85, 75), (0, 90)):
        p.ellipse(hx + dx, base - h * 0.55, r, r * (0.4 + 0.6 * squash), WHITE,
                  outline=(210, 210, 215), width=4)
    p.rect(hx - 125, band_top, hx + 125, band_top + 60, WHITE, radius=10)
    p.line([(hx - 110, band_top + 30), (hx + 110, band_top + 30)], (225, 225, 230), 4)


def draw_cat(p, st):
    hx, hy = st["hx"], st["hy"]

    # corps + tablier
    p.ellipse(540, 1190, 240, 230, ORANGE, outline=ORANGE_D, width=6)
    p.poly([(430, 1010), (650, 1010), (700, 1300), (380, 1300)], WHITE)
    p.rect(470, 1080, 610, 1150, (240, 240, 245), radius=12)

    # bras gauche posé sur le comptoir
    p.line([(360, 1080), (300, 1230)], ORANGE_D, 76)
    p.line([(360, 1080), (300, 1230)], ORANGE, 64)
    p.ellipse(300, 1240, 52, 34, CREAM, outline=ORANGE_D, width=5)

    # oreilles
    for s in (-1, 1):
        ear = [(hx + s * 185, hy - 70), (hx + s * 165, hy - 270), (hx + s * 50, hy - 175)]
        p.poly(ear, ORANGE, outline=ORANGE_D, width=6)
        inner = [(hx + s * 165, hy - 105), (hx + s * 155, hy - 225), (hx + s * 85, hy - 170)]
        p.poly(inner, PINK)

    # tête
    p.circle(hx, hy, 205, ORANGE, outline=ORANGE_D, width=7)
    for dx in (-45, 0, 45):
        p.line([(hx + dx, hy - 195), (hx + dx * 0.8, hy - 140)], ORANGE_D, 14)
    p.ellipse(hx, hy + 85, 120, 80, CREAM)

    # yeux
    look_x, look_y = st["look"]
    lid = st["lid"]  # 0 ouvert, 1 fermé à moitié
    eye_r = st.get("eye_scale", 1.0)
    for s in (-1, 1):
        ex, ey = hx + s * 80, hy - 15
        p.ellipse(ex, ey, 52 * eye_r, 62 * eye_r, WHITE, outline=BLACK, width=5)
        pr = 26 * (0.75 if st.get("shock") else 1.0)
        px, py = ex + look_x * 20, ey + look_y * 26
        p.circle(px, py, pr, BLACK)
        p.circle(px - 9, py - 10, 8, WHITE)
        if lid > 0:
            top = ey - 64 * eye_r
            p.rect(ex - 60, top - 10, ex + 60, top + lid * 62 * eye_r, ORANGE)
            p.line([(ex - 52, top + lid * 62 * eye_r), (ex + 52, top + lid * 62 * eye_r)], BLACK, 6)
        brow = st.get("brow", 0)  # >0 sourcils confiants
        if brow:
            y0 = ey - 85
            p.line([(ex - s * 50, y0 - 10 * brow), (ex + s * 45, y0 + 18 * brow)], ORANGE_D, 12)

    # nez, bouche, moustaches
    p.poly([(hx - 20, hy + 45), (hx + 20, hy + 45), (hx, hy + 68)], PINK)
    mouth = st.get("mouth", "smile")
    if mouth == "smile":
        p.arc(hx - 25, hy + 72, 25, 22, 0, 180, BLACK, 5)
        p.arc(hx + 25, hy + 72, 25, 22, 0, 180, BLACK, 5)
    elif mouth == "flat":
        p.line([(hx - 40, hy + 100), (hx + 40, hy + 100)], BLACK, 6)
    elif mouth == "o":
        p.ellipse(hx, hy + 108, 20, 26, (120, 40, 50), outline=BLACK, width=5)
    for s in (-1, 1):
        for dy in (-12, 12):
            p.line([(hx + s * 90, hy + 75 + dy), (hx + s * 200, hy + 65 + dy * 2.2)], (90, 60, 40), 4)

    # toque
    draw_hat(p, hx, hy, st["hat_squash"])

    # crêpe posée sur la tête
    if st["on_head"] > 0:
        k = st["on_head"]
        top = hy - 250
        p.ellipse(hx, top + 10, 215 * (1.15 - 0.15 * k), 60 * k + 15, CAKE, outline=CAKE_D, width=5)
        if k > 0.6:
            drip = (k - 0.6) / 0.4
            p.ellipse(hx - 190, top + 40 + 45 * drip, 45, 55 * drip + 10, CAKE, outline=CAKE_D, width=5)
            p.ellipse(hx + 150, top + 50 + 70 * drip, 55, 80 * drip + 10, CAKE, outline=CAKE_D, width=5)
            p.ellipse(hx + 95, top + 40 + 60 * drip, 40, 55 * drip + 10, CAKE)
        for dx, dy in ((-90, 0), (30, -15), (110, 10), (-20, 20)):
            p.ellipse(hx + dx, top + 10 + dy, 18, 8, CAKE_D)

    # bras droit + poêle
    pan_x, pan_y = st["pan"]
    paw = (pan_x - 205, pan_y - 5)
    p.line([(700, 1070), paw], ORANGE_D, 76)
    p.line([(700, 1070), paw], ORANGE, 64)
    p.line([(pan_x - 230, pan_y + 4), (pan_x - 140, pan_y)], (40, 40, 44), 26)
    p.ellipse(pan_x, pan_y + 10, 150, 48, PAN)
    p.ellipse(pan_x, pan_y, 136, 36, PAN_IN)
    p.ellipse(paw[0], paw[1], 46, 40, CREAM, outline=ORANGE_D, width=5)
    if st["cake_in_pan"]:
        p.ellipse(pan_x, pan_y - 4, 105, 26, CAKE, outline=CAKE_D, width=4)
        p.ellipse(pan_x - 30, pan_y - 6, 16, 6, CAKE_D)
        p.ellipse(pan_x + 40, pan_y - 2, 12, 5, CAKE_D)


def draw_flying_cake(p, x, y, phi):
    ry = 22 + 90 * abs(math.sin(phi))
    face = math.cos(phi) >= 0
    p.ellipse(x, y, 108, ry, CAKE if face else CAKE_D, outline=CAKE_D, width=5)
    if face and ry > 40:
        p.ellipse(x - 30, y - ry * 0.2, 18, ry * 0.18, CAKE_D)
        p.ellipse(x + 35, y + ry * 0.25, 14, ry * 0.14, CAKE_D)


def draw_steam(p, t, pan):
    px, py = pan
    for i in range(5):
        ph = (t * 0.9 + i / 5) % 1
        x = px - 80 + i * 40 + 15 * math.sin(t * 3 + i)
        y = py - 40 - ph * 220
        a = int(170 * (1 - ph))
        p.circle(x, y, 18 + 26 * ph, (255, 255, 255, a))


# --------------------------------------------------------------------------
# Scénario
# --------------------------------------------------------------------------
T_WIND, T_FLIP, T_GONE, T_FALL, T_HIT, T_ZOOM, T_END = 2.6, 3.2, 3.9, 6.6, 7.1, 8.0, 10.3


def state(t):
    st = dict(hx=540, hy=810, look=(0, 0), lid=0, hat_squash=1.0, on_head=0, mouth="smile",
              cake_in_pan=True, pan=(820, 1215), fly=None)
    if t < T_WIND:
        st["pan"] = (820 + 8 * math.sin(t * 9), 1215 + 5 * math.sin(t * 13))
        st["look"] = (0.6, 0.6)
    elif t < T_FLIP:
        k = seg(t, T_WIND, T_FLIP)
        st["pan"] = (820, 1215 + 40 * ease_out(k))
        st["brow"] = 1
        st["lid"] = 0.35
        st["look"] = (0.4, 0.2)
        st["hy"] = 810 + 10 * k
    elif t < T_GONE:
        k = seg(t, T_FLIP, T_GONE)
        st["pan"] = (820, 1255 - 110 * ease_out(min(1, k * 3)) + 70 * ease_in(max(0, k * 3 - 1) / 2))
        st["cake_in_pan"] = False
        y = lerp(1180, -250, ease_out(k))
        st["fly"] = (lerp(820, 640, k), y, k * 9)
        st["look"] = (0.3, -0.8 * k)
        st["mouth"] = "o"
    elif t < T_HIT:
        st["cake_in_pan"] = False
        st["pan"] = (820, 1215)
        st["look"] = (0.1 * math.sin(t * 2.5), -1.0)
        st["hy"] = 805
        st["mouth"] = "flat"
        if t > T_FALL:
            k = seg(t, T_FALL, T_HIT)
            st["fly"] = (lerp(600, 540, k), lerp(-250, 560, ease_in(k)), 9 + k * 4)
    else:
        st["cake_in_pan"] = False
        st["pan"] = (820, 1215)
        k = seg(t, T_HIT, T_HIT + 0.25)
        st["on_head"] = ease_out(k * 1.0) if k < 1 else 1
        st["on_head"] = max(0.35, st["on_head"])
        st["hat_squash"] = lerp(1.0, 0.3, ease_out(seg(t, T_HIT, T_HIT + 0.12)))
        st["hy"] = 810 + 25 * math.exp(-(t - T_HIT) * 8) * math.cos((t - T_HIT) * 40)
        st["mouth"] = "flat"
        if t < T_HIT + 0.8:
            st["shock"] = True
            st["eye_scale"] = 1.12
            st["look"] = (0, -0.4)
        else:
            k2 = seg(t, T_HIT + 0.8, T_ZOOM + 0.6)
            st["look"] = (lerp(0, 0, k2), lerp(-0.4, 0.15, k2))
            st["lid"] = lerp(0, 0.55, ease_out(k2))
    return st


CAPTIONS = [
    (0.2, 2.6, "POV : ton chat a regardé\nUN SEUL tuto cuisine"),
    (2.6, 3.9, "Confiance : 1000 %"),
    (4.2, 5.3, "..."),
    (5.3, 6.6, "Elle est où la crêpe ?"),
    (8.0, 10.3, "Il fait comme si\nc'était prévu"),
    (10.3, DUR, "Note du chef :\n0/20"),
]


def camera(t):
    """(zoom, cx, cy, shake_x, shake_y)"""
    z, cx, cy = 1.0, W / 2, H / 2
    if t >= T_ZOOM:
        k = ease_out(seg(t, T_ZOOM, T_ZOOM + 1.6))
        z = lerp(1.0, 1.8, k)
        cy = lerp(H / 2, 760, k)
        cx = W / 2
    if t >= T_END:
        z = 1.8 + 0.05 * math.sin((t - T_END) * 3)
        cy = 760
    sx = sy = 0
    if T_HIT <= t < T_HIT + 0.4:
        a = 30 * (1 - seg(t, T_HIT, T_HIT + 0.4))
        sx = a * math.sin(t * 90)
        sy = a * math.cos(t * 70)
    return z, cx, cy, sx, sy


def text_layer(t):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for a, b, txt in CAPTIONS:
        if a <= t < b:
            k = ease_out(seg(t, a, a + 0.18))
            size = int(84 * (0.7 + 0.3 * k)) if "0/20" not in txt else int(110 * (0.6 + 0.4 * k))
            font = ImageFont.truetype(FONT, size)
            widest = max(d.textlength(line, font=font) for line in txt.split("\n"))
            if widest > W - 100:
                size = int(size * (W - 100) / widest)
                font = ImageFont.truetype(FONT, size)
            y = 230 if "0/20" not in txt else 1380
            for line in txt.split("\n"):
                bw = d.textlength(line, font=font)
                d.text(((W - bw) / 2, y), line, font=font, fill=(255, 255, 255),
                       stroke_width=10, stroke_fill=(0, 0, 0))
                y += int(size * 1.2)
    # petit filigrane
    f = ImageFont.truetype(FONT, 34)
    d.text((40, H - 90), "@chef.michou", font=f, fill=(255, 255, 255, 200),
           stroke_width=4, stroke_fill=(0, 0, 0, 160))
    return img


def render_frame(t):
    big = Image.new("RGBA", (W * SS, H * SS), WALL)
    p = Pen(big)
    st = state(t)
    draw_background(p)
    draw_cat(p, st)
    draw_counter(p)
    # poêle redessinée devant le comptoir
    pan_x, pan_y = st["pan"]
    p.line([(pan_x - 230, pan_y + 4), (pan_x - 140, pan_y)], (40, 40, 44), 26)
    p.ellipse(pan_x, pan_y + 10, 150, 48, PAN)
    p.ellipse(pan_x, pan_y, 136, 36, PAN_IN)
    p.ellipse(pan_x - 205, pan_y - 5, 46, 40, CREAM, outline=ORANGE_D, width=5)
    if st["cake_in_pan"]:
        p.ellipse(pan_x, pan_y - 4, 105, 26, CAKE, outline=CAKE_D, width=4)
        p.ellipse(pan_x - 30, pan_y - 6, 16, 6, CAKE_D)
        if t < T_FLIP:
            steam = Image.new("RGBA", big.size, (0, 0, 0, 0))
            draw_steam(Pen(steam), t, st["pan"])
            big.alpha_composite(steam)
    if st["fly"]:
        x, y, phi = st["fly"]
        draw_flying_cake(Pen(big), x, y, phi)

    img = big.resize((W, H), Image.LANCZOS)
    z, cx, cy, sx, sy = camera(t)
    if z != 1.0 or sx or sy:
        cw, ch = W / z, H / z
        x0 = clamp(cx - cw / 2 + sx, 0, W - cw)
        y0 = clamp(cy - ch / 2 + sy, 0, H - ch)
        img = img.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + cw, y0 + ch))
    img.alpha_composite(text_layer(t))
    return img.convert("RGB")


# --------------------------------------------------------------------------
# Son
# --------------------------------------------------------------------------
rng = np.random.default_rng(7)


def env(n, a=0.005, r=0.1):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def add(buf, t0, sig, vol=1.0):
    i = int(t0 * SR)
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * vol


def pluck(freq, dur):
    n = int(dur * SR)
    period = int(SR / freq)
    ring = rng.uniform(-1, 1, period)
    out = np.empty(n)
    for k in range(n):
        out[k] = ring[k % period]
        ring[k % period] = 0.996 * 0.5 * (ring[k % period] + ring[(k + 1) % period])
    return out


def lowpass(x, alpha):
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def trombone(freq, dur, vib=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1 + vib * 0.03 * np.sin(2 * math.pi * 6 * t) * np.clip(t * 3, 0, 1))
    ph = 2 * math.pi * np.cumsum(f) / SR
    s = sum(np.sin(h * ph) / h ** 1.3 for h in range(1, 9))
    return s * env(n, 0.03, 0.12)


def build_audio():
    n = int(DUR * SR)
    a = np.zeros(n)

    # musique guillerette (pincée) jusqu'au lancer
    notes = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 988, 784, 659, 587,
             523, 659, 784, 659]
    for i, f in enumerate(notes):
        tt = 0.1 + i * 0.19
        if tt > T_GONE - 0.2:
            break
        add(a, tt, pluck(f, 0.35), 0.35)
        if i % 4 == 0:
            add(a, tt, pluck(f / 2, 0.5), 0.3)

    # grésillement de la poêle
    m = int(T_FLIP * SR)
    noise = rng.uniform(-1, 1, m)
    sizzle = np.diff(noise, prepend=0) * 0.5
    crackle = (rng.random(m) > 0.9993) * rng.uniform(0.5, 1, m)
    sizzle = sizzle * (0.6 + 0.4 * np.sin(np.arange(m) / SR * 7)) + crackle
    add(a, 0, sizzle * env(m, 0.3, 0.3), 0.09)

    # whoosh du lancer
    m = int(0.75 * SR)
    wn = rng.uniform(-1, 1, m)
    wn = lowpass(wn, 0.08) * 3
    add(a, T_FLIP, wn * np.sin(np.linspace(0, math.pi, m)) ** 2, 0.7)

    # tic-tac pendant l'attente
    for i, tt in enumerate(np.arange(4.1, 6.4, 0.5)):
        m = int(0.05 * SR)
        f = 2200 if i % 2 == 0 else 1600
        click = np.sin(2 * math.pi * f * np.arange(m) / SR) * np.exp(-np.arange(m) / SR * 120)
        add(a, tt, click, 0.5)

    # sifflement de chute
    m = int((T_HIT - 6.25) * SR)
    f = np.linspace(2200, 500, m)
    ph = 2 * math.pi * np.cumsum(f) / SR
    add(a, 6.25, np.sin(ph) * env(m, 0.05, 0.02), 0.25)

    # PLOP / splat
    m = int(0.45 * SR)
    tt = np.arange(m) / SR
    f = 220 * np.exp(-tt * 9) + 55
    plop = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-tt * 8)
    splat = lowpass(rng.uniform(-1, 1, m), 0.25) * np.exp(-tt * 18) * 2.5
    add(a, T_HIT, plop + splat, 0.95)

    # trombone triste
    t0 = 8.3
    for f, d, v in ((233.08, 0.42, 0), (220.0, 0.42, 0), (207.65, 0.42, 0), (196.0, 1.25, 1)):
        add(a, t0, trombone(f, d, v), 0.22)
        t0 += d + 0.04

    # ba-dum-tss
    def tom(f, dur=0.25):
        m = int(dur * SR)
        tt = np.arange(m) / SR
        return np.sin(2 * math.pi * f * (1 - 0.3 * tt) * tt) * np.exp(-tt * 14)

    add(a, 10.45, tom(160), 0.8)
    add(a, 10.62, tom(110), 0.8)
    m = int(1.4 * SR)
    cym = np.diff(rng.uniform(-1, 1, m), prepend=0) * np.exp(-np.arange(m) / SR * 3.2)
    add(a, 10.85, cym, 0.35)
    add(a, 10.85, tom(90, 0.3), 0.5)

    a /= max(1e-9, np.max(np.abs(a))) / 0.9
    return a


def write_wav(path, a):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((a * 32767).astype(np.int16).tobytes())


# --------------------------------------------------------------------------
def main():
    wav = OUT + ".wav"
    write_wav(wav, build_audio())
    nframes = int(DUR * FPS)
    cmd = ["ffmpeg", "-y", "-loglevel", "error",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", wav,
           "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
           "-af", "acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-14:TP=-1.5", "-ar", "44100",
           "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", OUT]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(nframes):
        proc.stdin.write(render_frame(i / FPS).tobytes())
        if i % 60 == 0:
            print(f"frame {i}/{nframes}", flush=True)
    proc.stdin.close()
    proc.wait()
    os.remove(wav)
    print("OK ->", OUT)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--still":
        for ts in sys.argv[2:]:
            render_frame(float(ts)).save(os.path.join(HERE, f"still_{ts}.png"))
    else:
        main()
