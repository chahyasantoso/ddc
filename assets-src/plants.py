"""Roadside plants and furniture for the ride scenes, coloured per vertex so they need no textures.

  python plants.py out.glb [--look preview.png]
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix, Vector
from shapes import *

reset()
MAT = material("daun", (1, 1, 1), 0.0, 0.7)
LAMP = material("lampu", (1, 0.9, 0.7), 0.0, 0.4, emit=(1, 0.85, 0.6), power=1.0)
STEEL = material("besi", (0.42, 0.44, 0.48), 0.6, 0.5)
rng = np.random.default_rng(31)
lin = lambda h: tuple(srgb(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))


def paint(o, f):
    """Colours each corner by f(position) -> linear rgb."""
    me = o.data
    layer = me.color_attributes.get("ao") or me.color_attributes.new("ao", "BYTE_COLOR", "CORNER")
    for l in me.loops:
        layer.data[l.index].color = (*f(me.vertices[l.vertex_index].co), 1)
    return o


mix = lambda a, b, t: tuple(x + (y - x) * max(0, min(1, t)) for x, y in zip(a, b))


def frond(length, droop, leaves, leaf, width, tint0, tint1, twist=0.0):
    """One palm frond along +X from the origin, bending down, with two rows of folded leaflets."""
    v, f, c = [], [], []
    def at(u):
        return np.array((length * (u - 0.10 * u * u * droop), 0, length * (0.34 * u - droop * 0.62 * u ** 2.1)))
    for i in range(9):  # the rib, a flat strip
        p = at(i / 8); w = 0.035 * (1 - i / 9)
        v += [p + (0, w, 0), p + (0, -w, 0)]; c += [mix(lin("#8a9440"), tint1, i / 8)] * 2
        if i:
            k = len(v); f += [(k - 4, k - 3, k - 1, k - 2)]
    for i in range(leaves):
        u = 0.14 + 0.86 * i / (leaves - 1); p = at(u); q = at(min(1, u + 0.01)) - at(u - 0.01); q /= np.linalg.norm(q)
        size = leaf * math.sin(math.pi * min(1, (u * 0.86 + 0.13))) ** 0.7
        for s in (1, -1):
            out = np.array((q[0] * 0.55, s * 0.80, q[2] * 0.55 - 0.16 - 0.30 * u + rng.normal() * 0.07)); out /= np.linalg.norm(out)
            tip = p + out * size + np.array((0, 0, -0.22 * size)); mid = p + out * size * 0.55 + np.array((0, 0, 0.015))
            k = len(v); w = q * width
            v += [p, mid + w, tip, mid - w]; f += [(k, k + 1, k + 2, k + 3)]
            t = u + rng.normal() * 0.12; c += [mix(tint0, tint1, t * 0.5), mix(tint0, tint1, t), mix(tint1, lin("#e3d98a"), 0.25 + 0.3 * rng.random()), mix(tint0, tint1, t)]
    return np.array(v), f, c


def grow(name, pieces):
    """pieces: (verts, faces, colours) joined into one double sided mesh."""
    V, F, C = [], [], []
    for v, f, c in pieces:
        k = sum(len(x) for x in V); V.append(v); F += [tuple(i + k for i in q) for q in f]; C += c
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in np.concatenate(V)], [], F)
    me.materials.append(MAT); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    layer = me.color_attributes.new("ao", "BYTE_COLOR", "CORNER")
    for l in me.loops:
        layer.data[l.index].color = (*C[l.vertex_index], 1)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o


def place(piece, m):
    v, f, c = piece
    return np.array([m @ Vector(p) for p in v]), f, c


def trunk(points, r, seg, a, b, rings=1.0, n=26):
    o = tube("trunk", points, r, MAT, seg, n)
    lo, hi = min(p[2] for p in points), max(p[2] for p in points)
    return paint(o, lambda p: mix(mix(a, b, (p.z - lo) / (hi - lo)), (0.05, 0.04, 0.03), 0.35 * (math.sin(p.z * rings) > 0.55)))


def palm(name, height, lean, seed):
    global rng
    rng = np.random.default_rng(seed)
    top = Vector((lean, lean * 0.3, height))
    tr = trunk([(0, 0, -0.2), (lean * 0.08, 0, height * 0.3), (lean * 0.42, lean * 0.1, height * 0.68), tuple(top)], [0.24, 0.15, 0.13, 0.12, 0.13], 9, lin("#6b5b4c"), lin("#8d8478"), 26)
    g0, g1 = lin("#1f5a2c"), lin("#6fa53a")
    leaves = []
    count = 19
    for i in range(count):
        a = 2.399963 * i; u = i / (count - 1)
        fr = frond(2.6 + 0.9 * math.sin(math.pi * (0.2 + 0.7 * u)), 0.35 + 1.05 * u, 26, 0.72, 0.030, g0, mix(g1, lin("#b7a24a"), 0.75 * max(0, u - 0.78) / 0.22))
        leaves.append(place(fr, Matrix.Translation(top) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(-math.radians(48 - 66 * u), 4, "Y")))
    nuts = [lathe("nut", [(0, 0.13), (0.09, 0.07), (0.105, 0), (0.08, -0.08), (0, -0.12)], MAT, tuple(top + Vector((0.22 * math.cos(a), 0.22 * math.sin(a), -0.17))), "z", 8) for a in (0.3, 1.6, 2.9, 4.4, 5.4)]
    for n in nuts:
        paint(n, lambda p: lin("#a8a23c"))
    return join(name, [tr, grow("fronds", leaves)] + nuts, (0, 0, 0))


def banana(name, seed):
    global rng
    rng = np.random.default_rng(seed)
    parts = [trunk([(0, 0, -0.1), (0.03, 0, 0.8), (0.06, 0.02, 1.7)], [0.13, 0.10, 0.06], 9, lin("#5e7a3a"), lin("#8fae4c"), 9, 10)]
    leaves = []
    for i in range(9):
        u = i / 8; L = 1.9 + 0.5 * rng.random(); W = 0.28 + 0.06 * rng.random(); droop = 0.25 + 0.95 * u
        v, f, c = [], [], []
        for k in range(12):
            t = k / 11; p = np.array((L * (t - 0.12 * t * t * droop), 0, L * (0.25 * t - droop * 0.55 * t ** 2.2)))
            w = W * math.sin(math.pi * min(1, t * 0.90 + 0.07)) ** 0.55 * (1 + 0.10 * rng.normal())
            v += [p + (0, w, w * 0.28), p, p + (0, -w, w * 0.28)]
            g = mix(lin("#3f8f2c"), lin("#9ccf4a"), t * 0.6 + 0.25 * rng.random()); g = mix(g, lin("#c9b24c"), 0.6 * max(0, u - 0.85) / 0.15)
            c += [g, mix(g, lin("#e0ef9a"), 0.55), mix(g, (0.02, 0.10, 0.02), 0.25)]
            if k:
                n = len(v); f += [(n - 6, n - 5, n - 2, n - 3), (n - 5, n - 4, n - 1, n - 2)]
        leaves.append(place((np.array(v), f, c), Matrix.Translation((0.06, 0.02, 1.62)) @ Matrix.Rotation(2.399963 * i, 4, "Z") @ Matrix.Rotation(-math.radians(70 - 58 * u), 4, "Y")))
    return join(name, parts + [grow("leaves", leaves)], (0, 0, 0))


def teak(name, seed):
    global rng
    rng = np.random.default_rng(seed)
    H = 9.0; parts = [trunk([(0, 0, -0.2), (0.05, 0.02, 3), (0.0, 0.10, 6), (0.12, 0.06, H)], [0.13, 0.10, 0.075, 0.03], 7, lin("#7c7263"), lin("#a59a86"), 7, 14)]
    leaves = []
    for i in range(170):
        z = 3.4 + 5.9 * rng.random() ** 0.8; r = (0.5 + 1.25 * rng.random()) * (1.15 - 0.55 * abs(z - 6.4) / 3); a = rng.random() * 6.283
        s = 0.20 + 0.17 * rng.random(); n = Matrix.Translation((r * math.cos(a), r * math.sin(a), z)) @ Matrix.Rotation(a + rng.normal() * 0.6, 4, "Z") @ Matrix.Rotation(rng.normal() * 0.7 + 0.5, 4, "Y") @ Matrix.Rotation(rng.normal() * 0.5, 4, "X")
        g = mix(lin("#2f7a2a"), lin("#a8d048"), rng.random() ** 1.2)
        leaves.append(place((np.array([(-s, 0, 0), (-s * 0.1, s * 0.62, 0.05), (s * 1.2, 0, -0.06), (-s * 0.1, -s * 0.62, 0.05)]), [(0, 1, 2, 3)], [mix(g, (0.02, 0.08, 0.02), 0.4), g, mix(g, lin("#dcec86"), 0.4), g]), n))
    return join(name, parts + [grow("leaves", leaves)], (0, 0, 0))


def tuft(name, blades, h, spread, a, b, seed, wide=0.012):
    global rng
    rng = np.random.default_rng(seed); out = []
    for i in range(blades):
        L = h * (0.55 + 0.6 * rng.random()); bend = 0.25 + 0.7 * rng.random(); w = wide * (0.7 + 0.8 * rng.random())
        v, f, c = [], [], []
        for k in range(4):
            t = k / 3; p = np.array((bend * L * t * t * 0.8, 0, L * (t - 0.22 * bend * t * t))); ww = w * (1 - t) + 0.0008
            v += [p + (0, ww, 0), p + (0, -ww, 0)]; c += [mix(a, b, t + 0.2 * rng.normal())] * 2
            if k:
                n = len(v); f.append((n - 4, n - 3, n - 1, n - 2))
        ang = rng.random() * 6.283; r = spread * math.sqrt(rng.random())
        out.append(place((np.array(v), f, c), Matrix.Translation((r * math.cos(ang), r * math.sin(ang), -0.02)) @ Matrix.Rotation(rng.random() * 6.283, 4, "Z")))
    return join(name, [grow("blades", out)], (0, 0, 0))


def fern(name, seed):
    global rng
    rng = np.random.default_rng(seed); out = []
    for i in range(11):
        fr = frond(0.95 + 0.3 * rng.random(), 0.75 + 0.35 * rng.random(), 17, 0.17, 0.020, lin("#1f6a2a"), lin("#7cc043"))
        out.append(place(fr, Matrix.Rotation(2.399963 * i, 4, "Z") @ Matrix.Rotation(-math.radians(24 + 26 * rng.random()), 4, "Y")))
    return join(name, [grow("fronds", out)], (0, 0, 0))


def pole(name):
    parts = [tube("pole", [(0, 0, -0.2), (0, 0, 8.6)], [0.145, 0.095], MAT, 10)]
    for z, w in ((8.3, 1.9), (7.55, 1.5)):
        parts.append(box("arm", (0.09, w, 0.10), (0.08, 0, z), MAT, 0.01, 1))
        for y in (-0.44, -0.15, 0.15, 0.44):
            parts.append(lathe("pot", [(0.02, 0), (0.05, 0.03), (0.03, 0.06), (0.05, 0.09), (0.02, 0.13)], MAT, (0.08, y * w, z + 0.05), "z", 8))
    parts.append(lathe("trafo", [(0, 0.40), (0.24, 0.36), (0.27, 0.2), (0.27, -0.28), (0, -0.32)], MAT, (0.36, 0, 6.5), "z", 14))
    for p in parts:
        paint(p, lambda c: lin("#9a958c") if c.z < 7.4 else lin("#6e7076"))
    return join(name, parts, (0, 0, 0))


def lamp(name):
    parts = [tube("post", [(0, 0, -0.2), (0, 0, 5.6), (0.10, 0, 6.3), (0.55, 0, 6.75), (1.5, 0, 6.85)], [0.085, 0.060, 0.050, 0.045, 0.04], STEEL, 10, 40), box("head", (0.62, 0.22, 0.09), (1.66, 0, 6.84), STEEL, 0.03, 2), box("glow", (0.50, 0.17, 0.03), (1.66, 0, 6.785), LAMP, 0.008, 1), box("foot", (0.36, 0.36, 0.22), (0, 0, 0.08), STEEL, 0.03, 2)]
    for p in parts:
        paint(p, lambda c: (1, 1, 1))
    return join(name, parts, (0, 0, 0))


def patok(name):
    """The kilometre stone beside every main road: white with a yellow cap."""
    v = shell("stone", [(-0.1, -0.09, 0, 0.09, 0.17, 6), (0.42, -0.09, 0, 0.09, 0.17, 6), (0.52, -0.09, 0, 0.09, 0.155, 5), (0.60, -0.085, 0, 0.085, 0.11, 3), (0.64, -0.07, 0, 0.07, 0.05, 2.4)], MAT, 26, 32, 40, 6)
    paint(v, lambda c: lin("#f3b81f") if c.z > 0.40 else lin("#eceae2"))
    return join(name, [v], (0, 0, 0))


objs = [palm("kelapa_a", 7.6, 1.2, 4), palm("kelapa_b", 5.6, -0.7, 9), banana("pisang", 6), teak("jati", 8), tuft("rumput", 34, 0.62, 0.34, lin("#2c6a26"), lin("#a9d24e"), 3), tuft("alang", 26, 1.15, 0.22, lin("#3f7a2a"), lin("#d3dc7a"), 7, 0.011), fern("pakis", 5), pole("tiang"), lamp("lampu_jalan"), patok("patok")]
print({o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
if "--look" in sys.argv:
    for i, o in enumerate(objs):
        o.location = ((i % 5) * 4.0 - 8, (i // 5) * -5.0, 0)
    MAT.node_tree.links.new(MAT.node_tree.nodes.new("ShaderNodeVertexColor").outputs[0], MAT.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    floor = obj("floor", [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], material("floor", (0.45, 0.5, 0.55), 0, 0.8))
    studio((0, -24, 5.5), (0, 0, 3.4), (1300, 640), sys.argv[sys.argv.index("--look") + 1], lens=42, samples=14, key=2500, strength=1.0)
    bpy.data.objects.remove(floor)
    for o in objs:
        o.location = (0, 0, 0)
export(sys.argv[1], objs)
