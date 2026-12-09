"""Generate PWA icons (neon ring with "1%"). Usage: python tools/make_icons.py"""
import glob
import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "icons")
COLORS = [(255, 43, 214), (138, 92, 255), (45, 226, 230), (255, 43, 214)]


def find_font():
    for pat in ["/usr/share/fonts/**/DejaVuSans-Bold.ttf", "/usr/share/fonts/**/*Bold*.ttf", "/usr/share/fonts/**/*.ttf"]:
        hits = glob.glob(pat, recursive=True)
        if hits:
            return hits[0]
    return None


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def ring_color(angle):
    t = (angle % 360) / 360 * (len(COLORS) - 1)
    i = int(t)
    return lerp(COLORS[i], COLORS[min(i + 1, len(COLORS) - 1)], t - i)


def make(size, pad_ratio=0.0, name="icon.png"):
    s = size * 4  # supersample
    img = Image.new("RGB", (s, s), (20, 0, 58))
    d = ImageDraw.Draw(img)
    # radial background
    for r in range(s // 2, 0, -4):
        t = r / (s / 2)
        d.ellipse([s / 2 - r * 1.2, s / 2 - r * 1.2, s / 2 + r * 1.2, s / 2 + r * 1.2], fill=lerp((58, 10, 122), (12, 0, 32), t))
    pad = s * (0.14 + pad_ratio)
    box = [pad, pad, s - pad, s - pad]
    width = int(s * 0.07)
    glow = Image.new("RGB", (s, s), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for a in range(0, 360, 2):
        col = ring_color(a)
        d.arc(box, a, a + 3, fill=col, width=width)
        gd.arc(box, a, a + 3, fill=col, width=width * 2)
    glow = glow.filter(ImageFilter.GaussianBlur(s * 0.03))
    img = Image.blend(img, Image.composite(glow, img, glow.convert("L")), 0.5)
    d = ImageDraw.Draw(img)
    for a in range(0, 360, 2):
        d.arc(box, a, a + 3, fill=ring_color(a), width=width)
    font_path = find_font()
    fsize = int((s - 2 * pad) * 0.42)
    font = ImageFont.truetype(font_path, fsize) if font_path else ImageFont.load_default()
    d.text((s / 2, s / 2), "1%", font=font, fill=(255, 255, 255), anchor="mm")
    img = img.resize((size, size), Image.LANCZOS)
    img.save(os.path.join(OUT, name))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    make(192, name="icon-192.png")
    make(512, name="icon-512.png")
    make(512, pad_ratio=0.08, name="icon-maskable-512.png")
    make(180, name="apple-touch-icon.png")
    print("icons written to", os.path.abspath(OUT))
