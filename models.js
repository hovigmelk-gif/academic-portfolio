// CAD viewer: the parts modelled from the sketches (cad/prosthesis.py) beside three open models, one at a time.
import { babylonWithLoaders, whenNear } from "./babylon.js";

const root = document.getElementById("cad");
if (root) {
  const MODELS = [
    { file: "transtibial.glb", name: "Transtibial leg", text: "Built from the transtibial blueprint sketch: a socket lofted from elliptical sections with a 4 mm wall, a male pyramid adapter, a 30 mm pylon between two clamping receivers, and a C-shaped carbon keel." },
    { file: "transtibial-spring.glb", name: "Spring-pylon leg", text: "The spring-pylon sketch in CAD: two bowed leaf springs replace the rigid tube, so the shank shortens slightly at heel strike and absorbs the shock." },
    { file: "four-bar-knee.glb", name: "Four-bar knee", text: "A polycentric knee for above-knee users. The links lean toward each other, so at full extension the knee turns about a point 85 mm above it: stable while standing, free to bend 79° in swing. See it walk below." },
    { file: "coupler.glb", name: "Quick-change coupler", text: "Open model, shown exploded. A spline and a thread share the load, a castellated nut with a spring detent can't back off, and the lower adapter ends in a standard male pyramid." },
    { file: "limb.glb", name: "Residual limb", alpha: { skin: 0.35 }, text: "Open statistical shape of a below-knee residual limb, built from 33 scans: the skin surface with tibia, fibula and patella inside. It's what a socket has to fit." },
    { file: "brim.glb", name: "Socket brim", text: "Open scan of a transfemoral hybrid socket's brim. The trim line's shape decides comfort at the groin and the ischium, so clinics compare them side by side." },
  ];
  const buttons = [...root.querySelectorAll("[data-model]")];
  const info = root.querySelector(".m-info");
  const note = root.querySelector(".s3d-note");
  let open = () => {};
  function show(i) {
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    info.replaceChildren(Object.assign(document.createElement("h3"), { textContent: MODELS[i].name }), Object.assign(document.createElement("p"), { textContent: MODELS[i].text }));
    open(i);
  }
  buttons.forEach((b) => b.addEventListener("click", () => show(+b.dataset.model)));
  show(0);

  whenNear(root, () => babylonWithLoaders().then(build).catch((err) => { console.error(err); note.textContent = "3D view unavailable."; }));

  function build(B) {
    const canvas = document.getElementById("model-canvas");
    const engine = new B.Engine(canvas, true, { alpha: true, antialias: true });
    const scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0, 0, 0, 0);
    const cam = new B.ArcRotateCamera("cam", -Math.PI / 3, 1.15, 3.2, B.Vector3.Zero(), scene);
    cam.lowerRadiusLimit = 1.6; cam.upperRadiusLimit = 6; cam.wheelPrecision = 120; cam.minZ = 0.01;
    if (matchMedia("(pointer: fine)").matches) cam.attachControl(canvas, true);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { cam.useAutoRotationBehavior = true; cam.autoRotationBehavior.idleRotationSpeed = 0.25; }
    new B.HemisphericLight("sky", new B.Vector3(0, 1, 0), scene).intensity = 0.9;
    new B.DirectionalLight("key", new B.Vector3(-0.5, -1, 0.7), scene).intensity = 1.6;

    const cache = new Map();
    let current = null, want = 0;
    async function load(i) {
      if (!cache.has(i)) {
        const { meshes } = await B.SceneLoader.ImportMeshAsync("", "/assets/models/", MODELS[i].file, scene);
        const top = meshes[0];
        // Fit to a 2-unit box at the origin, whatever the file's units or placement.
        for (const m of meshes) m.computeWorldMatrix(true);
        const { min, max } = top.getHierarchyBoundingVectors(true);
        const size = max.subtract(min), s = 2 / Math.max(size.x, size.y, size.z);
        top.scaling.scaleInPlace(s);
        top.position.subtractInPlace(min.add(size.scale(0.5)).scale(s));
        top.computeWorldMatrix(true);
        for (const m of meshes) {
          const a = MODELS[i].alpha?.[m.name] ?? MODELS[i].alpha?.[m.parent?.name];
          if (a && m.material) { m.material.alpha = a; m.material.transparencyMode = 2; }
          if (m.material) m.material.backFaceCulling = false;
        }
        cache.set(i, top);
      }
      return cache.get(i);
    }
    open = (i) => {
      want = i;
      load(i).then((top) => {
        if (want !== i) { top.setEnabled(false); return; }
        if (current && current !== top) current.setEnabled(false);
        top.setEnabled(true); current = top;
        note.hidden = true;
      }).catch((err) => { console.error(err); note.textContent = "Couldn't load this model."; note.hidden = false; });
    };
    open(want = +(buttons.find((b) => b.getAttribute("aria-pressed") === "true")?.dataset.model ?? 0));

    let on = false;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; engine.resize(); engine.runRenderLoop(() => scene.render()); }
      else if (!e.isIntersecting && on) { on = false; engine.stopRenderLoop(); }
    }).observe(canvas);
    addEventListener("resize", () => engine.resize());
    engine.resize();
  }
}
