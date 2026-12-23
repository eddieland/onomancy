# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""Three sacks of feed beside the trough. Writes src/stage/world/models/sacks.glb.

    uv run --frozen --script tools/models/sacks.py

The open one faces -y. kit.py says how names and materials work.
"""

import math

from kit import bmesh, bpy, drape, finish, made, soft, tube  # First: it brings mathutils.
from mathutils import Euler, Matrix, Vector


def full(name, material, at, turn, solids, size=(0.74, 0.5), cuts=(14, 10)):
    """A full sack, sewn shut. It starts as two flat sheets with one edge. Pressure fills it, and it falls."""
    bm = bmesh.new()
    nx, ny = cuts
    place = Matrix.Translation(at) @ Euler((0, 0, math.radians(turn))).to_matrix().to_4x4()

    def sheet(side):
        rows = []
        for j in range(ny + 1):
            row = []
            for i in range(nx + 1):
                x, y = 2 * i / nx - 1, 2 * j / ny - 1
                # The corners come in, so that they fill too.
                x, y = x * (1 - 0.1 * y**6), y * (1 - 0.13 * x**6)
                rim = i in (0, nx) or j in (0, ny)
                if rim and side < 0:
                    row.append(top[j][i])
                    continue
                z = 0 if rim else side * 0.05 * (1 - x**4) * (1 - y**4)
                row.append(bm.verts.new(place @ Vector((x * size[0] / 2, y * size[1] / 2, z))))
            rows.append(row)
        return rows

    top = sheet(1)
    under = sheet(-1)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i])).material_index = i in (3, nx - 4)
            bm.faces.new((under[j][i], under[j + 1][i], under[j + 1][i + 1], under[j][i + 1])).material_index = i in (3, nx - 4)
    sack = made(name, bm, material, "stripe")
    drape(sack, solids, frames=70, calm=1, mass=0.5, use_pressure=True, uniform_pressure_force=9,
          tension_stiffness=30, compression_stiffness=30, bending_stiffness=1)
    return sack


low = full("cloth_low", "jute", (0, 0.05, 0.1), 6, [])
high = full("cloth_high", "flour", (0.04, 0.08, 0.42), -17, [low])

# The open sack. A hard shape fills it, for the cloth only. The cloth is higher than that, so it settles in folds.
X, Y = 0.68, -0.1


def slumped(p):
    # Fat at the bottom, and it leans on the trough.
    up = p.z / 0.44 + 0.5
    p.x, p.y = p.x * (1.12 - 0.3 * up * up) + 0.03 * up, p.y * (1.12 - 0.3 * up * up)


core = soft("cloth_core", (0.44, 0.4, 0.44), (X, Y, 0.21), "jute", cuts=3, round_=0.5, puff=0.12, shape=slumped)
sides, rows = 26, 11
bm = bmesh.new()
rings = []
for j in range(rows + 1):
    t = j / rows
    rings.append([
        bm.verts.new((X + 0.03 * t + math.cos(a) * r, Y + math.sin(a) * r, 0.02 + 0.6 * t))
        for a, r in ((k * math.tau / sides, 0.275 - 0.05 * t) for k in range(sides))
    ])
for a, b in zip(rings, rings[1:]):
    for k in range(sides):
        bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
cloth = made("cloth_open", bm, "jute")
drape(cloth, [core, low, high], frames=60, calm=1, mass=0.5, bending_stiffness=0.5, compression_stiffness=6,
      tension_stiffness=25, shrink_min=0.08)
bpy.data.objects.remove(core)

# Its mouth, rolled down. The cloth can fall inward there, so this opens it again.
brim = cloth.data.vertices[-sides:]
high_at = max(0.44, sum(v.co.z for v in brim) / sides)
mouth = []
for k, v in enumerate(brim):
    a = k * math.tau / sides
    r = 0.185 + 0.014 * math.sin(3 * a + 1)
    v.co = (X + 0.03 + math.cos(a) * r, Y + math.sin(a) * r, high_at + 0.022 * math.sin(2 * a))
    mouth.append(v.co.copy())
tube("cloth_roll", mouth + mouth[:2], lambda t: 0.034 + 0.006 * math.sin(t * 40), "flour", sides=7)


def heaped(p):
    # Grain, not honey: a low heap with lumps in it.
    if p.z > 0:
        p.z += 0.03 * math.exp(-((p.x**2 + p.y**2) / 0.01)) + 0.007 * math.sin(p.x * 90) * math.sin(p.y * 80 + 1)


soft("moss_grain", (0.31, 0.31, 0.08), (X + 0.03, Y, high_at - 0.015), "grain", cuts=3, round_=0.5, shape=heaped, keep=0.6)


def hollow(p):
    if p.z > 0:
        p.z -= 0.05 * math.exp(-((p.x / 0.05) ** 2 + (p.y / 0.04) ** 2))


# A wooden scoop, put down on the grain with its handle over the edge.
soft("wood_scoop", (0.17, 0.13, 0.07), (X + 0.03, Y - 0.01, high_at + 0.05), "scoop", cuts=3, round_=0.5, shape=hollow, lean=(0, 10, 52), keep=0.45)
tube("wood_handle", [(X - 0.01, Y - 0.06, high_at + 0.065), (X - 0.08, Y - 0.15, high_at + 0.09), (X - 0.15, Y - 0.24, high_at + 0.1)],
     lambda t: 0.015 + 0.01 * t, "scoop", sides=6)
finish("sacks")
