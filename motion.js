// Scroll motion: Lenis smooth scroll, hero parallax, pinned scan-to-stride steps,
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

    // Pipeline: the section pins while four steps scroll past; the active step's sketch fades in on the right.
    const stages = [...document.querySelectorAll(".stage")];
    const fill = document.querySelector(".rail i");
    const setStage = (i) => stages.forEach((s, k) => s.classList.toggle("on", i < 0 || k === i));
    ScrollTrigger.create({
      trigger: "#approach", start: "top top", end: "bottom bottom",
      onUpdate: (self) => {
        fill.style.transform = `scaleX(${self.progress})`;
        setStage(Math.min(stages.length - 1, Math.floor(self.progress * stages.length)));
      },
    });
    setStage(0);

    // Section titles wipe in from the left as they reach the reader.
    gsap.utils.toArray("main h2").forEach((h) => gsap.fromTo(h, { clipPath: "inset(0 100% 0 0)" }, {
      clipPath: "inset(0 0% 0 0)", ease: "none",
      scrollTrigger: { trigger: h, start: "top 92%", end: "top 62%", scrub: 0.6 },
    }));

    // Concept cards rise in rows as the grid scrolls up.
    gsap.set(".concept", { autoAlpha: 0, y: 40 });
    ScrollTrigger.batch(".concept", {
      start: "top 90%", once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08, ease: "power3.out", overwrite: true }),
    });

    return () => { root.classList.remove("motion"); setStage(-1); };
  });
}
