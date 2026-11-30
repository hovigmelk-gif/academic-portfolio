// Concept filter: each chip shows one system's cards.
const chips = [...document.querySelectorAll("#concepts .chip[data-sys]")];
const cards = [...document.querySelectorAll(".concept")];
chips.forEach((c) => c.addEventListener("click", () => {
  chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
  cards.forEach((k) => (k.hidden = c.dataset.sys !== "all" && !k.dataset.sys.split(" ").includes(c.dataset.sys)));
  window.ScrollTrigger?.refresh(); // the grid changed height
}));
