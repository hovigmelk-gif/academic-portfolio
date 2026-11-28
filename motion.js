// Scroll motion: Lenis smooth scroll, hero parallax, pinned scan-to-stride sequence,
// and the project-card spotlight. Everything here is optional: without it the page is
// a normal static layout (reduced motion, small screens, or the vendor scripts failing).
const { gsap, ScrollTrigger, Lenis } = window;
const root = document.documentElement;

// Card spotlight follows the pointer (cards are rendered later, so delegate).
document.addEventListener("pointermove", (e) => {
  const card = e.target.closest?.(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
});

if (gsap && ScrollTrigger && Lenis && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis();
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  root.style.scrollBehavior = "auto"; // Lenis does the smoothing; CSS smooth would fight it

  // In-page links glide with Lenis. Project deep links (#project-…) have no element and fall through to app.js.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains("skip")) return;
    const el = a.hash.length > 1 && document.querySelector(a.hash);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: -24 });
    history.pushState(null, "", a.hash);
  });

  // Freeze page scrolling behind the project dialog.
  const dialog = document.getElementById("detail");
  new MutationObserver(() => (dialog.open ? lenis.stop() : lenis.start())).observe(dialog, { attributes: true, attributeFilter: ["open"] });

  gsap.matchMedia().add("(min-width: 961px) and (min-height: 640px)", () => {
    root.classList.add("motion");

    // Hero: copy and drawing drift at different depths as the sheet scrolls away.
    gsap.timeline({ scrollTrigger: { trigger: ".sheet", start: "top top", end: "bottom top", scrub: true } })
      .to(".hero-top", { yPercent: 45, opacity: 0.2, ease: "none" }, 0)
      .to(".banner", { yPercent: 18, ease: "none" }, 0);

    // Pipeline: zoom into the strip, then pan stage by stage (scan, sockets, leg, walking), then pull back.
    const strip = document.querySelector(".strip");
    const stages = [...document.querySelectorAll(".stage")];
    const fill = document.querySelector(".rail i");
    const S = 1.9;
    const focus = [0.14, 0.4, 0.62, 0.83]; // horizontal centre of each stage in bionic-pipeline.webp
    const xp = (f) => Math.max((1 - S) * 100, Math.min(0, (0.5 - f * S) * 100));
    const holds = [];
    const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });
    tl.fromTo(strip, { scale: 1, xPercent: 0 }, { scale: S, xPercent: xp(focus[0]), duration: 1 });
    focus.forEach((f, i) => {
      if (i) tl.to(strip, { xPercent: xp(f), duration: 1 });
      holds.push(tl.duration());
      tl.to({}, { duration: 0.8 });
    });
    tl.to(strip, { scale: 1, xPercent: 0, duration: 1 });

    const setStage = (i) => stages.forEach((s, k) => s.classList.toggle("on", i < 0 || k === i));
    ScrollTrigger.create({
      trigger: "#approach", start: "top top", end: "bottom bottom", scrub: 0.6, animation: tl,
      onUpdate: (self) => {
        fill.style.transform = `scaleX(${self.progress})`;
        const t = self.progress * tl.duration();
        const i = holds.findLastIndex((h) => t >= h - 0.5);
        setStage(t > tl.duration() - 0.6 ? -1 : Math.max(0, i));
      },
    });
    setStage(0);

    return () => { root.classList.remove("motion"); setStage(-1); };
  });
}
