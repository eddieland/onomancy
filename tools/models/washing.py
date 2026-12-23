# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""A basket of washing at the bathhouse. Writes src/stage/world/models/washing.glb.

    uv run --frozen --script tools/models/washing.py

Its front is -y. kit.py says how names and materials work.
"""

import math

from kit import bmesh, bpy, drape, finish, made, soft, tube  # First: it brings mathutils.
from mathutils import Euler, Matrix, Vector

SIDES, ROWS, HIGH = 28, 9, 0.3


def wide(t):
    return 0.25 + 0.075 * t**0.8


# Wicker: each strip goes over one stake and under the next.
bm = bmesh.new()
rings = []
for j in range(ROWS + 1):
    t = j / ROWS
    rings.append([
        bm.verts.new((math.cos(a) * r * 1.22, math.sin(a) * r, HIGH * t))
        for a, r in ((k * math.tau / SIDES, wide(t) + 0.011 * (-1) ** (j + k)) for k in range(SIDES))
    ])
for j, (a, b) in enumerate(zip(rings, rings[1:])):
    for k in range(SIDES):
        bm.faces.new((a[k], a[(k + 1) % SIDES], b[(k + 1) % SIDES], b[k])).material_index = (j + k) % 2
basket = made("straw_basket", bm, "wicker", "dark")
rim = [(math.cos(a) * wide(1) * 1.22, math.sin(a) * wide(1), HIGH) for a in (k * math.tau / 20 for k in range(22))]
tube("straw_rim", rim, 0.026, "wicker", sides=6)
for end in (-1, 1):
    arc = [(end * (wide(1) * 1.22 + 0.05 * math.sin(a)), -0.1 * math.cos(a), HIGH + 0.12 * math.sin(a)) for a in (k * math.pi / 8 for k in range(9))]
    tube(f"straw_handle{end}", arc, 0.017, "dark", sides=5)

# What is in it already: a heap that only the cloth feels, and that does not go into the file.
heap = soft("cloth_heap", (0.6, 0.48, 0.44), (0, 0, 0.2), "linen", cuts=2, round_=0.75)


def towel(name, size, cuts, at, turn, solids, main, band):
    nx, ny = cuts
    place = Matrix.Translation(at) @ Euler([math.radians(a) for a in turn]).to_matrix().to_4x4()
    bm = bmesh.new()
    grid = [[bm.verts.new(place @ Vector(((i / nx - 0.5) * size[0], (j / ny - 0.5) * size[1], 0))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])).material_index = i in (1, 3, nx - 2, nx - 4)
    obj = made(name, bm, main, band)
    drape(obj, solids, frames=80, calm=1, mass=0.4, bending_stiffness=0.7, friction=60)
    return obj


solids = [o for o in bpy.context.scene.objects]
first = towel("cloth_first", (0.62, 0.6), (16, 16), (-0.06, 0.03, 0.5), (0, 0, 28), solids, "teal", "linen")
towel("cloth_second", (0.86, 0.44), (22, 12), (0.1, -0.12, 0.62), (0, 0, -62), [*solids, first], "linen", "coral")
bpy.data.objects.remove(heap)
finish("washing")
