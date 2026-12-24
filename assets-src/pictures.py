"""Shrinks the Poly Haven (CC0) textures and skies to what the page needs. python pictures.py <polyhaven dir> <out dir>"""
import os, sys
import bpy
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
def tex(path, name, size, q):
    Image.open(f"{src}/textures/{path}").convert("RGB").resize((size, size), Image.LANCZOS).save(f"{out}/{name}.webp", quality=q, method=6)
find = lambda d, k: next(f"{d}/{f}" for f in sorted(os.listdir(f"{src}/textures/{d}")) if k in f.lower() and f.endswith((".jpg", ".png")))
tex(find("asphalt_02", "diff"), "aspal", 1024, 72); tex(find("asphalt_02", "nor_gl"), "aspal-n", 1024, 78)
tex(find("leafy_grass", "diff"), "rumput", 512, 70)
tex(find("corrugated_iron_02", "diff"), "seng", 512, 70); tex(find("corrugated_iron_02", "nor_gl"), "seng-n", 512, 76)
for sky, name in (("qwantani_dawn_puresky", "subuh"), ("kloofendal_overcast_puresky", "siang"), ("vignaioli_night", "malam")):
    im = bpy.data.images.load(f"{src}/skies/{sky}_1k.hdr"); im.scale(256, 128)
    im.file_format = "HDR"; im.filepath_raw = f"{out}/langit-{name}.hdr"; im.save()
