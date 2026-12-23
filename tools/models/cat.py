# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""A cat, asleep in the armchair. Writes src/stage/world/models/cat.glb.

    uv run --frozen --script tools/models/cat.py

Its face is toward -y, and it lies on z = 0. kit.py says how names and materials work.
"""

import math

from kit import finish, lump, tube


def on(angle, r, z):
    a = math.radians(angle)
    return (math.cos(a) * r, math.sin(a) * r, z)


# The body lies in a ring: from the haunch at the right, round the back, to the shoulders at the left.
balls = []
for i in range(15):
    t = i / 14
    r = 0.1 + 0.012 * math.sin(t * math.pi) - 0.022 * t
    balls.append((on(-28 + 238 * t, 0.112, r * 0.86), (r, r, r * 0.92)))
balls.append((on(-20, 0.13, 0.085), (0.098, 0.11, 0.09)))
# The tail comes round the front, and ends under the chin.
tail = [on(-42 - 78 * i / 12, 0.215 - 0.02 * i / 12, 0.034) for i in range(13)]
balls += [(p, (0.034 - 0.008 * i / 12,) * 3) for i, p in enumerate(tail)]
# The head lies on the paws.
HEAD = (-0.055, -0.15, 0.098)
X, Y, Z = HEAD
balls += [
    (HEAD, (0.079, 0.068, 0.066)),
    ((X - 0.02, Y - 0.058, Z - 0.022), (0.027, 0.024, 0.02)),
    ((X + 0.02, Y - 0.058, Z - 0.022), (0.027, 0.024, 0.02)),
    ((X - 0.09, Y - 0.035, 0.026), (0.034, 0.055, 0.026)),
    ((X - 0.03, Y - 0.06, 0.024), (0.032, 0.05, 0.024)),
]


def fur(p):
    # Ginger, with darker bands across the back. The mouth, the paws, and the tip of the tail are cream.
    if math.dist(p, tail[-1]) < 0.062 and p.z < 0.07:
        return 2
    if (p.x - X) ** 2 + (p.y - Y) ** 2 < 0.13**2 and p.y < Y - 0.03 and p.z < Z - 0.008:
        return 2
    if math.dist(p, HEAD) < 0.095:
        return 1 if p.z > Z + 0.045 and abs(p.x - X) < 0.012 else 0
    a = math.degrees(math.atan2(p.y, p.x)) % 360
    return 1 if a % 36 < 13 and math.hypot(p.x, p.y) > 0.075 else 0


lump("moss_cat", balls, fur, "ginger", "stripe", "cream", voxel=0.01, calm=5, triangles=1500)
for side in (-1, 1):
    ear = X + side * 0.047
    tube(f"moss_ear{side}", [(ear, Y + 0.008, Z + 0.04), (ear + side * 0.008, Y + 0.002, Z + 0.075), (ear + side * 0.015, Y - 0.002, Z + 0.108)],
         lambda t: 0.034 * (1 - t) + 0.002, "ginger", sides=5)
    tube(f"plain_inner{side}", [(ear, Y - 0.02, Z + 0.045), (ear + side * 0.007, Y - 0.018, Z + 0.07), (ear + side * 0.012, Y - 0.012, Z + 0.092)],
         lambda t: 0.017 * (1 - t) + 0.001, "pink", sides=4)
    # Eyes shut, and pleased about it.
    eye = [(X + side * 0.033 + 0.017 * math.cos(a), Y - 0.0665 + 0.006 * abs(math.cos(a)), Z + 0.012 - 0.01 * math.sin(a)) for a in (k * math.pi / 4 for k in range(5))]
    tube(f"plain_eye{side}", eye, 0.0036, "dark", sides=3)
tube("plain_nose", [(X, Y - 0.078, Z - 0.006), (X, Y - 0.086, Z - 0.009)], lambda t: 0.01 - 0.004 * t, "pink", sides=5)
finish("cat")
