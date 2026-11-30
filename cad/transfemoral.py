"""Articulated transfemoral leg for MuJoCo: hip hinge, four-bar knee, pylon and ESR foot.

Same geometry as sim.js and four_bar_knee (prosthesis.py): mm, +Z up, +X anterior, sole on z=0.
The four-bar is a loop: a tree from the hip (thigh -> anterior link -> shank, thigh -> posterior link),
closed at the posterior link's lower pivot, which the MJCF holds with an equality.
Positive hip = flexion (knee forward); positive about +Y on the knee joints = flexion.
Masses are typical figures, not weighed: residual thigh + socket 6 kg, shank (lower knee, pylon,
adapters, foot) 1.1 kg, shoe 0.35 kg, each link 60 g.
Export: cad run transfemoral_mujoco.py  (writes sim/transfemoral.xml and sim/scene.xml)
"""
import build123d as bd
from cad import model
from cad.build123d import link, mass, mechanism_state, point_mass

from prosthesis import (CARBON, KNEE_SHANK_A, KNEE_SHANK_P, KNEE_THIGH_A, KNEE_THIGH_P,
                        esr_foot_body, knee_parts, receiver_body, socket_body, tube)

ANKLE_Z = 113.0             # foot mount top (esr_foot_body) = ankle
KNEE_Z = ANKLE_Z + 400.0    # shank pivots; sim.js ANKLE = [0, -400]
HIP_Z = KNEE_Z + 430.0      # sim.js HIP_T = [0, 430]
TF_SOCKET = [(0, 24, 22), (40, 38, 34), (160, 58, 52), (330, 74, 64)]   # wider, longer than transtibial


def leg_parts():
    up = bd.Pos(0, 0, KNEE_Z)
    shank_block, thigh_knee, ant, post, post2 = knee_parts()
    (px, pz), (tpx, tpz) = KNEE_SHANK_P, KNEE_THIGH_P
    axle = bd.Pos((px + tpx) / 2, 0, (pz + tpz) / 2) * bd.Rot(90, 0, 0) * bd.Cylinder(4, 34)  # joins the two plates

    pelvis = bd.Pos(0, 0, HIP_Z) * bd.Box(80, 140, 40, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    thigh = up * (thigh_knee + bd.Pos(1, 0, 92) * socket_body(330, TF_SOCKET))
    anterior = up * ant
    posterior = up * (post + post2 + axle)
    shank = (up * shank_block
             + bd.Pos(0, 0, ANKLE_Z + 20) * tube(KNEE_Z - 28 - ANKLE_Z - 20)
             + bd.Pos(0, 0, ANKLE_Z) * receiver_body()
             + esr_foot_body())
    for part, label, color in ((pelvis, "pelvis", "#5a6b80"), (thigh, "thigh", "#c9d7ea"), (anterior, "anterior_link", "#8fd8ff"),
                               (posterior, "posterior_link", "#8fd8ff"), (shank, "shank", CARBON)):
        part.label, part.color = label, color
    return pelvis, thigh, anterior, posterior, shank


def hinge(name, holder, child, at, direction=(0, 1, 0), rng=(-360, 360), connect=True):
    joint = bd.RevoluteJoint(name, holder, axis=bd.Axis(at, direction), angular_range=rng)
    bd.RigidJoint(name, child, joint.location)
    if connect:
        joint.connect_to(child.joints[name], angle=0)


@model
def transfemoral():
    pelvis, thigh, anterior, posterior, shank = leg_parts()
    hinge("hip", pelvis, thigh, (0, 0, HIP_Z), direction=(0, -1, 0), rng=(-30, 45))
    hinge("knee_ant_top", thigh, anterior, (KNEE_THIGH_A[0], 0, KNEE_Z + KNEE_THIGH_A[1]))
    hinge("knee_post_top", thigh, posterior, (KNEE_THIGH_P[0], 0, KNEE_Z + KNEE_THIGH_P[1]))
    hinge("knee_ant_bottom", anterior, shank, (KNEE_SHANK_A[0], 0, KNEE_Z + KNEE_SHANK_A[1]))
    hinge("knee_post_bottom", posterior, shank, (KNEE_SHANK_P[0], 0, KNEE_Z + KNEE_SHANK_P[1]), connect=False)  # closes the loop

    link(pelvis, "base_link")
    mass(pelvis, 1000)
    mass(thigh, 6000)
    mass(anterior, 60)
    mass(posterior, 60)
    point_mass(shank, 350, bd.Pos(60, 0, 30), name="shoe")
    mass(shank, 1450)   # 1.1 kg of parts + the 0.35 kg shoe
    leg = bd.Compound(children=[pelvis, thigh, anterior, posterior, shank], label="transfemoral")
    return mechanism_state(leg, "home")


if __name__ == "__main__":
    transfemoral()
