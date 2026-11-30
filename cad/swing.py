"""Swing phase of the transfemoral leg in MuJoCo (sim/scene.xml from transfemoral_mujoco.py).

From toe-off (60% of a 1.2 s stride) to heel strike, a stiff servo moves the hip along the same hip curve as
sim.js; the knee is free: gravity, the shank's inertia, the swing damper and the extension spring decide how
it bends and straightens. Starts from the knee angle and speed the gait curve has at toe-off.
Sweeps damper x spring, keeps the pair whose knee curve best matches the target swing, prints it as JSON.
Simplifications: the pelvis does not translate or accelerate, and there is no ground contact (swing only).
Run: cad run swing.py
"""
import json
import math

import mujoco
import numpy as np

STRIDE = 1.2
HIP = [22, 20, 14, 7, 0, -8, -5, 8, 20, 24, 22]
KNEE = [2, 4, 3, 1, 0, 6, 32, 58, 48, 18, 2]
GA, GP, TA, TP = np.array([22.0, 0]), np.array([-20.0, 0]), np.array([8.0, 52]), np.array([-10.0, 45])


def curve(k, p):  # periodic Catmull-Rom, as sim.js
    x = (p % 1) * 10
    i, t = int(math.floor(x)), x - math.floor(x)
    a, b, c, d = (k[(j % 10)] for j in (i - 1, i, i + 1, i + 2))
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


def rate(k, p, h=1e-4):  # degrees per second
    return (curve(k, p + h) - curve(k, p - h)) / (2 * h) / STRIDE


ang = lambda v: math.atan2(v[1], v[0])
rot = lambda v, a: np.array([math.cos(a) * v[0] - math.sin(a) * v[1], math.sin(a) * v[0] + math.cos(a) * v[1]])
wrap = lambda a: math.atan2(math.sin(a), math.cos(a))
LP, LA, C, A0 = np.linalg.norm(TP - GP), np.linalg.norm(TA - GA), np.linalg.norm(TA - TP), ang(TP - GP)


def pose(alpha):  # sim.js pose(): posterior link angle -> thigh pivots A, P in the shank frame, flexion
    P = GP + LP * np.array([math.cos(alpha), math.sin(alpha)])
    d = np.linalg.norm(P - GA)
    a = (C * C - LA * LA + d * d) / (2 * d)
    h = math.sqrt(max(0.0, C * C - a * a))
    u = (GA - P) / d
    A = max((P + a * u + s * h * np.array([-u[1], u[0]]) for s in (1, -1)), key=lambda q: q[1])
    return wrap(ang(A - P) - ang(TA - TP)), A, P


def joints(flex):  # flexion (rad) -> knee_ant_top, knee_ant_bottom, knee_post_top (rad, about +Y)
    lo, hi = 0.0, 0.6
    for _ in range(60):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if pose(A0 - m)[0] < flex else (lo, m)
    f, A, _ = pose(A0 - lo)
    to_thigh = lambda q: rot(q - A, -f) + TA
    ant = -wrap(ang(to_thigh(GA) - TA) - ang(GA - TA))
    post = -wrap(ang(to_thigh(GP) - TP) - ang(GP - TP))
    return {"knee_ant_top": ant, "knee_ant_bottom": f - ant, "knee_post_top": post}


REST = {}


def turn(m, d, body):  # the body's rotation from its rest pose, about world +Y (motion is planar)
    if body not in REST:
        d0 = mujoco.MjData(m)
        mujoco.mj_forward(m, d0)
        REST[body] = d0.body(body).xmat.reshape(3, 3).copy()
    r = d.body(body).xmat.reshape(3, 3) @ REST[body].T
    return math.atan2(r[0, 2], r[0, 0])


def knee_flex(m, d):  # shank rotation about +Y relative to the thigh
    return wrap(turn(m, d, "shank") - turn(m, d, "thigh"))


def run(m, damping, spring, record=False):
    d = mujoco.MjData(m)
    j = m.joint("knee_ant_top")
    m.dof_damping[j.dofadr[0]] = damping
    m.jnt_stiffness[j.id] = spring
    p0 = 0.6
    flex0, dflex = math.radians(curve(KNEE, p0)), math.radians(rate(KNEE, p0))
    q0, q1 = joints(flex0), joints(flex0 + 1e-4)
    d.qpos[m.joint("hip").qposadr[0]] = math.radians(curve(HIP, p0))
    d.qvel[m.joint("hip").dofadr[0]] = math.radians(rate(HIP, p0))
    for name in q0:
        d.qpos[m.joint(name).qposadr[0]] = q0[name]
        d.qvel[m.joint(name).dofadr[0]] = (q1[name] - q0[name]) / 1e-4 * dflex
    mujoco.mj_forward(m, d)
    out, t_end, k = [], (1 - p0) * STRIDE, 0
    while True:
        t = d.time
        p = p0 + t / STRIDE
        if t >= k * STRIDE / 100 - 1e-9:
            out.append(math.degrees(knee_flex(m, d)))
            k += 1
            if t >= t_end - 1e-9:
                break
        d.ctrl[0] = math.radians(curve(HIP, p))
        mujoco.mj_step(m, d)
    return out


def main():
    m = mujoco.MjModel.from_xml_path("sim/scene.xml")
    m.opt.timestep = 0.0005

    # Check the initial pose closes the loop: the equality rows' violation should be ~0.
    d = mujoco.MjData(m)
    for name, v in joints(math.radians(60)).items():
        d.qpos[m.joint(name).qposadr[0]] = v
    mujoco.mj_forward(m, d)
    eq = [abs(d.efc_pos[i]) for i in range(d.nefc) if d.efc_type[i] == mujoco.mjtConstraint.mjCNSTR_EQUALITY]
    assert max(eq) < 1e-4, f"loop not closed at 60 deg: {max(eq):.2e} m"
    assert abs(math.degrees(knee_flex(m, d)) - 60) < 0.1, "flexion sign or measurement is wrong"
    ext = joints(math.radians(85))["knee_ant_top"]
    print(f"loop closed (max {max(eq):.1e} m); anterior link at 85 deg flexion: {ext:.3f} rad")

    target = [curve(KNEE, 0.6 + i / 100) for i in range(41)]
    best = None
    for damping in np.arange(0.0, 3.01, 0.1):
        for spring in np.arange(0.0, 8.01, 0.25):
            sim = run(m, damping, spring)
            rms = math.sqrt(sum((a - b) ** 2 for a, b in zip(sim, target)) / len(target))
            if best is None or rms < best[0]:
                best = (rms, round(float(damping), 2), round(float(spring), 2), sim)
    free = run(m, 0.0, 0.0)
    rms, damping, spring, sim = best
    result = {"damping": damping, "spring": spring, "rms_deg": round(rms, 2),
                      "peak_deg": round(max(sim), 1), "peak_pct": 60 + sim.index(max(sim)),
                      "free_peak_deg": round(max(free), 1), "free_peak_pct": 60 + free.index(max(free)),
                      "knee": [round(v, 1) for v in sim], "free": [round(v, 1) for v in free]}
    with open("sim/swing.json", "w") as f:
        json.dump(result, f)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
