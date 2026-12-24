"""Draws the small pictures the Vario wears: seat net, speedometer, number plate. python textures.py overpass.ttf outdir"""
import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
font, out = sys.argv[1], sys.argv[2]
F = lambda s: ImageFont.truetype(font, s)

# Seat net: the honeycomb cover, one tile that repeats
W, H = 448, 388  # 4 x 4 cells of a hex grid: 112 wide, 97 high
S = 2
im = Image.new("RGB", (W * S, H * S), (16, 22, 92)); d = ImageDraw.Draw(im); hi = Image.new("L", im.size, 40); dh = ImageDraw.Draw(hi)
for r in range(-1, 6):
    for c in range(-1, 6):
        cx, cy = (c * 112 + (56 if r % 2 else 0)) * S, r * 97 * S
        for k, col, g in ((58, (38, 58, 214), 235), (44, (52, 78, 236), 255), (27, (12, 18, 74), 20)):
            pts = [(cx + k * S * math.cos(math.radians(60 * i + 30)), cy + k * S * math.sin(math.radians(60 * i + 30))) for i in range(6)]
            d.polygon(pts, fill=col); dh.polygon(pts, fill=g)
im.filter(ImageFilter.GaussianBlur(2)).resize((512, 512), Image.LANCZOS).save(f"{out}/net.png")

# Speedometer
N = 1024
im = Image.new("RGB", (N, N), (22, 24, 30)); d = ImageDraw.Draw(im); c = N / 2
d.ellipse((30, 30, N - 30, N - 30), fill=(205, 214, 224)); d.ellipse((250, 250, N - 250, N - 250), fill=(186, 197, 210))
A = lambda v: math.radians(150 + 240 * v / 140)
for v in range(0, 141, 2):
    big = v % 20 == 0; a = A(v); r0 = 392 if big else (418 if v % 10 == 0 else 436)
    d.line([c + r0 * math.cos(a), c + r0 * math.sin(a), c + 466 * math.cos(a), c + 466 * math.sin(a)], fill=(222, 74, 34) if v >= 80 or not big else (28, 30, 38), width=14 if big else 6)
for v in range(0, 141, 20):
    a = A(v); d.text((c + 322 * math.cos(a), c + 322 * math.sin(a)), str(v), font=F(88), fill=(28, 30, 38), anchor="mm")
d.text((c, 700), "km/h", font=F(58), fill=(60, 66, 80), anchor="mm")
d.rounded_rectangle((c - 130, 770, c + 130, 850), 14, fill=(28, 30, 38)); d.text((c, 812), "DDC", font=F(66), fill=(240, 244, 248), anchor="mm")
im.resize((512, 512), Image.LANCZOS).save(f"{out}/dial.png")

im = Image.new("RGB", (1000, 420), (20, 21, 24)); d = ImageDraw.Draw(im)
d.rounded_rectangle((16, 16, 983, 403), 34, outline=(236, 238, 240), width=9)
d.text((500, 176), "DDC 2026", font=F(196), fill=(236, 238, 240), anchor="mm"); d.text((500, 335), "SBY - BDG", font=F(92), fill=(236, 238, 240), anchor="mm")
im.resize((512, 215), Image.LANCZOS).save(f"{out}/plate.png")
