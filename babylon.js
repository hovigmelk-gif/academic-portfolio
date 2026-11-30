// Loads Babylon.js (and its glTF loader) from jsDelivr once, pinned and integrity-checked, for every 3D view on the page.
const script = (src, integrity) => new Promise((ok, bad) =>
  document.head.append(Object.assign(document.createElement("script"), { src, integrity, crossOrigin: "anonymous", onload: ok, onerror: bad })));
let core, loaders;
export const babylon = () => (core ??= script(
  "https://cdn.jsdelivr.net/npm/babylonjs@9.38.0/babylon.js",
  "sha384-xHl5XALKyBW8iepMoCo98EPm07+t8ScqWHZQKQ4zvKGR0gRkL1NRQFzk70LLwKf+").then(() => window.BABYLON));
export const babylonWithLoaders = () => (loaders ??= babylon().then(() => script(
  "https://cdn.jsdelivr.net/npm/babylonjs-loaders@9.38.0/babylonjs.loaders.min.js",
  "sha384-1NnOYrA/jzOI8/zI2QzXxE3R7hftQ357HZy6NK0u8pJo2A8pmriqI2o74fmGiUuW")).then(() => window.BABYLON));

// Calls start() once the element is within 400px of the viewport.
export const whenNear = (el, start) => {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); start(); } }, { rootMargin: "400px" });
  io.observe(el);
};
