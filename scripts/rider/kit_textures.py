"""Stage 4: the kit, painted on the body's own UV layout.

Reads mesh.npz and the A-pose bones (bones.json) and writes, at RES x RES:
  body_albedo.png  skin texture with jersey, bib shorts, socks and gloves over it (sRGB)
  body_normal.png  tangent-space normal map (OpenGL / glTF convention) from a height field:
                   seams, hems, pockets, zip, wrinkles at the waist and behind the knee
  body_rough.png   glTF metallicRoughness: G = roughness, B = metalness
Every pattern is a function of the A-pose position of each texel, so the edges are crisp.
Usage: python3 kit_textures.py OUT_DIR SKIN_PNG [RES]
"""
import json, sys, math
import numpy as np
from PIL import Image

OUT, SKIN = sys.argv[1], sys.argv[2]
RES = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
d = np.load(OUT + "/mesh.npz")
bones = json.load(open(OUT + "/bones.json"))
A, AN, PZ = d["apose"], d["anorm"], d["posed"]
tris, loops, uv, W = d["tris"], d["loops"], d["uv"], d["W"]
names = list(d["names"])
bi = {n: i for i, n in enumerate(names)}


def grp(*pfx):
    cols = [i for n, i in bi.items() if any(n.startswith(p) for p in pfx)]
    return W[:, cols].sum(1)


G = np.stack([
    grp("pelvis", "spine", "clavicle", "Root"),           # 0 torso
    grp("upperarm"),                                       # 1
    grp("lowerarm"),                                       # 2
    grp("hand"),                                           # 3
    grp("index_01", "middle_01", "ring_01", "pinky_01", "thumb_01"),  # 4 first phalanx
    grp("index_02", "middle_02", "ring_02", "pinky_02", "thumb_02",
        "index_03", "middle_03", "ring_03", "pinky_03", "thumb_03"),   # 5
    grp("thigh"),                                          # 6
    grp("calf"),                                           # 7
    grp("foot", "ball"),                                   # 8
    grp("neck", "head"),                                   # 9
], 1)

# Per-vertex parameter along the strongest bone (for the finger cut of the gloves).
own = W.argmax(1)
T_OWN = np.zeros(len(A), np.float32)
for n, i in bi.items():
    sel = own == i
    if not sel.any():
        continue
    h, t = np.array(bones[n]["head"]), np.array(bones[n]["tail"])
    ax = t - h
    T_OWN[sel] = ((A[sel] - h) @ ax) / (ax @ ax)

# ---- Rasterise attributes into UV space ------------------------------------------------------
attr_v = np.concatenate([A, AN, G, T_OWN[:, None]], 1).astype(np.float32)  # per vertex
NA = attr_v.shape[1]
img = np.zeros((RES, RES, NA), np.float32)
dpd = np.zeros((RES, RES, 2), np.float32)   # metres per UV unit along u and v (bind pose)
mask = np.zeros((RES, RES), bool)
UVt = uv[loops] * RES  # (T,3,2)
for k in range(len(tris)):
    p = UVt[k]
    x0, y0 = np.floor(p.min(0) - 0.5).astype(int)
    x1, y1 = np.ceil(p.max(0) + 0.5).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0)
    x1, y1 = min(x1, RES - 1), min(y1, RES - 1)
    if x1 < x0 or y1 < y0:
        continue
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax_, ay), (bx, by), (cx, cy) = p
    den = (by - cy) * (ax_ - cx) + (cx - bx) * (ay - cy)
    if abs(den) < 1e-12:
        continue
    l0 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / den
    l1 = ((cy - ay) * (xs - cx) + (ax_ - cx) * (ys - cy)) / den
    l2 = 1 - l0 - l1
    e = -0.02
    ins = (l0 >= e) & (l1 >= e) & (l2 >= e)
    if not ins.any():
        continue
    vi = tris[k]
    val = l0[..., None] * attr_v[vi[0]] + l1[..., None] * attr_v[vi[1]] + l2[..., None] * attr_v[vi[2]]
    yy, xx = ys[ins].astype(int), xs[ins].astype(int)
    img[yy, xx] = val[ins]
    mask[yy, xx] = True
    # dP/du, dP/dv of this triangle (bind pose)
    P0, P1, P2 = PZ[vi[0]], PZ[vi[1]], PZ[vi[2]]
    du1, dv1 = (p[1] - p[0]) / RES
    du2, dv2 = (p[2] - p[0]) / RES
    r = du1 * dv2 - du2 * dv1
    if abs(r) > 1e-12:
        dPu = ((P1 - P0) * dv2 - (P2 - P0) * dv1) / r
        dPv = ((P2 - P0) * du1 - (P1 - P0) * du2) / r
        dpd[yy, xx] = (np.linalg.norm(dPu), np.linalg.norm(dPv))
print("raster done", mask.mean())

X, Y, Z = img[..., 0], img[..., 1], img[..., 2]
NX, NY, NZ = img[..., 3], img[..., 4], img[..., 5]
g = {k: img[..., 6 + i] for i, k in enumerate(
    ["torso", "uarm", "larm", "hand", "f1", "f2", "thigh", "calf", "foot", "head"])}
TOWN = img[..., 16]
LEFT = X > 0


def bone_t(name):
    """Parameter along the left or right bone `name` (0 head, 1 tail), by side of the body."""
    out = np.zeros_like(X)
    for s in "lr":
        h, t = np.array(bones[f"{name}_{s}"]["head"]), np.array(bones[f"{name}_{s}"]["tail"])
        ax = t - h
        tt = ((img[..., :3] - h) @ ax) / (ax @ ax)
        sel = LEFT if s == "l" else ~LEFT
        out[sel] = tt[sel]
    return out


def blen(name):
    h, t = np.array(bones[name + "_l"]["head"]), np.array(bones[name + "_l"]["tail"])
    return float(np.linalg.norm(t - h))


def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def band(x, c, w, soft):
    """1 inside |x - c| < w/2, soft edges of `soft` (same units as x)."""
    return ss(w / 2 + soft, w / 2, np.abs(x - c))


# Value noise in 3D (A-pose metres), deterministic.
rng = np.random.default_rng(7)
PERM = rng.random(4096).astype(np.float32)


def vnoise(x, y, z, f):
    x, y, z = x * f, y * f, z * f
    xi, yi, zi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64)
    xf, yf, zf = x - xi, y - yi, z - zi
    u, v, w = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf), zf * zf * (3 - 2 * zf)

    def h(i, j, k):
        return PERM[((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) & 4095]
    c = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                wt = (u if dx else 1 - u) * (v if dy else 1 - v) * (w if dz else 1 - w)
                c = c + wt * h(xi + dx, yi + dy, zi + dz)
    return c * 2 - 1


def fbm(f, octaves=3):
    s, a, tot = 0, 1.0, 0
    for o in range(octaves):
        s = s + a * vnoise(X + 17 * o, Y - 5 * o, Z + 3 * o, f * 2 ** o)
        tot += a
        a *= 0.5
    return s / tot


# ---- Landmarks (A-pose) -----------------------------------------------------------------------
neck_base = np.array(bones["neck_01"]["head"])
t_ua, t_la = bone_t("upperarm"), bone_t("lowerarm")
t_th, t_ca = bone_t("thigh"), bone_t("calf")
L_UA, L_TH, L_CA = blen("upperarm"), blen("thigh"), blen("calf")
armish = g["uarm"] + g["larm"] + g["hand"] + g["f1"] + g["f2"]
legish = g["thigh"] + g["calf"] + g["foot"]
front = ss(0.25, -0.25, NY)      # 1 facing the front (-y), 0 facing the back
back = 1 - front

# Jersey: hem at the top of the hips (lower at the back), sleeves a little past mid upper arm,
# collar just under the neck base (lower at the front).
HEM = 0.985 * back + 1.02 * front
hem_d = Z - HEM                               # metres above the hem
SLEEVE_T = 0.6
sleeve_d = (SLEEVE_T - t_ua) * L_UA           # metres inside the sleeve
on_arm = (g["uarm"] + g["larm"]) > 0.5
# The collar is a ring round the neck: under it, or far enough from the neck (the shoulders).
collar_z = neck_base[2] - 0.012 - 0.028 * front
neck_r = np.hypot(X - neck_base[0], Y - (neck_base[1] + 0.012))
collar_d = np.maximum(collar_z - Z, (neck_r - 0.078) * 0.5)
jer = (hem_d > 0) & (collar_d > 0) & (legish < 0.5) & (Z < neck_base[2] + 0.04) & \
      ((~on_arm) | (sleeve_d > 0)) & (g["larm"] + g["hand"] + g["f1"] + g["f2"] < 0.5)
# Bib shorts: everything below the hem down to a leg gripper above the knee.
BIB_T = 0.74
bib_leg_d = (BIB_T - t_th) * L_TH
bib = (~jer) & (Z < HEM + 0.03) & (armish < 0.5) & \
      (((g["thigh"] > 0.5) & (bib_leg_d > 0)) | ((g["thigh"] <= 0.5) & (g["calf"] + g["foot"] < 0.5)))
# Socks to a third of the way down the calf, over the foot (the shoe hides most of it).
SOCK_T = 0.55
sock_d = (t_ca - SOCK_T) * L_CA
sock = ((g["calf"] > 0.5) & (sock_d > 0)) | (g["foot"] > 0.5)
# Fingerless gloves: palm and back of the hand, the first half of the first phalanx of every
# finger and the thumb, and a cuff over the wrist. Cut by the bones themselves (T28: a cut by
# skin weights came out in patches): each texel of the hand goes to the nearest finger bone;
# on a first phalanx it is glove up to half its length, on the others it is skin.
P3 = img[..., :3]
hand_zone = (g["hand"] + g["f1"] + g["f2"]) > 0.5
best_d = np.full(X.shape, np.inf, np.float32)
gloved = np.zeros(X.shape, bool)
for fing in ["thumb", "index", "middle", "ring", "pinky"]:
    for k in (1, 2, 3):
        for sd in "lr":
            h = np.array(bones[f"{fing}_0{k}_{sd}"]["head"])
            t_ = np.array(bones[f"{fing}_0{k}_{sd}"]["tail"])
            ax = t_ - h
            tt = ((P3 - h) @ ax) / (ax @ ax)
            near = h + np.clip(tt, 0, 1)[..., None] * ax
            dist = np.linalg.norm(P3 - near, axis=-1)
            better = dist < best_d
            best_d = np.where(better, dist, best_d)
            gloved = np.where(better, (k == 1) & (tt < 0.5), gloved)
# Far from every finger bone is the palm or the back of the hand.
glove = hand_zone & (gloved | (best_d > 0.028))
glove |= (g["larm"] > 0.5) & (t_la > 0.955)
glove &= ~jer

# ---- Colours --------------------------------------------------------------------------------
skin = np.asarray(Image.open(SKIN).convert("RGB").resize((RES, RES), Image.LANCZOS), np.float32) / 255
skin = skin[::-1]   # rows from v = 0 (bottom), like Blender
def C(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


JER, JER_SIDE, JER_DARK = C("#2a3a55"), C("#4b5a73"), C("#1b2536")
RED, LIGHT = C("#c8312b"), C("#8d96a3")
BIB, BIB_SIDE, BIB_GRIP = C("#131315"), C("#1d1e21"), C("#26272b")
SOCK, GLOVE, GLOVE_PAD = C("#e7e6e1"), C("#19191c"), C("#3a3b40")

alb = skin.copy()
rough = np.full((RES, RES), 0.55, np.float32)
metal = np.zeros((RES, RES), np.float32)
hgt = np.zeros((RES, RES), np.float32)
kit_any = jer | bib | sock | glove


def paint(m, col, r=None):
    m = m.astype(np.float32) if m.dtype == bool else m
    alb[:] = alb * (1 - m[..., None]) + col * m[..., None]
    if r is not None:
        rough[:] = rough * (1 - m) + r * m


# Jersey panels: flanks in a lighter colour, with seams where they meet.
flank_v = np.abs(NX) - 0.74
torso_part = jer & ~on_arm
paint(jer, JER, 0.72)
flank = torso_part & (flank_v > 0) & (Z < 1.38)
paint(flank, JER_SIDE)
# Thin red line round chest and back at shoulder-blade height, and a grey one under it.
paint(torso_part & (band(Z, 1.338, 0.008, 0.0008) > 0.5), RED)
paint(torso_part & (band(Z, 1.322, 0.003, 0.0006) > 0.5), LIGHT)
# Sleeve: dark laser-cut band at the end, red line above it.
paint(jer & on_arm & (sleeve_d < 0.03), JER_DARK)
paint(jer & on_arm & (band(sleeve_d, 0.037, 0.005, 0.0006) > 0.5), RED)
# Collar band.
# Collar band: a narrow ribbon round the neck only.
paint(jer & (collar_z - Z < 0.014) & (neck_r < 0.1), JER_DARK)
# Zip down the front.
zip_m = jer & (np.abs(X) < 0.003) & (NY < 0)
paint(zip_m, C("#7b8088"), 0.35)
metal[zip_m] = 0.9
# Rear pockets.
PK_BOT, PK_TOP = 0.012, 0.165
pocket = jer & (NY > 0) & (hem_d > PK_BOT) & (hem_d < PK_TOP) & (np.abs(X) < 0.165)
pocket_band = pocket & (hem_d > PK_TOP - 0.016)
paint(pocket_band, JER_DARK)
slot = jer & (NY > 0) & (np.abs(X) < 0.165) & (hem_d >= PK_TOP) & (hem_d < PK_TOP + 0.004)
alb[slot] *= 0.45
# Centre pocket tab in red.
paint(pocket_band & (np.abs(X) < 0.012), RED)
# A thin light line along the top of the pockets: it reads from behind, a few metres back.
paint(pocket & (band(hem_d, PK_TOP - 0.019, 0.003, 0.0005) > 0.5), LIGHT)
# Silicone gripper round the jersey hem (dark band).
paint(jer & (hem_d < 0.02), JER_DARK)

# Bib shorts.
paint(bib, BIB, 0.5)
paint(bib & (np.abs(NX) > 0.8) & (g["thigh"] > 0.5), BIB_SIDE)
paint(bib & (g["thigh"] > 0.5) & (bib_leg_d < 0.045), BIB_GRIP, 0.38)
paint(bib & (g["thigh"] > 0.5) & (band(bib_leg_d, 0.047, 0.002, 0.0004) > 0.5), LIGHT)
# Socks, with two red lines under the cuff.
paint(sock, SOCK, 0.85)
paint(sock & (g["calf"] > 0.5) & (band(sock_d, 0.025, 0.004, 0.0005) > 0.5), RED)
paint(sock & (g["calf"] > 0.5) & (band(sock_d, 0.034, 0.004, 0.0005) > 0.5), RED)
# Gloves: black, with a lighter padded area on the palm side.
paint(glove, GLOVE, 0.6)

# Short cropped hair, painted on the scalp (it shows under the helmet at the nape and sides),
# day-old stubble and a little colour on cheeks and nose.
headm = g["head"] > 0.5
hl = np.interp(Y, [-0.2, -0.125, -0.1, -0.075, -0.055, -0.02, 0.02, 0.06],
               [1.735, 1.725, 1.69, 1.655, 1.635, 1.6, 1.58, 1.575])
ear = (np.abs(X) > 0.071) & (Y > -0.066) & (Y < -0.01) & (Z > 1.603) & (Z < 1.692)
nfine = vnoise(X, Y, Z, 2500)
hair_d = ss(-0.004, 0.004, Z - hl + 0.003 * fbm(60)) * headm * ~ear
HAIR = C("#2b2019")
hair_col = HAIR[None, None, :] * (0.75 + 0.45 * (nfine[..., None] * 0.5 + 0.5))
a = (hair_d * 0.88)[..., None]
alb[:] = alb * (1 - a) + hair_col * a
rough[:] = rough * (1 - hair_d) + 0.62 * hair_d
# Eyebrows (the MPFB eyebrow cards are dropped: painted here instead).
ax_ = np.abs(X)
brow_z = 1.689 + 0.004 * np.cos(np.pi * (ax_ - 0.036) / 0.05)
brow_w = 0.0022 + 0.0018 * ss(0.058, 0.018, ax_)
brow = headm * (Y < -0.105) * ss(0.06, 0.056, ax_) * ss(0.01, 0.015, ax_) * \
       ss(brow_w + 0.0015, brow_w, np.abs(Z - brow_z + 0.0015 * fbm(80)))
a = (brow * 0.6)[..., None]
alb[:] = alb * (1 - a) + hair_col * a
beard_top = np.interp(Y, [-0.2, -0.13, -0.09, -0.06, -0.04], [1.608, 1.606, 1.61, 1.63, 1.636])
beard_bot = np.interp(Y, [-0.2, -0.1, -0.05], [1.512, 1.528, 1.565])
lips = (np.abs(X) < 0.028) & (Z > 1.57) & (Z < 1.6) & (Y < -0.13)
stub = headm * ss(0.0, 0.006, beard_top - Z) * ss(0.0, 0.012, Z - beard_bot) * (Y < -0.03) * ~lips * ~ear
speck = np.clip(vnoise(X, Y, Z, 4000) * 1.5 + 0.2, 0, 1)
alb *= (1 - 0.3 * stub * speck)[..., None]
alb += (stub * 0.02)[..., None] * np.array([-0.2, 0.1, 0.4], np.float32)
rosy = headm * (np.exp(-((np.abs(X) - 0.048) ** 2 + (Y + 0.115) ** 2 + (Z - 1.625) ** 2) / 0.02 ** 2) +
                0.8 * np.exp(-(X ** 2 + (Y + 0.165) ** 2 + (Z - 1.628) ** 2) / 0.013 ** 2))
alb += (rosy * 0.06)[..., None] * np.array([1.0, -0.35, -0.35], np.float32)

# Sun on a cyclist's skin (T28: the MakeHuman skin is pale and even): arms and legs tanned
# below the kit lines, the face a little less, with slow blotches so it is not flat.
bare = ~(jer | bib | sock | glove)
tan_k = bare * np.where(g["head"] > 0.5, 0.35, 0.6) * (0.85 + 0.15 * fbm(9))
TAN = np.array([0.86, 0.72, 0.6], np.float32)
alb *= (1 - tan_k[..., None]) + tan_k[..., None] * TAN
alb *= (1 + 0.05 * fbm(14) * bare)[..., None]

# ---- Height field (metres) -----------------------------------------------------------------
hgt += kit_any * 0.0004
# Hems: a raised band that ends in a step.
hgt += jer * on_arm * ss(0.0, 0.002, sleeve_d) * ss(0.03, 0.028, sleeve_d) * 0.0006
hgt += jer * ss(0.0, 0.002, hem_d) * ss(0.022, 0.018, hem_d) * 0.0007
hgt += bib * (g["thigh"] > 0.5) * ss(0.0, 0.002, bib_leg_d) * ss(0.046, 0.043, bib_leg_d) * 0.0007
hgt += sock * (g["calf"] > 0.5) * ss(0.0, 0.002, sock_d) * ss(0.022, 0.018, sock_d) * 0.0005
# Rib knit on the sock cuff.
hgt += sock * (g["calf"] > 0.5) * (sock_d < 0.02) * 0.00015 * np.sin(np.arctan2(NY, NX) * 90)
# Seams: grooves.
seam = lambda dist, w: ss(w, 0, np.abs(dist))
hgt -= torso_part * (Z < 1.4) * seam(flank_v, 0.02) * 0.00045
hgt -= jer * on_arm * seam((t_ua - 0.1) * L_UA, 0.002) * 0.0004
hgt -= bib * (g["thigh"] > 0.5) * seam(np.abs(NX) - 0.8, 0.02) * 0.0004
# Zip: a raised strip with teeth.
hgt += zip_m * (0.0006 + 0.0002 * (np.sin(Z * 2 * math.pi / 0.0025) > 0))
# Pockets: raised panel, soft edges, elastic band at the top, two dividing seams.
pk_soft = ss(0.165, 0.155, np.abs(X)) * ss(PK_BOT, PK_BOT + 0.01, hem_d) * (hem_d < PK_TOP)
hgt += jer * (NY > 0) * pk_soft * 0.0018
hgt += pocket_band * 0.0006
hgt -= jer * (NY > 0) * (hem_d > PK_BOT) * (hem_d < PK_TOP - 0.016) * (seam(np.abs(X) - 0.055, 0.003)) * 0.0009
# Wrinkles: the jersey bunches over the belly and the bibs fold at the hip crease and behind
# the knee when the rider sits bent over the bike.
n1 = fbm(12)
belly = jer & ~on_arm
m_belly = belly * front * ss(1.02, 1.05, Z) * ss(1.2, 1.12, Z) * ss(0.2, 0.08, np.abs(X))
hgt += m_belly * 0.0016 * np.sin(2 * math.pi * (Z + 0.012 * n1) / 0.032) * (0.6 + 0.4 * fbm(6))
m_crease = bib * (g["thigh"] > 0.3) * front * ss(0.02, 0.08, t_th) * ss(0.35, 0.2, t_th)
hgt += m_crease * 0.0013 * np.sin(2 * math.pi * (Z + 0.35 * np.abs(X) + 0.01 * n1) / 0.026)
m_knee = bib * (g["thigh"] > 0.5) * back * ss(0.52, 0.6, t_th) * (bib_leg_d > 0.047)
hgt += m_knee * 0.0011 * np.sin(2 * math.pi * (Z + 0.008 * n1) / 0.02) * (0.5 + 0.5 * fbm(8))
m_arm = jer & on_arm & (t_ua > 0.15)
hgt += m_arm * back * 0.0006 * np.sin(2 * math.pi * (t_ua * L_UA + 0.01 * n1) / 0.025)
# Glove: perforated back, in small dots.
dots = (np.sin(X * 2 * math.pi / 0.004) * np.sin(Z * 2 * math.pi / 0.004)) > 0.7
hgt -= glove * (g["hand"] > 0.5) * dots * 0.0002
# Skin: fine pores everywhere it shows, stronger on the face.
skin_m = ~kit_any
hgt += skin_m * (0.000012 + 0.00006 * (g["head"] > 0.5)) * vnoise(X, Y, Z, 900)
# Muscle on the legs: the two heads of the calf with the groove between them, the shin bone
# in front, and the teardrop of the inner quad above the knee (the rest is under the bibs).
axis_ang = np.arctan2(NX * np.where(LEFT, 1, -1), NY)   # 0 facing back, +pi/2 outwards
calf_m = (g["calf"] > 0.5) * ss(0.06, 0.2, t_ca) * ss(0.58, 0.32, t_ca)
hgt += skin_m * calf_m * 0.0032 * np.clip(np.cos(axis_ang), 0, 1) * (1 - 0.7 * np.exp(-(axis_ang / 0.3) ** 2))
hgt += skin_m * (g["calf"] > 0.5) * ss(0.1, 0.25, t_ca) * ss(0.9, 0.7, t_ca) * 0.0012 * np.exp(-((np.abs(axis_ang) - np.pi) / 0.25) ** 2)
vm = (g["thigh"] > 0.5) * ss(0.74, 0.8, t_th) * ss(0.98, 0.9, t_th)
hgt += skin_m * vm * 0.0026 * np.exp(-((axis_ang + 2.2) / 0.5) ** 2)

hgt += hair_d * 0.00012 * vnoise(X, Y, Z * 0.35, 1800)
hgt += stub * 0.00005 * speck

# Cavity shading from the height field: darken the grooves a little.
alb *= (1 + np.clip(hgt * 0, 0, 0))[..., None]

# ---- Normal map from the height field ----------------------------------------------------
def dilate(a, m, n=8):
    a = a.copy()
    m = m.copy()
    for _ in range(n):
        acc = np.zeros_like(a)
        cnt = np.zeros(m.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sm = np.roll(m, (dy, dx), (0, 1))
            sa = np.roll(a, (dy, dx), (0, 1))
            acc[sm] += sa[sm]
            cnt[sm] += 1
        new = (~m) & (cnt > 0)
        a[new] = acc[new] / cnt[new][..., None] if a.ndim == 3 else acc[new] / cnt[new]
        m = m | new
    return a


hgt_d = dilate(hgt, mask, 4)
dpd_d = dilate(dpd, mask, 4)
mpu = np.maximum(dpd_d[..., 0], 1e-6) / RES    # metres per pixel along u
mpv = np.maximum(dpd_d[..., 1], 1e-6) / RES
dhdu = (np.roll(hgt_d, -1, 1) - np.roll(hgt_d, 1, 1)) / (2 * mpu)
dhdv = (np.roll(hgt_d, -1, 0) - np.roll(hgt_d, 1, 0)) / (2 * mpv)
nrm = np.stack([-dhdu, -dhdv, np.ones_like(dhdu)], -1)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
cav = np.clip(1 + hgt_d * 0, 0, 1)
# Ambient shading of the grooves: darker where the surface bends in.
lap = (np.roll(hgt_d, 1, 0) + np.roll(hgt_d, -1, 0) + np.roll(hgt_d, 1, 1) + np.roll(hgt_d, -1, 1) - 4 * hgt_d)
alb *= np.clip(1 + (kit_any * 0.15 + skin_m * 0.06) * lap / (mpu * mpu), 0.82, 1.04)[..., None]


def save(a, name, mode="RGB"):
    a = dilate(a, mask, 16)
    im = Image.fromarray(np.clip(a[::-1] * 255 + 0.5, 0, 255).astype(np.uint8), mode)
    im.save(f"{OUT}/{name}")


save(alb, "body_albedo.png")
save(nrm * 0.5 + 0.5, "body_normal.png")
save(np.stack([np.ones_like(rough), rough, metal], -1), "body_rough.png")
prev = np.stack([jer, bib, sock | glove], -1).astype(np.float32)
save(prev, "body_masks.png")
print("done")
