"""Bakes the relief of Java that the page rides over.

Real: the coastline (Natural Earth 10m, npm `world-atlas`) and the place and height of each volcano.
Made up: everything between them (ridges, valleys, plains), shaped by a rain-drop erosion run.

  python terrain.py land-10m.json ../public/ride

Writes java-height.png: R = high byte, G = low nibble of the height, B = carved valleys (0 dry, 255 river).
"""
import json, sys
import numba
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

LON0, LON1, LAT0, LAT1 = 105.0, 114.8, -8.9, -5.7  # keep in step with src/ride/data/geo.ts
W, H = 1536, 502
MAX_M = 3800.0

# name, lat, lon, height in m, base radius in km
PEAKS = [
    ("Karang", -6.27, 106.04, 1778, 13), ("Salak", -6.72, 106.73, 2211, 15), ("Gede", -6.78, 106.98, 2958, 20),
    ("Halimun", -6.75, 106.45, 1929, 20), ("Tangkuban Parahu", -6.77, 107.60, 2084, 16), ("Burangrang", -6.78, 107.52, 2050, 8),
    ("Bukit Tunggul", -6.81, 107.73, 2208, 10), ("Patuha", -7.16, 107.40, 2434, 14), ("Malabar", -7.13, 107.65, 2343, 13),
    ("Papandayan", -7.32, 107.73, 2665, 13), ("Cikuray", -7.32, 107.86, 2821, 11), ("Guntur", -7.14, 107.84, 2249, 10),
    ("Galunggung", -7.25, 108.06, 2168, 14), ("Telaga Bodas", -7.21, 108.07, 2201, 9), ("Sawal", -7.20, 108.26, 1764, 11),
    ("Tampomas", -6.77, 107.95, 1684, 9), ("Ciremai", -6.89, 108.41, 3078, 18), ("Slamet", -7.24, 109.21, 3428, 24),
    ("Prau", -7.19, 109.92, 2565, 14), ("Rogojembangan", -7.12, 109.72, 2177, 15), ("Sindoro", -7.30, 109.99, 3136, 13),
    ("Sumbing", -7.38, 110.07, 3371, 14), ("Ungaran", -7.18, 110.33, 2050, 13), ("Telomoyo", -7.37, 110.40, 1894, 7),
    ("Merbabu", -7.45, 110.44, 3145, 12), ("Merapi", -7.54, 110.45, 2910, 13), ("Lawu", -7.63, 111.19, 3265, 19),
    ("Muria", -6.62, 110.88, 1602, 16), ("Wilis", -7.81, 111.76, 2563, 20), ("Kelud", -7.93, 112.31, 1731, 15),
    ("Kawi", -7.92, 112.45, 2551, 14), ("Arjuno", -7.77, 112.59, 3339, 15), ("Penanggungan", -7.61, 112.62, 1653, 6),
    ("Semeru", -8.11, 112.92, 3676, 17), ("Tengger", -7.94, 112.95, 2329, 17), ("Lemongan", -7.98, 113.34, 1651, 11),
    ("Argopuro", -7.97, 113.57, 3088, 20), ("Raung", -8.12, 114.04, 3332, 18), ("Ijen", -8.06, 114.24, 2799, 15),
    ("Baluran", -7.85, 114.37, 1247, 9),
]
# lat, lon, height in m, radius in km: broad highlands and hill country
SWELLS = [
    (-7.05, 107.65, 760, 42), (-7.35, 107.3, 700, 45), (-7.3, 108.0, 500, 35), (-6.9, 106.7, 480, 45), (-7.25, 109.8, 620, 38),
    (-7.15, 109.3, 420, 34), (-7.3, 110.3, 520, 26), (-7.05, 108.7, 260, 34), (-7.95, 110.6, 230, 30), (-8.1, 111.2, 420, 34),
    (-8.15, 111.8, 360, 30), (-8.2, 112.4, 330, 34), (-7.95, 112.6, 420, 26), (-7.35, 111.7, 110, 40), (-7.3, 112.2, 80, 30),
    (-6.95, 111.4, 190, 38), (-7.45, 109.75, 240, 24), (-8.35, 113.3, 260, 30), (-6.95, 107.1, 380, 30), (-7.45, 108.4, 260, 32),
]

land_file, out = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(1945)
KM_X = (LON1 - LON0) * 110.4 / W
KM_Y = (LAT1 - LAT0) * 110.6 / H


def decode(topo):
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        a = np.cumsum(np.array(arc), axis=0).astype(float)
        arcs.append(np.stack([a[:, 0] * sx + tx, a[:, 1] * sy + ty], 1))
    for g in topo["objects"]["land"]["geometries"]:
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        for poly in polys:
            yield np.concatenate([arcs[i] if i >= 0 else arcs[~i][::-1] for i in poly[0]])


SS = 4
img = Image.new("L", (W * SS, H * SS), 0)
draw = ImageDraw.Draw(img)
for ring in decode(json.load(open(land_file))):
    if ring[:, 0].max() < LON0 or ring[:, 0].min() > LON1 or ring[:, 1].max() < LAT0 or ring[:, 1].min() > LAT1:
        continue
    draw.polygon([((x - LON0) / (LON1 - LON0) * W * SS, (LAT1 - y) / (LAT1 - LAT0) * H * SS) for x, y in ring], fill=255)
land = np.asarray(img.resize((W, H), Image.BOX), np.float32) / 255
inside = land > 0.5
shore = ndi.distance_transform_edt(inside) * KM_X - ndi.distance_transform_edt(~inside) * KM_X  # km, + on land
# Sumatra's tip and Bali stay low: the ride never goes there.
lon = np.linspace(LON0, LON1, W, endpoint=False)[None, :].repeat(H, 0)
lat = np.linspace(LAT1, LAT0, H, endpoint=False)[:, None].repeat(W, 1)


def noise(scale_km, seed):
    r = np.random.default_rng(seed)
    gw, gh = int(W * KM_X / scale_km) + 4, int(H * KM_Y / scale_km) + 4
    g = r.standard_normal((gh, gw)).astype(np.float32)
    ys = np.arange(H) * KM_Y / scale_km + 1; xs = np.arange(W) * KM_X / scale_km + 1
    return ndi.map_coordinates(g, np.meshgrid(ys, xs, indexing="ij"), order=3)


def ridged(scale, octaves, seed):
    total, amp = np.zeros((H, W), np.float32), 1.0
    for o in range(octaves):
        total += amp * (1 - np.abs(noise(scale / 2**o, seed + o)) * 0.9); amp *= 0.5
    return total / 1.9


warpx, warpy = noise(18, 5) * 3.0, noise(18, 6) * 3.0
h = np.clip(shore, 0, 12) * 3.0  # the plains rise 3 m for each km inland
for la, lo, m, r in SWELLS:
    d = np.hypot((lon - lo) * 110.4 + warpx * 2, (lat - la) * 110.6 + warpy * 2) / r
    h = np.maximum(h, 0) + m * np.exp(-(d**2) * 1.6)
hills = np.clip(h / 700, 0, 1)
h *= 1 + 0.75 * hills * (ridged(16, 5, 20) - 0.45)
soft = h.copy()
for i, (_, la, lo, m, r) in enumerate(PEAKS):
    dx, dy = (lon - lo) * 110.4, (lat - la) * 110.6
    d = np.hypot(dx + warpx * 0.35, dy + warpy * 0.35)
    ang = np.arctan2(dy, dx)
    p = np.random.default_rng(i + 60)
    gully = sum(np.cos(ang * k + p.uniform(0, 6.3) + d * p.uniform(-0.12, 0.12)) / (1 + k * 0.08) for k in (7, 11, 17, 23, 31))
    u = d / r
    cone = np.exp(-u * 1.85) * (1 + 0.035 * gully * np.clip(u * 3, 0, 1) * np.exp(-u))
    crater = 1 - 0.10 * np.exp(-(d / 0.75) ** 2)
    base = ndi.map_coordinates(soft, [[(LAT1 - la) / (LAT1 - LAT0) * H], [(lo - LON0) / (LON1 - LON0) * W]], order=1)[0]
    body = (m - base) * cone * crater * np.clip((1.9 - u) / 0.7, 0, 1)
    h = np.maximum(h, soft + body) * 0.86 + (h + body * 0.0) * 0.14
h *= np.clip(shore / 2.2, 0, 1) ** 0.7
h[~inside] = 0


@numba.njit(cache=True)
def droplets(b, inside, count, seed):
    """Rain drops that run downhill, dig where they speed up and leave soil where they slow down."""
    np.random.seed(seed)
    H_, W_ = b.shape
    seen = np.zeros((H_, W_), np.float32)
    ox = np.array([0, 1, 0, -1, 0, 1, 1, -1, -1]); oy = np.array([0, 0, 1, 0, -1, 1, -1, 1, -1])
    ow = np.array([0.28, 0.12, 0.12, 0.12, 0.12, 0.06, 0.06, 0.06, 0.06])
    for _ in range(count):
        x = np.random.random() * (W_ - 4) + 2; y = np.random.random() * (H_ - 4) + 2
        if not inside[int(y), int(x)] or b[int(y), int(x)] < np.random.random() * 0.35:
            continue
        dx = 0.0; dy = 0.0; speed = 1.0; water = 1.0; soil = 0.0
        for _step in range(90):
            i = int(x); j = int(y); fx = x - i; fy = y - j
            a = b[j, i]; c = b[j, i + 1]; d = b[j + 1, i]; e = b[j + 1, i + 1]
            gx = (c - a) * (1 - fy) + (e - d) * fy; gy = (d - a) * (1 - fx) + (e - c) * fx
            here = a * (1 - fx) * (1 - fy) + c * fx * (1 - fy) + d * (1 - fx) * fy + e * fx * fy
            dx = dx * 0.12 - gx * 0.88; dy = dy * 0.12 - gy * 0.88
            n = np.hypot(dx, dy)
            if n < 1e-7:
                break
            dx /= n; dy /= n; x += dx; y += dy
            i2 = int(x); j2 = int(y)
            if i2 < 2 or j2 < 2 or i2 > W_ - 4 or j2 > H_ - 4 or not inside[j2, i2]:
                break
            seen[j2, i2] += water
            fx2 = x - i2; fy2 = y - j2
            there = b[j2, i2] * (1 - fx2) * (1 - fy2) + b[j2, i2 + 1] * fx2 * (1 - fy2) + b[j2 + 1, i2] * (1 - fx2) * fy2 + b[j2 + 1, i2 + 1] * fx2 * fy2
            fall = there - here
            cap = max(-fall, 0.0008) * speed * water * 9.0
            if soil > cap or fall > 0:
                drop = min(fall, soil) if fall > 0 else (soil - cap) * 0.25
                soil -= drop
                b[j, i] += drop * (1 - fx) * (1 - fy); b[j, i + 1] += drop * fx * (1 - fy)
                b[j + 1, i] += drop * (1 - fx) * fy; b[j + 1, i + 1] += drop * fx * fy
            else:
                dig = min((cap - soil) * 0.32, -fall, max(0.0, (here - 0.006) * 0.5))
                for k in range(9):
                    b[j + oy[k], i + ox[k]] -= dig * ow[k]
                soil += dig
            speed = np.sqrt(max(0.0, speed * speed - fall * 5.0)); water *= 0.985
    return seen


carved = np.ascontiguousarray(h.astype(np.float32) / 1000)
carved *= 1 + 0.10 * (ridged(7, 4, 90) - 0.5) * np.clip(carved / 0.5, 0, 1)
flow = droplets(carved, inside, 1_100_000, 7)
carved = np.maximum(carved, np.clip(shore, 0, 4) * 0.003)
carved = ndi.gaussian_filter(np.maximum(carved, 0), 0.45) * 1000
for _, la, lo, m, r in PEAKS:  # the summits keep their real height
    y, x = int((LAT1 - la) / (LAT1 - LAT0) * H), int((lo - LON0) / (LON1 - LON0) * W)
    d = np.hypot((lon - lo) * 110.4, (lat - la) * 110.6)
    top = carved[max(0, y - 2):y + 3, max(0, x - 2):x + 3].max()
    carved *= 1 + (m / top - 1) * np.exp(-((d / (r * 0.42)) ** 2))
carved[~inside] = 0
flow = np.log1p(flow)
flow -= ndi.gaussian_filter(flow, 5)
river = np.clip(flow / np.percentile(flow[inside], 99.5), 0, 1) ** 1.3
# Sea floor: negative heights are not stored, so the shore distance goes in blue under water.
blue = np.where(inside, river * 255, np.clip(-shore / 40, 0, 1) * 255)
v = np.clip(carved / MAX_M, 0, 1)
v = np.where(inside, np.maximum(v, 6 / 4095), 0)
q = np.round(v * 4095).astype(np.uint16)
rgb = np.stack([q >> 4, (q & 15) * 16, blue.astype(np.uint16)], -1).astype(np.uint8)
Image.fromarray(rgb).save(f"{out}/java-height.png")
np.save("/tmp/w/height.npy", carved.astype(np.float32)); np.save("/tmp/w/river.npy", river)
print("max", carved.max(), "land share", inside.mean())
