"""Riding pose for the MPFB game_engine rig (Blender frame: human faces -y, left is +x, z up).

Domain (three.js) model space: bike faces -z, x to the rider's right, y up. Mapping:
    B = (-x3, z3, y3)
"""
import math
import bpy
from mathutils import Vector, Matrix, Quaternion


def b3(p):
    """three.js model space -> Blender frame."""
    return Vector((-p[0], p[2], p[1]))


def two_bone(a, b, l1, l2, pole):
    ab = b - a
    raw = ab.length or 1e-9
    d_ = ab / raw
    d = min(l1 + l2 - 1e-5, max(abs(l1 - l2), raw))
    along = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    h = math.sqrt(max(0.0, l1 * l1 - along * along))
    n = pole - d_ * pole.dot(d_)
    n = n.normalized() if n.length > 1e-9 else Vector((0, -1, 0))
    return a + d_ * along + n * h


class Poser:
    def __init__(self, rig):
        self.rig = rig
        self.pb = rig.pose.bones
        for pb in self.pb:
            pb.rotation_mode = 'QUATERNION'
        self.rest = {b.name: b.matrix_local.copy() for b in rig.data.bones}

    def update(self):
        bpy.context.view_layer.update()

    def head(self, name):
        self.update()
        return self.pb[name].head.copy()

    def tail(self, name):
        self.update()
        return self.pb[name].tail.copy()

    def rest_dir(self, name):
        m = self.rest[name]
        return (m.to_3x3() @ Vector((0, 1, 0))).normalized()

    def set_rot(self, name, rot3, head=None):
        """Bone orientation in armature space: rot3 applied to its rest orientation."""
        h = self.head(name) if head is None else head
        r = self.rest[name].to_3x3()
        m = (rot3 @ r).to_4x4()
        m.translation = h
        self.pb[name].matrix = m
        self.update()

    def aim(self, name, target, pre=None, twist=0.0):
        """Point a bone at `target` with the least rotation from (pre @ rest)."""
        pre = pre or Matrix.Identity(3)
        h = self.head(name)
        d0 = (pre @ self.rest_dir(name)).normalized()
        d1 = (target - h).normalized()
        q = d0.rotation_difference(d1).to_matrix()
        if twist:
            q = Quaternion(d1, twist).to_matrix() @ q
        self.set_rot(name, q @ pre, h)
        return q @ pre

    def bone_len(self, name):
        b = self.rig.data.bones[name]
        return (b.tail_local - b.head_local).length


def rx(a):
    return Matrix.Rotation(a, 3, 'X')


def rz(a):
    return Matrix.Rotation(a, 3, 'Z')


def ry(a):
    return Matrix.Rotation(a, 3, 'Y')
