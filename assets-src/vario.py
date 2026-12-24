"""Builds the old Vario that made the ride, one named object per part so the page can take it apart.

  python vario.py out.glb [--look preview.png] [--ao]      X forward, Y left, Z up, metres
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from shapes import *

reset()
font = bpy.data.fonts.load(os.path.join(HERE, "anybody-black-wide.ttf"))
tex = lambda n: os.path.join(HERE, "tex", n)
HITAM = material("hitam", (0.085, 0.088, 0.100), 0.25, 0.30, 0.9)
ABU = material("abu", (0.36, 0.375, 0.41), 0.55, 0.36, 0.5)
PLASTIK = material("plastik", (0.115, 0.118, 0.125), 0.0, 0.62)
BIRU = material("biru", (0.07, 0.60, 0.90), 0.0, 0.32, 0.8)
PUTIH = material("putih", (0.90, 0.92, 0.94), 0.0, 0.34, 0.8)
KARET = material("karet", (0.07, 0.07, 0.074), 0.0, 0.88)
KROM = material("krom", (0.85, 0.86, 0.89), 1.0, 0.14)
ALU = material("alu", (0.60, 0.61, 0.63), 0.9, 0.42)
COR = material("cor", (0.42, 0.43, 0.45), 0.75, 0.55)
BAJA = material("baja", (0.40, 0.39, 0.39), 1.0, 0.36)
KNALPOT = material("knalpot", (0.50, 0.51, 0.53), 0.7, 0.46)
JOK = material("jok", (0.10, 0.10, 0.11), 0.0, 0.7)
JARING = picture(material("jaring", (1, 1, 1), 0.0, 0.8), tex("net.png"))
KACA = material("kaca", (0.90, 0.95, 1.0), 0.0, 0.05, 1.0, alpha=0.30)
LAMPU = material("lampu", (1, 0.95, 0.84), 0.0, 0.3, emit=(1, 0.90, 0.70), power=1.0)
REM = material("rem", (0.75, 0.02, 0.03), 0.0, 0.22, 0.8, emit=(1, 0.05, 0.03), power=1.0)
SEIN = material("sein", (1.0, 0.50, 0.05), 0.0, 0.3, 0.6)
DIAL = picture(material("dial", (1, 1, 1), 0.0, 0.5), tex("dial.png"), 0.6)
PLAT = picture(material("plat", (1, 1, 1), 0.0, 0.45, 0.3), tex("plate.png"))
JARUM = material("jarum", (0.95, 0.26, 0.08), 0.0, 0.4, emit=(1, 0.25, 0.05), power=1.0)
TERPAL = material("terpal", (0.03, 0.29, 0.86), 0.0, 0.34, 0.35)
RANSEL = material("ransel", (0.05, 0.56, 0.78), 0.0, 0.82)
RANSEL2 = material("ransel_gelap", (0.04, 0.34, 0.52), 0.0, 0.85)
TALI = material("tali", (0.62, 0.65, 0.68), 0.0, 0.8)
HELM = material("helm", (0.40, 0.055, 0.12), 0.25, 0.22, 1.0)
BUSA = material("busa", (0.055, 0.055, 0.06), 0.0, 0.95)
VISOR = material("visor", (0.16, 0.20, 0.26), 0.1, 0.06, 1.0, alpha=0.55)
MERAH = material("merah", (0.80, 0.06, 0.08), 0.0, 0.4)
JAKET = material("jaket", (0.085, 0.080, 0.095), 0.0, 0.85)
CELANA = material("celana", (0.27, 0.285, 0.31), 0.0, 0.9)
KULIT = material("kulit", (0.55, 0.34, 0.23), 0.0, 0.6)
SEPATU = material("sepatu", (0.20, 0.20, 0.21), 0.0, 0.85)

FA, RA, R = Vector((0.6365, 0, 0.250)), Vector((-0.6365, 0, 0.250)), 0.250
part = {}
mir = np.array([1, -1, 1])


def wheel(name, at, width, disc):
    x, _, z = at; w = width / 2
    tyre = [(0.170, -w * 0.62), (0.186, -w * 0.94), (0.208, -w), (0.228, -w * 0.84), (0.243, -w * 0.48), (0.2475, 0), (0.243, w * 0.48), (0.228, w * 0.84), (0.208, w), (0.186, w * 0.94), (0.170, w * 0.62), (0.167, 0)]
    bits = [lathe("tyre", tyre, KARET, at, seg=72, closed=True, angle=50)]
    for i in range(30):  # tread: slanted bars left and right of the middle
        for s in (1, -1):
            a = 2 * math.pi * (i + (0.5 if s > 0 else 0)) / 30
            b = box("k", (0.040, w * 0.56, 0.006), (0, 0, 0), KARET, 0.0018, 1)
            turn(b, Matrix.Translation((x, 0, z)) @ Matrix.Rotation(a, 4, "Y") @ Matrix.Translation((0, s * w * 0.36, 0.2437)) @ Matrix.Rotation(-s * 0.17, 4, "X") @ Matrix.Rotation(s * 0.5, 4, "Z"))
            bits.append(b)
    rim = [(0.179, -w * 0.70), (0.181, -w * 0.60), (0.168, -w * 0.52), (0.158, -w * 0.30), (0.155, 0), (0.158, w * 0.30), (0.168, w * 0.52), (0.181, w * 0.60), (0.179, w * 0.70),
           (0.163, w * 0.60), (0.150, w * 0.34), (0.147, 0), (0.150, -w * 0.34), (0.163, -w * 0.60)]
    bits.append(lathe("rim", rim, HITAM, at, seg=72, closed=True))
    bits.append(lathe("line", [(0.1795, w * 0.705), (0.1815, w * 0.60), (0.1825, w * 0.62), (0.1805, w * 0.73)], BIRU, at, seg=72, closed=True))
    bits.append(lathe("line", [(0.1795, -w * 0.705), (0.1815, -w * 0.60), (0.1825, -w * 0.62), (0.1805, -w * 0.73)], BIRU, at, seg=72, closed=True))
    bits.append(lathe("hub", [(0.010, -0.052), (0.026, -0.050), (0.040, -0.030), (0.046, -0.012), (0.046, 0.012), (0.040, 0.030), (0.026, 0.050), (0.010, 0.052)], HITAM, at, seg=36))
    for i in range(5):  # five split spokes
        for s in (1, -1):
            a = 2 * math.pi * i / 5; b1, b2 = a + s * 0.10, a + s * 0.17 + 0.10
            r = [(0.036, b1, 0.024, 0.030), (0.080, a + s * 0.105 + 0.03, 0.018, 0.024), (0.125, a + s * 0.135 + 0.07, 0.016, 0.020), (0.156, b2, 0.020, 0.026)]
            rings = []
            for rr, aa, wd, th in r:
                c = np.array((x + rr * math.cos(aa), 0, z + rr * math.sin(aa))); t = np.array((-math.sin(aa), 0, math.cos(aa)))
                rings.append(np.array([c + t * wd / 2 * u + np.array((0, th / 2 * v, 0)) for u, v in ((-1, -0.6), (-0.6, -1), (0.6, -1), (1, -0.6), (1, 0.6), (0.6, 1), (-0.6, 1), (-1, 0.6))]))
            rings = list(CubicSpline(np.arange(4), np.array(rings))(np.linspace(0, 3, 10)))
            bits.append(loft("spoke", rings, HITAM, True, False, 30))
    if disc:
        bits.append(lathe("disc", [(0.062, disc - 0.002), (0.098, disc - 0.002), (0.098, disc + 0.002), (0.062, disc + 0.002)], BAJA, at, seg=60, closed=True))
        for i in range(24):
            a = 2 * math.pi * i / 24; rr = 0.071 + 0.0095 * (i % 3)
            for s in (1, -1):
                bits.append(lathe("hole", [(0.0036, 0), (0.0036, 0.0025 * s), (0, 0.0025 * s)], HITAM, (x + rr * math.cos(a), disc, z + rr * math.sin(a)), seg=8))
        for i in range(5):
            a = 2 * math.pi * i / 5 + 0.3
            bits.append(tube("arm", [(x + 0.036 * math.cos(a), disc, z + 0.036 * math.sin(a)), (x + 0.066 * math.cos(a + 0.3), disc, z + 0.066 * math.sin(a + 0.3))], 0.006, HITAM, seg=6))
    else:
        bits.append(lathe("drum", [(0.070, 0.018), (0.070, 0.046), (0.060, 0.052), (0.020, 0.054)], COR, at, seg=40))
    return join(name, bits, at)


part["roda_depan"] = wheel("roda_depan", FA, 0.076, 0.056)
part["roda_belakang"] = wheel("roda_belakang", RA, 0.086, None)

RAKE = math.radians(26.5)
UP = Vector((-math.sin(RAKE), 0, math.cos(RAKE)))
def on_fork(l, y=0.0, fwd=0.0):
    p = FA + UP * l + Vector((math.cos(RAKE), 0, math.sin(RAKE))) * fwd
    return (p.x, y, p.z)

bits = []
for y in (0.072, -0.072):
    bits += [tube("slider", [on_fork(-0.025, y), on_fork(0.06, y), on_fork(0.26, y)], [0.017, 0.023, 0.022, 0.024], PLASTIK, 16, 12), tube("inner", [on_fork(0.25, y), on_fork(0.46, y)], 0.0140, KROM, 14, 2),
             lathe("dust", [(0.0245, -0.012), (0.0255, 0.0), (0.0235, 0.010), (0.015, 0.014)], KARET, on_fork(0.26, y), "z", 18), lathe("nut", [(0, 0.014 * np.sign(y)), (0.012, 0.012 * np.sign(y)), (0.014, 0)], KROM, (FA.x, y * 1.30, FA.z), "y", 6, angle=10)]
bits += [box("yoke", (0.060, 0.180, 0.030), on_fork(0.455), PLASTIK, 0.010, 3, (0, -RAKE, 0)), tube("stem", [on_fork(0.45), on_fork(0.84)], 0.0165, PLASTIK, 16), tube("axle", [(FA.x, -0.094, FA.z), (FA.x, 0.094, FA.z)], 0.0075, BAJA, 10),
         box("caliper", (0.046, 0.036, 0.072), (FA.x - 0.092, 0.062, FA.z + 0.046), ABU, 0.010, 3, (0, -0.5, 0)), tube("hose", [(FA.x - 0.088, 0.072, FA.z + 0.085), on_fork(0.24, 0.10, 0.01), on_fork(0.44, 0.075, 0.03)], 0.0036, KARET, 7, 18)]
part["garpu"] = join("garpu", bits)


def fender(c, radius, a0, a1, width, mat, taper0=0.5, taper1=0.8, drop=0.020, tip=0.0, n=46):
    rings = []
    for i in range(n):
        u = i / (n - 1); a = math.radians(a0 + (a1 - a0) * u)
        w = width / 2 * (taper0 + (1 - taper0) * min(1, u / 0.35) ** 0.7 if u < 0.35 else 1 - (1 - taper1) * ((u - 0.35) / 0.65) ** 2)
        rr = radius + tip * max(0, 1 - u / 0.3) ** 2
        outer = [(v * w, rr - drop * abs(v) ** 2.4) for v in np.linspace(-1, 1, 17)]
        inner = [(v * w * 0.97, r - 0.003) for v, (_, r) in zip(np.linspace(1, -1, 17), outer[::-1])]
        rings.append(np.array([(c.x + r * math.cos(a), y, c.z + r * math.sin(a)) for y, r in outer + inner]))
    return loft("fender", rings, mat, True, False, 40)


f = fender(FA, 0.288, 16, 150, 0.140, HITAM, 0.42, 0.9, 0.040, 0.030)
t = tree_of(f)
bits = [f]
for s in (1, -1):
    arc = lambda r0, r1, a0, a1: [(FA.x + r0 * math.cos(math.radians(a)), FA.z + r0 * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 9)] + [(FA.x + r1 * math.cos(math.radians(a)), FA.z + r1 * math.sin(math.radians(a))) for a in np.linspace(a1, a0, 9)]
    bits.append(sticker("band", arc(0.254, 0.275, 60, 148), BIRU, t, s, smooth=False)); bits.append(sticker("band", arc(0.278, 0.282, 48, 140), PUTIH, t, s, smooth=False))
    bits.append(tube("stay", [(FA.x + 0.255 * math.cos(1.9), 0.066 * s, FA.z + 0.255 * math.sin(1.9)), on_fork(0.24, 0.070 * s)], 0.006, PLASTIK, 8))
part["sepatbor_depan"] = join("sepatbor_depan", bits)

# Front cowl ("tameng"): a narrow nose that widens, then leans back to the handlebar
nose = shell("tameng", [(0.335, 0.300, 0.330, 0.372, 0.120, 2.2), (0.400, 0.305, 0.345, 0.420, 0.168, 1.9), (0.480, 0.312, 0.350, 0.470, 0.196, 1.7), (0.560, 0.318, 0.360, 0.560, 0.200, 1.45), (0.625, 0.322, 0.365, 0.650, 0.200, 1.35), (0.690, 0.326, 0.372, 0.690, 0.200, 1.38),
                        (0.760, 0.328, 0.372, 0.655, 0.196, 1.5), (0.830, 0.328, 0.368, 0.588, 0.186, 1.65), (0.900, 0.326, 0.360, 0.520, 0.168, 1.8), (0.960, 0.322, 0.350, 0.462, 0.140, 2.0), (0.995, 0.320, 0.340, 0.425, 0.108, 2.2)], HITAM, 90, 80, 45, 5)
t = tree_of(nose)
bits = [nose]
for s in (1, -1):
    bits += [sticker("swoosh", [(0.352, 0.955), (0.420, 0.880), (0.500, 0.790), (0.560, 0.735), (0.545, 0.770), (0.480, 0.860), (0.410, 0.945), (0.375, 0.975)], BIRU, t, s),
             sticker("swoosh2", [(0.345, 0.900), (0.400, 0.835), (0.470, 0.765), (0.520, 0.730), (0.480, 0.775), (0.410, 0.855), (0.355, 0.925)], PUTIH, t, s),
             sticker("low", [(0.330, 0.520), (0.400, 0.500), (0.470, 0.515), (0.500, 0.545), (0.440, 0.540), (0.335, 0.560)], BIRU, t, s),
             sticker("low2", [(0.330, 0.500), (0.390, 0.480), (0.450, 0.490), (0.400, 0.492), (0.335, 0.510)], PUTIH, t, s),
             sticker("lamp", [(0.585, 0.752), (0.520, 0.722), (0.430, 0.660), (0.395, 0.622), (0.450, 0.612), (0.560, 0.630), (0.640, 0.668), (0.668, 0.700), (0.640, 0.735)], KROM, t, s, lift=0.002),
             sticker("lens", [(0.588, 0.756), (0.518, 0.726), (0.426, 0.662), (0.388, 0.619), (0.450, 0.607), (0.562, 0.625), (0.645, 0.664), (0.674, 0.700), (0.645, 0.739)], KACA, t, s, lift=0.007),
             sticker("bulb", [(0.600, 0.712), (0.570, 0.728), (0.535, 0.712), (0.530, 0.680), (0.565, 0.662), (0.600, 0.680)], LAMPU, t, s, lift=0.005),
             sticker("seinlens", [(0.420, 0.648), (0.398, 0.624), (0.440, 0.618), (0.470, 0.640)], SEIN, t, s, lift=0.005),
             word("DDC", font, 0.044, PUTIH, t, (0.425, 0.575), s, slant=0.12)]
bits.append(sticker("beak", [(-0.060, 0.930), (0.060, 0.930), (0.050, 0.840), (0.018, 0.770), (-0.018, 0.770), (-0.050, 0.840)], ABU, t, axis="x", smooth=False))
P = Matrix.Translation((0.592, 0, 0.878)) @ Matrix.Rotation(math.radians(-40), 4, "Y")
q = obj("plat", [(0, -0.110, 0.046), (0, 0.110, 0.046), (0, 0.110, -0.046), (0, -0.110, -0.046)], [(0, 3, 2, 1)], PLAT, False)
uv_by(q, lambda co, n: (0.5 + co.y / 0.220, 0.5 + co.z / 0.092))
bits += [turn(q, P), turn(box("platback", (0.004, 0.226, 0.098), (-0.003, 0, 0), PLASTIK, 0.0015, 1), P)]
part["tameng"] = join("tameng", bits)

# Inner leg shield and floorboard
inner = shell("dalam", [(0.215, 0.215, 0.290, 0.315, 0.150, 3), (0.300, 0.262, 0.300, 0.325, 0.165, 3), (0.450, 0.285, 0.310, 0.330, 0.180, 3), (0.650, 0.270, 0.320, 0.335, 0.186, 3), (0.820, 0.262, 0.322, 0.335, 0.172, 3), (0.930, 0.270, 0.322, 0.332, 0.130, 3), (0.985, 0.285, 0.320, 0.328, 0.090, 3)], PLASTIK, 50, 56, 45, 4)
deck = shell("dek", [(0.128, -0.20, 0.10, 0.285, 0.100, 3.5), (0.150, -0.30, 0.10, 0.315, 0.158, 4), (0.185, -0.32, 0.10, 0.325, 0.178, 4.5), (0.212, -0.31, 0.10, 0.320, 0.174, 5), (0.222, -0.29, 0.10, 0.305, 0.160, 5)], PLASTIK, 24, 72, 40, 5)
bits = [inner, deck]
for i in range(9):
    bits.append(box("rib", (0.200, 0.006, 0.005), (0.120, -0.120 + 0.030 * i, 0.223), KARET, 0.002, 1))
t = tree_of(deck)
for s in (1, -1):
    bits.append(sticker("skirt", [(-0.22, 0.176), (0.05, 0.166), (0.27, 0.186), (0.27, 0.193), (0.05, 0.176), (-0.22, 0.186)], BIRU, t, s, smooth=False))
bits += [lathe("key", [(0, -0.022), (0.013, -0.020), (0.017, -0.006), (0.017, 0.004)], KROM, (0.262, -0.075, 0.850), "x", 20), box("keyhead", (0.026, 0.006, 0.020), (0.232, -0.075, 0.850), HITAM, 0.003, 2),
         tube("string", [(0.225, -0.075, 0.842), (0.222, -0.078, 0.800), (0.226, -0.076, 0.765)], 0.0022, MERAH, 6, 10), lathe("charm", [(0, -0.020), (0.010, -0.014), (0.014, 0.0), (0.008, 0.012), (0, 0.016)], MERAH, (0.227, -0.076, 0.748), "z", 16),
         tube("hook", [(0.262, 0.0, 0.700), (0.225, 0.0, 0.695), (0.215, 0.0, 0.715)], 0.006, HITAM, 8, 10)]
part["dek"] = join("dek", bits)

# Handlebar cowl with the dials
cowl_s = [(-0.215, 0.225, 0.993, 0.020, 0.022), (-0.190, 0.240, 0.996, 0.040, 0.036), (-0.140, 0.268, 1.008, 0.066, 0.052), (-0.070, 0.292, 1.020, 0.086, 0.062), (0, 0.300, 1.024, 0.092, 0.066), (0.070, 0.292, 1.020, 0.086, 0.062), (0.140, 0.268, 1.008, 0.066, 0.052), (0.190, 0.240, 0.996, 0.040, 0.036), (0.215, 0.225, 0.993, 0.020, 0.022)]
k = PchipInterpolator([s[0] for s in cowl_s], np.array(cowl_s)); rings = []
for y in np.linspace(-0.215, 0.215, 72):
    _, x, z, hx, hz = k(y); a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    u = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.85 * hx; v = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.8 * hz
    lean = math.radians(-24)
    rings.append(np.stack([x + u * math.cos(lean) - v * math.sin(lean) * -1 * -1, np.full(48, y), z + v * math.cos(lean) + u * math.sin(lean)], 1))
cowl = loft("cowl", rings, PLASTIK, True, False, 50)
t = tree_of(cowl)
bits = [cowl]
bits.append(sticker("mask", [(-0.150, 1.052), (0, 1.078), (0.150, 1.052), (0.120, 0.990), (0.060, 0.945), (0, 0.935), (-0.060, 0.945), (-0.120, 0.990)], ABU, t, axis="x", lift=0.004))
for s in (1, -1):
    bits.append(sticker("flash", [(0.095 * s, 1.056), (0.176 * s, 1.040), (0.150 * s, 1.000), (0.100 * s, 0.975)], BIRU, t, axis="x", lift=0.0055))
    bits.append(sticker("flash2", [(0.082 * s, 1.050), (0.094 * s, 1.052), (0.098 * s, 0.972), (0.084 * s, 0.962)], PUTIH, t, axis="x", lift=0.0055, smooth=False))
bits.append(word("DDC", font, 0.034, PUTIH, t, (0, 1.030), axis="x", lift=0.0062))
# Dial plane: seen by the rider, tipped back towards the eyes
DN = Vector((-0.70, 0, 0.714)).normalized(); DC = Vector((0.231, 0, 1.094))
M = Matrix.Translation(DC) @ Matrix(((0, DN.z, DN.x, 0), (-1, 0, 0, 0), (0, -DN.x, DN.z, 0), (0, 0, 0, 1)))  # local x: right for the rider, y: up, z: to the eye
pod = lathe("pod", [(0.0, -0.040), (0.066, -0.040), (0.064, -0.004), (0.0585, 0.004), (0.0545, 0.003), (0.0525, -0.006)], PLASTIK, (0, 0, 0), "z", 56)
dial = obj("dial", [(0.0525 * math.cos(a), 0.0525 * math.sin(a), -0.0055) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)], [tuple(range(48))], DIAL, False)
uv_by(dial, lambda co, n: (0.5 + co.x / 0.107, 0.5 + co.y / 0.107))
hood = []
for i in range(30):
    a = math.radians(22 + 136 * i / 29); lip = 0.016 * math.sin(math.pi * i / 29) ** 0.5
    hood.append(np.array([(r * math.cos(a) * 1.18, r * math.sin(a), h) for r, h in ((0.066, -0.030), (0.068, lip + 0.004), (0.0645, lip + 0.004), (0.062, -0.030))]))
group = [pod, dial, loft("hood", hood, PLASTIK, True, False, 40), lathe("glass", [(0.0530, 0.0), (0.030, 0.0035), (0, 0.0045)], KACA, (0, 0, 0), "z", 48), lathe("ring", [(0.0525, 0.0005), (0.0545, 0.004), (0.0560, 0.002), (0.0540, -0.002)], KROM, (0, 0, 0), "z", 56, closed=True)]
for s in (1, -1):
    tri = [(0.064 * s, 0.040), (0.120 * s, -0.016), (0.076 * s, -0.030)]
    group.append(obj("gaugebed", [(x, y, -0.040) for x, y in tri] + [(x * 1.02, y, -0.001) for x, y in tri], [(0, 1, 2), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], KROM if s < 0 else PUTIH, False))
    for j in range(5):
        u = j / 4; group.append(tube("mark", [(0.082 * s + 0.026 * s * u, -0.004 - 0.012 * u, 0.0002), (0.084 * s + 0.027 * s * u, 0.004 - 0.012 * u, 0.0002)], 0.0008, JARUM if u > 0.6 else HITAM, 4))
for o in group:
    turn(o, M)
bits += group
for s in (1, -1):
    g = [np.array((0.238, 0.170 * s, 0.996)), np.array((0.222, 0.240 * s, 0.992)), np.array((0.192, 0.340 * s, 0.980))]
    bits.append(tube("bar", g, 0.0110, BAJA, 12, 20))
    p = smooth_path(g, 40)[15:]
    bits.append(tube("grip", p, [0.0160 if i % 3 else 0.0172 for i in range(len(p))], KARET, 18, raw=True))
    bits.append(lathe("weight", [(0, 0.016 * s), (0.013, 0.015 * s), (0.016, 0.004 * s), (0.012, 0)], KROM, tuple(p[-1]), "y", 18))
    bits.append(tube("lever", [(0.262, 0.190 * s, 0.994), (0.276, 0.230 * s, 0.990), (0.262, 0.290 * s, 0.982), (0.240, 0.345 * s, 0.980)], [0.0062, 0.0056, 0.0052, 0.0075], ALU, 10, 24))
    bits.append(box("switch", (0.030, 0.026, 0.036), (0.206, 0.175 * s, 1.000), PLASTIK, 0.005, 3, (0, -0.7, 0)))
    bits.append(box("button", (0.006, 0.013, 0.013), (0.190, 0.175 * s, 1.012), JARUM if s < 0 else ABU, 0.002, 2, (0, -0.7, 0)))
    bits.append(lathe("boot", [(0.017, -0.004), (0.0155, 0.012), (0.010, 0.020)], KARET, (0.262, 0.150 * s, 1.050), "z", 16))
    bits.append(tube("mstem", [(0.262, 0.150 * s, 1.055), (0.264, 0.152 * s, 1.105), (0.262, 0.185 * s, 1.150), (0.258, 0.222 * s, 1.170)], 0.0055, PLASTIK, 10, 20))
    # mirror: a leaning, rounded shape as wide as a hand
    out = [(-0.078, -0.014), (-0.060, 0.026), (-0.010, 0.040), (0.050, 0.036), (0.074, 0.010), (0.062, -0.026), (0.020, -0.040), (-0.040, -0.036)]
    sm = np.array(smooth_path(out + [out[0]], 41))[:-1]
    def mring(scale, x):
        return np.array([(x, (0.285 + u * scale) * s, 1.188 + v * scale + u * 0.10) for u, v in sm])
    bits.append(loft("mirror", [mring(0.25, 0.292), mring(0.72, 0.284), mring(0.97, 0.264), mring(1.0, 0.250), mring(0.93, 0.246)], PLASTIK, True, False, 50))
    m = mring(0.90, 0.2452); bits.append(obj("mirrorglass", m, [tuple(range(40))], KROM, False))
part["setang"] = join("setang", bits)
needle = join("jarum", [turn(tube("n", [(-0.012, 0, 0), (0.040, 0, 0)], [0.0022, 0.0009], JARUM, 8, 6), M), turn(lathe("cap", [(0.0065, -0.002), (0.006, 0.002), (0, 0.003)], HITAM, (0, 0, 0), "z", 20), M)], tuple(DC))
part["jarum"] = needle

# Tail body: rises to the back, with the stripes and the name
tail = body("bodi", [(-0.030, 0.560, 0.105, 0.135, 0.130, 3.2), (-0.070, 0.575, 0.136, 0.140, 0.150, 3.2), (-0.200, 0.605, 0.158, 0.125, 0.145, 2.9), (-0.350, 0.640, 0.160, 0.112, 0.130, 2.8), (-0.500, 0.680, 0.148, 0.098, 0.108, 2.7), (-0.650, 0.722, 0.122, 0.078, 0.082, 2.6),
                     (-0.780, 0.758, 0.088, 0.056, 0.056, 2.5), (-0.860, 0.780, 0.056, 0.034, 0.034, 2.4)], HITAM, 80, 64)
t = tree_of(tail)
bits = [tail]
for s in (1, -1):
    bits += [sticker("belly", [(-0.060, 0.510), (-0.200, 0.545), (-0.380, 0.592), (-0.560, 0.655), (-0.760, 0.735), (-0.600, 0.655), (-0.430, 0.585), (-0.250, 0.525), (-0.070, 0.480)], BIRU, t, s),
             sticker("line", [(-0.055, 0.536), (-0.200, 0.568), (-0.380, 0.616), (-0.560, 0.680), (-0.780, 0.768), (-0.560, 0.673), (-0.380, 0.607), (-0.200, 0.558), (-0.060, 0.526)], PUTIH, t, s),
             sticker("top", [(-0.480, 0.755), (-0.620, 0.775), (-0.800, 0.795), (-0.830, 0.780), (-0.650, 0.752), (-0.500, 0.738)], BIRU, t, s),
             word("VARIO", font, 0.056, PUTIH, t, (-0.300, 0.655), s, tilt=-0.24 * s * -1 * -1, slant=0.25, spacing=0.96)]
bits.append(shell("dinding", [(0.205, -0.130, -0.060, 0.010, 0.112, 4), (0.300, -0.130, -0.050, 0.016, 0.120, 4), (0.450, -0.130, -0.040, 0.006, 0.122, 4), (0.600, -0.130, -0.050, -0.014, 0.122, 4), (0.685, -0.130, -0.060, -0.030, 0.110, 4)], PLASTIK, 30, 48, 40, 5))
part["bodi"] = join("bodi", bits)

seat = body("jok", [(0.012, 0.706, 0.050, 0.012, 0.020, 2.4), (-0.030, 0.716, 0.104, 0.034, 0.042, 2.8), (-0.180, 0.722, 0.146, 0.044, 0.048, 3.0), (-0.340, 0.740, 0.152, 0.044, 0.046, 3.0), (-0.480, 0.775, 0.142, 0.046, 0.046, 3.0), (-0.640, 0.808, 0.116, 0.040, 0.040, 2.8), (-0.740, 0.822, 0.076, 0.022, 0.026, 2.5)], JOK, 60, 56)
net = body("jaring", [(0.020, 0.706, 0.054, 0.018, 0.026, 2.4), (-0.030, 0.717, 0.111, 0.043, 0.046, 2.8), (-0.180, 0.723, 0.153, 0.053, 0.050, 3.0), (-0.340, 0.741, 0.159, 0.053, 0.048, 3.0), (-0.480, 0.776, 0.149, 0.055, 0.048, 3.0), (-0.640, 0.809, 0.123, 0.049, 0.042, 2.8), (-0.735, 0.822, 0.086, 0.032, 0.030, 2.5)], JARING, 60, 56)
for v in net.data.vertices:  # it was tied on by hand: let it sag and ripple
    v.co.z += 0.0035 * math.sin(v.co.x * 41 + v.co.y * 17) * math.sin(v.co.y * 33); v.co.y *= 1 + 0.018 * math.sin(v.co.x * 27)
uv_by(net, lambda co, n: (co.x / 0.105, (math.copysign(math.acos(max(-1, min(1, max(0, 1 - abs(co.y) / 0.6)))), co.y) * 0.18 + (co.y if abs(n.z) > 0.5 else math.copysign(0.13 + max(0, 0.78 - co.z), co.y))) / 0.105))
part["jok"] = join("jok", [seat, net])

bits = [tube("rail", [(-0.560, 0.105, 0.800), (-0.720, 0.108, 0.850), (-0.835, 0.070, 0.868), (-0.865, 0, 0.872), (-0.835, -0.070, 0.868), (-0.720, -0.108, 0.850), (-0.560, -0.105, 0.800)], 0.0130, HITAM, 14, 60),
        shell("lampu", [(0.728, -0.905, -0.80, -0.78, 0.060, 3), (0.748, -0.925, -0.81, -0.78, 0.092, 3), (0.780, -0.930, -0.81, -0.78, 0.096, 3), (0.806, -0.915, -0.82, -0.79, 0.070, 3)], REM, 20, 40, 45, 2.4)]
for s in (1, -1):
    bits.append(body("seinb", [(-0.700, 0.742, 0.012, 0.008, 0.010, 2.2, 0.104 * s), (-0.770, 0.756, 0.018, 0.018, 0.018, 2.4, 0.090 * s), (-0.850, 0.768, 0.018, 0.022, 0.022, 2.4, 0.074 * s), (-0.905, 0.770, 0.010, 0.014, 0.014, 2.2, 0.060 * s)], PUTIH, 24, 20))
guard = []
for x, z, w in ((-0.780, 0.720, 0.080), (-0.860, 0.640, 0.078), (-0.930, 0.530, 0.074), (-0.985, 0.420, 0.066), (-1.010, 0.360, 0.052)):
    guard.append([(x + 0.018 * (abs(v) ** 2), v * w, z) for v in np.linspace(-1, 1, 9)] + [(x + 0.006 + 0.018 * (abs(v) ** 2), v * w, z) for v in np.linspace(1, -1, 9)])
bits.append(loft("flap", list(CubicSpline(np.arange(5), np.array(guard))(np.linspace(0, 4, 24))), PLASTIK, True, False, 50))
P = Matrix.Translation((-0.918, 0, 0.590)) @ Matrix.Rotation(math.radians(32), 4, "Y")
q = obj("plat", [(0, 0.118, 0.050), (0, -0.118, 0.050), (0, -0.118, -0.050), (0, 0.118, -0.050)], [(0, 3, 2, 1)], PLAT, False)
uv_by(q, lambda co, n: (0.5 - co.y / 0.236, 0.5 + co.z / 0.100))
bits += [turn(q, P), turn(box("platback", (0.004, 0.242, 0.106), (0.003, 0, 0), PLASTIK, 0.0015, 1), P)]
part["ekor"] = join("ekor", bits)
part["spakbor"] = join("spakbor", [fender(RA, 0.280, 40, 168, 0.110, PLASTIK, 0.8, 0.8, 0.016)])

# Engine and belt case, one lump that swings with the back wheel
case = body("cvt", [(-0.715, 0.262, 0.020, 0.052, 0.052, 2.4, 0.098), (-0.660, 0.262, 0.030, 0.086, 0.084, 2.5, 0.100), (-0.520, 0.272, 0.032, 0.080, 0.076, 2.7, 0.106), (-0.360, 0.290, 0.034, 0.080, 0.080, 2.7, 0.110), (-0.250, 0.298, 0.034, 0.088, 0.090, 2.6, 0.112), (-0.180, 0.300, 0.020, 0.054, 0.056, 2.4, 0.110)], COR, 44, 44)
bits = [case]
t = tree_of(case)
bits.append(sticker("plate", [(-0.640, 0.300), (-0.500, 0.318), (-0.330, 0.340), (-0.225, 0.340), (-0.215, 0.262), (-0.330, 0.246), (-0.500, 0.234), (-0.640, 0.222)], PLASTIK, t, 1, lift=0.004))
for x, z in ((-0.690, 0.262), (-0.600, 0.340), (-0.600, 0.186), (-0.440, 0.356), (-0.440, 0.206), (-0.300, 0.380), (-0.290, 0.214), (-0.195, 0.300)):
    bits.append(bolt((x, 0.128, z), "y", 0.0058, BAJA, 0.010))
bits.append(tube("kick", [(-0.330, 0.140, 0.232), (-0.250, 0.158, 0.225), (-0.170, 0.160, 0.250), (-0.135, 0.185, 0.262), (-0.130, 0.215, 0.262)], [0.010, 0.009, 0.0085, 0.008, 0.009], HITAM, 10, 26))
bits.append(body("crank", [(-0.420, 0.300, 0.060, 0.060, 0.060, 3), (-0.330, 0.300, 0.088, 0.092, 0.092, 3.2, -0.010), (-0.200, 0.300, 0.090, 0.092, 0.092, 3.2, -0.010), (-0.130, 0.305, 0.066, 0.064, 0.064, 3)], ALU, 26, 40))
for i in range(6):
    bits.append(box("fin", (0.006, 0.120, 0.116), (-0.120 + i * 0.015, 0, 0.315), COR, 0.0025, 2))
bits += [box("head", (0.070, 0.128, 0.124), (-0.006, 0, 0.318), ALU, 0.018, 3), tube("intake", [(-0.02, 0, 0.375), (-0.05, 0.02, 0.440), (-0.15, 0.05, 0.470)], 0.019, KARET, 16, 20), box("filter", (0.230, 0.070, 0.120), (-0.400, 0.098, 0.440), PLASTIK, 0.028, 4, (0, 0.10, 0))]
# radiator guard on the right
bits.append(shell("radiator", [(0.215, -0.300, -0.230, -0.160, 0.030, 4), (0.240, -0.322, -0.230, -0.138, 0.040, 4), (0.360, -0.326, -0.230, -0.134, 0.042, 4), (0.388, -0.305, -0.230, -0.155, 0.030, 4)], PLASTIK, 24, 40, 40, 4))
turn(bits[-1], Matrix.Translation((0, -0.115, 0)))
for i in range(7):
    bits.append(box("slat", (0.150, 0.006, 0.0055), (-0.230, -0.1575, 0.248 + 0.0175 * i), ALU, 0.002, 1, (0.5, 0, 0)))
bits += [tube("swing", [(-0.42, -0.085, 0.285), (-0.56, -0.100, 0.262), (-0.6365, -0.100, 0.250)], [0.026, 0.022, 0.022], COR, 14, 14), tube("axle", [(-0.6365, -0.118, 0.250), (-0.6365, 0.118, 0.250)], 0.0085, BAJA, 12)]
part["mesin"] = join("mesin", bits)

muff = [(-0.285, -0.128, 0.214), (-0.360, -0.150, 0.226), (-0.560, -0.166, 0.262), (-0.800, -0.176, 0.318)]
p = smooth_path(muff, 50)
bits = [tube("header", [(0.010, -0.020, 0.255), (0.015, -0.040, 0.200), (-0.060, -0.075, 0.168), (-0.190, -0.105, 0.180), (-0.300, -0.130, 0.216)], 0.0145, BAJA, 14, 50),
        tube("muffler", p, [0.018, 0.045, 0.053, 0.055, 0.055, 0.054, 0.052, 0.048, 0.030], KNALPOT, 32, raw=True), tube("tip", [tuple(p[-1]), tuple(p[-1] + (p[-1] - p[-4]) * 0.8)], [0.016, 0.016], HITAM, 16, 4)]
sh = p[8:36] + np.array([0, -0.052, 0.014])
bits.append(tube("shield", sh, [0.006] + [0.024] * 9 + [0.006], ABU, 14, raw=True))
bits += [bolt(tuple(sh[i] + np.array([0, -0.020, 0])), "y", 0.006, KROM, -0.008) for i in (5, 21)]
part["knalpot"] = join("knalpot", bits)

a, b = np.array((-0.655, 0.128, 0.300)), np.array((-0.520, 0.120, 0.640)); L = np.linalg.norm(b - a); d = (b - a) / L; g = np.array([0, 1.0, 0]); e = np.cross(d, g)
bits = [tube("rod", [a, b], 0.0070, KROM, 12), tube("damper", [a + d * 0.02, a + d * 0.15], 0.0165, HITAM, 16), tube("top", [b - d * 0.05, b - d * 0.01], 0.024, HITAM, 16), tube("ring", [a + d * 0.055, a + d * 0.072], 0.028, ALU, 16),
        tube("spring", [a + d * (0.072 + (L - 0.122) * u) + 0.0230 * (math.cos(u * 18 * math.pi) * e + math.sin(u * 18 * math.pi) * g) for u in np.linspace(0, 1, 190)], 0.0043, MERAH, 8, raw=True)]
part["sokbreker"] = join("sokbreker", bits)

bits = [tube("spine", [(0.330, 0, 0.840), (0.290, 0, 0.560), (0.235, 0, 0.300), (0.130, 0, 0.170), (-0.120, 0, 0.170)], 0.021, BAJA, 14, 60)]
for s in (1, -1):
    bits.append(tube("rail", [(0.060, 0.070 * s, 0.170), (-0.120, 0.100 * s, 0.180), (-0.210, 0.104 * s, 0.420), (-0.340, 0.104 * s, 0.560), (-0.600, 0.085 * s, 0.700), (-0.800, 0.050 * s, 0.760)], 0.0125, BAJA, 12, 60))
for x, z, w in ((-0.12, 0.18, 0.1), (-0.21, 0.42, 0.104), (-0.40, 0.59, 0.10), (-0.62, 0.705, 0.083)):
    bits.append(tube("cross", [(x, -w, z), (x, w, z)], 0.0095, BAJA, 10))
bits.append(tube("stand", [(-0.13, 0.095, 0.165), (-0.20, 0.135, 0.120), (-0.285, 0.165, 0.105)], [0.010, 0.0085, 0.0075], HITAM, 10, 14))
bits += [body("tank", [(-0.46, 0.600, 0.050, 0.040, 0.04, 3), (-0.49, 0.605, 0.082, 0.055, 0.07, 3.4), (-0.66, 0.660, 0.074, 0.050, 0.07, 3.4), (-0.69, 0.670, 0.046, 0.034, 0.04, 3)], PLASTIK, 20, 32), box("aki", (0.110, 0.070, 0.090), (-0.02, 0, 0.235), PLASTIK, 0.008, 2)]
part["rangka"] = join("rangka", bits)

# Luggage on the floorboard: the blue rain cover over a dark bag, the backpack hanging below it
rng = np.random.default_rng(12)
bag = body("tas", [(-0.012, 0.600, 0.060, 0.070, 0.060, 2.4), (0.010, 0.590, 0.122, 0.140, 0.110, 2.6), (0.110, 0.585, 0.150, 0.170, 0.135, 2.6), (0.200, 0.580, 0.142, 0.158, 0.125, 2.5), (0.245, 0.575, 0.090, 0.090, 0.080, 2.3)], TERPAL, 54, 64)
waves = [(rng.normal(size=3) * f, rng.uniform(0, 6.3), a) for f, a in ((14, 0.0085), (22, 0.0065), (34, 0.0050), (52, 0.0034), (70, 0.0022)) for _ in range(3)]
for v in bag.data.vertices:
    n = Vector((v.co.x - 0.115, v.co.y, v.co.z - 0.59)).normalized()
    v.co += n * sum(a * (abs(math.sin(Vector(w).dot(v.co) + p)) - 0.6) for w, p, a in waves)
shade(bag, 80)
part["tas"] = join("tas", [bag, tube("neck", [(0.10, -0.03, 0.735), (0.115, 0.0, 0.775), (0.10, 0.03, 0.790)], [0.030, 0.020, 0.034], TERPAL, 14, 16), tube("knot", [(0.09, -0.028, 0.768), (0.13, 0.0, 0.766), (0.10, 0.028, 0.772)], 0.006, TALI, 8, 12)])
pk = body("ransel", [(0.222, 0.125, 0.150, 0.060, 0.060, 3), (0.236, 0.125, 0.192, 0.098, 0.098, 3.4), (0.330, 0.128, 0.200, 0.106, 0.104, 3.4), (0.430, 0.130, 0.190, 0.100, 0.098, 3.2), (0.462, 0.130, 0.140, 0.060, 0.060, 2.8)], RANSEL, 40, 56, "z")
for v in pk.data.vertices:
    v.co.y += 0.006 * math.sin(v.co.z * 60) * (1 if v.co.y > 0 else -1); v.co.x += 0.004 * math.sin(v.co.z * 44 + v.co.y * 20)
bits = [pk]
for s in (1, -1):
    bits += [body("saku", [(0.236, 0.125, 0.010, 0.050, 0.050, 2.6, 0.196 * s), (0.250, 0.125, 0.026, 0.074, 0.074, 2.8, 0.204 * s), (0.345, 0.125, 0.026, 0.074, 0.074, 2.8, 0.206 * s), (0.368, 0.125, 0.010, 0.052, 0.052, 2.4, 0.198 * s)], RANSEL2, 20, 28, "z"),
             tube("strap", [(0.170, 0.215 * s, 0.228), (0.172, 0.236 * s, 0.300), (0.170, 0.206 * s, 0.420), (0.150, 0.150 * s, 0.470)], 0.0062, TALI, 8, 30), tube("strap", [(0.080, 0.215 * s, 0.228), (0.078, 0.236 * s, 0.300), (0.080, 0.206 * s, 0.420), (0.100, 0.150 * s, 0.470)], 0.0062, TALI, 8, 30),
             box("buckle", (0.022, 0.008, 0.026), (0.172, 0.240 * s, 0.325), HITAM, 0.003, 2), box("buckle", (0.022, 0.008, 0.026), (0.078, 0.240 * s, 0.325), HITAM, 0.003, 2)]
part["ransel"] = join("ransel", bits)


def helmet(name, at, turnz=0.0, scale=1.0, tip=0.0):
    seg, ringsn = 56, 34; rings = []
    for i in range(ringsn):
        v = math.radians(-46 + 135.5 * i / (ringsn - 1)); r, z = math.cos(v), math.sin(v)
        ring = []
        for a in np.linspace(0, 2 * math.pi, seg, endpoint=False):
            x, y = r * math.cos(a) * 0.142, r * math.sin(a) * 0.122
            ring.append((x - 0.008 * (z < 0) * z, y, z * 0.126 + 0.0))
        rings.append(np.array(ring))
    sh = loft("shell", rings, HELM, True, False, 60)
    bm = bmesh.new(); bm.from_mesh(sh.data)  # cut the face out
    gone = [f for f in bm.faces if (lambda c: c.x > 0.030 and c.z < 0.040 - 0.30 * abs(c.y) and c.z > -0.2)(f.calc_center_median()) or f.calc_center_median().z < -0.0888]
    bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(sh.data); bm.free()
    m = sh.modifiers.new("s", "SOLIDIFY"); m.thickness = 0.016; m.offset = -1
    bpy.context.view_layer.objects.active = sh; sh.select_set(True); bpy.ops.object.modifier_apply(modifier="s"); sh.select_set(False)
    shade(sh, 50)
    lin = body("lining", [(-0.080, 0, 0.096, 0.080, 0.104, 2.3), (-0.02, 0, 0.102, 0.050, 0.116, 2.2), (0.05, 0, 0.090, 0.044, 0.104, 2.1), (0.098, 0, 0.040, 0.02, 0.05, 2)], BUSA, 20, 36, "z")
    out = [sh, lin]
    vis = []
    for i in range(12):
        z = 0.058 - 0.112 * i / 11; rr = 0.151 + 0.006 * i / 11
        vis.append(np.array([(rr * math.cos(a) * 1.02, rr * math.sin(a) * 0.86, z + 0.008 * math.cos(a * 2)) for a in np.linspace(-1.35, 1.35, 30)] + [((rr - 0.002) * math.cos(a) * 1.02, (rr - 0.002) * math.sin(a) * 0.86, z + 0.008 * math.cos(a * 2)) for a in np.linspace(1.35, -1.35, 30)]))
    out.append(loft("visor", vis, VISOR, True, False, 50))
    for s in (1, -1):
        out.append(lathe("pivot", [(0, 0.012 * s), (0.016, 0.010 * s), (0.020, 0)], HITAM, (0.020, 0.121 * s, 0.022), "y", 20))
    out.append(tube("stripe", [(0.10, 0.0, 0.092), (0.02, 0.0, 0.1275), (-0.07, 0.0, 0.1105), (-0.128, 0, 0.055)], [0.002, 0.005, 0.005, 0.002], PUTIH, 8, 30))
    mm = Matrix.Translation(at) @ Matrix.Rotation(turnz, 4, "Z") @ Matrix.Rotation(tip, 4, "Y") @ Matrix.Scale(scale, 4)
    for o in out:
        turn(o, mm)
    return out


part["helm"] = join("helm", helmet("helm", (-0.300, 0.0, 0.868), 0.35))

# The rider, for the shots from far away
bits = [body("badan", [(0.700, -0.250, 0.150, 0.110, 0.130, 2.6), (0.800, -0.250, 0.158, 0.115, 0.130, 2.6), (0.960, -0.225, 0.160, 0.115, 0.120, 2.5), (1.120, -0.190, 0.190, 0.115, 0.115, 2.5), (1.215, -0.165, 0.180, 0.085, 0.095, 2.3), (1.270, -0.145, 0.075, 0.055, 0.060, 2.1), (1.310, -0.130, 0.055, 0.050, 0.055, 2)], JAKET, 40, 36, "z"),
        body("leher", [(1.28, -0.125, 0.050, 0.050, 0.050, 2), (1.36, -0.105, 0.052, 0.052, 0.052, 2)], KULIT, 6, 20, "z"), body("muka", [(1.355, -0.075, 0.050, 0.060, 0.07, 2.2), (1.40, -0.070, 0.072, 0.082, 0.08, 2.3), (1.50, -0.080, 0.078, 0.078, 0.09, 2.2), (1.54, -0.085, 0.050, 0.05, 0.06, 2)], KULIT, 16, 28, "z")]
for s in (1, -1):
    bits += [tube("lengan", [(-0.165, 0.175 * s, 1.190), (-0.090, 0.255 * s, 1.060), (0.030, 0.300 * s, 0.985), (0.190, 0.298 * s, 1.015)], [0.062, 0.056, 0.048, 0.042, 0.036], JAKET, 18, 26), body("tangan", [(0.175, 1.005, 0.034, 0.030, 0.030, 2.4, 0.300 * s), (0.210, 1.002, 0.040, 0.032, 0.034, 2.6, 0.298 * s), (0.250, 0.995, 0.034, 0.022, 0.026, 2.4, 0.298 * s)], HITAM, 10, 18),
             tube("paha", [(-0.260, 0.095 * s, 0.790), (-0.080, 0.160 * s, 0.800), (0.075, 0.185 * s, 0.745), (0.110, 0.180 * s, 0.560), (0.060, 0.170 * s, 0.300)], [0.090, 0.086, 0.070, 0.066, 0.056, 0.050], CELANA, 20, 40), body("sepatu", [(-0.030, 0.262, 0.036, 0.036, 0.034, 2.6, 0.170 * s), (0.030, 0.268, 0.044, 0.050, 0.040, 3, 0.170 * s), (0.120, 0.256, 0.046, 0.034, 0.028, 3, 0.176 * s), (0.185, 0.248, 0.030, 0.020, 0.020, 2.6, 0.178 * s)], SEPATU, 20, 24)]
bits += helmet("helm2", (-0.072, 0, 1.468), 0.0, 1.0)
part["pengendara"] = join("pengendara", bits)

objs = list(part.values())
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}
print("parts", len(objs), "tris", sum(tris.values()), tris)
if "--look" in sys.argv:
    where = sys.argv[sys.argv.index("--look") + 1]
    floor = obj("floor", [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], material("floor", (0.30, 0.32, 0.36), 0, 0.6))
    part["pengendara"].hide_render = True
    views = {"a": ((2.0, 2.2, 1.05), (0.0, 0, 0.55), 46), "b": ((-1.9, -2.3, 1.3), (-0.1, 0, 0.55), 46), "c": ((0.0, -3.4, 0.75), (-0.05, 0, 0.58), 50), "d": ((-0.42, 0.0, 1.55), (0.30, 0, 0.98), 24)}
    for n in (sys.argv[sys.argv.index("--views") + 1] if "--views" in sys.argv else "abcd"):
        cam, look, lens = views[n]
        studio(cam, look, (900, 720), where.replace(".png", f"-{n}.png"), lens=lens, samples=14, world=(0.75, 0.82, 0.92), strength=0.9, key=150)
    part["pengendara"].hide_render = False
    bpy.data.objects.remove(floor)
if "--ao" in sys.argv:
    bake_ao(objs, 32)
export(sys.argv[1], objs)
