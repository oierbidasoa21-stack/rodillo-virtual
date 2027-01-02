# T28 feasibility: an MPFB human (CC0 assets), rendered close up with Cycles, headless.
import bpy, math, os, sys
from bl_ext.user_default.mpfb.services import HumanService, TargetService
U = "/root/.config/blender/4.2/extensions/.user/user_default/mpfb/data"
OUT = sys.argv[sys.argv.index("--") + 1]

bpy.ops.wm.read_factory_settings(use_empty=True)
macro = TargetService.get_default_macro_info_dict()
macro.update({"gender": 1.0, "age": 0.5, "muscle": 0.68, "weight": 0.42, "height": 0.55, "proportions": 0.75})
human = HumanService.create_human(macro_detail_dict=macro, scale=0.1)
HumanService.set_character_skin(f"{U}/skins/young_caucasian_male/young_caucasian_male.mhmat", human, skin_type="ENHANCED_SSS")
for path, kind in [
    (f"{U}/eyes/high-poly/high-poly.mhclo", "Eyes"),
    (f"{U}/eyebrows/eyebrow001/eyebrow001.mhclo", "Eyebrows"),
    (f"{U}/eyelashes/eyelashes01/eyelashes01.mhclo", "Eyelashes"),
    (f"{U}/teeth/teeth_base/teeth_base.mhclo", "Teeth"),
    (f"{U}/hair/short02/short02.mhclo", "Hair"),
]:
    if os.path.exists(path):
        HumanService.add_mhclo_asset(path, human, asset_type=kind, subdiv_levels=1, set_up_rigging=False)
    else:
        print("MISSING", path)
print("VERTS", len(human.data.vertices))

# Lights, sky and a camera on the face.
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.device = "CPU"
scene.render.resolution_x, scene.render.resolution_y = 900, 900
world = bpy.data.worlds.new("sky"); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs[1].default_value = 0.6
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); scene.collection.objects.link(sun)
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(35))
fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "AREA")); scene.collection.objects.link(fill)
fill.data.energy = 60; fill.data.size = 1.5; fill.location = (-1.2, -1.5, 1.8)
fill.rotation_euler = (math.radians(60), 0, math.radians(-40))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); scene.collection.objects.link(cam); scene.camera = cam
h = max(v.co.z for v in human.data.vertices) * human.scale.z + human.location.z
for name, loc, rot, lens in [
    ("cara", (0.35, -1.05, h - 0.12), (math.radians(90), 0, math.radians(18)), 85),
    ("cuerpo", (1.6, -4.2, h * 0.52), (math.radians(90), 0, math.radians(21)), 50),
]:
    cam.location = loc; cam.rotation_euler = rot; cam.data.lens = lens
    scene.render.filepath = f"{OUT}/t28-prueba-{name}.png"
    bpy.ops.render.render(write_still=True)
print("DONE")
