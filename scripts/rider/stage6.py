"""Stage 6: gear on one palette material, levels of detail and one .glb per quality level.

Outputs OUT/rider-{high,medium,low}.glb. Each holds the same 53-bone skeleton and two skinned
meshes: the body (skin and kit on one texture set) and the gear (helmet, glasses, shoes, eyes)
on one small palette texture, so the rider costs two draw calls (plus its shadow)."""
import bpy, bmesh, sys, os, math
import numpy as np

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.open_mainfile(filepath=OUT + "/stage5.blend")
rig = bpy.data.objects["Human.rig"]
body = bpy.data.objects["Human"]

for name in ["Human.eyebrow001", "Human.eyelashes01"]:
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o)
eyes = bpy.data.objects["Human.low-poly"]
eyes.data.materials.clear()
eyes.data.materials.append(bpy.data.materials.new("eye"))

# ---- Palette: every gear material becomes a cell of a small texture ---------------------------
PAL = {
    # name: (sRGB hex, roughness, metalness)
    "helmet_shell": ("#f1f1ef", 0.28, 0.0),
    "helmet_foam": ("#3c3f44", 0.9, 0.0),
    "helmet_accent": ("#161719", 0.4, 0.0),
    "helmet_strap": ("#1b1c1f", 0.7, 0.0),
    "glasses_lens": ("#6a86a8", 0.04, 0.95),
    "glasses_frame": ("#141416", 0.45, 0.0),
    "shoe_upper": ("#efefec", 0.38, 0.0),
    "shoe_inner": ("#202124", 0.8, 0.0),
    "shoe_sole": ("#121213", 0.55, 0.0),
    "shoe_dial": ("#5b5f66", 0.3, 0.4),
    "eye": ("#2a2420", 0.2, 0.0),
}
CELLS = 4          # 4 x 4 cells
CELL_PX = 8
SIZE = CELLS * CELL_PX
keys = list(PAL)
alb = np.zeros((SIZE, SIZE, 4), np.float32)
orm = np.zeros((SIZE, SIZE, 4), np.float32)
alb[..., 3] = orm[..., 3] = 1
cell_uv = {}
for i, k in enumerate(keys):
    cx, cy = i % CELLS, i // CELLS
    hx = PAL[k][0]
    rgb = [int(hx[j:j + 2], 16) / 255 for j in (1, 3, 5)]
    lin = [((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in rgb]
    alb[cy * CELL_PX:(cy + 1) * CELL_PX, cx * CELL_PX:(cx + 1) * CELL_PX, :3] = lin
    orm[cy * CELL_PX:(cy + 1) * CELL_PX, cx * CELL_PX:(cx + 1) * CELL_PX, :3] = (1, PAL[k][1], PAL[k][2])
    cell_uv[k] = ((cx + 0.5) / CELLS, (cy + 0.5) / CELLS)


def img(name, data, colour):
    im = bpy.data.images.new(name, SIZE, SIZE, alpha=False, float_buffer=False)
    im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    im.pixels = data.ravel()
    im.filepath_raw = f"{OUT}/{name}.png"
    im.file_format = 'PNG'
    im.save()
    return im


# Blender stores sRGB images as sRGB bytes: write the display values for the albedo.
alb_srgb = alb.copy()
alb_srgb[..., :3] = np.where(alb[..., :3] > 0.0031308, 1.055 * alb[..., :3] ** (1 / 2.4) - 0.055, alb[..., :3] * 12.92)
im_alb = img("rider_gear_albedo", alb_srgb, True)
im_orm = img("rider_gear_orm", orm, False)
gear_mat = bpy.data.materials.new("rider_gear")
gear_mat.use_nodes = True
nt = gear_mat.node_tree
bsdf = nt.nodes["Principled BSDF"]
ta = nt.nodes.new("ShaderNodeTexImage"); ta.image = im_alb; ta.interpolation = 'Closest'
nt.links.new(ta.outputs["Color"], bsdf.inputs["Base Color"])
tr = nt.nodes.new("ShaderNodeTexImage"); tr.image = im_orm; tr.interpolation = 'Closest'
sep = nt.nodes.new("ShaderNodeSeparateColor")
nt.links.new(tr.outputs["Color"], sep.inputs["Color"])
nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

gear = [bpy.data.objects[n] for n in ["rider_helmet", "rider_glasses", "rider_shoe_l", "rider_shoe_r"]] + [eyes]


def select(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def decimate(o, tris):
    o.data.calc_loop_triangles()
    n = len(o.data.loop_triangles)
    if n <= tris:
        return
    m = o.modifiers.new("dec", 'DECIMATE')
    m.ratio = tris / n
    m.use_collapse_triangulate = True
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    # Keep the armature modifier last so the decimation is on the rest shape.
    bpy.ops.object.modifier_move_to_index(modifier="dec", index=0)
    bpy.ops.object.modifier_apply(modifier="dec")


for o in gear:
    if o.name.startswith("rider_shoe"):
        decimate(o, 2600)
    # One UV map pointing every face at its material's palette cell.
    me = o.data
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uvl = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        mname = me.materials[p.material_index].name if me.materials else "eye"
        base = mname.split(".")[0]
        u, v = cell_uv.get(base, cell_uv["helmet_foam"])
        for li in p.loop_indices:
            uvl.data[li].uv = (u, v)
    me.materials.clear()
    me.materials.append(gear_mat)
    for m in list(o.modifiers):
        if m.type == 'ARMATURE':
            o.modifiers.remove(m)
select(gear, gear[0])
bpy.ops.object.join()
gear_obj = bpy.context.view_layer.objects.active
gear_obj.name = "rider_gear"
gear_obj.data.name = "rider_gear"
gear_obj.parent = rig
am = gear_obj.modifiers.new("Armature", 'ARMATURE')
am.object = rig
body.name = "rider_body"
body.data.name = "rider_body"

# ---- Levels of detail ------------------------------------------------------------------------
# Texture sides: 1536 on Alta is plenty at the camera's distance (T28, memory of the GPU).
LEVELS = {"high": (None, None, 1536), "medium": (9000, 5200, 1024), "low": (3200, 1800, 512)}
body_mat = body.data.materials[0]
src_imgs = {n.image.name: n.image for n in body_mat.node_tree.nodes if n.type == 'TEX_IMAGE'}


def duplicate(o, suffix):
    c = o.copy()
    c.data = o.data.copy()
    c.name = o.name + suffix
    bpy.context.scene.collection.objects.link(c)
    return c


os.makedirs(OUT + "/glb", exist_ok=True)
body.name, gear_obj.name = "src_body", "src_gear"
body.data.name, gear_obj.data.name = "src_body", "src_gear"
gear_mat.use_backface_culling = True
for level, (body_tris, gear_tris, tex) in LEVELS.items():
    b = duplicate(body, "_" + level)
    g = duplicate(gear_obj, "_" + level)
    b.name, g.name = "rider_body", "rider_gear"
    b.data.name, g.data.name = "rider_body", "rider_gear"
    if body_tris:
        decimate(b, body_tris)
        decimate(g, gear_tris)
    # Textures at this level's size (the gear palette is tiny and stays).
    m = body_mat.copy()
    m.name = "rider_body"
    m.use_backface_culling = True
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE':
            src = src_imgs[n.image.name]
            im = src.copy()
            im.name = f"{src.name}"
            # Roughness and metalness change slowly over the body: half the size is plenty.
            size = tex // 2 if "rough" in src.name or "orm" in src.name else tex
            if size != src.size[0]:
                im.scale(size, size)
            n.image = im
    b.data.materials.clear()
    b.data.materials.append(m)
    select([rig, b, g], rig)
    path = f"{OUT}/glb/rider-{level}-raw.glb"
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_skins=True,
        export_animations=False, export_morph=False, export_apply=False, export_yup=True,
        export_image_format='WEBP', export_image_quality=88, export_tangents=False,
        export_extras=False, export_cameras=False, export_lights=False,
        export_def_bones=True, export_rest_position_armature=True,
    )
    for ob in (b, g):
        ob.data.calc_loop_triangles()
        print("LEVEL", level, ob.name, len(ob.data.vertices), "verts", len(ob.data.loop_triangles), "tris")
    bpy.data.objects.remove(b)
    bpy.data.objects.remove(g)
print("STAGE6 DONE")
