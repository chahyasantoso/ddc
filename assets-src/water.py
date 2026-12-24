"""Masks for the full-screen waterfall photos: where water falls (red) and where it lies (green).

The photo shader only moves pixels inside these masks, so nothing but water ever moves; everyone in the
photos is cut out with a margin wider than the largest shift.

  python water.py <folder with the photos> <out folder> [--look sheet.jpg]
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = sys.argv[1], sys.argv[2]
W, H = 320, 240
# Shapes in thumbnail points, 530 x 398: falls, pools, and people to leave alone.
P = {
    "04-purwokerto-07": dict(falls=[[(372, 128), (338, 165), (300, 215), (283, 300), (364, 308), (368, 190), (378, 140)]], pools=[[(0, 340), (60, 322), (190, 305), (205, 320), (110, 350), (90, 372), (0, 385)]], people=[]),
    "04-purwokerto-15": dict(falls=[[(70, 136), (182, 132), (196, 214), (60, 222)], [(310, 80), (398, 76), (398, 116), (306, 116)], [(292, 22), (342, 22), (342, 84), (292, 84)]], pools=[[(0, 212), (200, 214), (318, 250), (318, 340), (150, 318), (0, 275)]], people=[[(322, 168), (420, 168), (425, 398), (318, 398)]]),
    "04-purwokerto-16": dict(falls=[[(148, 10), (196, 10), (196, 88), (150, 88)], [(184, 88), (402, 84), (402, 170), (184, 166)], [(66, 150), (530, 145), (530, 235), (62, 235)], [(200, 236), (530, 228), (530, 398), (200, 398)]], pools=[], people=[[(118, 112), (160, 112), (160, 232), (118, 232)]]),
    "04-purwokerto-17": dict(falls=[[(218, 18), (306, 18), (308, 268), (214, 268)]], pools=[[(180, 276), (530, 268), (530, 398), (0, 398), (0, 300)]], people=[[(176, 200), (256, 200), (262, 398), (172, 398)]]),
    "04-purwokerto-18": dict(falls=[[(148, 24), (312, 18), (312, 252), (150, 252)], [(402, 262), (530, 262), (530, 318), (400, 318)]], pools=[[(0, 330), (530, 308), (530, 384), (0, 384)]], people=[[(242, 204), (304, 204), (304, 398), (242, 398)]]),
    "04-purwokerto-21": dict(falls=[[(0, 150), (530, 145), (530, 398), (0, 398)], [(222, 104), (268, 104), (268, 168), (222, 168)], [(272, 88), (300, 88), (300, 168), (272, 168)]], pools=[], people=[[(126, 164), (304, 164), (346, 262), (346, 310), (170, 310), (176, 230), (126, 200)]]),
}


def area(shapes, blur, grow=0):
    im = Image.new("L", (530, 398)); d = ImageDraw.Draw(im)
    for s in shapes:
        d.polygon(s, fill=255)
    im = im.resize((W, H))
    if grow:
        im = im.filter(ImageFilter.MaxFilter(grow * 2 + 1))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), float) / 255


os.makedirs(out, exist_ok=True)
urls = {p["file"]: p["url"] for c in json.load(open(f"{src}/photos.json")) for p in c["photos"]}
names, looks = [], []
for name, s in P.items():
    im = Image.open(f"{src}/{name}.webp").convert("RGB").resize((W, H), Image.LANCZOS)
    a = np.asarray(im, float) / 255
    light = a.mean(2); sat = (a.max(2) - a.min(2)) / np.maximum(a.max(2), 1e-3)
    white = np.clip((light - 0.42) / 0.22, 0, 1) * np.clip((0.42 - sat) / 0.2, 0, 1)
    white = np.asarray(Image.fromarray((white * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.6)), float) / 255
    keep = 1 - np.clip(area(s["people"], 1.2, 7) * 3, 0, 1)
    fall = white * area(s["falls"], 2) * keep
    pool = area(s["pools"], 5) * keep * np.clip((light - 0.2) / 0.2, 0, 1)
    m = np.stack([fall, pool, 0 * fall], 2)
    key = os.path.splitext(urls[name + ".webp"].split("/")[-1])[0]
    Image.fromarray((np.clip(m, 0, 1) * 255).astype("uint8")).save(f"{out}/{key}.webp", quality=70, method=6)
    names.append(key)
    looks.append(Image.fromarray((np.clip(a * 0.45 + m * [0.9, 0.7, 0], 0, 1) * 255).astype("uint8")).resize((530, 398)))
print(json.dumps(names))
if "--look" in sys.argv:
    S = Image.new("RGB", (1602, 802))
    for i, l in enumerate(looks):
        S.paste(l, ((i % 3) * 535, (i // 3) * 402))
    S.save(sys.argv[sys.argv.index("--look") + 1], quality=85)
