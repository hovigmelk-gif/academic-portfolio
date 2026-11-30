// Socket designs in 3D: four procedural transtibial sockets on a turntable (Babylon.js).
// The info panel works without WebGL; Babylon loads from jsDelivr only when the section nears the viewport.
const root = document.getElementById("sockets");
if (root) {
  const DESIGNS = [
    { name: "Patellar-tendon-bearing (PTB)", text: "The classic transtibial socket. Load goes through the tissues that tolerate pressure and is kept off the bony ones.",
      feats: ["Patellar bar: the inward ridge at the front loads the patellar tendon", "Relief over the tibial crest and fibular head", "Posterior wall trimmed low so the knee can bend", "High medial and lateral walls for side-to-side stability"] },
    { name: "Total-surface-bearing (TSB)", text: "Spreads load over the whole residual limb instead of a few zones. Usually worn over a silicone or gel liner.",
      feats: ["Translucent shell: the gel liner that cushions the skin", "Distal pin lock holds the liner in the socket", "Even pressure and better proprioception", "Needs a stable limb volume to keep fitting"] },
    { name: "Ventilated lattice socket", text: "Printed straight from a limb scan, with an open lattice cut into the wall.",
      feats: ["Openings cut weight and let heat and sweat escape", "Lattice can be denser where loads are higher", "Same scan-to-print workflow as my lattice and FEA projects", "Trade-off: openings need care at the trim line and liner"] },
    { name: "Adjustable strut frame", text: "Residual limbs change volume through the day. Rigid struts and tightening bands let the user adjust fit without a new socket.",
      feats: ["Four struts carry load to a small distal cup", "Bands tighten or loosen as limb volume changes", "Open frame stays cool", "Common to all four: a pyramid adapter joins socket to pylon and its set screws tune alignment"] },
  ];

  const buttons = [...root.querySelectorAll("[data-socket]")];
  const info = root.querySelector(".s3d-info");
  let pick = () => {};
  function show(i) {
    const d = DESIGNS[i];
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    const ul = document.createElement("ul");
    for (const f of d.feats) ul.append(Object.assign(document.createElement("li"), { textContent: f }));
    info.replaceChildren(Object.assign(document.createElement("h3"), { textContent: d.name }), Object.assign(document.createElement("p"), { textContent: d.text }), ul);
    pick(i);
  }
  buttons.forEach((b) => b.addEventListener("click", () => show(+b.dataset.socket)));
  show(0);

  const canvas = document.getElementById("socket-canvas");
  const note = root.querySelector(".s3d-note");
  const load = () => new Promise((ok, bad) => {
    const s = Object.assign(document.createElement("script"), {
      src: "https://cdn.jsdelivr.net/npm/babylonjs@9.38.0/babylon.js",
      integrity: "sha384-xHl5XALKyBW8iepMoCo98EPm07+t8ScqWHZQKQ4zvKGR0gRkL1NRQFzk70LLwKf+",
      crossOrigin: "anonymous", onload: ok, onerror: bad,
    });
    document.head.append(s);
  });
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    load().then(() => build(window.BABYLON)).catch((err) => { console.error(err); note.textContent = "3D view unavailable. The notes still apply."; });
  }, { rootMargin: "400px" });
  io.observe(root);

  function build(B) {
    const V = B.Vector3, C = B.Color3;
    const engine = new B.Engine(canvas, true, { alpha: true, antialias: true });
    const scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0, 0, 0, 0);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const cam = new B.ArcRotateCamera("cam", -Math.PI / 2, 1.2, 7.2, new V(0, 0.55, 0), scene);
    cam.lowerRadiusLimit = 4; cam.upperRadiusLimit = 11; cam.wheelPrecision = 60;
    cam.lowerBetaLimit = 0.5; cam.upperBetaLimit = 1.5;
    if (matchMedia("(pointer: fine)").matches) cam.attachControl(canvas, true);
    new B.HemisphericLight("sky", new V(0, 1, 0), scene).intensity = 0.75;
    const key = new B.DirectionalLight("key", new V(-0.6, -1, 0.8), scene);
    key.intensity = 0.9;

    const mat = (name, hex, alpha = 1) => {
      const m = new B.StandardMaterial(name, scene);
      m.diffuseColor = C.FromHexString(hex);
      m.specularColor = new C(0.35, 0.4, 0.45);
      m.alpha = alpha;
      m.backFaceCulling = false;
      return m;
    };
    const shell = mat("shell", "#c9d7ea"), carbon = mat("carbon", "#2b3b52"), metal = mat("metal", "#8a9bb0"), liner = mat("liner", "#ffb454", 0.45);
    const cyan = mat("cyan", "#8fd8ff");
    cyan.emissiveColor = C.FromHexString("#2a6f95");

    // Lattice wall: hexagon holes drawn into an alpha texture.
    const hex = new B.DynamicTexture("hex", { width: 512, height: 512 }, scene, true);
    const g = hex.getContext();
    g.fillStyle = "#c9d7ea"; g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = "destination-out";
    for (let row = 0; row < 9; row++) for (let col = 0; col < 7; col++) {
      const cx = col * 76 + (row % 2) * 38 + 19, cy = row * 60 + 20;
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(cx + 26 * Math.cos((k * Math.PI) / 3), cy + 26 * Math.sin((k * Math.PI) / 3));
      g.fill();
    }
    hex.update(); hex.hasAlpha = true;
    const lattice = mat("lattice", "#ffffff");
    lattice.diffuseTexture = hex; lattice.useAlphaFromDiffuseTexture = true;

    // Socket wall as a ribbon: columns around the limb, each rising to its own trim-line height.
    // th = 0 faces the camera (anterior). Cross-section is a slight oval.
    const H = 1.5, N = 64, M = 28;
    const radius = (u) => (0.3 + 0.24 * u) * Math.sqrt(Math.min(1, u / 0.14 + 0.02));
    function wall(name, { top = () => 1, dent = () => 0, scale = 1, from = 0 }) {
      const cols = [], rim = [];
      for (let j = 0; j < N; j++) {
        const th = (j / N) * 2 * Math.PI, t = top(th), col = [];
        for (let i = 0; i <= M; i++) {
          const u = from + (i / M) * (t - from), r = (radius(u) + dent(th, u)) * scale;
          col.push(new V(r * Math.sin(th), u * H, -r * Math.cos(th) * 0.88));
        }
        cols.push(col);
        rim.push(col[M]);
      }
      const m = B.MeshBuilder.CreateRibbon(name, { pathArray: cols, closeArray: true, sideOrientation: B.Mesh.DOUBLESIDE }, scene);
      rim.push(rim[0]);
      return { m, rim };
    }
    const trim = (rim, name) => { const t = B.MeshBuilder.CreateTube(name, { path: rim, radius: 0.018, tessellation: 8 }, scene); t.material = cyan; return t; };
    const bump = (d, w) => d * d < w * w * 9 ? Math.exp(-(d * d) / (w * w)) : 0;
    const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

    function adapter(parent) {
      const plate = B.MeshBuilder.CreateCylinder("plate", { diameter: 0.34, height: 0.05, tessellation: 32 }, scene);
      plate.position.y = -0.04;
      const pyr = B.MeshBuilder.CreateCylinder("pyramid", { diameterTop: 0.11, diameterBottom: 0.2, height: 0.11, tessellation: 4 }, scene);
      pyr.rotation.y = Math.PI / 4; pyr.position.y = -0.12;
      const pylon = B.MeshBuilder.CreateCylinder("pylon", { diameter: 0.1, height: 0.8, tessellation: 24 }, scene);
      pylon.position.y = -0.58;
      for (const p of [plate, pyr]) p.material = metal;
      pylon.material = carbon;
      for (const p of [plate, pyr, pylon]) p.parent = parent;
    }

    const designs = [
      () => { // PTB
        const { m, rim } = wall("ptb", {
          top: (th) => 1 - 0.2 * bump(angle(th, Math.PI), 0.7) + 0.06 * Math.abs(Math.sin(th)),
          dent: (th, u) => -0.07 * bump(angle(th, 0), 0.3) * bump(u - 0.74, 0.05),
        });
        m.material = shell;
        return [m, trim(rim, "ptb-trim")];
      },
      () => { // TSB + liner + pin
        const s = wall("tsb", { top: (th) => 0.96 - 0.06 * bump(angle(th, Math.PI), 0.8) });
        s.m.material = shell;
        const l = wall("liner", { top: () => 1.08, scale: 0.93 });
        l.m.material = liner;
        const pin = B.MeshBuilder.CreateCylinder("pin", { diameter: 0.035, height: 0.16, tessellation: 12 }, scene);
        pin.position.y = 0.02; pin.material = cyan;
        return [s.m, trim(s.rim, "tsb-trim"), l.m, pin];
      },
      () => { // lattice
        const { m, rim } = wall("lat", { top: (th) => 0.98 - 0.12 * bump(angle(th, Math.PI), 0.7) });
        m.material = lattice;
        return [m, trim(rim, "lat-trim")];
      },
      () => { // strut frame
        const cup = wall("cup", { top: () => 0.3 });
        cup.m.material = shell;
        const parts = [cup.m, trim(cup.rim, "cup-trim")];
        for (let k = 0; k < 4; k++) {
          const th = Math.PI / 4 + (k * Math.PI) / 2, path = [];
          for (let i = 0; i <= 12; i++) { const u = 0.25 + (i / 12) * 0.77, r = radius(u) + 0.015; path.push(new V(r * Math.sin(th), u * H, -r * Math.cos(th) * 0.88)); }
          const s = B.MeshBuilder.CreateTube("strut", { path, radius: 0.035, tessellation: 10, cap: B.Mesh.CAP_ALL }, scene);
          s.material = carbon; parts.push(s);
        }
        for (const u of [0.55, 0.9]) {
          const band = [];
          for (let j = 0; j <= N; j++) { const th = (j / N) * 2 * Math.PI, r = radius(u) + 0.05; band.push(new V(r * Math.sin(th), u * H, -r * Math.cos(th) * 0.88)); }
          const b = B.MeshBuilder.CreateTube("band", { path: band, radius: 0.028, tessellation: 8 }, scene);
          b.material = cyan; parts.push(b);
        }
        return parts;
      },
    ];

    // Turntable: four stations on a ring; the ring turns the picked design to the front.
    const table = new B.TransformNode("table", scene);
    const R = 2.1, spin = [];
    designs.forEach((make, i) => {
      const a = (i / designs.length) * 2 * Math.PI;
      const node = new B.TransformNode("d" + i, scene);
      node.parent = table;
      node.position = new V(R * Math.sin(a), 0.75, -R * Math.cos(a));
      const body = new B.TransformNode("body" + i, scene);
      body.parent = node;
      make().forEach((m) => { m.parent = body; m.metadata = i; });
      adapter(body);
      const ring = B.MeshBuilder.CreateTorus("ring", { diameter: 1.2, thickness: 0.012, tessellation: 64 }, scene);
      ring.parent = node; ring.position.y = -1; ring.material = cyan; ring.metadata = i;
      spin.push(body);
    });
    const floor = B.MeshBuilder.CreateTorus("floor", { diameter: R * 2 + 1.6, thickness: 0.01, tessellation: 128 }, scene);
    floor.position.y = -0.25; floor.material = cyan;

    let target = 0;
    pick = (i) => { target = (i / designs.length) * 2 * Math.PI; };
    pick(+(buttons.find((b) => b.getAttribute("aria-pressed") === "true")?.dataset.socket ?? 0));
    scene.onPointerObservable.add((p) => {
      const i = p.pickInfo?.pickedMesh?.metadata;
      if (p.type === B.PointerEventTypes.POINTERTAP && Number.isInteger(i)) show(i);
    });

    scene.onBeforeRenderObservable.add(() => {
      const dt = engine.getDeltaTime() / 1000;
      // ponytail: plain exponential ease toward the picked station; no animation groups needed.
      const d = Math.atan2(Math.sin(target - table.rotation.y), Math.cos(target - table.rotation.y));
      table.rotation.y += d * Math.min(1, dt * 4);
      if (!still) spin.forEach((b) => (b.rotation.y += dt * 0.35));
    });

    let on = false;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; engine.runRenderLoop(() => scene.render()); }
      else if (!e.isIntersecting && on) { on = false; engine.stopRenderLoop(); }
    }).observe(canvas);
    // Narrow canvases crop the ring sideways; back the camera off to fit it.
    const fit = () => { engine.resize(); cam.radius = canvas.clientWidth < 600 ? 10 : 7.2; };
    addEventListener("resize", fit);
    fit();
    note.remove();
  }
}
