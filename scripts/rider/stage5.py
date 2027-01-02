"""Stage 5: PBR material on the body from the generated textures; accessories. Saves stage5.blend."""
import bpy, sys, os, math, json
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(__file__))
import accessories  # noqa

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.open_mainfile(filepath=OUT + "/stage3.blend")
body = bpy.data.objects["Human"]
rig = bpy.data.objects["Human.rig"]


def image(name, path, colour):
    img = bpy.data.images.load(path, check_existing=False)
    img.name = name
    img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    return img


def pbr_material(name, albedo, normal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    t_a = nt.nodes.new("ShaderNodeTexImage"); t_a.image = albedo
    nt.links.new(t_a.outputs["Color"], bsdf.inputs["Base Color"])
    t_n = nt.nodes.new("ShaderNodeTexImage"); t_n.image = normal
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(t_n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    t_r = nt.nodes.new("ShaderNodeTexImage"); t_r.image = rough
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(t_r.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    # Skin scatters light a little (render only; the web material ignores it).
    bsdf.inputs["Subsurface Weight"].default_value = 0.08
    bsdf.inputs["Subsurface Radius"].default_value = (0.8, 0.3, 0.15)
    bsdf.inputs["Subsurface Scale"].default_value = 0.01
    return m


mat = pbr_material(
    "rider_body",
    image("rider_body_albedo", OUT + "/body_albedo.png", True),
    image("rider_body_normal", OUT + "/body_normal.png", False),
    image("rider_body_orm", OUT + "/body_rough.png", False),
)
body.data.materials.clear()
body.data.materials.append(mat)

# Eyebrows and lashes: alpha-tested cards; keep the MPFB texture but make sure the alpha is a clip.
for o in bpy.data.objects:
    if o.type == 'MESH' and o is not body:
        for m in o.data.materials:
            if m:
                m.blend_method = 'CLIP' if hasattr(m, "blend_method") else None

pose = json.load(open(OUT + "/pose.json"))
accessories.build_all(rig, body, OUT)
bpy.ops.wm.save_as_mainfile(filepath=OUT + "/stage5.blend")
print("STAGE5 DONE")
