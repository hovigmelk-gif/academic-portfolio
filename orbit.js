// Orbit gallery: cards on a slowly turning ring, viewed four ways (flat circle, tilted floor,
// angled ring, gallery wall). Vanilla port of the idea behind Hyperiux's orbit-flip-slider.
// Mode changes blend the two layouts over 0.9 s; the ring stops on hover, offscreen and under reduced motion.
const stage = document.querySelector(".orbit");
if (stage) {
  const cards = [...stage.querySelectorAll(".orbit-card")];
  const buttons = [...document.querySelectorAll(".orbit-modes button[data-mode]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rad = (d) => (d * Math.PI) / 180;
  const MODES = {
    flat: { radiusX: 1.7, radiusY: 1.25, scale: 1 },
    tilt: { x: 70, y: 0, z: 0, radiusX: 1.9, radiusY: 1.5, scale: 1.1, moveY: 0.05 },
    ring: { x: 31, y: 56, z: -25, radiusX: 1.5, radiusY: 1.1, scale: 1, moveY: 0 },
    gallery: { x: 0, y: 0, z: 0, radiusX: 1.3, radiusY: 1.5, scale: 1.2, moveY: 0 },
  };

  function layout(mode, W, H, cw, ch, rot) {
    const n = cards.length, cx = W / 2, cy = H / 2, t = MODES[mode];
    const base = Math.max(((n * (Math.max(cw, ch))) / (2 * Math.PI)) * 0.62, Math.max(cw, ch) * 0.9);
    if (mode === "flat") {
      return cards.map((_, i) => {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2 + rad(rot);
        return { x: cx + base * t.radiusX * Math.cos(a) * t.scale, y: cy + base * t.radiusY * Math.sin(a) * t.scale, w: cw * t.scale, h: ch * t.scale, z: i + 1 };
      });
    }
    const g = mode === "gallery";
    const R = base * (g ? 1.55 : 1.12), cam = R * (g ? 1.55 : 1.75), tilt = rad(t.x);
    const cos = Math.cos(rad(t.z)), sin = Math.sin(rad(t.z));
    return cards.map((_, i) => {
      const th = rad(-90 + t.y + rot + (i / n) * 360);
      const px = R * Math.sin(th), pz0 = -R * Math.cos(th);
      const py = -pz0 * Math.sin(tilt), pz = pz0 * Math.cos(tilt);
      const s = Math.max(cam / (cam + pz), 0.05);
      const ps = 1 + (s - 1) * (g ? 0.28 : 0.45), ss = 1 + (s - 1) * (g ? 0.16 : 0.42);
      const dx = px * ps * t.radiusX * t.scale, dy = py * ps * t.radiusY * t.scale;
      return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos + t.moveY * H, w: cw * ss * t.scale, h: ch * ss * t.scale, z: Math.round(s * 1000) + 1 };
    });
  }

  let mode = "flat", from = null, t0 = 0, rot = 0, last = performance.now(), hover = 0, visible = false, raf = 0;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

  function draw() {
    const { width: W, height: H } = stage.getBoundingClientRect();
    const small = W < 768, cw = small ? 64 : 92, ch = small ? 98 : 140;
    const shrink = (m) => (small ? m.map((b) => ({ ...b, x: W / 2 + (b.x - W / 2) * 0.55, y: H / 2 + (b.y - H / 2) * 0.8 })) : m);
    let boxes = shrink(layout(mode, W, H, cw, ch, rot));
    const k = from ? Math.min((performance.now() - t0) / 900, 1) : 1;
    if (from && k < 1) {
      const a = shrink(layout(from, W, H, cw, ch, rot)), e = ease(k);
      boxes = boxes.map((b, i) => ({ x: a[i].x + (b.x - a[i].x) * e, y: a[i].y + (b.y - a[i].y) * e, w: a[i].w + (b.w - a[i].w) * e, h: a[i].h + (b.h - a[i].h) * e, z: e < 0.5 ? a[i].z : b.z }));
    } else from = null;
    cards.forEach((c, i) => {
      const b = boxes[i];
      c.style.cssText = `width:${b.w}px;height:${b.h}px;z-index:${b.z};transform:translate(${b.x - b.w / 2}px,${b.y - b.h / 2}px)`;
    });
  }

  function tick(now) {
    const dt = (now - last) / 1000;
    last = now;
    if (!hover && !still) rot += 4 * dt;
    draw();
    raf = visible && (!still || from) ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  buttons.forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.mode === mode) return;
    from = mode; mode = b.dataset.mode; t0 = performance.now();
    buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    run();
  }));
  cards.forEach((c) => {
    c.addEventListener("pointerenter", () => hover++);
    c.addEventListener("pointerleave", () => (hover = Math.max(0, hover - 1)));
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(stage);
  addEventListener("resize", draw);
  draw();
}
