# /// script
# requires-python = "==3.13.*"
# dependencies = ["bpy==5.3.1"]
# ///
"""An old stuffed bear for the barn. Writes src/stage/world/models/toy.glb.

    uv run --frozen --script tools/models/toy.py

It sits on z = 0 and looks toward -y. kit.py says how names and materials work.
"""

import math

from kit import ball, finish, front, patch, tube  # First: it brings mathutils.
from mathutils import Vector


def slump(p):
    # The stuffing has gone down over the years.
    if p.z < 0:
        k = 1 + 0.5 * (-p.z / 0.24) ** 2 * 0.35
        p.x, p.y = p.x * k, p.y * k
        p.z = max(p.z, -0.2)


body = ball("cloth_body", (0.46, 0.4, 0.5), (0, 0.02, 0.2), "fur", shape=slump, sides=18, rings=12)
belly = patch("cloth_belly", body, (0.27, 0.29), (0, 0.22), "belly", round_=True)
head = ball("cloth_head", (0.4, 0.35, 0.34), (0.035, -0.01, 0.55), "fur", lean=(6, 9, 0), sides=18, rings=12)
muzzle = ball("cloth_muzzle", (0.19, 0.15, 0.14), (0.028, -0.17, 0.505), "belly", lean=(0, 9, 0), sides=12, rings=8)
ball("plain_nose", (0.062, 0.04, 0.042), (0.034, -0.248, 0.535), "dark", lean=(0, 9, 0), sides=8, rings=6)
# One ear stands up. The other has given in.
for side, at, lean in ((-1, (-0.12, 0.0, 0.7), (0, -24, 0)), (1, (0.205, -0.03, 0.655), (28, 62, 0))):
    ball(f"cloth_ear{side}", (0.15, 0.07, 0.14), at, "fur", lean=lean, sides=10, rings=7)
    ball(f"cloth_inner{side}", (0.09, 0.04, 0.085), (at[0], at[1] - 0.026, at[2]), "belly", lean=lean, sides=8, rings=6)
for side in (-1, 1):
    # Legs out in front, with a pad on each foot. Arms that hang.
    ball(f"cloth_leg{side}", (0.17, 0.34, 0.165), (side * 0.165, -0.21, 0.083), "fur", lean=(0, 0, side * 17), sides=12, rings=8)
    ball(f"cloth_foot{side}", (0.17, 0.11, 0.21), (side * 0.215, -0.365, 0.112), "fur", lean=(-8, 0, side * 17), sides=12, rings=8)
    ball(f"cloth_pad{side}", (0.105, 0.03, 0.13), (side * 0.231, -0.414, 0.118), "belly", lean=(-8, 0, side * 17), sides=10, rings=6)
    ball(f"cloth_arm{side}", (0.135, 0.15, 0.33), (side * 0.245, -0.055, 0.29), "fur", lean=(-24, side * -24, 0), sides=12, rings=8)
# A button for one eye. Two stitches for the other.
at = front(head, -0.05, 0.605)
tube("plain_button", [at + Vector((0, 0.01, 0)), at - Vector((0, 0.016, 0))], 0.031, "button", sides=10)
tube("plain_hole", [at - Vector((0, 0.01, 0)), at - Vector((0, 0.019, 0))], 0.011, "dark", sides=6)
for n, (a, b) in enumerate((((-0.024, -0.024), (0.024, 0.024)), ((-0.024, 0.024), (0.024, -0.024)))):
    tube(f"plain_stitch{n}", [front(head, 0.112 + x, 0.578 + z, 0.004) for x, z in (a, (0, 0), b)], 0.0065, "dark", sides=4)
# A smile, and a seam up the belly.
tube("plain_smile", [front(muzzle, 0.024 + x, 0.482 + 7 * x * x, 0.002) for x in (-0.045, -0.025, 0, 0.025, 0.045)], 0.005, "dark", sides=4)
for n in range(5):
    z = 0.13 + n * 0.045
    tube(f"plain_seam{n}", [front(belly, x, z + x * 0.3, 0.003) for x in (-0.02, 0.02)], 0.005, "dark", sides=4)
patch("cloth_patch", body, (0.1, 0.09), (0.1, 0.28), "patch", turn=14, offset=0.014)
finish("toy")
