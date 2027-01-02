"""Render a .blend from a few views with a stand-in bike. Args: blend out_prefix [views...]"""
import bpy, math, sys, os, json
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from pose import b3  # noqa

argv = sys.argv[sys.argv.index("--") + 1:]
blend, prefix = argv[0], argv[1]
views = argv[2:] or ["side", "back34", "back"]
bpy.ops.wm.open_mainfile(filepath=blend)
meas = json.load(open(os.path.join(os.path.dirname(blend), "pose.json")))
R = 2.155 / (2 * math.pi)


def tube(a, b, r, name="tube", mat=None):
    a, b = b3(a), b3(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a + b) / 2, vertices=16)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    if mat:
        o.data.materials.append(mat)
    return o


def mat(name, col, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*col, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m


if "bike" in json.dumps(meas) or True:
    red, blk = mat("red", (0.55, 0.04, 0.03), 0.4), mat("blk", (0.02, 0.02, 0.02), 0.6)
    bike = meas.get("bike") or {}
    seat3 = meas["saddle_top_3"]
    hood = bike.get("hood", (0.205, 1.03, -0.555))
    bb = (0, 0.3, 0.06)
    for hub in [(0, R, 0.5), (0, R, -0.52)]:
        bpy.ops.mesh.primitive_torus_add(major_radius=R - 0.016, minor_radius=0.016, location=b3(hub),
                                         rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(blk)
    sc = (0, 0.8, 0.168)
    ht, hb = (0, 0.92, -0.4), (0, 0.76, -0.452)
    for a, b in [(bb, sc), (sc, ht), (bb, hb), (hb, ht), ((0, R, 0.5), sc), ((0, R, 0.5), bb), (hb, (0, R, -0.52))]:
        tube(a, b, 0.018, mat=red)
    tube(sc, (0, seat3[1] - 0.03, seat3[2] + 0.01), 0.0135, mat=blk)
    bpy.ops.mesh.primitive_cube_add(size=1, location=b3((0, seat3[1] - 0.025, seat3[2] + 0.0)))
    s = bpy.context.object
    s.scale = (0.13, 0.27, 0.05)
    s.data.materials.append(blk)
    bar_c = (0, hood[1] - 0.01, hood[2] + 0.06)
    tube(ht, (0, ht[1] + 0.04, ht[2]), 0.018, mat=blk)
    tube((0, ht[1] + 0.04, ht[2]), bar_c, 0.016, mat=blk)
    tube((-hood[0], bar_c[1], bar_c[2]), (hood[0], bar_c[1], bar_c[2]), 0.013, mat=blk)
    for sx in (-1, 1):
        tube((sx * hood[0], bar_c[1], bar_c[2]), (sx * hood[0], hood[1] - 0.02, hood[2]), 0.016, mat=blk)
        tube((sx * hood[0], bar_c[1], bar_c[2] - 0.05), (sx * hood[0], hood[1] - 0.17, hood[2] - 0.02), 0.012, mat=blk)
    for s_ in "lr":
        p = meas["legs"][s_]["pedal"]
        p3 = (-p[0], p[2], p[1])
        tube((p3[0] * 0.75, bb[1], bb[2]), (p3[0] * 0.75, p3[1], p3[2]), 0.012, mat=blk)
        tube((p3[0] - 0.04, p3[1], p3[2]), (p3[0] + 0.04, p3[1], p3[2]), 0.018, mat=blk)

# ground, light, world
bpy.ops.mesh.primitive_plane_add(size=20)
bpy.context.object.data.materials.append(mat("ground", (0.35, 0.35, 0.33), 0.9))
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(30)))
bpy.context.object.data.energy = 3.5
bpy.context.object.data.angle = math.radians(8)
w = bpy.data.worlds.new("w") if not bpy.context.scene.world else bpy.context.scene.world
bpy.context.scene.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.65, 0.8, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.8

sc_ = bpy.context.scene
sc_.render.engine = 'CYCLES'
sc_.cycles.samples = int(os.environ.get("SAMPLES", "16"))
sc_.cycles.use_denoising = True
sc_.render.resolution_x, sc_.render.resolution_y = int(os.environ.get('RX', 800)), int(os.environ.get('RY', 600))
cams = {
    "side": ((-3.2, 0.0, 1.0), (0, 0.0, 0.85), 40),
    "left": ((3.2, 0.0, 1.0), (0, 0.0, 0.85), 40),
    "back34": ((-1.9, 3.0, 1.6), (0, 0.0, 0.9), 40),
    "back": ((0.0, 4.2, 1.7), (0, 0.0, 0.9), 35),
    "front34": ((-2.0, -2.8, 1.5), (0, -0.1, 1.0), 40),
    "face": ((-0.6, -1.2, 1.55), (0, -0.25, 1.45), 30),
    "backclose": ((-0.5, 1.5, 1.55), (0, 0.1, 1.15), 45),
    "legclose": ((-1.2, 0.9, 0.8), (0, 0.1, 0.65), 45),
}
for v in views:
    loc, tgt, lens = cams[v]
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.data.lens = lens
    d = Vector(tgt) - Vector(loc)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc_.camera = cam
    sc_.render.filepath = f"{prefix}-{v}.png"
    bpy.ops.render.render(write_still=True)
