# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""The sparring partner beside the ring: a stuffed one, round at the bottom. Writes src/stage/world/models/partner.glb.

    uv run --frozen --script tools/models/partner.py

It looks toward -y, and it stands on z = 0. kit.py says how names and materials work.
"""

import math

from kit import bmesh, bpy, finish, front, made, patch, tube  # First: it brings mathutils.
from mathutils import Euler, Matrix, Vector

SIDES, ROWS, HIGH = 26, 17, 1.3
DENTS = [(-0.2, 0.62, 0.12), (0.23, 0.45, 0.13), (0.1, 0.98, 0.1), (-0.27, 0.34, 0.1)]


def wide(t):
    # An egg with a heavy end.
    low, high = 0.43, 0.26
    return (low + (high - low) * t**1.15) * math.sin(math.pi * min(1, 0.03 + 0.97 * t) ** 0.72) ** 0.55 if t < 1 else 0


bm = bmesh.new()
rings = []
for j in range(1, ROWS):
    t = j / ROWS
    ring = []
    for k in range(SIDES):
        a = k * math.tau / SIDES
        p = Vector((math.cos(a) * wide(t), math.sin(a) * wide(t), HIGH * t))
        # Panels: the stuffing pushes out between the seams.
        p.x, p.y = (c * (1 + 0.022 * abs(math.sin(a * 3))) for c in (p.x, p.y))
        for x, z, r in DENTS:
            if p.y < 0:
                p.y += 0.045 * math.exp(-(((p.x - x) / r) ** 2 + ((p.z - z) / r) ** 2))
        ring.append(bm.verts.new(p))
    rings.append(ring)
low, high = bm.verts.new((0, 0, 0.012)), bm.verts.new((0, 0, HIGH - 0.02))
for j, (a, b) in enumerate(zip(rings, rings[1:])):
    for k in range(SIDES):
        # Boots, a belt, and a hat, all of them only dyed.
        bm.faces.new((a[k], a[(k + 1) % SIDES], b[(k + 1) % SIDES], b[k])).material_index = 1 if j < 2 else 2 if j in (6, 7) else 3 if j > 13 else 0
for k in range(SIDES):
    bm.faces.new((low, rings[0][(k + 1) % SIDES], rings[0][k])).material_index = 1
    bm.faces.new((high, rings[-1][k], rings[-1][(k + 1) % SIDES])).material_index = 3
body = made("cloth_body", bm, "cover", "boots", "belt", "hat")

face = patch("cloth_face", body, (0.4, 0.33), (0, 0.9), "face", round_=True, offset=0.017)
# One eye open. The other had a bad round.
for side in (-1, 1):
    x, z = side * 0.085, 0.945
    if side < 0:
        at = front(face, x, z)
        tube("plain_eye", [at + Vector((0, 0.01, 0)), at - Vector((0, 0.014, 0))], 0.031, "dark", sides=10)
    else:
        for n, turn in enumerate((38, -38)):
            tube(f"cloth_plaster{n}", [front(face, x + s * math.cos(math.radians(turn)), z + s * math.sin(math.radians(turn)), 0.004 + n * 0.005) for s in (-0.055, 0, 0.055)],
                 0.014, "plaster", sides=4)
tube("plain_grin", [front(face, x, 0.835 + 2.2 * x * x + 0.12 * x, 0.004) for x in (-0.11, -0.07, -0.03, 0.01, 0.05, 0.09, 0.12)], 0.009, "dark", sides=4)
for n, x in enumerate((-0.07, -0.01, 0.05)):
    tube(f"plain_stitch{n}", [front(face, x, 0.835 + 2.2 * x * x + 0.12 * x + s, 0.006) for s in (-0.022, 0.022)], 0.006, "dark", sides=4)
nose = front(face, 0, 0.895)
tube("cloth_nose", [nose + Vector((0, 0.01, 0)), nose - Vector((0, 0.025, 0)), nose - Vector((0, 0.045, 0))], lambda t: 0.036 - 0.018 * t * t, "hat", sides=9)
patch("cloth_patch", body, (0.17, 0.15), (0.17, 0.3), "patch", turn=-11, offset=0.01)
patch("cloth_patch2", body, (0.13, 0.13), (-0.13, 0.66), "face", turn=17, offset=0.01)
# The buckle, and a tuft where the hat is tied off.
patch("plain_buckle", body, (0.13, 0.1), (0, 0.575), "patch", offset=0.016, cuts=3)
for n in range(7):
    a = n * math.tau / 7
    tube(f"straw_tuft{n}", [(0, 0, HIGH - 0.05), (math.cos(a) * 0.03, math.sin(a) * 0.03, HIGH + 0.06), (math.cos(a) * 0.1, math.sin(a) * 0.1, HIGH + 0.11)],
         lambda t: 0.016 * (1 - t) + 0.003, "straw", sides=4)

# It leans, because it is never quite still.
for o in bpy.context.scene.objects:
    o.data.transform(Matrix.Translation((0, 0, -0.015)) @ Euler((math.radians(5), math.radians(-7), 0)).to_matrix().to_4x4())
finish("partner")
