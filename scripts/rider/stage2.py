"""Stage 2: riding pose on the bike. Loads stage1.blend, poses, adds a stand-in bike, renders."""
import bpy, json, math, sys, os
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(__file__))
from pose import Poser, b3, two_bone, rx, rz, ry  # noqa

argv = sys.argv[sys.argv.index("--") + 1:]
OUT = argv[0]
CRANK = float(argv[1]) if len(argv) > 1 else math.pi / 2
RENDER = "render" in argv
bpy.ops.wm.open_mainfile(filepath=OUT + "/stage1.blend")
rig = bpy.data.objects["Human.rig"]
body = bpy.data.objects["Human"]
P = Poser(rig)

# ---- Bike, three.js model space (metres) ---------------------------------------------
BB = (0, 0.3, 0.06)
CRANK_M = 0.17
HIP = (0, 1.112, 0.225)          # midpoint of the hip joints
TORSO_DEG = 41                   # hip -> neck base over the horizontal
HOOD = (0.21, 1.03, -0.555)      # top of the right hood (where the palm rests)
PEDAL_X = 0.095                  # foot centre from the bike's mid-plane
FOOT_MEAN, FOOT_SWING = 18, 12   # sole angle, toe down (deg)

# ---- Pelvis and spine -------------------------------------------------------------------
# Distribute the lean over pelvis and spine; iterate the total until hip->neck is TORSO_DEG.
hip_mid0 = (P.head("thigh_l") + P.head("thigh_r")) / 2
neck0 = P.head("neck_01")
FR = {"pelvis": 0.30, "spine_01": 0.14, "spine_02": 0.24, "spine_03": 0.32}


def lean(total):
    for pb in P.pb:
        pb.matrix_basis = Matrix.Identity(4)
    P.update()
    acc = 0.0
    for name in ["pelvis", "spine_01", "spine_02", "spine_03"]:
        acc += total * FR[name]
        P.set_rot(name, rx(acc))
    return acc


lo, hi = 0.0, math.radians(80)
for _ in range(30):
    mid = (lo + hi) / 2
    lean(mid)
    hm = (P.head("thigh_l") + P.head("thigh_r")) / 2
    nk = P.head("neck_01")
    d = nk - hm
    ang = math.degrees(math.atan2(d.z, -d.y))
    if ang > TORSO_DEG:
        lo = mid
    else:
        hi = mid
spine_total = lean((lo + hi) / 2)
# Move the whole body so the hip joints sit at HIP (pelvis translation in armature space).
hm = (P.head("thigh_l") + P.head("thigh_r")) / 2
shift = b3(HIP) - hm
pel = P.pb["pelvis"]
m = pel.matrix.copy()
m.translation = m.translation + shift
pel.matrix = m
P.update()
# re-apply spine children (their matrices follow the parent automatically)

# Neck and head: extend so the eyes look down the road, about 15 deg below level.
acc = spine_total
acc -= math.radians(22)
P.set_rot("neck_01", rx(acc))
acc -= math.radians(16)
P.set_rot("head", rx(acc))

# ---- Legs -------------------------------------------------------------------------------
foot_rest = {s: (P.rest["foot_" + s].translation.copy(), P.rest["ball_" + s].translation.copy()) for s in "lr"}


def leg(side, crank):
    """side 'l' (three x < 0) or 'r'. crank 0 = left pedal at the top."""
    s3 = -1 if side == "l" else 1
    a = crank + (0 if side == "l" else math.pi)
    pedal3 = (s3 * PEDAL_X, BB[1] + math.cos(a) * CRANK_M, BB[2] - math.sin(a) * CRANK_M)
    f = math.radians(FOOT_MEAN - FOOT_SWING * math.cos(a - math.pi / 4))
    A0, B0 = foot_rest[side]
    S0 = B0 + Vector((0, 0.012, -0.034))   # spindle: under the sole and cleat, a little behind the ball
    R = rx(f)
    S = b3(pedal3)
    ankle = S + R @ (A0 - S0)
    hip = P.head("thigh_" + side)
    l1, l2 = P.bone_len("thigh_" + side), P.bone_len("calf_" + side)
    knee = two_bone(hip, ankle, l1, l2, Vector((0.04 * (1 if side == "l" else -1), -1, 0)))
    P.aim("thigh_" + side, knee)
    P.aim("calf_" + side, ankle)
    P.set_rot("foot_" + side, R, ankle)
    P.set_rot("ball_" + side, R)
    return {"pedal": list(S), "ankle": list(ankle), "knee": list(knee), "hip": list(hip)}


legs = {s: leg(s, CRANK) for s in "lr"}

# ---- Arms -------------------------------------------------------------------------------
for side in "lr":
    sgn = 1 if side == "l" else -1
    # Shoulders forward (protraction) and a little down, with the lean of the spine.
    P.set_rot("clavicle_" + side, rx(spine_total) @ rz(sgn * math.radians(-14)) @ ry(sgn * math.radians(6)))
    hood = b3((-HOOD[0] if side == "l" else HOOD[0], HOOD[1], HOOD[2]))
    wrist = hood + Vector((0, 0.075, 0.035))  # behind and above the hood top
    sh = P.head("upperarm_" + side)
    l1, l2 = P.bone_len("upperarm_" + side), P.bone_len("lowerarm_" + side)
    elbow = two_bone(sh, wrist, l1, l2, Vector((sgn * 0.7, 0.5, -0.4)))
    P.aim("upperarm_" + side, elbow)
    P.aim("lowerarm_" + side, wrist)
    # Hand: forward and a little down along the hood, palm facing in.
    tgt = hood + Vector((0, -0.09, -0.03))
    rot = P.aim("hand_" + side, tgt)
    # Roll so the knuckle line (pinky -> index) points up.
    P.update()
    axis = (P.tail("hand_" + side) - P.head("hand_" + side)).normalized()
    kn = P.head("index_01_" + side) - P.head("pinky_01_" + side)
    kn = (kn - axis * kn.dot(axis)).normalized()
    want = Vector((-sgn * 0.25, 0, 1))
    want = (want - axis * want.dot(axis)).normalized()
    ang = kn.angle(want)
    if axis.dot(kn.cross(want)) < 0:
        ang = -ang
    P.aim("hand_" + side, tgt, twist=ang)
    # Fingers round the hood.
    # Fingers round the hood and over the lever (T28: they were held in the air).
    for f, curls in {"index": (55, 60, 40), "middle": (62, 65, 42), "ring": (66, 65, 40), "pinky": (70, 60, 38)}.items():
        for i, c in enumerate(curls):
            pb = P.pb[f"{f}_0{i + 1}_{side}"]
            pb.rotation_quaternion = Matrix.Rotation(math.radians(c), 3, 'X').to_quaternion()
    for i, c in enumerate((18, 30, 28)):
        pb = P.pb[f"thumb_0{i + 1}_{side}"]
        pb.rotation_quaternion = Matrix.Rotation(math.radians(c), 3, 'X').to_quaternion()
    P.update()

# ---- Measurements -----------------------------------------------------------------------
dg = bpy.context.evaluated_depsgraph_get()
ev = body.evaluated_get(dg)
me = ev.to_mesh()
hipB = b3(HIP)
seat = [v.co for v in me.vertices if abs(v.co.x) < 0.06 and hipB.y - 0.02 < v.co.y < hipB.y + 0.14 and v.co.z > hipB.z - 0.2]
low = min(seat, key=lambda c: c.z)
ev.to_mesh_clear()
P.update()
deform = {n: [list(r) for r in (P.pb[n].matrix @ P.rest[n].inverted())] for n in
          ["head", "foot_l", "foot_r", "ball_l", "ball_r", "hand_l", "hand_r", "neck_01"]}
meas = {
    "deform": deform,
    "crank": CRANK, "legs": legs, "saddle_top_B": list(low),
    "saddle_top_3": [0, low.z, low.y],
    "neck": list(P.head("neck_01")), "head": list(P.head("head")),
    "shoulders": [list(P.head("upperarm_l")), list(P.head("upperarm_r"))],
    "spine_total_deg": math.degrees(spine_total),
    "lengths": {n: P.bone_len(n) for n in ["thigh_l", "calf_l", "foot_l", "upperarm_l", "lowerarm_l"]},
}
json.dump(meas, open(OUT + "/pose.json", "w"), indent=1)
print("MEAS", json.dumps(meas))
bpy.ops.wm.save_as_mainfile(filepath=OUT + "/stage2.blend")
