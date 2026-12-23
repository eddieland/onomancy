# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""The armchair beside the house. Writes src/stage/world/models/armchair.glb.

    uv run --frozen --script tools/models/armchair.py

The chair faces -y. kit.py says how names and materials work.
"""

import math
from functools import partial

from kit import bmesh, bpy, drape, finish, made, soft, thing, tube  # First: it brings mathutils.
from mathutils import Euler, Matrix, Vector

cover = partial(soft, material="cover")


# The frame.
cover("cloth_base", (0.84, 0.72, 0.24), (0, 0.02, 0.25), cuts=2, round_=0.06, smooth=0)


def sag(p):
    # Years of the same person: a hollow, a little left of the middle.
    if p.z > 0:
        p.z -= 0.055 * math.exp(-(((p.x + 0.03) / 0.17) ** 2 + ((p.y + 0.02) / 0.17) ** 2))


seat = cover("cloth_seat", (0.62, 0.66, 0.2), (0, -0.05, 0.46), puff=0.16, cuts=3, round_=0.16, shape=sag, keep=0.6)


def back(p):
    # A high back with round shoulders. It bends away at the top.
    up = (p.z + 0.4) / 0.8
    p.x *= 1.04 - 0.2 * max(0, up - 0.55)
    p.y += 0.12 * up * up
    p.z += 0.05 * (1 - (p.x / 0.4) ** 2) * max(0, up)


BUTTONS = [(-0.17, 0.72), (0.17, 0.72), (0, 0.86), (-0.17, 1.0), (0.17, 1.0)]


def tufted(p):
    back(p)
    if p.y < 0.06:
        for x, z in BUTTONS:
            p.y += 0.075 * math.exp(-(((p.x - x) / 0.07) ** 2 + ((p.z + 0.78 - z) / 0.07) ** 2))


cover("cloth_back", (0.74, 0.24, 0.84), (0, 0.29, 0.78), puff=0.2, cuts=6, round_=0.13, shape=tufted, keep=0.42)
for side in (-1, 1):
    # The arm: a fat roll on a panel. It splays outward.
    cover(f"cloth_panel{side}", (0.13, 0.7, 0.42), (side * 0.39, -0.02, 0.42), cuts=1, round_=0.1, lean=(0, side * 5, 0))
    roll = [(side * (0.425 + 0.012 * math.sin(t * 5)), -0.4 + t * 0.72, 0.645 + 0.035 * t * t) for t in (i / 6 for i in range(7))]
    tube(f"cloth_roll{side}", roll, lambda t: 0.108 - 0.018 * t, "cover", sides=12)
    # The end of the roll: a worn disk with a cord round it.
    end = [(side * 0.425 + math.cos(a) * 0.1, -0.404, 0.645 + math.sin(a) * 0.1) for a in (k * math.tau / 14 for k in range(15))]
    tube(f"cloth_welt{side}", end, 0.013, "welt", sides=3)
    tube(f"cloth_cap{side}", [(side * 0.425, -0.39, 0.645), (side * 0.425, -0.412, 0.645)], lambda t: 0.095 - 0.03 * t, "worn", sides=14)
    # A wing, to keep the wind off one's ears.
    cover(f"cloth_wing{side}", (0.1, 0.34, 0.46), (side * 0.375, 0.2, 0.93), cuts=1, round_=0.34, lean=(-14, 0, side * -14))

# A cord along the front of the seat.
tube("cloth_front", [(-0.33, -0.33, 0.368), (-0.2, -0.345, 0.362), (0, -0.348, 0.358), (0.2, -0.345, 0.362), (0.33, -0.33, 0.368)], 0.013, "welt", sides=4)

for i, (x, z) in enumerate(BUTTONS):
    up = (z - 0.38) / 0.8
    y = 0.29 - 0.115 + 0.12 * up * up
    tube(f"cloth_button{i}", [(x, y + 0.03, z), (x, y - 0.012, z), (x, y - 0.026, z)], lambda t: 0.026 - 0.012 * t * t, "button", sides=6)

# A patch on the cushion, sewn on by somebody in a hurry. The shrinkwrap lays it on the curve.
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=5, y_segments=4, size=0.5)
patch = bpy.data.meshes.new("cloth_patch")
bm.to_mesh(patch)
bm.free()
patch.transform(Matrix.Translation((-0.17, -0.5, 0.455)) @ Euler((math.pi / 2, math.radians(9), 0)).to_matrix().to_4x4()
                @ Matrix.Diagonal((0.17, 0.12, 1, 1)))
patch = thing("cloth_patch", patch, "mustard")
wrap = patch.modifiers.new("lie", "SHRINKWRAP")
wrap.target, wrap.wrap_method = seat, "PROJECT"
wrap.use_project_x = wrap.use_project_z = False
wrap.use_project_y = wrap.use_positive_direction = True
wrap.offset = 0.006

# Turned feet, three of them, and two bricks.
for x, y in ((-0.35, -0.29), (-0.35, 0.3), (0.35, 0.3)):
    tube(f"wood_foot{x}{y}", [(x, y, 0.2), (x, y, 0.135), (x, y, 0.08), (x, y, 0.035), (x, y, -0.03)],
         lambda t: (0.035, 0.055, 0.03, 0.045, 0.03)[round(t * 4)], "foot", sides=8)
for name, z, turn in (("stone_brick", 0.02, 24), ("stone_brick2", 0.1, -8)):
    brick = soft(name, (0.24, 0.13, 0.078), (0.33, -0.27, z), "brick", cuts=0, round_=0, lean=(0, 0, turn), smooth=0)
    chip = brick.modifiers.new("chip", "BEVEL")
    chip.width, chip.segments = 0.012, 1


# The blanket: knitted squares, dropped over the right arm. Blender's cloth finds the folds.
def blanket():
    nx, ny, step = 23, 8, 0.05
    bm = bmesh.new()
    turn = Matrix.Rotation(math.radians(4), 3, "Z")
    grid = [[bm.verts.new(turn @ Vector(((i - nx / 2) * step, (j - ny / 2) * step, 0)) + Vector((0.4, -0.16, 0.785)))
             for i in range(nx + 1)] for j in range(ny + 1)]
    squares = ("teal", "cream", "rust", "mustard", "plum")
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            edge = i in (0, nx - 1) or j in (0, ny - 1)
            f.material_index = 0 if edge else 1 + ((i - 1) // 3 * 2 + (j - 1) // 3 * 3) % 5
    obj = made("cloth_blanket", bm, "wool", *squares)
    drape(obj, [o for o in bpy.context.scene.objects if o.name.startswith("cloth_") and o is not obj])


blanket()

finish("armchair")
