"""Helmet, sunglasses and shoes, modelled round the A-pose body and moved into the riding pose
with the matrix of the bone that carries each one (pose.json "deform"). Every piece is rigid:
skinned 100 % to one bone. All geometry is made here from numbers; no outside assets."""
import bpy, bmesh, json, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree


def ss(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def material(name, col, rough, metal=0.0, clearcoat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if clearcoat:
        b.inputs["Coat Weight"].default_value = clearcoat
        b.inputs["Coat Roughness"].default_value = 0.08
    return m


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


def new_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def apply_mods(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def apose_body(out):
    d = np.load(out + "/mesh.npz")
    A, tris = d["apose"], d["tris"]
    me = bpy.data.meshes.new("apose_tmp")
    me.from_pydata([tuple(map(float, v)) for v in A], [], [tuple(map(int, t)) for t in tris])
    me.update()
    o = bpy.data.objects.new("apose_tmp", me)
    bpy.context.scene.collection.objects.link(o)
    return o, d


def rig_to(o, rig, bone, deform):
    """Move an A-pose piece into the riding pose and skin it fully to `bone`."""
    o.data.transform(Matrix(deform[bone]))
    o.data.update()
    vg = o.vertex_groups.new(name=bone)
    vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    o.parent = rig
    m = o.modifiers.new("Armature", 'ARMATURE')
    m.object = rig
    for p in o.data.polygons:
        p.use_smooth = True


# --------------------------------------------------------------------------------------------
def helmet(tmp, tree, d):
    W, names = d["W"], list(d["names"])
    A = d["apose"]
    head = A[W[:, names.index("head")] > 0.5]
    top = head[head[:, 2] > 1.62]
    cx, cy = 0.0, (top[:, 1].min() + top[:, 1].max()) / 2 + 0.004
    cz = 1.675
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=72, v_segments=44, radius=1.0)
    for v in bm.verts:
        v.co = Vector((cx + v.co.x * 0.1, cy + v.co.y * 0.135, cz + v.co.z * 0.11))
    # Outer surface: the skull pushed out by the helmet's thickness, snug at the sides and a
    # little more on top (a road helmet, not a bowl), then smoothed.
    for v in bm.verts:
        loc, nrm, _, _ = tree.find_nearest(v.co)
        if loc is None:
            continue
        up = ss(1.62, 1.77, v.co.z)
        off = 0.017 + 0.008 * up
        v.co = loc + (v.co - loc).normalized() * off if (v.co - loc).length > 1e-6 else loc + nrm * off
    for _ in range(25):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # Road shape: long and low, the back drawn out into a point over the nape, the front a
    # little forward over the brow.
    for v in bm.verts:
        back = ss(cy - 0.02, cy + 0.12, v.co.y)
        band = ss(1.6, 1.66, v.co.z) * ss(1.79, 1.68, v.co.z)
        narrow = max(0.0, 1 - abs(v.co.x) / 0.08)
        v.co.y += (0.03 + 0.045 * narrow * narrow) * back * back * band
        v.co.x *= 1 - 0.28 * back * back * band
        v.co.z -= 0.02 * back * ss(1.72, 1.62, v.co.z)
        v.co.z -= 0.014 * ss(1.73, 1.8, v.co.z)
        front = ss(cy - 0.02, cy - 0.12, v.co.y) * ss(1.66, 1.7, v.co.z) * ss(1.76, 1.71, v.co.z)
        v.co.y -= 0.01 * front
    for _ in range(5):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # Rim: a plane from just over the brow down to the nape.
    p_front, p_back = Vector((0, -0.135, 1.697)), Vector((0, 0.13, 1.6))
    dirv = (p_back - p_front).normalized()
    nrm = Vector((0, -dirv.z, dirv.y)).normalized()
    if nrm.z < 0:
        nrm = -nrm
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p_front,
                           plane_no=nrm, clear_inner=True)
    o = new_obj("rider_helmet", bm)
    shell = material("helmet_shell", srgb("#f1f1ef"), 0.32, clearcoat=0.6)
    eps = material("helmet_foam", srgb("#3c3f44"), 0.9)
    accent = material("helmet_accent", srgb("#161719"), 0.4)
    o.data.materials.append(shell)
    o.data.materials.append(eps)
    o.data.materials.append(accent)
    # Dark band round the lower back: cut a clean line, then colour the faces under it.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    n2 = (nrm - Vector((0, 0.45, 0))).normalized()
    p2 = p_back + Vector((0, 0.0, 0.034))
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p2, plane_no=n2)
    for f in bm.faces:
        if (f.calc_center_median() - p2).dot(n2) < 0:
            f.material_index = 2
    bm.to_mesh(o.data)
    bm.free()
    sol = o.modifiers.new("shell", 'SOLIDIFY')
    sol.thickness = 0.019
    sol.offset = -1
    sol.use_rim = True
    sol.material_offset = 1
    sol.material_offset_rim = 1
    sol.use_even_offset = True
    apply_mods(o)
    # Vents: slots through the shell along the head, front to back.
    cutters = []
    # Long channels front to back, as on a road helmet, and exhausts at the back.
    vents = [(-0.056, -0.075, 0.085), (-0.02, -0.085, 0.1), (0.02, -0.085, 0.1), (0.056, -0.075, 0.085),
             (-0.072, 0.0, 0.06), (0.072, 0.0, 0.06), (-0.036, 0.03, 0.08), (0.036, 0.03, 0.08),
             (-0.03, 0.1, 0.045), (0.03, 0.1, 0.045)]
    for vx, vy, L in vents:
        # Aim the slot at the centre of the head so it goes straight through the shell.
        ray_o = Vector((vx, vy, 1.9))
        loc, n_, _, _ = tree.ray_cast(ray_o, Vector((0, 0, -1)))
        base = Vector((vx, vy, 1.76 if loc is None else loc.z + 0.03))
        bmc = bmesh.new()
        bmesh.ops.create_cube(bmc, size=1.0)
        for v in bmc.verts:
            v.co = Vector((v.co.x * 0.0145, v.co.y * L, v.co.z * 0.12))
        bmesh.ops.bevel(bmc, geom=[e for e in bmc.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.05],
                        offset=0.0072, segments=4, affect='EDGES')
        c = new_obj("vent_cut", bmc)
        radial = (base - Vector((cx, cy, 1.62))).normalized()
        c.matrix_world = Matrix.Translation(base) @ Vector((0, 0, 1)).rotation_difference(radial).to_matrix().to_4x4()
        c.data.materials.append(eps)
        cutters.append(c)
    bpy.context.view_layer.update()
    for c in cutters:
        b = o.modifiers.new("vent", 'BOOLEAN')
        b.operation = 'DIFFERENCE'
        b.solver = 'EXACT'
        b.object = c
        b.material_mode = 'TRANSFER'
        apply_mods(o)
        bpy.data.objects.remove(c)
    # Straps: from the rim in front of and behind each ear, joined under the ear, round the jaw
    # to a buckle under the chin.
    strap = material("helmet_strap", srgb("#1b1c1f"), 0.7)
    parts = []
    for s in (1, -1):
        pts = [Vector((s * 0.074, -0.06, 1.675)), Vector((s * 0.078, -0.03, 1.625)),
               Vector((s * 0.072, -0.02, 1.585)), Vector((s * 0.05, -0.07, 1.54)), Vector((s * 0.012, -0.1, 1.53))]
        back = [Vector((s * 0.07, 0.05, 1.63)), Vector((s * 0.075, 0.01, 1.6)), Vector((s * 0.072, -0.02, 1.585))]
        for path in (pts, back):
            snapped = []
            for p in path:
                loc, n_, _, _ = tree.find_nearest(p)
                snapped.append(loc + n_ * 0.004 if loc is not None else p)
            cu = bpy.data.curves.new("strap", 'CURVE')
            cu.dimensions = '3D'
            sp = cu.splines.new('POLY')
            sp.points.add(len(snapped) - 1)
            for i, p in enumerate(snapped):
                sp.points[i].co = (*p, 1)
            cu.bevel_depth = 0.0025
            cu.bevel_resolution = 1
            co = bpy.data.objects.new("strap", cu)
            bpy.context.scene.collection.objects.link(co)
            co.scale = (1, 1, 1)
            parts.append(co)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    st = bpy.context.view_layer.objects.active
    st.data.materials.clear()
    st.data.materials.append(strap)
    # Merge the straps into the helmet object (one object, three materials).
    bpy.ops.object.select_all(action='DESELECT')
    o.data.materials.append(strap)
    for p in st.data.polygons:
        p.material_index = 0
    st.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()
    return o


# --------------------------------------------------------------------------------------------
def glasses(tree, eye_c):
    """A one-piece wraparound lens with a thin top frame and two arms."""
    el, er = eye_c
    ey, ez = (el.y + er.y) / 2, (el.z + er.z) / 2
    yc = ey + 0.034
    R = 0.06
    bm = bmesh.new()
    NS, NT = 48, 10
    grid = []
    for j in range(NT + 1):
        row = []
        t = j / NT
        for i in range(NS + 1):
            s = i / NS * 2 - 1
            th = s * math.radians(62)
            # Lower edge rises at the nose and curves up at the temples.
            z_lo = ez - 0.022 + 0.017 * math.exp(-(s / 0.12) ** 2) + 0.01 * s * s
            z_hi = ez + 0.02 - 0.004 * s * s
            z = z_lo + (z_hi - z_lo) * t
            r = R - 0.004 * (1 - t) * 0  # constant
            x = math.sin(th) * r
            y = yc - math.cos(th) * r + 0.6 * (z - ez) ** 2
            p = Vector((x, y, z))
            # Keep at least 9 mm clear of the face.
            loc, nn, _, dist = tree.find_nearest(p)
            if loc is not None:
                out = (p - loc)
                if out.dot(nn) < 0.009:
                    p = loc + nn * 0.009
            row.append(bm.verts.new(p))
        grid.append(row)
    for j in range(NT):
        for i in range(NS):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    for _ in range(3):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = new_obj("rider_glasses", bm)
    # Normals must point away from the face.
    centre = Vector((0, yc, ez))
    if sum((p.center - centre).dot(p.normal) for p in o.data.polygons) < 0:
        o.data.flip_normals()
    lens = material("glasses_lens", srgb("#1c2430"), 0.06, metal=0.55)
    frame = material("glasses_frame", srgb("#141416"), 0.45)
    o.data.materials.append(lens)
    o.data.materials.append(frame)
    sol = o.modifiers.new("t", 'SOLIDIFY')
    sol.thickness = 0.0022
    sol.offset = 1
    sol.use_rim = True
    sol.material_offset_rim = 1
    apply_mods(o)
    # Top frame and arms as tubes.
    top = [grid[NT][i].co.copy() for i in range(0, NS + 1, 4)] if False else None
    parts = []
    ends = []
    for s in (-1, 1):
        th = s * math.radians(62)
        e = Vector((math.sin(th) * R, yc - math.cos(th) * R, ez + 0.012))
        ends.append(e)
        arm = [e, e + Vector((s * 0.008, 0.04, 0.0)), e + Vector((s * 0.01, 0.085, -0.004)),
               e + Vector((s * 0.004, 0.11, -0.03))]
        snapped = [arm[0]]
        for p in arm[1:]:
            loc, nn, _, _ = tree.find_nearest(p)
            snapped.append(loc + nn * 0.006 if loc is not None else p)
        parts.append(snapped)
    brow = []
    for i in range(0, 49, 3):
        s = i / 48 * 2 - 1
        th = s * math.radians(62)
        z = ez + 0.02 - 0.004 * s * s
        brow.append(Vector((math.sin(th) * (R + 0.001), yc - math.cos(th) * (R + 0.001) + 0.6 * (z - ez) ** 2, z)))
    parts.append(brow)
    objs = []
    for path in parts:
        cu = bpy.data.curves.new("g", 'CURVE')
        cu.dimensions = '3D'
        sp = cu.splines.new('POLY')
        sp.points.add(len(path) - 1)
        for i, p in enumerate(path):
            sp.points[i].co = (*p, 1)
        cu.bevel_depth = 0.0022
        cu.bevel_resolution = 1
        co = bpy.data.objects.new("g", cu)
        bpy.context.scene.collection.objects.link(co)
        objs.append(co)
    bpy.ops.object.select_all(action='DESELECT')
    for p in objs:
        p.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    fr = bpy.context.view_layer.objects.active
    fr.data.materials.clear()
    fr.data.materials.append(lens)
    fr.data.materials.append(frame)
    for p in fr.data.polygons:
        p.material_index = 1
    bpy.ops.object.select_all(action='DESELECT')
    fr.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()
    return o


# --------------------------------------------------------------------------------------------
def shoe(tmp, d, side):
    W, names, A = d["W"], list(d["names"]), d["apose"]
    fw = W[:, names.index("foot_" + side)] + W[:, names.index("ball_" + side)]
    sel = (fw > 0.35) | ((W[:, names.index("calf_" + side)] > 0.3) & (A[:, 2] < 0.1))
    bm = bmesh.new()
    bm.from_mesh(tmp.data)
    bm.verts.ensure_lookup_table()
    keep = set(i for i in np.nonzero(sel)[0])
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in keep for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=1, use_grid_fill=True)
    bm.normal_update()
    xs = [v.co.x for v in bm.verts]
    xmid = (min(xs) + max(xs)) / 2
    ys = [v.co.y for v in bm.verts]
    y_toe, y_heel = min(ys), max(ys)
    # Upper: the foot pushed out and smoothed (no toes), sole flat under it.
    for v in bm.verts:
        v.co += v.normal * 0.006
    for _ in range(14):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts:
        fwd = ss(y_heel, y_toe, v.co.y)            # 0 heel, 1 toe
        toe_spring = 0.008 * ss(0.75, 1.0, fwd)
        if v.co.z < 0.012 + toe_spring:
            v.co.z = max(v.co.z, toe_spring - 0.002) if v.co.z > toe_spring else toe_spring - 0.002
    # Collar: below the ankle bones at the sides, higher at the heel cup and the tongue.
    def cut(v):
        fwd = ss(y_heel, y_toe, v.y)
        heel = ss(0.2, 0.0, fwd)
        tongue = math.exp(-((fwd - 0.42) / 0.16) ** 2)
        return 0.066 + 0.018 * heel + 0.03 * tongue
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > cut(f.calc_center_median())], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # Smooth the opening's edge.
    edge = [v for v in bm.verts if v.is_boundary]
    for _ in range(4):
        bmesh.ops.smooth_vert(bm, verts=edge, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    o = new_obj("rider_shoe_" + side, bm)
    upper = material("shoe_upper", srgb("#efefec"), 0.38)
    inner = material("shoe_inner", srgb("#202124"), 0.8)
    sole = material("shoe_sole", srgb("#121213"), 0.55)
    dial = material("shoe_dial", srgb("#5b5f66"), 0.3, metal=0.4)
    for m in (upper, inner, sole, dial):
        o.data.materials.append(m)
    for p in o.data.polygons:
        if p.center.z < 0.014:
            p.material_index = 2
    sol = o.modifiers.new("t", 'SOLIDIFY')
    sol.thickness = 0.003
    sol.offset = -1
    sol.use_rim = True
    sol.material_offset = 1
    sol.material_offset_rim = 1
    apply_mods(o)
    # Sole plate and cleat.
    bm = bmesh.new()
    pts = [v.co for v in o.data.vertices if v.co.z < 0.02]
    import mathutils.geometry as mg
    hull2 = mg.convex_hull_2d([(p.x, p.y) for p in pts])
    ring = [Vector((pts[i].x, pts[i].y, 0)) for i in hull2]
    c0 = sum(ring, Vector()) / len(ring)
    ring = [c0 + (p - c0) * 0.99 for p in ring]
    def z_of(p):
        fwd = ss(y_heel, y_toe, p.y)
        return 0.008 * ss(0.75, 1.0, fwd) - 0.002
    top = [bm.verts.new((p.x, p.y, z_of(p))) for p in ring]
    bot = [bm.verts.new((p.x, p.y, z_of(p) - 0.009)) for p in ring]
    n = len(ring)
    bm.faces.new(top[::-1])
    bm.faces.new(bot)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((top[i], top[j], bot[j], bot[i]))
    # Cleat under the ball of the foot.
    ball = Vector(d["ball"][side])
    cl = [Vector((ball.x + dx, ball.y + 0.012 + dy, -0.011)) for dx, dy in ((-0.03, 0.02), (0.03, 0.02), (0.0, -0.035))]
    ct = [bm.verts.new(p) for p in cl]
    cb = [bm.verts.new(p - Vector((0, 0, 0.007))) for p in cl]
    bm.faces.new(ct[::-1]); bm.faces.new(cb)
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new((ct[i], ct[j], cb[j], cb[i]))
    # Dial (BOA-like) on the outside of the instep.
    instep = [v.co for v in o.data.vertices if abs(ss(y_heel, y_toe, v.co.y) - 0.42) < 0.05]
    if instep:
        top_pt = max(instep, key=lambda c: c.z + 0.6 * abs(c.x - xmid) * (1 if (c.x - xmid) * (1 if side == 'l' else -1) > 0 else -1))
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.013, radius2=0.012, depth=0.008,
                              matrix=Matrix.Translation(top_pt + Vector((0, 0, 0.003))))
    so = new_obj("sole", bm)
    so.data.materials.append(sole)
    so.data.materials.append(dial)
    for p in so.data.polygons:
        p.material_index = 1 if p.center.z > 0.03 else 0
    bpy.ops.object.select_all(action='DESELECT')
    so.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()
    return o, keep


def build_all(rig, body, out):
    pose = json.load(open(out + "/pose.json"))
    bones = json.load(open(out + "/bones.json"))
    deform = pose["deform"]
    tmp, d = apose_body(out)
    d = dict(d)
    d["ball"] = {s: bones["ball_" + s]["head"] for s in "lr"}
    bpy.context.view_layer.update()
    tree = BVHTree.FromObject(tmp, bpy.context.evaluated_depsgraph_get())
    # Eye centres in A-pose: the eye mesh is in the riding pose; undo the head's move.
    inv = Matrix(deform["head"]).inverted()
    eyes = bpy.data.objects.get("Human.low-poly")
    vs = [inv @ v.co for v in eyes.data.vertices]
    el = sum((v for v in vs if v.x > 0), Vector()) / max(1, len([v for v in vs if v.x > 0]))
    er = sum((v for v in vs if v.x <= 0), Vector()) / max(1, len([v for v in vs if v.x <= 0]))
    h = helmet(tmp, tree, d)
    rig_to(h, rig, "head", deform)
    g = glasses(tree, (el, er))
    rig_to(g, rig, "head", deform)
    hidden = set()
    for s in "lr":
        sh, keep = shoe(tmp, d, s)
        rig_to(sh, rig, "foot_" + s, deform)
        hidden |= keep
    bpy.data.objects.remove(tmp)
    # Hide the feet inside the shoes: drop body faces that are wholly under the shoe collar.
    A = d["apose"]
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    drop = [f for f in bm.faces if all(v.index in hidden and A[v.index][2] < 0.06 for v in f.verts)]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    bm.to_mesh(body.data)
    bm.free()
    print("ACCESSORIES", len(drop), "body faces hidden in the shoes")
