# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""The armchair beside the house. Writes src/stage/world/models/armchair.glb.

    uv run --frozen --script tools/models/armchair.py

Blender's axes: z is up, and the chair faces -y. One unit is one meter.
An object becomes one part of the farm. Its name starts with what it is made of, a key of
STUFF in mold.ts. A material is a color, and armchair.ts gives the color for its name.
"""

import math
import sys
from pathlib import Path

import bpy  # First: it brings the other two.
import bmesh
from mathutils import Euler, Matrix, Vector

OUT = Path(__file__).resolve().parents[2] / "src/stage/world/models/armchair.glb"
MAX_TRIANGLES = 4000

bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIALS = {
    name: bpy.data.materials.new(name)
    for name in ("cover", "worn", "welt", "button", "foot", "brick", "wool", "cream", "teal", "mustard", "rust", "plum")
}


def thing(name, mesh, material):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(MATERIALS[material])
    return obj


def soft(name, size, at, material="cover", lean=(0, 0, 0), puff=0.0, cuts=2, round_=0.3, shape=None, smooth=1, keep=1.0):
    """A stuffed block: a box with loops, pushed out in the middle of each side, then subdivided
    `smooth` times. `keep` is the share of its triangles that stay."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True) if cuts else None
    half = Vector(size) / 2
    for v in bm.verts:
        c = v.co.copy()
        # Corners come in, and the middle of a side goes out.
        ball = c.normalized() * 1.25
        c = c.lerp(ball, round_)
        middle = [1 - min(1, abs(k)) ** 2 for k in v.co]
        for k in range(3):
            if abs(v.co[k]) > 0.999:
                c[k] += math.copysign(puff * middle[(k + 1) % 3] * middle[(k + 2) % 3], c[k])
        p = Vector((c.x * half.x, c.y * half.y, c.z * half.z))
        if shape:
            shape(p)
        v.co = p
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.transform(Matrix.Translation(at) @ Euler([math.radians(a) for a in lean]).to_matrix().to_4x4())
    obj = thing(name, mesh, material)
    if smooth:
        obj.modifiers.new("round", "SUBSURF").levels = smooth
    if keep < 1:
        obj.modifiers.new("thin", "DECIMATE").ratio = keep
    return obj


def tube(name, points, radius, material, sides=6):
    """A cord or a leg along `points`, with closed ends. `radius` is a number or a function of 0 to 1."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        p = Vector(p)
        ahead = (Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])).normalized()
        turn = ahead.to_track_quat("Z", "Y")
        r = radius(i / (len(points) - 1)) if callable(radius) else radius
        rings.append([
            bm.verts.new(p + turn @ Vector((math.cos(a) * r, math.sin(a) * r, 0)))
            for a in (k * math.tau / sides for k in range(sides))
        ])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return thing(name, mesh, material)


# The frame. It leans to one side, because one foot is a brick.
soft("cloth_base", (0.84, 0.72, 0.24), (0, 0.02, 0.25), cuts=2, round_=0.06, smooth=0)


def sag(p):
    # Years of the same person: a hollow, a little left of the middle.
    if p.z > 0:
        p.z -= 0.055 * math.exp(-(((p.x + 0.03) / 0.17) ** 2 + ((p.y + 0.02) / 0.17) ** 2))


seat = soft("cloth_seat", (0.62, 0.66, 0.2), (0, -0.05, 0.46), puff=0.16, cuts=3, round_=0.16, shape=sag, keep=0.6)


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


soft("cloth_back", (0.74, 0.24, 0.84), (0, 0.29, 0.78), puff=0.2, cuts=6, round_=0.13, shape=tufted, keep=0.42)
for side in (-1, 1):
    # The arm: a fat roll on a panel. It splays outward.
    soft(f"cloth_panel{side}", (0.13, 0.7, 0.42), (side * 0.39, -0.02, 0.42), cuts=1, round_=0.1, lean=(0, side * 5, 0))
    roll = [(side * (0.425 + 0.012 * math.sin(t * 5)), -0.4 + t * 0.72, 0.645 + 0.035 * t * t) for t in (i / 6 for i in range(7))]
    tube(f"cloth_roll{side}", roll, lambda t: 0.108 - 0.018 * t, "cover", sides=12)
    # The end of the roll: a worn disk with a cord round it.
    end = [(side * 0.425 + math.cos(a) * 0.1, -0.404, 0.645 + math.sin(a) * 0.1) for a in (k * math.tau / 14 for k in range(15))]
    tube(f"cloth_welt{side}", end, 0.013, "welt", sides=3)
    tube(f"cloth_cap{side}", [(side * 0.425, -0.39, 0.645), (side * 0.425, -0.412, 0.645)], lambda t: 0.095 - 0.03 * t, "worn", sides=14)
    # A wing, to keep the wind off one's ears.
    soft(f"cloth_wing{side}", (0.1, 0.34, 0.46), (side * 0.375, 0.2, 0.93), cuts=1, round_=0.34, lean=(-14, 0, side * -14))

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

# Turned feet, three of them, and a brick.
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
    mesh = bpy.data.meshes.new("cloth_blanket")
    bm.to_mesh(mesh)
    bm.free()
    obj = thing("cloth_blanket", mesh, "wool")
    for name in squares:
        mesh.materials.append(MATERIALS[name])
    floor = bpy.data.meshes.new("floor")
    floor.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)])
    ground = bpy.data.objects.new("floor", floor)
    bpy.context.collection.objects.link(ground)
    for o in [ground] + [o for o in bpy.context.scene.objects if o.name.startswith("cloth_") and o is not obj]:
        o.modifiers.new("hit", "COLLISION")
        o.collision.thickness_outer = 0.012
        o.collision.cloth_friction = 40
    cloth = obj.modifiers.new("cloth", "CLOTH")
    s = cloth.settings
    s.quality = 8
    s.mass = 0.4
    s.tension_stiffness = s.compression_stiffness = 20
    s.shear_stiffness = 8
    s.bending_stiffness = 3
    s.air_damping = 2
    c = cloth.collision_settings
    c.collision_quality = 4
    c.distance_min = 0.012
    c.use_self_collision = True
    c.self_distance_min = 0.012
    scene = bpy.context.scene
    scene.frame_end = 90
    cloth.point_cache.frame_end = 90
    for frame in range(1, 91):
        scene.frame_set(frame)
    deps = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
    obj.modifiers.clear()
    obj.data = done
    # Wool has no sharp creases.
    calm = obj.modifiers.new("calm", "SMOOTH")
    calm.factor, calm.iterations = 0.5, 2
    bpy.data.objects.remove(ground)
    for o in bpy.context.scene.objects:
        for m in [m for m in o.modifiers if m.type == "COLLISION"]:
            o.modifiers.remove(m)


blanket()

deps = bpy.context.evaluated_depsgraph_get()
count, low, high = {}, [math.inf] * 3, [-math.inf] * 3
for o in bpy.context.scene.objects:
    mesh = o.evaluated_get(deps).to_mesh()
    mesh.calc_loop_triangles()
    count[o.name] = len(mesh.loop_triangles)
    for v in mesh.vertices:
        low = [min(a, b) for a, b in zip(low, v.co)]
        high = [max(a, b) for a, b in zip(high, v.co)]
total = sum(count.values())
if total > MAX_TRIANGLES:
    sys.exit(f"{total} triangles, over {MAX_TRIANGLES}: {count}")
OUT.parent.mkdir(exist_ok=True)
# No normals and no texture coordinates: mold.ts makes both.
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_apply=True, export_yup=True,
                          export_texcoords=False, export_normals=False, export_animations=False)
size = " x ".join(f"{b - a:.2f}" for a, b in zip(low, high))
print(f"armchair: {len(count)} objects, {total} triangles, {size}, base at {low[2]:.3f}, {OUT.stat().st_size} bytes")
