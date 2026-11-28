#!/usr/bin/env python3
"""Henüz özel fotoğraf kapağı olmayan videolar için benzersiz, tasarımlı geçici kapaklar üretir.

Her kapak: sınıfa göre renk, ünite/konuya göre değişen geometrik desen, konu ve hikâye adı.
Yapay zekâ veya kredi kullanmaz. Özel kapak (DIR/<id>.png) gelince onun yerini alır.

  python3 scripts/make-title-posters.py OUT_DIR [--skip DIR]
"""
import argparse, hashlib, json, math, subprocess, textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
W, H = 1280, 720
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT_R = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
PALETTE = {  # (koyu, açık, vurgu)
    '5': ('#0f4c3a', '#2f8f6b', '#f2cd6b'), '6': ('#123f5c', '#2f7fb0', '#ffd27a'),
    '7': ('#3b2f6b', '#6a5bb8', '#f7c96b'), '8': ('#5a2a3f', '#a2486f', '#ffd38a'),
    '9': ('#1f4a4f', '#3d8f8a', '#f6d27b'), '10': ('#4a3416', '#a1702e', '#fbe3a6'),
    '11': ('#2c3b63', '#5670b8', '#ffd98a'), '12': ('#3d2a54', '#7d55a8', '#f5cf7a'),
    'common': ('#0e3d33', '#1f7a62', '#f2cd6b'), 'university': ('#2a2f3a', '#56627a', '#f0c96b'),
}
LABEL = lambda g: 'ORTAK HİKÂYE' if g == 'common' else 'ÜNİVERSİTE' if g == 'university' else f'{g}. SINIF'


def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def star(draw, cx, cy, r, n, rot, color, width):
    pts = []
    for k in range(2 * n):
        rr = r if k % 2 == 0 else r * 0.45
        a = rot + math.pi * k / n
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    draw.polygon(pts, outline=color, width=width)


def poster(v, out):
    g = v.get('grade') or 'common'
    dark, light, accent = (hexrgb(c) for c in PALETTE.get(g, PALETTE['common']))
    seed = int(hashlib.sha256(v['id'].encode()).hexdigest(), 16)
    # yumuşak çapraz degrade (açı kimliğe göre değişir)
    import numpy as np
    ang = math.radians(20 + seed % 50)
    yy, xx = np.mgrid[0:H, 0:W]
    t = (xx * math.cos(ang) + yy * math.sin(ang)); t = (t - t.min()) / (t.max() - t.min())
    rgb = (np.array(dark)[None, None, :] * (1 - t[..., None]) + np.array(light)[None, None, :] * t[..., None]).astype('uint8')
    img = Image.fromarray(rgb, 'RGB')
    d = ImageDraw.Draw(img, 'RGBA')
    # konuya özgü geometrik desen (yıldızlar: sayı, boyut, konum ve dönüş kimliğe göre değişir)
    n = 6 + seed % 5
    for k in range(7 + (seed >> 8) % 6):
        s = seed >> (k * 7)
        cx = W * (0.45 + ((s % 1000) / 1000) * 0.6); cy = H * (((s >> 10) % 1000) / 1000)
        r = 60 + (s >> 20) % 170
        star(d, cx, cy, r, n, (s % 360) * math.pi / 180, (*accent, 40 + (s >> 3) % 50), 3)
        d.ellipse((cx - r * 0.25, cy - r * 0.25, cx + r * 0.25, cy + r * 0.25), outline=(255, 255, 255, 35), width=2)
    # okunabilirlik için sol tarafa koyu perde
    veil = Image.new('L', (W, H)); vd = ImageDraw.Draw(veil)
    for x in range(W):
        vd.line([(x, 0), (x, H)], fill=max(0, int(170 * (1 - x / (W * 0.75)))))
    img = Image.composite(Image.new('RGB', (W, H), tuple(int(c * 0.55) for c in dark)), img, veil.filter(ImageFilter.GaussianBlur(30)))
    d = ImageDraw.Draw(img, 'RGBA')
    # rozet
    f_badge = ImageFont.truetype(FONT, 30)
    tb = LABEL(g); bw = d.textlength(tb, font=f_badge)
    d.rounded_rectangle((70, 70, 70 + bw + 40, 70 + 56), radius=28, fill=(*accent, 255))
    d.text((90, 79), tb, font=f_badge, fill=dark)
    # konu ve başlık
    f_topic = ImageFont.truetype(FONT_R, 34); f_title = ImageFont.truetype(FONT, 72)
    topic = textwrap.shorten(v.get('topic', ''), 58, placeholder='…')
    lines = textwrap.wrap(v['title'], 21)[:3]
    y = (H - (50 + 88 * len(lines))) // 2 + 30
    d.text((72, y), topic, font=f_topic, fill=(*accent, 255))
    y += 58
    for line in lines:
        d.text((70, y), line, font=f_title, fill=(255, 255, 255))
        y += 88
    d.line((72, y + 18, 220, y + 18), fill=(*accent, 255), width=6)
    img.save(out, quality=90)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('out', type=Path); ap.add_argument('--skip', type=Path)
    a = ap.parse_args(); a.out.mkdir(parents=True, exist_ok=True)
    m = json.loads((ROOT / 'videos/manifest.json').read_text())['videos']
    skip = {p.stem for p in a.skip.glob('*.png')} if a.skip else set()
    n = 0
    for v in m.values():
        if v.get('visualStyle') == 'animation' or v['id'] in skip:
            continue
        poster(v, a.out / f"{v['id']}.png"); n += 1
    print(n, 'tasarımlı kapak üretildi')


if __name__ == '__main__':
    main()
