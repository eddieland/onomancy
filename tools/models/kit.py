"""What the model scripts share: shapes, Blender's cloth, and the export.

Blender's axes: z is up. One unit is one meter.
An object becomes one part of the ranch. Its name starts with what it is made of, a key of
STUFF in mold.ts. A material is a color, and the code that places the model gives the color
for its name.
"""

import math
import sys
from pathlib import Path

import bpy  # First: it brings the other two.
import bmesh
from mathutils import Euler, Matrix, Vector

MODELS = Path(__file__).resolve().parents[2] / "src/stage/world/models"
MAX_TRIANGLES = 4000
STEP = 1 / 1024  # Meters. A power of two, so that the numbers end in zeros.

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def thing(name, mesh, *materials):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for m in materials:
        mesh.materials.append(material(m))
    return obj


def made(name, bm, *materials):
    """An object from a bmesh, which this frees."""
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return thing(name, mesh, *materials)


def soft(name, size, at, material, lean=(0, 0, 0), puff=0.0, cuts=2, round_=0.3, shape=None, smooth=1, keep=1.0):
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


def drape(obj, solids, frames=90, calm=2, collision=0.012, friction=40, **settings):
    """Lets `obj` fall as cloth on `solids` and on the ground, and keeps the shape it ends in.
    `calm` smooths the sharp creases out. `settings` go to Blender's cloth."""
    floor = bpy.data.meshes.new("floor")
    floor.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)])
    ground = thing("floor", floor)
    solids = [ground, *solids]
    for o in solids:
        o.modifiers.new("hit", "COLLISION")
        o.collision.thickness_outer = collision
        o.collision.cloth_friction = friction
    cloth = obj.modifiers.new("cloth", "CLOTH")
    s = cloth.settings
    s.quality = 8
    s.mass = 0.4
    s.tension_stiffness = s.compression_stiffness = 20
    s.shear_stiffness = 8
    s.bending_stiffness = 3
    s.air_damping = 2
    for key, value in settings.items():
        setattr(s, key, value)
    c = cloth.collision_settings
    c.collision_quality = 4
    c.distance_min = collision
    c.use_self_collision = True
    c.self_distance_min = collision
    scene = bpy.context.scene
    scene.frame_end = cloth.point_cache.frame_end = frames
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    done = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.shape_key_clear() if obj.data.shape_keys else None
    obj.data = done
    if calm:
        smooth = obj.modifiers.new("calm", "SMOOTH")
        smooth.factor, smooth.iterations = 0.5, calm
    bpy.data.objects.remove(ground)
    for o in solids[1:]:
        o.modifiers.remove(o.modifiers["hit"])
    scene.frame_set(1)


def ball(name, size, at, material, lean=(0, 0, 0), shape=None, sides=14, rings=9):
    """A round stuffed part. `shape` can move each point of it before it goes to its place."""
    # Not Blender's own sphere: that one numbers its points in another order each time.
    bm = bmesh.new()

    def point(up, a):
        p = Vector((math.sin(up) * math.cos(a) * size[0], math.sin(up) * math.sin(a) * size[1], math.cos(up) * size[2])) / 2
        if shape:
            shape(p)
        return bm.verts.new(p)

    top, foot = point(0, 0), point(math.pi, 0)
    loops = [[point(j * math.pi / rings, k * math.tau / sides) for k in range(sides)] for j in range(1, rings)]
    for k in range(sides):
        after = (k + 1) % sides
        bm.faces.new((top, loops[0][k], loops[0][after]))
        for a, b in zip(loops, loops[1:]):
            bm.faces.new((a[k], b[k], b[after], a[after]))
        bm.faces.new((foot, loops[-1][after], loops[-1][k]))
    bm.transform(Matrix.Translation(at) @ Euler([math.radians(a) for a in lean]).to_matrix().to_4x4())
    return made(name, bm, material)


def lump(name, balls, paint, *materials, voxel=0.012, calm=8, triangles=1000):
    """One skin round many balls, each (center, radii). `paint` gives a material's number for a point of it."""
    bm = bmesh.new()
    for at, size in balls:
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=Matrix.Translation(at) @ Matrix.Diagonal((*size, 1)))
    obj = made(name, bm, *materials)
    skin = obj.modifiers.new("skin", "REMESH")
    skin.mode, skin.voxel_size = "VOXEL", voxel
    smooth = obj.modifiers.new("calm", "SMOOTH")
    smooth.factor, smooth.iterations = 0.5, calm
    settle(obj)
    obj.modifiers.new("even", "TRIANGULATE")
    settle(obj)
    obj.modifiers.new("thin", "DECIMATE").ratio = min(1, triangles / len(obj.data.polygons))
    settle(obj)
    for face in obj.data.polygons:
        face.material_index = paint(face.center)
    return obj


def settle(obj):
    """Makes what the modifiers show the object's own mesh."""
    names = [m.name for m in obj.data.materials]
    obj.data = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data.materials.clear()
    for name in names:
        obj.data.materials.append(material(name))


def patch(name, on, size, at, material, turn=0, cuts=4, offset=0.006, round_=False):
    """A flat piece that lies on the front (-y) of `on`, whatever its curve. `at` is x and z."""
    bm = bmesh.new()
    if round_:
        bmesh.ops.create_circle(bm, cap_ends=True, segments=16, radius=0.5)
        bmesh.ops.poke(bm, faces=bm.faces[:])
        spokes = [e for e in bm.edges if not e.is_boundary]
        bmesh.ops.subdivide_edges(bm, edges=spokes, cuts=2)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
    else:
        bmesh.ops.create_grid(bm, x_segments=cuts, y_segments=cuts, size=0.5)
    bm.transform(Matrix.Translation((at[0], -2, at[1])) @ Euler((math.pi / 2, math.radians(turn), 0)).to_matrix().to_4x4()
                 @ Matrix.Diagonal((*size, 1, 1)))
    obj = made(name, bm, material)
    wrap = obj.modifiers.new("lie", "SHRINKWRAP")
    wrap.target, wrap.wrap_method = on, "PROJECT"
    wrap.use_project_x = wrap.use_project_z = False
    wrap.use_project_y = wrap.use_positive_direction = True
    wrap.use_negative_direction = True
    wrap.offset = offset
    settle(obj)
    if any(v.co.y < -1.5 for v in obj.data.vertices):
        sys.exit(f"{name} hangs over the edge of {on.name}")
    return obj


def front(on, x, z, out=0.0):
    """The point on the front (-y) of `on` at x and z, `out` meters off it."""
    hit, at, _, _ = on.evaluated_get(bpy.context.evaluated_depsgraph_get()).ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))
    if not hit:
        sys.exit(f"{on.name} has no front at {x}, {z}")
    return at - Vector((0, out, 0))


def finish(name):
    """Counts the triangles and writes the model."""
    deps = bpy.context.evaluated_depsgraph_get()
    done = {o: bpy.data.meshes.new_from_object(o.evaluated_get(deps)) for o in bpy.context.scene.objects}
    count, low, high = {}, [math.inf] * 3, [-math.inf] * 3
    for o, mesh in done.items():
        o.modifiers.clear()
        o.data = mesh
        mesh.calc_loop_triangles()
        count[o.name] = len(mesh.loop_triangles)
        for v in mesh.vertices:
            # To the nearest STEP. Nobody sees it, and the page compresses round numbers far better.
            v.co = [round(k / STEP) * STEP for k in v.co]
            low = [min(a, b) for a, b in zip(low, v.co)]
            high = [max(a, b) for a, b in zip(high, v.co)]
    total = sum(count.values())
    if total > MAX_TRIANGLES:
        sys.exit(f"{total} triangles, over {MAX_TRIANGLES}: {count}")
    out = MODELS / f"{name}.glb"
    # No normals and no texture coordinates: mold.ts makes both.
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_apply=True, export_yup=True,
                              export_texcoords=False, export_normals=False, export_animations=False)
    size = " x ".join(f"{b - a:.2f}" for a, b in zip(low, high))
    print(f"{name}: {len(count)} objects, {total} triangles, {size}, base at {low[2]:.3f}, {out.stat().st_size} bytes")
