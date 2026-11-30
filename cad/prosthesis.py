"""Lower-limb prosthesis parts drawn from Hovig's concept sketches (assets/concepts/).

Generic, unbranded geometry for a portfolio: proportions are typical of adult transtibial
components, not copied from any manufacturer's drawing. Units mm, +Z up, +X anterior (toe).
Export for the site: cad model export <id> ../assets/models/<name>.glb
"""
import build123d as bd
from cad import model

# --- shared dimensions -------------------------------------------------------------------
PYLON_D = 30.0          # pylon tube outside diameter
PYRAMID_BASE = 22.0     # pyramid width at its base
PYRAMID_TOP = 15.0      # pyramid width at its tip
PYRAMID_H = 12.0
FLANGE_D = 50.0         # adapter flange diameter
FLANGE_T = 6.0
BOLT_PCD = 34.0         # four flange bolts on this circle
BOLT_D = 5.5
FOOT_W = 60.0           # keel width
KEEL_T = 9.0            # keel thickness

# Four-bar knee pivots in the sagittal (X, Z) plane, shank frame. Mirrored in sim.js.
# Links converge upward, so at full extension the ICR sits ~85 mm above and just behind the knee
# (stable in stance) and moves down and forward as it flexes; 0-79 deg of flexion is reachable.
KNEE_SHANK_A = (22.0, 0.0)    # anterior link, lower pivot
KNEE_SHANK_P = (-20.0, 0.0)   # posterior link, lower pivot
KNEE_THIGH_A = (8.0, 52.0)    # anterior link, upper pivot
KNEE_THIGH_P = (-10.0, 45.0)  # posterior link, upper pivot

METAL, CARBON, SHELL, ACCENT = "#8a9bb0", "#2b3b52", "#c9d7ea", "#8fd8ff"


def pyramid_adapter_body():
    """Male pyramid adapter: bolt flange, dome and a four-sided pyramid for angular alignment."""
    flange = bd.Cylinder(FLANGE_D / 2, FLANGE_T, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    dome = bd.Pos(0, 0, FLANGE_T) * bd.Cylinder(16, 5, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    z0 = FLANGE_T + 5
    pyramid = bd.loft([bd.Plane.XY.offset(z0) * bd.Rectangle(PYRAMID_BASE, PYRAMID_BASE),
                       bd.Plane.XY.offset(z0 + PYRAMID_H) * bd.Rectangle(PYRAMID_TOP, PYRAMID_TOP)], ruled=True)
    body = flange + dome + pyramid
    r = BOLT_PCD / 2
    holes = [bd.Pos(x, y, 0) * bd.Cylinder(BOLT_D / 2, FLANGE_T, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
             for x, y in ((r, 0), (-r, 0), (0, r), (0, -r))]
    body = body - holes
    body.label, body.color = "pyramid_adapter", METAL
    return body


def receiver_body():
    """Female pyramid receiver on top of a tube clamp: four set screws grip the pyramid."""
    ring = bd.Cylinder(19, 24, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    pocket = bd.Pos(0, 0, 10) * bd.Box(PYRAMID_BASE + 1, PYRAMID_BASE + 1, 14, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    body = ring - pocket
    for a in (0, 90, 180, 270):
        screw = bd.Rot(0, 0, a) * bd.Pos(15, 0, 17) * bd.Rot(0, 90, 0) * bd.Cylinder(3, 10)
        body = body + screw
    body.label, body.color = "receiver", METAL
    return body


def keel_profile():
    """C-shaped carbon keel in the X-Z plane: pylon mount, curved ankle, long forefoot spring, heel spring."""
    # The keel runs 13 mm up into the mount: FEA showed a keel that only touched the mount peaking at 3 GPa.
    keel = bd.trace(bd.Spline((0, 108), (1, 90), (2, 60), (18, 30), (60, 13), (120, 8), (178, 5)), line_width=KEEL_T)
    heel = bd.trace(bd.Spline((22, 26), (-10, 14), (-52, 6)), line_width=KEEL_T * 0.8)
    return keel + heel


def esr_foot_body():
    """Energy-storing-and-returning foot: the keel flexes in stance and springs back at push-off."""
    face = keel_profile()
    keel = bd.Pos(0, FOOT_W / 2, 0) * bd.Rot(90, 0, 0) * bd.extrude(face, amount=FOOT_W)   # one way: no seam at y=0 (FEA meshes it)
    mount = bd.Pos(0, 0, 95) * bd.Box(36, 44, 18, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    body = keel + mount
    body.label, body.color = "esr_foot", CARBON
    return body


def socket_body(length=200.0, sections=None):
    """Transtibial socket: elliptical sections lofted from the distal end, hollowed to a 4 mm wall."""
    sections = sections or [(0, 20, 18), (30, 31, 28), (110, 45, 39), (length, 56, 48)]
    outer = bd.loft([bd.Plane.XY.offset(z) * bd.Ellipse(a, b) for z, a, b in sections])
    body = bd.offset(outer, amount=-4, openings=outer.faces().sort_by(bd.Axis.Z)[-1])
    plate = bd.Pos(0, 0, -10) * bd.Cylinder(26, 14, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    body = body + plate
    body.label, body.color = "socket", SHELL
    return body


def tube(length, label="pylon"):
    t = bd.Cylinder(PYLON_D / 2, length, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)) \
        - bd.Cylinder(PYLON_D / 2 - 2, length, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    t.label, t.color = label, CARBON
    return t


def spring_pylon_body(length=180.0):
    """Shock-absorbing pylon from the spring-pylon sketch: two bowed leaf springs between clamps."""
    top = bd.Pos(0, 0, length - 20) * bd.Box(50, 40, 20, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    bottom = bd.Box(50, 40, 20, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    springs = []
    for side in (1, -1):
        leaf = bd.trace(bd.Spline((side * 20, 20), (side * 38, length / 2), (side * 20, length - 20)), line_width=6)
        springs.append(bd.Rot(90, 0, 0) * bd.extrude(leaf, amount=17, both=True))
    body = top + bottom + springs[0] + springs[1]
    body.label, body.color = "spring_pylon", ACCENT
    return body


@model
def pyramid_adapter():
    return pyramid_adapter_body()


@model
def esr_foot():
    return esr_foot_body()


@model
def spring_pylon():
    return spring_pylon_body()


def leg(pylon_part, pylon_len):
    """Foot at z=0, then receiver, pylon, receiver, pyramid and socket stacked up the axis."""
    foot = esr_foot_body()
    z = 113
    low = bd.Pos(0, 0, z) * receiver_body(); low.label = "ankle_receiver"
    z += 24
    pylon = bd.Pos(0, 0, z) * pylon_part; pylon.label = pylon_part.label
    z += pylon_len
    top = bd.Pos(0, 0, z + 24) * bd.Rot(180, 0, 0) * receiver_body(); top.label = "knee_receiver"
    z += 24
    pyr = bd.Pos(0, 0, z + FLANGE_T + 5 + PYRAMID_H) * bd.Rot(180, 0, 0) * pyramid_adapter_body(); pyr.label = "pyramid_adapter"
    z += FLANGE_T + 5 + PYRAMID_H + 14
    sock = bd.Pos(0, 0, z) * socket_body(); sock.label = "socket"
    return bd.Compound(children=[foot, low, pylon, top, pyr, sock])


@model
def transtibial():
    return leg(tube(230), 230)


@model
def transtibial_spring():
    return leg(spring_pylon_body(230), 230)


def knee_parts():
    """Polycentric four-bar knee at full extension, each part separate so the site can animate it."""
    (ax, az), (px, pz), (tax, taz), (tpx, tpz) = KNEE_SHANK_A, KNEE_SHANK_P, KNEE_THIGH_A, KNEE_THIGH_P
    shank = bd.Pos(0, 0, -30) * bd.Box(64, 40, 34, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    shank.label, shank.color = "knee_shank", METAL
    thigh = bd.Pos(1, 0, 40) * bd.Box(34, 40, 22, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)) \
        + bd.Pos(1, 0, 62) * pyramid_adapter_body()   # pyramid points up into the socket's receiver
    thigh.label, thigh.color = "knee_thigh", METAL

    def link(p, q, label, width):
        face = bd.trace(bd.Line(p, q), line_width=10)
        l = bd.Rot(90, 0, 0) * bd.extrude(face, amount=width / 2, both=True)
        l.label, l.color = label, ACCENT
        return l
    ant = link((ax, az), (tax, taz), "anterior_link", 12)
    post = bd.Pos(0, 13, 0) * link((px, pz), (tpx, tpz), "posterior_link", 8)
    post2 = bd.Pos(0, -13, 0) * link((px, pz), (tpx, tpz), "posterior_link_2", 8)
    return shank, thigh, ant, post, post2


@model
def four_bar_knee():
    return bd.Compound(children=list(knee_parts()))


if __name__ == "__main__":
    pyramid_adapter()
    esr_foot()
    spring_pylon()
    transtibial()
    transtibial_spring()
    four_bar_knee()
