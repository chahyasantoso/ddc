"""Small modelling kit on top of bpy: lofts, tubes, lathes and bevelled boxes, all in metres, Z up."""
import math
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from scipy.interpolate import CubicSpline, PchipInterpolator


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal=0.0, rough=0.5, coat=0.0, emit=None, power=0.0, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*[srgb(c) for c in color], 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.06
    if emit:
        b.inputs["Emission Color"].default_value = (*[srgb(c) for c in emit], 1)
        b.inputs["Emission Strength"].default_value = power
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    return m


def srgb(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def obj(name, verts, faces, mat, smooth=True, angle=38):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    if smooth:
        shade(o, angle)
    return o


def shade(o, angle=38):
    me = o.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    bm = bmesh.new(); bm.from_mesh(me)
    lim = math.radians(angle)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < lim
    bm.to_mesh(me); bm.free()


def loft(name, rings, mat, caps=True, closed=False, angle=38):
    """Skins a list of rings (each N x 3)."""
    n = len(rings[0]); verts = np.concatenate(rings); faces = []
    count = len(rings)
    for r in range(count if closed else count - 1):
        a, b = r * n, ((r + 1) % count) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append((a + i, a + j, b + j, b + i))
    if caps and not closed:
        faces.append(tuple(range(n))[::-1]); faces.append(tuple(range((count - 1) * n, count * n)))
    return obj(name, verts, faces, mat, True, angle)


def body(name, sections, mat, steps=40, seg=40, axis="x", flat=None, angle=50):
    """Lofts superellipse sections: (pos, centre z, half width, up, down, squareness[, y offset])."""
    s = np.array([list(x) + [0] * (7 - len(x)) for x in sections], float)
    t = np.linspace(0, 1, len(s)); fine = np.linspace(0, 1, steps)
    k = PchipInterpolator(t, s)(fine)
    rings = []
    for x, zc, hw, up, dn, sq, yo in k:
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        c, sn = np.cos(a), np.sin(a)
        y = hw * np.sign(c) * np.abs(c) ** (2 / sq)
        z = np.where(sn > 0, up, dn) * np.sign(sn) * np.abs(sn) ** (2 / sq)
        ring = np.stack([np.full(seg, x), y + yo, zc + z], 1)
        if axis == "z":
            ring = np.stack([ring[:, 2], ring[:, 1], ring[:, 0]], 1)
        rings.append(ring)
    return loft(name, rings, mat, True, False, angle)


def smooth_path(points, n=40):
    p = np.array(points, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** 0.5)]
    return CubicSpline(d, p)(np.linspace(0, d[-1], n)) if len(p) > 2 else np.linspace(p[0], p[1], max(2, n))


def tube(name, points, r, mat, seg=12, n=40, raw=False, closed=False):
    p = np.array(points, float) if raw else smooth_path(points, n if len(points) > 2 else 2)
    radius = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(r)), r) if hasattr(r, "__len__") else np.full(len(p), r)
    tang = np.gradient(p, axis=0) if not closed else np.roll(p, -1, 0) - np.roll(p, 1, 0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True)
    up = np.array([0, 0, 1.0]) if abs(tang[0][2]) < 0.9 else np.array([1.0, 0, 0])
    u = np.cross(tang[0], up); u /= np.linalg.norm(u)
    rings = []
    for i in range(len(p)):
        u = u - tang[i] * u.dot(tang[i]); u /= np.linalg.norm(u)
        v = np.cross(tang[i], u)
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)[:, None]
        rings.append(p[i] + radius[i] * (np.cos(a) * u + np.sin(a) * v))
    return loft(name, rings, mat, not closed, closed)


def lathe(name, profile, mat, at=(0, 0, 0), axis="y", seg=48, closed=False, angle=30):
    """Turns (radius, offset along axis) points around `axis`."""
    rings = []
    for r, h in profile:
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        c, s, o = r * np.cos(a), r * np.sin(a), np.full(seg, h)
        rings.append(np.stack({"y": (c, o, s), "x": (o, c, s), "z": (c, s, o)}[axis], 1) + np.array(at))
    return loft(name, rings, mat, not closed, closed, angle)


def box(name, size, at, mat, bevel=0.004, seg=3, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.49), segments=seg, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.append(mat)
    me.transform(Matrix.Translation(at) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X"))
    shade(o, 40)
    return o


def bolt(at, axis, r, mat, h=0.006, seg=6):
    p = [(r, 0), (r, h * 0.75), (r * 0.8, h)]
    return lathe("bolt", p, mat, at, axis, seg, angle=10)


def turn(o, m):
    o.data.transform(m); o.data.update(); return o


def about(point, axis, deg):
    return Matrix.Translation(point) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-Vector(point))


def join(name, parts, origin=None):
    """Merges parts into one object named `name` with its origin at `origin` (default: its middle)."""
    parts = [p for p in parts if p]
    for p in parts:  # one shared UV layer, or the join drops it
        if not p.data.uv_layers:
            p.data.uv_layers.new(name="UVMap")
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name; o.data.name = name
    co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    c = Vector(origin) if origin is not None else Vector(((co.min(0) + co.max(0)) / 2).tolist())
    o.data.transform(Matrix.Translation(-c)); o.location = c
    o.select_set(False)
    return o


def bake_ao(objects, samples=48, distance=0.35):
    """Bakes ambient occlusion of the whole model into each mesh's vertex colours (exported as COLOR_0)."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.device = "CPU"
    if not sc.world:
        sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = distance
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objects:
        if not o.data.color_attributes:
            o.data.color_attributes.new("ao", "BYTE_COLOR", "CORNER")
        o.data.color_attributes.active_color = o.data.color_attributes[0]
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")


def export(path, objects=None):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    if objects:
        for o in objects:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=bool(objects), export_yup=True,
        export_apply=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_extras=True)


def studio(cam_at, look, size, path, lens=50, samples=40, world=(0.55, 0.6, 0.7), strength=0.7, key=260):
    """A quick look at the model, for the person building it."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    if not sc.world:
        sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background") or sc.world.node_tree.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = (*world, 1); bg.inputs[1].default_value = strength
    if not bpy.data.objects.get("key"):
        for n, at, e, s in (("key", (2.5, 3, 3.5), key, 1.6), ("rim", (-3, -2.5, 2.5), key * 0.8, 1.2), ("front", (4, -2, 1.6), key * 0.4, 1)):
            l = bpy.data.lights.new(n, "AREA"); l.energy = e; l.size = s
            lo = bpy.data.objects.new(n, l); lo.location = at
            lo.rotation_euler = (Vector((0, 0, 0.5)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
            bpy.context.collection.objects.link(lo)
    cam = bpy.data.objects.get("cam")
    if not cam:
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam)
    cam.location = cam_at; cam.data.lens = lens
    cam.rotation_euler = (Vector(look) - Vector(cam_at)).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = "AgX"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def shell(name, sections, mat, steps=60, seg=64, angle=50, back=6.0):
    """Lofts upright sections: (z, back x, widest x, front x, half width, nose squareness)."""
    s = np.array(sections, float)
    k = PchipInterpolator(np.linspace(0, 1, len(s)), s)(np.linspace(0, 1, steps))
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False); c, sn = np.cos(a), np.sin(a); rings = []
    for z, xb, xw, xf, hw, n in k:
        q = np.where(sn > 0, 2 / n, 2 / back)
        x = xw + np.where(sn > 0, xf - xw, xw - xb) * np.sign(sn) * np.abs(sn) ** q
        rings.append(np.stack([x, hw * np.sign(c) * np.abs(c) ** q, np.full(seg, z)], 1))
    return loft(name, rings, mat, True, False, angle)


def tree_of(o):
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); t = BVHTree.FromBMesh(bm); bm.free()
    return t


def _wrap(me, place, longest):
    b = bmesh.new(); b.from_mesh(me)
    bmesh.ops.triangulate(b, faces=b.faces)
    for _ in range(7):
        far = [e for e in b.edges if e.calc_length() > longest]
        if not far:
            break
        bmesh.ops.subdivide_edges(b, edges=far, cuts=1); bmesh.ops.triangulate(b, faces=b.faces)
    lost = [v for v in b.verts if not place(v)]
    bmesh.ops.delete(b, geom=lost, context="VERTS")
    b.to_mesh(me); b.free()


def _throw(tree, start, way, lift):
    def place(v):
        hit = tree.ray_cast(Vector(start(v.co)), Vector(way))
        if hit[0] is None:
            return False
        v.co = hit[0] - Vector(way).normalized() * lift * 0.4 + hit[1] * (lift if hit[1].dot(Vector(way)) < 0 else -lift)
        return True
    return place


def sticker(name, outline, mat, tree, side=1, axis="y", lift=0.0012, longest=0.012, smooth=True):
    """A flat shape pressed on a body: seen from the side the outline is (x, z), from the front (axis x) it is (y, z)."""
    p = smooth_path(outline, len(outline) * 6) if smooth else np.array(outline, float)
    me = bpy.data.meshes.new(name); me.from_pydata([(a, b, 0) for a, b in p], [], [tuple(range(len(p)))]); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if axis == "y":
        _wrap(me, _throw(tree, lambda c: (c.x, 0.6 * side, c.y), (0, -side, 0), lift), longest)
    else:
        _wrap(me, _throw(tree, lambda c: (1.6, c.x, c.y), (-1, 0, 0), lift), longest)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    want = Vector((0, side, 0)) if axis == "y" else Vector((1, 0, 0))
    if sum((f.normal.dot(want) * f.calc_area() for f in bm.faces), 0.0) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    shade(o, 70)
    return o


def word(text, font, size, mat, tree, at, side=1, tilt=0.0, slant=0.0, spacing=1.0, axis="y", lift=0.0018):
    """Letters pressed on a body, centred at `at` = (x, z) on that side (or (y, z) from the front)."""
    cu = bpy.data.curves.new("t", "FONT"); cu.body = text; cu.font = font; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    cu.space_character = spacing; cu.resolution_u = 5; cu.shear = slant
    o = bpy.data.objects.new("t", cu); bpy.context.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    co, si = math.cos(tilt), math.sin(tilt)
    flip = -side if axis == "y" else 1
    def start(c):
        u, v = c.x * co - c.y * si, c.x * si + c.y * co
        return (at[0] + u * flip, 0.6 * side, at[1] + v) if axis == "y" else (1.6, at[0] + u, at[1] + v)
    _wrap(me, _throw(tree, start, (0, -side, 0) if axis == "y" else (-1, 0, 0), lift), 0.011)
    r = bpy.data.objects.new("word", me); bpy.context.collection.objects.link(r); me.materials.clear(); me.materials.append(mat)
    shade(r, 70)
    return r


def picture(mat, path, emit=0.0):
    img = bpy.data.images.load(path); img.pack()
    n, l = mat.node_tree.nodes, mat.node_tree.links
    t = n.new("ShaderNodeTexImage"); t.image = img
    l.new(t.outputs[0], n["Principled BSDF"].inputs["Base Color"])
    if emit:
        l.new(t.outputs[0], n["Principled BSDF"].inputs["Emission Color"]); n["Principled BSDF"].inputs["Emission Strength"].default_value = emit
    return mat


def uv_by(o, f):
    uv = o.data.uv_layers.new(name="UVMap")
    for p in o.data.polygons:
        for li in p.loop_indices:
            uv.data[li].uv = f(o.data.vertices[o.data.loops[li].vertex_index].co, p.normal)
