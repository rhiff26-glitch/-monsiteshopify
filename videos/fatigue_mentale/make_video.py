#!/usr/bin/env python3
"""Vidéo TikTok « La fatigue mentale » : voix off + sous-titres + illustrations animées.

Usage : python3 make_video.py            -> fatigue_mentale_tiktok.mp4
        python3 make_video.py --still 3 12 -> images de test
Dépendances : Pillow, numpy, ffmpeg. Voix off : voix_off.wav (même dossier).
"""
import math
import os
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
SS = 2
FPS = 30
VOICE_DUR = 37.04
DUR = 39.0
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "fatigue_mentale_tiktok.mp4")
VOICE = os.path.join(HERE, "voix_off.wav")
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

YELLOW = (255, 209, 102)
SOFT = (200, 205, 255)
RED = (255, 107, 107)
GREEN = (120, 220, 160)

# (début, fin, texte) ; *mot* = surligné
CAPTIONS = [
    (0.00, 2.10, "Pourquoi tu te sens *épuisé*…"),
    (2.10, 4.55, "alors que tu n'as *rien fait* de ta journée ?"),
    (4.55, 6.30, "Parce que ton *cerveau*, lui,"),
    (6.30, 8.70, "ne s'est pas arrêté une seule *seconde*."),
    (8.70, 10.50, "Chaque *pensée* que tu repousses…"),
    (10.50, 13.10, "chaque *message* auquel tu ne réponds pas…"),
    (13.10, 15.35, "chaque *décision* que tu remets à demain…"),
    (15.35, 17.15, "reste *ouverte* dans ta tête."),
    (17.15, 20.00, "Comme *50 onglets* ouverts sur ton téléphone."),
    (20.00, 21.35, "Ce n'est pas de la *paresse*."),
    (21.35, 24.60, "C'est ta *batterie mentale* qui se vide, en silence."),
    (24.60, 27.05, "Alors ce soir, essaie ça : prends *une feuille*"),
    (27.05, 29.80, "et écris *tout* ce qui tourne dans ta tête."),
    (29.80, 31.60, "*Tout.* Sans trier."),
    (31.60, 33.30, "Tu vas *fermer des onglets*."),
    (33.30, 35.45, "Et si cette vidéo t'a parlé…"),
    (35.45, DUR, "envoie-la à *quelqu'un* qui en a besoin."),
]

THOUGHTS = [  # (apparition, texte, x, y)
    (8.9, "Répondre à Léa", 300, 470),
    (9.5, "Prendre RDV", 790, 540),
    (10.6, "3 messages non lus", 330, 620),
    (11.4, "Payer la facture", 780, 700),
    (12.0, "Rappeler maman", 300, 780),
    (13.2, "Changer de job ?", 770, 860),
    (13.9, "Le sport… demain", 320, 940),
    (14.6, "Ranger l'appart", 770, 1030),
]


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def seg(t, a, b):
    return clamp((t - a) / (b - a))


def ease(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def back(x):
    x = clamp(x)
    c = 1.70158
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2


def font(size, bold=True):
    return ImageFont.truetype(FONT_B if bold else FONT_R, int(size))


# --------------------------------------------------------------------------
# Fond : dégradé nuit + bokeh qui dérive
# --------------------------------------------------------------------------
def make_gradient():
    y = np.linspace(0, 1, H)[:, None]
    top = np.array([16, 18, 48])
    bot = np.array([58, 28, 82])
    arr = (top * (1 - y) + bot * y)[:, None, :].repeat(W, axis=1)
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


GRAD = make_gradient()
rng = np.random.default_rng(3)
BOKEH = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(6, 26), rng.uniform(0.2, 1.0),
          rng.uniform(0, 6.28)) for _ in range(38)]
_sprite_cache = {}


def glow_sprite(r, color):
    key = (int(r), color)
    if key not in _sprite_cache:
        s = int(r * 4)
        im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse([s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r], fill=color)
        _sprite_cache[key] = im.filter(ImageFilter.GaussianBlur(r * 0.6))
    return _sprite_cache[key]


def background(t):
    img = GRAD.copy()
    for x, y, r, sp, ph in BOKEH:
        yy = (y - t * 25 * sp) % (H + 100) - 50
        xx = x + 20 * math.sin(t * 0.4 * sp + ph)
        a = int(60 + 50 * math.sin(t * 0.8 + ph))
        spr = glow_sprite(r, (180, 170, 255, a))
        img.alpha_composite(spr, (int(xx - spr.width / 2), int(yy - spr.height / 2)))
    return img


# --------------------------------------------------------------------------
# Dessin (sur une couche 2x pour l'anticrénelage)
# --------------------------------------------------------------------------
class Pen:
    def __init__(self, img):
        self.d = ImageDraw.Draw(img)

    def rect(self, x0, y0, x1, y1, fill=None, r=0, outline=None, w=0):
        self.d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], radius=r * SS, fill=fill,
                                 outline=outline, width=int(w * SS))

    def ellipse(self, cx, cy, rx, ry, fill=None, outline=None, w=0):
        self.d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=fill,
                       outline=outline, width=int(w * SS))

    def line(self, pts, fill, w):
        self.d.line([(x * SS, y * SS) for x, y in pts], fill=fill, width=int(w * SS), joint="curve")

    def text_c(self, cx, cy, txt, size, fill, bold=True):
        f = font(size * SS, bold)
        self.d.text((cx * SS, cy * SS), txt, font=f, fill=fill, anchor="mm")

    def arc(self, cx, cy, r, a0, a1, fill, w):
        self.d.arc([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], a0, a1, fill=fill,
                   width=int(w * SS))


def with_alpha(c, a):
    return (c[0], c[1], c[2], int(255 * clamp(a)))


def scene_hook(p, t, a):
    """Personne affalée : tête qui tombe + zZz."""
    cx, cy = 540, 760
    nod = 8 * math.sin(t * 1.6)
    p.ellipse(cx, cy + 210, 190, 150, with_alpha((120, 110, 200), a))  # corps
    p.ellipse(cx + nod, cy + 10, 120, 120, with_alpha((150, 140, 230), a))  # tête
    for s in (-1, 1):  # yeux fermés
        p.arc(cx + nod + s * 42, cy + 10, 22, 20, 160, with_alpha((40, 30, 80), a), 7)
    for i in range(3):
        ph = (t * 0.6 + i / 3) % 1
        p.text_c(cx + 160 + ph * 90, cy - 120 - ph * 160, "z", 40 + 30 * ph,
                 with_alpha(SOFT, a * (1 - ph)))


def scene_brain(p, t, a):
    """Esprit qui tourne à plein régime : orbite de pensées qui accélère."""
    cx, cy = 540, 760
    k = seg(t, 4.5, 8.7)
    p.ellipse(cx, cy, 150, 150, with_alpha((150, 140, 230), a))
    p.ellipse(cx, cy, 150, 150, outline=with_alpha(YELLOW, a * 0.8), w=5)
    for i in range(10):
        ang = t * (1.2 + 5 * k) + i * 0.628
        rr = 230 + 25 * math.sin(t * 3 + i)
        x, y = cx + rr * math.cos(ang), cy + rr * 0.65 * math.sin(ang)
        p.ellipse(x, y, 16, 16, with_alpha(YELLOW if i % 3 == 0 else SOFT, a))
    p.text_c(cx, cy, "24/7", 60, with_alpha((40, 30, 80), a))


def scene_thoughts(p, t, a):
    for t0, txt, x, y in THOUGHTS:
        if t < t0:
            continue
        s = back(seg(t, t0, t0 + 0.35))
        bob = 6 * math.sin(t * 2 + x)
        f = font(30 * SS)
        tw = p.d.textlength(txt, font=f) / SS
        w2, h2 = (tw / 2 + 28) * s, 38 * s
        yy = y + bob
        p.rect(x - w2, yy - h2, x + w2, yy + h2, with_alpha((255, 255, 255), a * 0.95), r=22 * s)
        p.ellipse(x - w2 + 8, yy - h2 + 8, 11 * s, 11 * s, with_alpha(RED, a))
        if s > 0.6:
            p.text_c(x, yy, txt, 30, with_alpha((40, 35, 70), a))


def phone(p, cx, cy, a, w=330, h=620):
    p.rect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, with_alpha((25, 25, 40), a), r=50,
           outline=with_alpha((170, 170, 210), a), w=6)
    p.rect(cx - 40, cy - h / 2 + 18, cx + 40, cy - h / 2 + 34, with_alpha((60, 60, 80), a), r=8)


def scene_tabs(p, t, a, closing=0.0):
    cx, cy = 540, 760
    phone(p, cx, cy, a)
    n = int(clamp(seg(t, 17.2, 19.4)) * 50) if closing == 0 else int(50 * (1 - closing))
    n = max(n, 0)
    cols = 5
    for i in range(min(n, 30)):
        r, c = divmod(i, cols)
        x = cx - 120 + c * 60
        y = cy - 230 + r * 75
        col = [(255, 140, 140), (140, 200, 255), (255, 210, 120), (170, 240, 180)][i % 4]
        p.rect(x - 24, y - 30, x + 24, y + 30, with_alpha(col, a), r=8)
    # badge compteur
    bx, by = cx + 165, cy - 300
    p.ellipse(bx, by, 62, 62, with_alpha(RED if closing < 0.99 else GREEN, a))
    p.text_c(bx, by, str(n), 50, with_alpha((255, 255, 255), a))


def scene_battery(p, t, a):
    cx, cy = 540, 740
    level = 0.8 - 0.75 * ease(seg(t, 20.2, 24.2))
    col = GREEN if level > 0.5 else (YELLOW if level > 0.22 else RED)
    p.rect(cx - 140, cy - 260, cx + 140, cy + 260, None, r=36, outline=with_alpha((230, 230, 255), a), w=12)
    p.rect(cx - 55, cy - 300, cx + 55, cy - 262, with_alpha((230, 230, 255), a), r=10)
    top = cy + 235 - 470 * level
    blink = 1 if level > 0.1 else (0.5 + 0.5 * math.sin(t * 12))
    p.rect(cx - 115, top, cx + 115, cy + 235, with_alpha(col, a * blink), r=22)
    p.text_c(cx, cy + 340, f"{int(level * 100)} %", 70, with_alpha(col, a))


def scene_paper(p, t, a):
    cx, cy = 540, 760
    tilt = 0
    p.rect(cx - 260, cy - 330, cx + 260, cy + 330, with_alpha((250, 246, 235), a), r=14)
    for i in range(10):
        y = cy - 250 + i * 55
        p.line([(cx - 220, y), (cx + 220, y)], with_alpha((190, 205, 235), a), 3)
    # lignes « écrites » qui apparaissent
    k = seg(t, 26.0, 31.4)
    lines = 9
    for i in range(lines):
        part = clamp(k * lines - i)
        if part <= 0:
            break
        y = cy - 268 + i * 55
        L = 380 * part * (0.75 + 0.25 * math.sin(i * 1.7))
        pts = [(cx - 210 + s, y + 6 * math.sin(s / 9 + i)) for s in np.linspace(0, L, 40)]
        if len(pts) > 1:
            p.line(pts, with_alpha((60, 70, 140), a), 6)
    # stylo
    i = min(lines - 1, int(k * lines))
    part = clamp(k * lines - i)
    px = cx - 210 + 380 * part * (0.75 + 0.25 * math.sin(i * 1.7))
    py = cy - 268 + i * 55
    if k < 1:
        p.line([(px, py), (px + 70, py - 110)], with_alpha(YELLOW, a), 18)
        p.line([(px, py), (px + 12, py - 20)], with_alpha((60, 60, 70), a), 8)


def scene_close(p, t, a):
    k = ease(seg(t, 31.7, 33.0))
    scene_tabs(p, t, a, closing=k)
    if k > 0.9:
        p.text_c(540, 1110, "✓", 90, with_alpha(GREEN, a * seg(t, 32.6, 33.0)))


def scene_share(p, t, a):
    cx, cy = 540, 760
    pulse = 1 + 0.06 * math.sin(t * 5)
    r = 170 * pulse
    p.ellipse(cx, cy, r, r, with_alpha((255, 255, 255), a * 0.12))
    p.ellipse(cx, cy, 130 * pulse, 130 * pulse, with_alpha(YELLOW, a))
    # flèche de partage
    p.line([(cx - 60, cy + 50), (cx - 60, cy - 10), (cx - 30, cy - 40), (cx + 50, cy - 40)],
           with_alpha((50, 35, 80), a), 22)
    p.line([(cx + 15, cy - 80), (cx + 60, cy - 40), (cx + 15, cy)], with_alpha((50, 35, 80), a), 22)
    # petits cœurs
    for i in range(4):
        ph = (t * 0.5 + i / 4) % 1
        x = cx + 220 * math.cos(i * 1.6 + 0.5)
        y = cy + 60 - ph * 280
        p.text_c(x, y, "♥", 50, with_alpha(RED, a * (1 - ph)))


SCENES = [  # (début, fin, fonction)
    (0.0, 4.6, scene_hook),
    (4.6, 8.75, scene_brain),
    (8.75, 17.15, scene_thoughts),
    (17.15, 20.05, scene_tabs),
    (20.05, 24.65, scene_battery),
    (24.65, 31.6, scene_paper),
    (31.6, 33.3, scene_close),
    (33.3, DUR + 1, scene_share),
]


def draw_scenes(t):
    layer = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    p = Pen(layer)
    for a0, a1, fn in SCENES:
        fade = 0.3
        if a0 - fade <= t <= a1 + fade:
            alpha = min(seg(t, a0 - fade, a0 + fade * 0.5), 1 - seg(t, a1 - fade * 0.5, a1 + fade))
            if alpha > 0:
                fn(p, t, alpha)
    return layer.resize((W, H), Image.LANCZOS)


# --------------------------------------------------------------------------
# Textes
# --------------------------------------------------------------------------
def parse(txt):
    out = []
    for w in txt.split(" "):
        hl = w.startswith("*") or w.endswith("*") or ("*" in w)
        out.append((w.replace("*", ""), hl))
    # surligner aussi les mots entre deux * séparés par des espaces
    res, inside = [], False
    for w in txt.split(" "):
        start = w.startswith("*")
        if start:
            inside = True
        res.append((w.replace("*", ""), inside))
        if w.rstrip(".,…:?!").endswith("*"):
            inside = False
    return res


def caption_layer(t):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # titre fixe
    tf = font(40)
    title = "LA FATIGUE MENTALE"
    tw = d.textlength(title, font=tf)
    d.rounded_rectangle([(W - tw) / 2 - 30, 200, (W + tw) / 2 + 30, 270], radius=35,
                        fill=(255, 255, 255, 40))
    d.text((W / 2, 235), title, font=tf, fill=(255, 255, 255, 230), anchor="mm")

    for a0, a1, txt in CAPTIONS:
        if a0 <= t < a1:
            k = ease(seg(t, a0, a0 + 0.2))
            size = 70
            f = font(size)
            words = parse(txt)
            space = d.textlength(" ", font=f)
            lines, cur, cw = [], [], 0
            for w, hl in words:
                ww = d.textlength(w, font=f)
                if cur and cw + space + ww > W - 140:
                    lines.append((cur, cw))
                    cur, cw = [], 0
                cur.append((w, hl, ww))
                cw += ww + (space if len(cur) > 1 else 0)
            lines.append((cur, cw))
            y = 1290 + (1 - k) * 25
            for ln, lw in lines:
                x = (W - lw) / 2
                for w, hl, ww in ln:
                    d.text((x, y), w, font=f, fill=(YELLOW if hl else (255, 255, 255)) + (int(255 * k),),
                           stroke_width=7, stroke_fill=(15, 10, 35, int(255 * k)))
                    x += ww + space
                y += int(size * 1.25)
    # barre de progression
    d.rounded_rectangle([60, H - 120, W - 60, H - 110], radius=5, fill=(255, 255, 255, 50))
    d.rounded_rectangle([60, H - 120, 60 + (W - 120) * clamp(t / DUR), H - 110], radius=5,
                        fill=YELLOW + (220,))
    return img


def render_frame(t):
    img = background(t)
    img.alpha_composite(draw_scenes(t))
    img.alpha_composite(caption_layer(t))
    return img.convert("RGB")


# --------------------------------------------------------------------------
# Audio : voix + nappe ambiante (ducking sous la voix)
# --------------------------------------------------------------------------
def load_voice():
    with wave.open(VOICE) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    # rééchantillonnage linéaire vers SR
    n = int(len(x) * SR / sr)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)


def pad(n):
    t = np.arange(n) / SR
    chords = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (130.81, 196.0, 261.63),
              (196.0, 246.94, 293.66)]  # Am F C G
    out = np.zeros(n)
    bar = 4.8
    for i in range(int(n / SR / bar) + 1):
        ch = chords[i % 4]
        s0, s1 = int(i * bar * SR), min(n, int((i + 1) * bar * SR + 1.2 * SR))
        tt = t[s0:s1] - i * bar
        envl = np.clip(tt / 1.5, 0, 1) * np.clip((bar + 1.2 - tt) / 1.2, 0, 1)
        for f in ch:
            for det in (-0.6, 0.6):
                out[s0:s1] += np.sin(2 * math.pi * (f + det) * tt) * envl * 0.12
            out[s0:s1] += np.sin(2 * math.pi * f / 2 * tt) * envl * 0.08
        # petite note de piano en arpège
        for j, f in enumerate(ch):
            ps = s0 + int((0.4 + j * 0.8) * SR)
            m = min(int(2.0 * SR), n - ps)
            if m > 0:
                tp = np.arange(m) / SR
                out[ps:ps + m] += (np.sin(2 * math.pi * f * 2 * tp) * np.exp(-tp * 2.5)) * 0.10
    return out


def build_audio():
    n = int(DUR * SR)
    v = np.zeros(n)
    voice = load_voice()
    off = int(0.0 * SR)
    v[off:off + len(voice)] += voice[: n - off]
    m = pad(n)
    # ducking : enveloppe de la voix lissée
    e = np.abs(v)
    k = int(0.25 * SR)
    e = np.convolve(e, np.ones(k) / k, mode="same")
    duck = 1 - 0.55 * np.clip(e / (e.max() + 1e-9) * 4, 0, 1)
    fade = np.clip((DUR - np.arange(n) / SR) / 1.5, 0, 1) * np.clip(np.arange(n) / SR / 0.8, 0, 1)
    mix = v * 1.0 + m * 0.35 * duck * fade
    return mix / (np.abs(mix).max() + 1e-9) * 0.9


def write_wav(path, a):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((a * 32767).astype(np.int16).tobytes())


def main():
    wav = OUT + ".mix.wav"
    write_wav(wav, build_audio())
    nframes = int(DUR * FPS)
    cmd = ["ffmpeg", "-y", "-loglevel", "error",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
           "-af", "loudnorm=I=-14:TP=-1.5", "-ar", "44100",
           "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", OUT]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(nframes):
        proc.stdin.write(render_frame(i / FPS).tobytes())
        if i % 150 == 0:
            print(f"frame {i}/{nframes}", flush=True)
    proc.stdin.close()
    proc.wait()
    os.remove(wav)
    print("OK ->", OUT)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--still":
        outdir = os.environ.get("STILL_DIR", HERE)
        for ts in sys.argv[2:]:
            render_frame(float(ts)).save(os.path.join(outdir, f"still_{ts}.png"))
    else:
        main()
