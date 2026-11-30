"""MuJoCo model of the transfemoral leg (transfemoral.py) for the swing-phase study in swing.py.

The pelvis is fixed in the world and a stiff position servo drives the hip along a gait curve; the knee is
passive: a damper and an extension-assist spring on the anterior link's top pivot, with a hard stop at full
extension. Swing only, so nothing collides. Damper and spring values come from swing.py's sweep.
Run: cad run transfemoral_mujoco.py  ->  sim/transfemoral.xml, sim/scene.xml
"""
import mujoco
from cad.mujoco import collisions, parts, save, spec

from transfemoral import transfemoral

KNEE_DAMPING = 0.9      # N*m*s/rad on the anterior link's top pivot (swing.py)
KNEE_SPRING = 3.75      # N*m/rad, pulls the link back to full extension (swing.py)
LINK_STOP = (0.0, 1.47)  # rad: anterior-link rotation from full extension (0) to about 85 deg of flexion (swing.py prints it)


def transfemoral_mujoco() -> mujoco.MjSpec:
    s = spec(transfemoral())
    for part in parts(s):
        for geom in collisions(s, part):
            s.delete(geom)
    for exclude in list(s.excludes):
        s.delete(exclude)
    for eq in s.equalities:
        eq.solref = [0.004, 1]   # hold the four-bar loop tight
    knee = s.joint("knee_ant_top")
    knee.damping = [KNEE_DAMPING, 0, 0]
    knee.stiffness = [KNEE_SPRING, 0, 0]
    knee.range = list(LINK_STOP)
    knee.limited = mujoco.mjtLimited.mjLIMITED_TRUE
    knee.solref_limit = [0.004, 1]   # a firm extension stop
    hip = s.add_actuator(name="hip", target="hip", trntype=mujoco.mjtTrn.mjTRN_JOINT)
    hip.set_to_position(kp=4000, dampratio=1, inheritrange=True)
    return s


if __name__ == "__main__":
    save(transfemoral_mujoco(), "sim/transfemoral.xml")
