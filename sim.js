// Gait simulation: a transfemoral prosthesis (four-bar knee, pylon, energy-storing foot) walking on a treadmill,
// drawn in the sagittal plane. Kinematic, not physics: hip, knee and foot angles follow illustrative curves shaped
// after normative gait data; the four-bar is solved exactly each frame, so the knee's instantaneous centre of
// rotation (ICR) is real for this geometry. Pivots match cad/prosthesis.py (KNEE_*), units mm.
const root = document.getElementById("gait");
if (root) {
  const svg = root.querySelector(".gait-svg");
  const chart = root.querySelector(".gait-chart");
  const play = root.querySelector(".gait-play");
  const slider = root.querySelector(".gait-range");
  const read = root.querySelector(".gait-read");
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };

  // Gait curves, every 10% of the cycle (0% = heel strike). Degrees.
  const HIP = [22, 20, 14, 7, 0, -8, -5, 8, 20, 24, 22];      // thigh flexion from vertical
  const KNEE = [2, 4, 3, 1, 0, 6, 32, 58, 48, 18, 2];          // prosthetic knee: near-straight stance
  const FOOT = [0, -6, 0, 4, 8, 10, 2, -2, 0, 0, 0];           // keel deflection read as ankle angle
  // MuJoCo swing (cad/swing.py -> cad/sim/swing.json): knee flexion every 1% from toe-off (60%) to heel strike,
  // with the tuned damper and spring, and with a free knee.
  const MJ = [32.0, 33.7, 35.3, 37.2, 39.4, 41.6, 43.8, 45.8, 47.5, 49.0, 50.2, 51.0, 51.5, 51.8, 51.9, 51.8, 51.5, 50.9, 50.0, 48.9, 47.5, 45.8, 43.7, 41.5, 39.0, 36.3, 33.5, 30.6, 27.6, 24.6, 21.5, 18.5, 15.6, 12.6, 9.7, 6.9, 4.3, 1.8, -0.5, -2.1, -2.5];
  const MJ_FREE = [32.0, 33.8, 35.6, 37.9, 40.6, 43.5, 46.4, 49.3, 52.1, 54.8, 57.3, 59.5, 61.5, 63.4, 65.2, 66.8, 68.3, 69.6, 70.6, 71.4, 71.9, 72.1, 72.1, 71.7, 71.2, 70.3, 69.3, 68.0, 66.5, 64.9, 63.0, 61.0, 58.9, 56.5, 53.9, 51.1, 48.1, 45.1, 42.0, 38.8, 35.6];
  const curve = (k, p) => { // periodic Catmull-Rom
    const x = (((p % 1) + 1) % 1) * 10, i = Math.floor(x), t = x - i, v = (j) => k[((j % 10) + 10) % 10];
    const [a, b, c, d] = [v(i - 1), v(i), v(i + 1), v(i + 2)];
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  };

  // Four-bar knee (shank frame): ground pivots G, thigh pivots T at full extension. The posterior link drives
  // the solve; flexion (thigh tipping back on the shank) rises monotonically as it rotates clockwise.
  const Ga = [22, 0], Gp = [-20, 0], Ta = [8, 52], Tp = [-10, 45];
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const Lp = dist(Gp, Tp), La = dist(Ga, Ta), C = dist(Ta, Tp), a0 = Math.atan2(Tp[1] - Gp[1], Tp[0] - Gp[0]);
  function pose(alpha) { // posterior link angle -> thigh pose: P = posterior tip, A = anterior tip
    const P = [Gp[0] + Lp * Math.cos(alpha), Gp[1] + Lp * Math.sin(alpha)], d = dist(P, Ga);
    if (d > C + La || d < Math.abs(C - La)) return null;
    const a = (C * C - La * La + d * d) / (2 * d), h = Math.sqrt(Math.max(0, C * C - a * a));
    const u = [(Ga[0] - P[0]) / d, (Ga[1] - P[1]) / d];
    const A = [1, -1].map((s) => [P[0] + a * u[0] - s * h * u[1], P[1] + a * u[1] + s * h * u[0]]).sort((m, n) => n[1] - m[1])[0];
    const r = Math.atan2(A[1] - P[1], A[0] - P[0]) - Math.atan2(Ta[1] - Tp[1], Ta[0] - Tp[0]);
    return { flex: Math.atan2(Math.sin(r), Math.cos(r)), A, P };
  }
  function knee(flexDeg) { // bisection on the posterior link angle
    let lo = 0, hi = 0.55, target = (flexDeg * Math.PI) / 180;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, q = pose(a0 - m); if (!q || q.flex > target) hi = m; else lo = m; }
    return pose(a0 - lo);
  }
  const STANCE = 0.6;
  let src = "curve";
  const swingAt = (arr, p) => { const x = (p - STANCE) * 100, i = Math.min(39, Math.floor(x)), t = x - i; return arr[i] + (arr[i + 1] - arr[i]) * t; };
  const kneeAt = (p) => Math.max(0, src === "mujoco" && p >= STANCE ? swingAt(MJ, p) : curve(KNEE, p));
  const icrOf = (A, P) => {
    const [x1, z1] = Ga, [x2, z2] = A, [x3, z3] = Gp, [x4, z4] = P;
    const den = (x1 - x2) * (z3 - z4) - (z1 - z2) * (x3 - x4), t = ((x1 - x3) * (z3 - z4) - (z1 - z3) * (x3 - x4)) / den;
    return [x1 + t * (x2 - x1), z1 + t * (z2 - z1)];
  };

  // Geometry (mm). Thigh frame: knee reference at origin, hip 430 above. Shank frame: ankle 400 below.
  const HIP_T = [0, 430], ANKLE = [0, -400];
  const SOCKET = [[-62, 470], [-48, 260], [-34, 120], [-22, 70], [26, 70], [38, 120], [50, 260], [58, 455]];
  const KEEL = [[0, 95], [2, 60], [18, 30], [60, 13], [120, 8], [178, 5]], HEEL = [[22, 26], [-10, 14], [-52, 6]];
  const footPt = ([x, z]) => [x, z - 113 + ANKLE[1]]; // CAD foot: mount top at z=113 sits on the ankle
  const rot = (p, a, o = [0, 0]) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + c * x - s * y, o[1] + s * x + c * y]; };

  function frame(p) {
    const phi = (curve(HIP, p) * Math.PI) / 180, k = knee(kneeAt(p)), foot = (curve(FOOT, p) * Math.PI) / 180;
    const thighToWorld = (q) => rot([q[0] - HIP_T[0], q[1] - HIP_T[1]], phi);           // hip at origin
    const shankToThigh = (q) => { const r = rot([q[0] - k.A[0], q[1] - k.A[1]], -k.flex); return [r[0] + Ta[0], r[1] + Ta[1]]; };
    const shankToWorld = (q) => thighToWorld(shankToThigh(q));
    const footToWorld = (q) => shankToWorld(rot(footPt(q), foot, ANKLE));
    return { k, thighToWorld, shankToWorld, footToWorld, phi };
  }
  const lowest = (f) => Math.min(...[...KEEL, ...HEEL].map((q) => f.footToWorld(q)[1] - 4.5));

  // Hip height: the foot carries the body in stance; in swing the hip eases back to its heel-strike height.
  const SAMPLES = 200, hipY = new Float32Array(SAMPLES + 1);
  const sampleHip = () => { for (let i = 0; i <= SAMPLES; i++) hipY[i] = -lowest(frame(i / SAMPLES)); };
  sampleHip();
  const hipAt = (p) => {
    const i = Math.round(p * SAMPLES);
    if (p <= STANCE) return hipY[i];
    const s0 = hipY[Math.round(STANCE * SAMPLES)], s1 = hipY[SAMPLES], t = (p - STANCE) / (1 - STANCE);
    return Math.max(s0 + (s1 - s0) * (t * t * (3 - 2 * t)), hipY[i]); // never lower than foot-on-ground
  };

  // Treadmill speed: how fast the stance foot's lowest point slides back, averaged over mid-stance.
  const contactX = (p) => { const f = frame(p); const pts = [...KEEL, ...HEEL].map((q) => f.footToWorld(q)); return pts.reduce((m, q) => (q[1] < m[1] ? q : m))[0]; };
  const belt = (contactX(0.1) - contactX(0.45)) / 0.35; // mm per cycle-fraction

  // Scene (viewBox in mm, y flipped so +y is up).
  svg.setAttribute("viewBox", "-650 -60 1300 1080");
  const world = el("g", { transform: "scale(1,-1) translate(0,-960)" }, svg);
  const ground = el("g", {}, world);
  el("line", { x1: -650, y1: 0, x2: 650, y2: 0, class: "g-ground" }, ground);
  const ticks = el("g", {}, ground);
  for (let x = -700; x <= 700; x += 100) el("line", { x1: x, y1: 0, x2: x - 40, y2: -40, class: "g-hatch" }, ticks);
  const socket = el("path", { class: "g-socket" }, world);
  const chassisT = el("path", { class: "g-metal" }, world);
  const chassisS = el("path", { class: "g-metal" }, world);
  const pylon = el("line", { class: "g-pylon" }, world);
  const linkA = el("line", { class: "g-link" }, world), linkP = el("line", { class: "g-link" }, world);
  const icrA = el("line", { class: "g-icr-line" }, world), icrP = el("line", { class: "g-icr-line" }, world);
  const keel = el("polyline", { class: "g-keel" }, world), heel = el("polyline", { class: "g-keel" }, world);
  const icrDot = el("circle", { r: 9, class: "g-icr" }, world);
  const hipDot = el("circle", { r: 12, class: "g-hip" }, world);
  const pivots = [0, 1, 2, 3].map(() => el("circle", { r: 5, class: "g-pivot" }, world));
  const icrLabel = el("text", { class: "g-label" }, svg);

  const pts = (arr) => arr.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ");
  const box = (f, x0, x1, y0, y1) => "M" + pts([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(f)).replace(/ /g, " L") + "Z";

  // Knee-angle chart.
  const CW = 300, CH = 120, kmax = 70;
  chart.setAttribute("viewBox", `0 0 ${CW} ${CH + 22}`);
  el("rect", { x: 0, y: 0, width: CW * STANCE, height: CH, class: "c-stance" }, chart);
  el("text", { x: 6, y: 14, class: "c-text" }, chart).textContent = "STANCE";
  el("text", { x: CW * STANCE + 6, y: 14, class: "c-text" }, chart).textContent = "SWING";
  const line = []; for (let i = 0; i <= 100; i++) line.push([(i / 100) * CW, CH - (Math.max(0, curve(KNEE, i / 100)) / kmax) * CH]);
  el("polyline", { points: pts(line), class: "c-line" }, chart);
  const swingLine = (arr, cls) => el("polyline", { points: pts(arr.map((v, i) => [((60 + i) / 100) * CW, CH - (Math.max(0, v) / kmax) * CH])), class: cls }, chart);
  swingLine(MJ_FREE, "c-line c-free");
  swingLine(MJ, "c-line c-mj");
  for (const [v, y] of [[0, CH], [60, CH - (60 / kmax) * CH]]) el("text", { x: CW - 4, y: y - 3, class: "c-text c-r" }, chart).textContent = v + "°";
  el("text", { x: 0, y: CH + 16, class: "c-text" }, chart).textContent = "KNEE FLEXION OVER ONE GAIT CYCLE";
  const cursor = el("line", { y1: 0, y2: CH, class: "c-cursor" }, chart);
  const dot = el("circle", { r: 4, class: "c-dot" }, chart);

  function draw(p) {
    const f = frame(p), hy = hipAt(p), W = (q) => [q[0], q[1] + hy];
    const T = (q) => W(f.thighToWorld(q)), S = (q) => W(f.shankToWorld(q)), F = (q) => W(f.footToWorld(q));
    ticks.setAttribute("transform", `translate(${(-(p * belt) % 100).toFixed(1)},0)`);
    socket.setAttribute("d", "M" + pts(SOCKET.map(T)).replace(/ /g, " L"));
    chassisT.setAttribute("d", box(T, -16, 18, 40, 62) + " " + box(T, -11, 13, 62, 80));
    chassisS.setAttribute("d", box(S, -32, 32, -30, 4));
    const [p0, p1] = [S([0, -30]), S(ANKLE)];
    pylon.setAttribute("x1", p0[0]); pylon.setAttribute("y1", p0[1]); pylon.setAttribute("x2", p1[0]); pylon.setAttribute("y2", p1[1]);
    const ga = S(Ga), gp = S(Gp), ta = S(f.k.A), tp = S(f.k.P);
    for (const [l, a, b] of [[linkA, ga, ta], [linkP, gp, tp]]) { l.setAttribute("x1", a[0]); l.setAttribute("y1", a[1]); l.setAttribute("x2", b[0]); l.setAttribute("y2", b[1]); }
    [ga, gp, ta, tp].forEach((q, i) => { pivots[i].setAttribute("cx", q[0]); pivots[i].setAttribute("cy", q[1]); });
    const ic = icrOf(f.k.A, f.k.P), icW = S(ic);
    for (const [l, a] of [[icrA, ga], [icrP, gp]]) { l.setAttribute("x1", a[0]); l.setAttribute("y1", a[1]); l.setAttribute("x2", icW[0]); l.setAttribute("y2", icW[1]); }
    icrDot.setAttribute("cx", icW[0]); icrDot.setAttribute("cy", icW[1]);
    icrLabel.setAttribute("x", icW[0] + 22); icrLabel.setAttribute("y", 960 - icW[1] + 6);
    icrLabel.textContent = "ICR";
    keel.setAttribute("points", pts(KEEL.map(F))); heel.setAttribute("points", pts(HEEL.map(F)));
    const h = W(f.thighToWorld(HIP_T)); hipDot.setAttribute("cx", h[0]); hipDot.setAttribute("cy", h[1]);
    const kf = kneeAt(p);
    cursor.setAttribute("x1", p * CW); cursor.setAttribute("x2", p * CW);
    dot.setAttribute("cx", p * CW); dot.setAttribute("cy", CH - (kf / kmax) * CH);
    read.textContent = `${Math.round(p * 100)}% of cycle · ${p < STANCE ? "stance" : src === "mujoco" ? "swing (MuJoCo)" : "swing"} · knee ${kf.toFixed(0)}° · ICR ${ic[1].toFixed(0)} mm above the knee`;
    slider.value = Math.round(p * 1000);
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let p = 0.25, running = !still, visible = false, last = 0, raf = 0;
  const setRun = (on) => { running = on; play.textContent = on ? "Pause" : "Play"; play.setAttribute("aria-pressed", String(on)); loop(); };
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (running) p = (p + dt / 1.2) % 1; // one stride every 1.2 s
    draw(p);
    raf = running && visible ? requestAnimationFrame(tick) : 0;
  }
  function loop() { if (!raf && running && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  root.querySelectorAll("[data-src]").forEach((b, _, all) => b.addEventListener("click", () => {
    src = b.dataset.src;
    all.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    sampleHip(); draw(p);
  }));
  play.addEventListener("click", () => setRun(!running));
  slider.addEventListener("input", () => { p = slider.value / 1000; setRun(false); draw(p); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; loop(); }).observe(svg);
  setRun(running);
  draw(p);
}
