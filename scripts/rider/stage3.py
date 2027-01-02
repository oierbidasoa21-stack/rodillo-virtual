"""Stage 3: make the riding pose the rest pose (with a corrective smooth for the skinning's
volume loss) and dump the body's data for the texture generator (mesh.npz)."""
import bpy, sys, os
import numpy as np

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.open_mainfile(filepath=OUT + "/stage2.blend")
rig = bpy.data.objects["Human.rig"]
body = bpy.data.objects["Human"]
meshes = [o for o in bpy.data.objects if o.type == 'MESH']

# A-pose coordinates and normals of the body, before anything moves.
me = body.data
n = len(me.vertices)
# The A-pose shape with the body targets mixed in: evaluate without the armature.
arm_mod = [m for m in body.modifiers if m.type == 'ARMATURE']
for m in arm_mod:
    m.show_viewport = False
dg = bpy.context.evaluated_depsgraph_get()
ev = body.evaluated_get(dg)
em = ev.to_mesh()
assert len(em.vertices) == n
apose = np.zeros(n * 3, np.float32)
em.vertices.foreach_get("co", apose)
anorm = np.zeros(n * 3, np.float32)
em.vertices.foreach_get("normal", anorm)
ev.to_mesh_clear()
for m in arm_mod:
    m.show_viewport = True
print("APOSE z", apose.reshape(-1, 3)[:, 2].max())

# Bone weights per vertex (dense, by bone name).
names = [b.name for b in rig.data.bones]
gidx = {g.index: g.name for g in body.vertex_groups}
W = np.zeros((n, len(names)), np.float32)
col = {nm: i for i, nm in enumerate(names)}
for v in me.vertices:
    for g in v.groups:
        nm = gidx.get(g.group)
        if nm in col:
            W[v.index, col[nm]] = g.weight
s = W.sum(1, keepdims=True)
W = np.where(s > 0, W / np.maximum(s, 1e-9), W)

for o in meshes:
    bpy.context.view_layer.objects.active = o
    if o.data.shape_keys:
        o.shape_key_clear() if False else None
        for sk in list(o.data.shape_keys.key_blocks)[::-1]:
            pass
        # Keep the current mix and drop the keys.
        o.active_shape_key_index = 0
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    if o is body:
        cs = o.modifiers.new("fix", 'CORRECTIVE_SMOOTH')
        cs.rest_source = 'ORCO'
        cs.smooth_type = 'LENGTH_WEIGHTED'
        cs.iterations = 8
        cs.factor = 0.5
        cs.use_pin_boundary = True
    for m in list(o.modifiers):
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=m.name)

bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.select_all(action='SELECT')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
for o in meshes:
    m = o.modifiers.new("Armature", 'ARMATURE')
    m.object = rig

# Posed data and UVs for the texture generator.
me = body.data
posed = np.zeros(n * 3, np.float32)
me.vertices.foreach_get("co", posed)
me.calc_loop_triangles()
tris = np.zeros(len(me.loop_triangles) * 3, np.int32)
me.loop_triangles.foreach_get("vertices", tris)
loops = np.zeros(len(me.loop_triangles) * 3, np.int32)
me.loop_triangles.foreach_get("loops", loops)
uv = np.zeros(len(me.loops) * 2, np.float32)
me.uv_layers.active.data.foreach_get("uv", uv)
bones = {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in rig.data.bones}
np.savez_compressed(
    OUT + "/mesh.npz", apose=apose.reshape(-1, 3), anorm=anorm.reshape(-1, 3), posed=posed.reshape(-1, 3),
    tris=tris.reshape(-1, 3), loops=loops.reshape(-1, 3), uv=uv.reshape(-1, 2), W=W, names=np.array(names),
)
import json
json.dump({k: [list(map(float, h)), list(map(float, t))] for k, (h, t) in bones.items()}, open(OUT + "/bones_rest.json", "w"))
print("DONE", n, len(me.loop_triangles))
bpy.ops.wm.save_as_mainfile(filepath=OUT + "/stage3.blend")
