"""Mesher-friendly copies of parts for FEA (cad step solve): the ESR keel's spline outline sampled into a
polygon, so every face is planar (netgen could not mesh the swept spline faces). The keel is cut where the
ankle mount clamps it (z = 95) and that face is held: a cantilever, as foot keels are usually analysed. A
glued-on mount block only adds a sharp re-entrant edge whose stress grows with every mesh refinement.
Studies and results: fea/ (see fea/README.md).
"""
import build123d as bd
from cad import model

from prosthesis import FOOT_W, keel_profile


def faceted(face, n=240):
    wire = face.outer_wire()
    return bd.Face(bd.Wire.make_polygon([wire.position_at(i / n) for i in range(n)], close=True))


@model
def esr_foot_fea():
    profile = keel_profile()
    face = profile if isinstance(profile, bd.Face) else profile.faces()[0]
    keel = bd.Pos(0, FOOT_W / 2, 0) * bd.Rot(90, 0, 0) * bd.extrude(faceted(face), amount=FOOT_W)
    assert abs(faceted(face).area - face.area) / face.area < 0.01, "faceted keel drifted from the design"
    body = keel & bd.Box(400, 100, 95, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))   # below the clamp
    body.label = "esr_keel"
    return body


if __name__ == "__main__":
    esr_foot_fea()
