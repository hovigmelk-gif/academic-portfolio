"""Concept models for the portfolio's lower-limb concept cards: one simplified, generic model per idea in
reports/Lower limb prosthesis concept map.md, drawn as hidden-line renders (render_concepts.py).
Illustrations, not designs: proportions are typical, mechanisms are shown, nothing is sized for use.
Units mm, +Z up, +X anterior. Cutaways keep the y >= 0 half so a front-left camera looks into them.
"""
import math

import build123d as bd
from cad import model

from prosthesis import (FOOT_W, KNEE_SHANK_A, KNEE_SHANK_P, KNEE_THIGH_A, KNEE_THIGH_P, esr_foot_body,
                        keel_profile, knee_parts, pyramid_adapter_body, receiver_body, socket_body, tube)

C = (bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)
TT = [(0, 20, 18), (30, 31, 28), (110, 45, 39), (220, 56, 48)]   # transtibial socket sections (z, a, b)


def rod(p, q, r):
    """A cylinder of radius r from point p to point q."""
    p, q = bd.Vector(*p), bd.Vector(*q)
    return bd.Plane(origin=p, z_dir=q - p).location * bd.Cylinder(r, (q - p).length, align=C)


def chain(points, r):
    out = None
    for p, q in zip(points, points[1:]):
        out = rod(p, q, r) if out is None else out + rod(p, q, r)
    return out


def half(shape, keep_y=0.0):
    return shape & bd.Pos(0, keep_y + 500, 0) * bd.Box(2000, 1000, 4000)


def shell(sections, wall):
    outer = bd.loft([bd.Plane.XY.offset(z) * bd.Ellipse(a, b) for z, a, b in sections])
    return bd.offset(outer, amount=-wall, openings=outer.faces().sort_by(bd.Axis.Z)[-1])


def solid(sections):
    return bd.loft([bd.Plane.XY.offset(z) * bd.Ellipse(a, b) for z, a, b in sections])


def on_surface(sections, z, th, out=1.5):
    """A point on the elliptical loft's outer surface at height z, angle th (rad from +X)."""
    for (z0, a0, b0), (z1, a1, b1) in zip(sections, sections[1:]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            a, b = a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
            return ((a + out) * math.cos(th), (b + out) * math.sin(th), z)
    raise ValueError(z)


def label(shape, name):
    shape.label = name
    return shape


@model
def adjustable_socket():
    """Card 1: cable-and-dial adjustable socket with an inductive fit sensor."""
    sock = socket_body(220, TT)
    windows = [bd.Rot(0, 0, deg) * bd.Pos(50, 0, 135) * bd.Box(40, 34, 110, align=(bd.Align.CENTER,) * 3) for deg in (-35, 35)]
    sock = sock - windows
    panels = [bd.Rot(0, 0, deg) * bd.Pos(47, 0, 135) * bd.Box(3, 30, 104, align=(bd.Align.CENTER,) * 3) for deg in (-35, 35)]
    lace = []
    for k, z in enumerate(range(90, 190, 20)):
        a, b = (-0.95, 0.95) if k % 2 else (0.95, -0.95)
        lace.append(on_surface(TT, z, a, 3))
        lace.append(on_surface(TT, z + 10, b, 3))
    cable = chain(lace, 1.1)
    posts = [bd.Pos(*on_surface(TT, z, s * 0.95, 1)) * bd.Sphere(3) for z in range(90, 200, 10) for s in (1, -1)]
    dial = bd.Pos(*on_surface(TT, 200, 0, 0)) * bd.Rot(0, 90, 0) * bd.Cylinder(14, 10)
    knurl = [bd.Pos(*on_surface(TT, 200, 0, 5)) * bd.Rot(0, 90, 0) * bd.Rot(0, 0, k * 30) * bd.Pos(12, 0, 0) * bd.Box(4, 2, 8) for k in range(12)]
    sensor = bd.Pos(*on_surface(TT, 60, math.pi, 2)) * bd.Box(8, 22, 18, align=(bd.Align.CENTER,) * 3)
    lead = chain([on_surface(TT, 60, math.pi, 6), on_surface(TT, 20, math.pi * 0.8, 12), (0, 0, -30)], 1.0)
    base = bd.Pos(0, 0, -10) * bd.Rot(180, 0, 0) * pyramid_adapter_body()
    parts = [label(sock, "socket"), label(bd.Compound(panels), "panels"), label(cable, "cable"),
             label(bd.Compound(posts), "guides"), label(dial + knurl, "dial"), label(sensor + lead, "fit_sensor"),
             label(base, "pyramid")]
    return bd.Compound(children=parts, label="adjustable_socket")


@model
def suspension():
    """Card 2: liner with a distal pin into a shuttle lock, and an elevated-vacuum pump on the pylon."""
    sock = half(socket_body(220, TT))
    liner = half(shell([(18, 16, 14), (40, 26, 23), (110, 40, 34), (240, 50, 42)], 4))
    pin = bd.Pos(0, 0, -8) * bd.Cylinder(3, 30, align=C) + bd.Pos(0, 0, 18) * bd.Cylinder(9, 4, align=C)
    lock = half(bd.Pos(0, 0, -34) * (bd.Cylinder(24, 24, align=C) - bd.Cylinder(4, 24, align=C)))
    pylon = bd.Pos(0, 0, -200) * tube(166)
    pump = bd.Pos(0, 38, -120) * bd.fillet(bd.Box(30, 26, 60, align=(bd.Align.CENTER,) * 3).edges(), 5)
    hose = chain([(0, 38, -88), (0, 44, -40), on_surface(TT, 15, math.pi / 2, 1)], 2)
    valve = bd.Pos(*on_surface(TT, 15, math.pi / 2, 2)) * bd.Rot(-90, 0, 0) * bd.Cylinder(5, 8)
    sleeve = half(shell([(200, 59, 51), (240, 62, 54), (300, 60, 52)], 2))
    parts = [label(sock, "socket"), label(liner, "liner"), label(pin, "pin"), label(lock, "shuttle_lock"),
             label(pylon, "pylon"), label(pump + hose + valve, "vacuum_pump"), label(sleeve, "seal_sleeve")]
    return bd.Compound(children=parts, label="suspension")


def femur_and_thigh(length=260):
    thigh = half(shell([(0, 50, 46), (60, 62, 58), (length, 82, 76)], 2))
    bone = half(bd.Pos(0, 0, 20) * (bd.Cylinder(15, length - 20, align=C) - bd.Cylinder(8, length - 20, align=C)))
    return thigh, bone


def implant():
    stem = bd.Pos(0, 0, 40) * bd.Cylinder(7.5, 130, align=C)
    splines = [bd.Rot(0, 0, k * 60) * bd.Pos(7.5, 0, 60) * bd.Box(1.6, 2, 100, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)) for k in range(6)]
    flare = bd.Pos(0, 0, 22) * bd.Cone(10, 7.5, 18, align=C)
    adaptor = bd.Pos(0, 0, -70) * bd.Cylinder(6, 92, align=C)
    failsafe = bd.Pos(0, 0, -78) * bd.Cylinder(11, 10, align=C) + bd.Pos(0, 0, -73) * bd.Rot(90, 0, 0) * bd.Cylinder(2, 30)
    return stem + splines + flare, adaptor, failsafe


@model
def osseointegration():
    """Card 3: press-fit stem in the femoral canal, adaptor through a skin stoma, torsion fail-safe."""
    thigh, bone = femur_and_thigh()
    stem, adaptor, failsafe = implant()
    knee = bd.Pos(0, 0, -150) * (bd.Box(50, 44, 60, align=C)) + bd.Pos(0, 0, -96) * bd.Rot(180, 0, 0) * pyramid_adapter_body()
    parts = [label(thigh, "soft_tissue"), label(bone, "femur"), label(stem, "porous_stem"), label(adaptor, "adaptor"),
             label(failsafe, "fail_safe"), label(knee, "knee_connector")]
    return bd.Compound(children=parts, label="osseointegration")


@model
def polycentric_knee():
    """Card 4: four-bar knee on a pylon, as prosthesis.four_bar_knee."""
    shank, thigh, ant, post, post2 = knee_parts()
    pylon = bd.Pos(0, 0, -230) * tube(200)
    clamp = bd.Pos(0, 0, -54) * bd.Rot(180, 0, 0) * receiver_body()
    return bd.Compound(children=[label(shank, "shank"), label(thigh, "thigh"), label(ant + post + post2, "links"),
                                 label(pylon + clamp, "pylon")], label="polycentric_knee")


@model
def microprocessor_knee():
    """Card 5: single-axis knee with a rotary-hydraulic cylinder, valve motor, battery and sensors."""
    head = bd.Pos(0, 0, 0) * bd.Rot(90, 0, 0) * bd.Cylinder(26, 56)
    pyr = bd.Pos(0, 0, 24) * pyramid_adapter_body()
    plates = [bd.Pos(0, y, -150) * bd.fillet(bd.Box(46, 6, 150, align=C).edges().filter_by(bd.Axis.Y), 10) for y in (-25, 25)]
    axle = bd.Rot(90, 0, 0) * bd.Cylinder(8, 70)
    cyl = rod((-22, 0, -200), (-30, 0, -60), 14)
    piston_rod = rod((-30, 0, -60), (-34, 0, -10), 4)
    crank = rod((-34, 0, -10), (0, 0, 0), 5)
    valve = bd.Pos(-30, 0, -215) * bd.fillet(bd.Box(34, 40, 26, align=C).edges(), 4)
    motor = bd.Pos(-30, 0, -189) * bd.Rot(90, 0, 0) * bd.Cylinder(7, 50)
    battery = bd.Pos(14, 0, -140) * bd.fillet(bd.Box(20, 36, 80, align=C).edges(), 4)
    pcb = bd.Pos(14, 0, -54) * bd.Box(4, 36, 40, align=C)
    clamp = bd.Pos(0, 0, -150) * bd.Rot(180, 0, 0) * receiver_body()
    pylon = bd.Pos(0, 0, -330) * tube(156)
    parts = [label(head + pyr, "knee_head"), label(bd.Compound(plates) + axle, "frame"), label(cyl + piston_rod + crank, "hydraulic_cylinder"),
             label(valve + motor, "valve_motor"), label(battery + pcb, "electronics"), label(clamp + pylon, "pylon")]
    return bd.Compound(children=parts, label="microprocessor_knee")


@model
def tunable_foot():
    """Card 6: carbon keel with a second leaf and a sliding solenoid lock that sets the effective lever."""
    foot = esr_foot_body()
    leaf = bd.trace(bd.Spline((24, 32), (60, 24), (120, 18), (160, 14)), line_width=6)
    leaf = bd.Pos(0, FOOT_W / 2 - 6, 0) * bd.Rot(90, 0, 0) * bd.extrude(leaf, amount=FOOT_W - 12)
    slider = bd.Pos(80, 0, 15) * bd.fillet(bd.Box(22, 50, 14, align=(bd.Align.CENTER,) * 3).edges(), 2)
    rail = rod((40, 0, 26), (140, 0, 20), 2.5)
    solenoid = bd.Pos(28, 0, 40) * bd.Rot(0, 90, 0) * bd.Cylinder(9, 30)
    pyr = bd.Pos(0, 0, 113) * pyramid_adapter_body()
    return bd.Compound(children=[label(foot, "keel"), label(leaf, "second_leaf"), label(slider + rail, "lock_slider"),
                                 label(solenoid, "solenoid"), label(pyr, "pyramid")], label="tunable_foot")


@model
def powered_ankle():
    """Card 7: motor and ball screw in series with a carbon leaf spring, driving a foot about the ankle."""
    sole = bd.Pos(40, 0, 0) * bd.fillet(bd.Box(230, 70, 14, align=C).edges().filter_by(bd.Axis.Z), 20)
    ankle_blk = bd.Pos(0, 0, 14) * bd.Box(50, 60, 30, align=C)
    pivot = bd.Pos(0, 0, 50) * bd.Rot(90, 0, 0) * bd.Cylinder(10, 76)
    shank = bd.Pos(0, 0, 50) * bd.Box(40, 50, 150, align=C)
    pylon = bd.Pos(0, 0, 200) * tube(120)
    motor = bd.Pos(-45, 0, 150) * bd.Cylinder(22, 70, align=C)
    screw = rod((-45, 0, 150), (-45, 0, 85), 4)
    nut = bd.Pos(-45, 0, 92) * bd.Box(20, 30, 12, align=C)
    spring = bd.trace(bd.Spline((-45, 92), (-62, 60), (-70, 30), (-55, 12)), line_width=6)
    spring = bd.Pos(0, 20, 0) * bd.Rot(90, 0, 0) * bd.extrude(spring, amount=40)
    heel = bd.Pos(-55, 0, 14) * bd.Box(20, 40, 8, align=C)
    return bd.Compound(children=[label(sole + ankle_blk, "foot"), label(pivot, "ankle_axis"), label(shank + pylon, "shank"),
                                 label(motor, "motor"), label(screw + nut, "ball_screw"), label(spring + heel, "series_spring")],
                       label="powered_ankle")


@model
def impedance_control():
    """Card 8: a knee drawn as its control law: a spring (k, theta_eq) and a damper (b) across the joint."""
    thigh = bd.Pos(0, 0, 40) * tube(220, "thigh")
    shank = rod((0, 0, -40), (35, 0, -260), 15)
    hinge = bd.Rot(90, 0, 0) * bd.Cylinder(26, 50)
    brackets = rod((-30, 0, 160), (0, 0, 150), 5) + rod((10, 0, -150), (-25, 0, -150), 5)
    helix = bd.Helix(pitch=18, height=200, radius=12)
    coil = bd.Pos(-40, 0, -140) * bd.sweep(helix.location_at(0) * bd.Circle(2.5), path=helix)
    caps = bd.Pos(-40, 0, -150) * bd.Cylinder(16, 10, align=C) + bd.Pos(-40, 0, 60) * bd.Cylinder(16, 10, align=C)
    damper = rod((45, 0, 150), (45, 0, 10), 13) + rod((45, 0, 10), (50, 0, -110), 4) + rod((10, 0, 150), (45, 0, 150), 5) + rod((50, 0, -110), (25, 0, -110), 5)
    return bd.Compound(children=[label(thigh, "thigh"), label(shank, "shank"), label(hinge, "joint"),
                                 label(brackets, "brackets"), label(coil + caps, "spring"), label(damper, "damper")],
                       label="impedance_control")


@model
def neural_interface():
    """Card 9: paired agonist-antagonist muscles over a pulley, electrodes, wires routed out through the femur."""
    thigh, bone = femur_and_thigh()
    stem, adaptor, failsafe = implant()

    def muscle(x0, z0, z1):
        return bd.loft([bd.Plane.XY.offset(z0) * bd.Pos(x0, 30) * bd.Circle(3),
                        bd.Plane.XY.offset((z0 + z1) / 2) * bd.Pos(x0, 30) * bd.Circle(11),
                        bd.Plane.XY.offset(z1) * bd.Pos(x0, 30) * bd.Circle(3)])
    m1, m2 = muscle(-30, 120, 220), muscle(30, 120, 220)
    pulley = bd.Pos(0, 30, 240) * bd.Rot(90, 0, 0) * bd.Cylinder(6, 10)
    tendon = chain([(-30, 30, 220), (-6, 30, 244), (6, 30, 244), (30, 30, 220)], 1.5)
    cuffs = [bd.Pos(x, 30, 170) * (bd.Cylinder(13, 6) - bd.Cylinder(11, 6)) for x in (-30, 30)]
    wires = chain([(-30, 30, 170), (-14, 14, 150), (0, 4, 130), (0, 4, 30), (0, 4, -60)], 0.9) + \
        chain([(30, 30, 170), (14, 14, 150), (2, 4, 132)], 0.9)
    parts = [label(thigh, "soft_tissue"), label(bone, "femur"), label(stem + adaptor + failsafe, "implant"),
             label(m1 + m2 + tendon + pulley, "paired_muscles"), label(bd.Compound(cuffs), "electrodes"), label(wires, "wires")]
    return bd.Compound(children=parts, label="neural_interface")


LIMB = [(0, 20, 18), (30, 30, 27), (100, 42, 37), (190, 50, 44), (250, 56, 52), (300, 62, 58)]


@model
def scan_rectify():
    """Card 10: residual limb inside a ring scanner, with scan contours and a patellar-tendon carve marked."""
    limb = solid(LIMB) - bd.Pos(52, 0, 205) * bd.Box(16, 30, 18, align=(bd.Align.CENTER,) * 3)   # the PT carve
    ring = bd.Pos(0, 0, 150) * bd.Torus(150, 6)
    cams = [bd.Rot(0, 0, k * 60) * bd.Pos(150, 0, 150) * bd.fillet(bd.Box(26, 34, 22, align=(bd.Align.CENTER,) * 3).edges(), 3) for k in range(6)]
    lenses = [bd.Rot(0, 0, k * 60) * bd.Pos(136, 0, 150) * bd.Rot(0, -90, 0) * bd.Cylinder(6, 6) for k in range(6)]
    contours = [bd.Pos(0, 0, z) * (bd.Cylinder(max(a, b) + 2, 1.2, align=C) - bd.Cylinder(max(a, b) + 0.5, 1.2, align=C))
                for z, a, b in [(60, 36, 32), (120, 45, 40), (160, 47, 42), (230, 54, 49)]]
    stand = bd.Pos(0, 0, -60) * bd.Cylinder(160, 10, align=C) + rod((150, 0, -50), (150, 0, 140), 6) + rod((-150, 0, -50), (-150, 0, 140), 6)
    return bd.Compound(children=[label(limb, "residual_limb"), label(ring + bd.Compound(cams) + bd.Compound(lenses), "scanner"),
                                 label(bd.Compound(contours), "scan_contours"), label(stand, "stand")], label="scan_rectify")


@model
def fe_layers():
    """Card 11: half-section of a transtibial limb in its socket: bone, soft tissue, liner, socket."""
    tibia = bd.Pos(8, 0, 40) * bd.Cone(10, 16, 260, align=C)
    tissue = solid(LIMB)
    liner = shell([(z, a + 4, b + 4) for z, a, b in LIMB][:-1] + [(300, 66, 62)], 4)
    sock = shell([(z - 6, a + 9, b + 9) for z, a, b in LIMB][:-1] + [(280, 71, 67)], 5)
    pyr = bd.Pos(0, 0, -20) * bd.Rot(180, 0, 0) * pyramid_adapter_body()
    parts = [label(half(tibia), "tibia"), label(half(tissue - tibia), "soft_tissue"), label(half(liner), "liner"),
             label(half(sock), "socket"), label(pyr, "pyramid")]
    return bd.Compound(children=parts, label="fe_layers")


@model
def printed_socket_test():
    """Card 12: a ribbed printed socket on an ISO 10328-style rig: offset load line, load cell, crosshead."""
    sock = socket_body(220, TT)
    ribs = [bd.Pos(0, 0, z) * (bd.Cylinder(max(a, b) + 2.5, 4, align=C) - bd.Cylinder(max(a, b) - 1, 4, align=C))
            for z, a, b in [(60, 35, 31), (110, 45, 39), (160, 50, 43)]]
    spine = [bd.Rot(0, 0, k * 90) * bd.Pos(0, 0, 30) * rod((30, 0, 0), (55, 0, 180), 2.5) for k in range(4)]
    adapter = bd.Pos(0, 0, -10) * bd.Rot(180, 0, 0) * pyramid_adapter_body()
    pylon = bd.Pos(0, 0, -150) * tube(110)
    base = bd.Pos(0, 0, -190) * bd.Box(360, 160, 20, align=C)
    clamp = bd.Pos(0, 0, -170) * bd.Box(70, 70, 30, align=C)
    cols = [rod((x, 0, -170), (x, 0, 380), 12) for x in (-150, 150)]
    head = bd.Pos(0, 0, 380) * bd.Box(360, 120, 40, align=C)
    cell = bd.Pos(0, 0, 330) * bd.Cylinder(28, 50, align=C)
    arm = bd.Pos(0, 0, 240) * bd.Box(160, 40, 16, align=C) + rod((0, 0, 256), (0, 0, 330), 8)
    load_pins = [bd.Pos(x, 0, 248) * bd.Rot(90, 0, 0) * bd.Cylinder(7, 50) for x in (-60, 60)]
    parts = [label(sock + ribs + spine, "printed_socket"), label(adapter + pylon, "pylon"), label(base + clamp + bd.Compound(cols) + head, "rig"),
             label(cell, "load_cell"), label(arm + bd.Compound(load_pins), "load_arm")]
    return bd.Compound(children=parts, label="printed_socket_test")


if __name__ == "__main__":
    for f in (adjustable_socket, suspension, osseointegration, polycentric_knee, microprocessor_knee, tunable_foot,
              powered_ankle, impedance_control, neural_interface, scan_rectify, fe_layers, printed_socket_test):
        f()
