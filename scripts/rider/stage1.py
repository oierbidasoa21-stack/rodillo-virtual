"""Stage 1: body, rig, proxies; measure the skeleton. Saves stage1.blend."""
import bpy, json, os, sys
from mathutils import Vector
from bl_ext.user_default.mpfb.services import HumanService, TargetService
from bl_ext.user_default.mpfb.services.exportservice import ExportService

OUT = sys.argv[sys.argv.index("--") + 1]
DATA = os.environ.get("MPFB_DATA", os.path.expanduser("~/.config/blender/4.2/extensions/.user/user_default/mpfb/data"))

bpy.ops.wm.read_factory_settings(use_empty=True)
macro = TargetService.get_default_macro_info_dict()
macro.update({"gender": 1.0, "age": 0.5, "muscle": 0.68, "weight": 0.42, "height": 0.55, "proportions": 0.75})
human = HumanService.create_human(macro_detail_dict=macro, scale=0.1)
rig = HumanService.add_builtin_rig(human, "game_engine", import_weights=True)
HumanService.set_character_skin(f"{DATA}/skins/young_caucasian_male/young_caucasian_male.mhmat", human, skin_type="GAMEENGINE")
for path, kind in [
    (f"{DATA}/eyes/low-poly/low-poly.mhclo", "Eyes"),
    (f"{DATA}/eyebrows/eyebrow001/eyebrow001.mhclo", "Eyebrows"),
    (f"{DATA}/eyelashes/eyelashes01/eyelashes01.mhclo", "Eyelashes"),
]:
    try:
        HumanService.add_mhclo_asset(path, human, asset_type=kind, subdiv_levels=0, set_up_rigging=True)
    except Exception as e:  # noqa
        print("ASSET FAIL", path, e)

ExportService.bake_modifiers_remove_helpers(human, bake_masks=True, bake_subdiv=False, remove_helpers=True)

info = {}
for b in rig.data.bones:
    info[b.name] = {"head": list(rig.matrix_world @ b.head_local), "tail": list(rig.matrix_world @ b.tail_local)}
objs = [(o.name, o.type, len(o.data.polygons) if o.type == 'MESH' else 0) for o in bpy.data.objects]
print("OBJS", objs)
print("MODS", [(o.name, [m.type for m in o.modifiers]) for o in bpy.data.objects])
print("MATS", [(o.name, [m.name for m in o.data.materials]) for o in bpy.data.objects if o.type == 'MESH'])
json.dump(info, open(OUT + "/bones.json", "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=OUT + "/stage1.blend")
