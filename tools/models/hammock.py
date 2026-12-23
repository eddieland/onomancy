# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""A hammock for the orchard. Writes src/stage/world/models/hammock.glb.

    uv run --frozen --script tools/models/hammock.py

It hangs along x, and its two ends are at x = ±LENGTH / 2, at z = 0. kit.py says how names and materials work.
"""

import math

from kit import bmesh, bpy, drape, finish, made, soft, tube  # First: it brings mathutils.
from mathutils import Matrix, Vector

LENGTH = 2.0  # The same number is in src/stage/world/cloth.ts.
UP = 2.0  # It hangs well above the ground of the cloth, and comes down to z = 0 at the end.
nx, ny = 28, 14
WIDTH = 1.0

bm = bmesh.new()
grid = [[bm.verts.new(((i / nx - 0.5) * 2.3, (j / ny - 0.5) * WIDTH, UP)) for i in range(nx + 1)] for j in range(ny + 1)]
STRIPES = ("cream", "coral", "coral", "cream", "teal", "cream", "mustard", "mustard", "cream", "teal", "cream", "coral", "coral", "cream")
names = ("cream", "coral", "teal", "mustard")
for j in range(ny):
    for i in range(nx):
        bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])).material_index = names.index(STRIPES[j])
bm.verts.index_update()
ends = [(v.index, v.co.copy()) for row in grid for v in (row[0], row[-1])]
net = made("cloth_net", bm, *names)

# Each end is drawn together into a bunch while the middle falls. That makes the long folds.
pins = net.vertex_groups.new(name="pins")
pins.add([i for i, _ in ends], 1, "REPLACE")
net.shape_key_add(name="flat")
bunch = net.shape_key_add(name="bunch")
for n, (i, co) in enumerate(ends):
    k = n // 2
    bunch.data[i].co = Vector((math.copysign(LENGTH / 2, co.x), co.y * 0.13, UP + 0.035 * (-1) ** k))
bunch.value = 0
bunch.keyframe_insert("value", frame=1)
bunch.value = 1
bunch.keyframe_insert("value", frame=45)
drape(net, [], frames=110, calm=2, mass=0.6, vertex_group_mass="pins", bending_stiffness=0.8, air_damping=4)

side = 0.42
near = min((v.co for v in net.data.vertices), key=lambda c: (c.x - side) ** 2 + c.y**2)
soft("cloth_cushion", (0.4, 0.42, 0.15), (side, near.y, near.z + 0.075), "plum", lean=(0, -24, 8), puff=0.5, cuts=2, round_=0.12)

# Rings at the ends, and the cords that gather the cloth.
for end in (-1, 1):
    x = end * LENGTH / 2
    tube(f"cloth_knot{end}", [(x - end * 0.05, 0, UP - 0.01), (x, 0, UP), (x + end * 0.05, 0, UP)], lambda t: 0.05 + 0.03 * math.sin(t * math.pi), "cord", sides=8)

# Tassels along both edges.
for j in (0, ny):
    for i in range(2, nx - 1, 2):
        c = net.data.vertices[j * (nx + 1) + i].co
        out = -0.012 if j == 0 else 0.012
        tube(f"cloth_tassel{j}_{i}", [c, c + Vector((0, out, -0.05)), c + Vector((0, out, -0.12))], lambda t: 0.006 + 0.014 * t, "cream", sides=4)

for o in bpy.context.scene.objects:
    o.data.transform(Matrix.Translation((0, 0, -UP)))
finish("hammock")
