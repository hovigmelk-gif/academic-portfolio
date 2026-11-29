import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
// ponytail: images ship with the site; switch to `${SUPABASE_URL}/storage/v1/object/public/portfolio/` once uploaded to the bucket.
const IMG_BASE = "/assets/";

async function get(table) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&order=sort_order`, { headers });
  if (!r.ok) throw new Error(`${table}: ${r.status}`);
  return r.json();
}

// Tiny DOM builder: text is always set via textContent, never innerHTML.
function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
}
const list = (items, cls) => h("ul", { class: cls }, items.map((t) => h("li", {}, t)));
const slot = (name) => document.querySelector(`[data-list="${name}"]`);
const fail = (name, cls = "p") => slot(name).replaceChildren(h(cls, { class: "loading mono" }, "Couldn't load this section. Refresh to try again."));

function renderEducation(rows) {
  slot("education").replaceChildren(...rows.map((e) =>
    h("div", { class: "edu-item" }, h("strong", {}, e.degree), h("span", {}, [e.institution, e.period, e.note].filter(Boolean).join(" · ")))));
}

function renderSkills(rows) {
  slot("skills").replaceChildren(...rows.map((s) => h("div", { class: "skill" }, h("h3", {}, s.category), list(s.items))));
}

function renderExperience(rows) {
  slot("experience").replaceChildren(...rows.map((x) =>
    h("li", { class: "tl-item" },
      h("p", { class: "tl-period" }, x.period),
      h("div", {}, h("h3", {}, x.role), h("p", { class: "tl-org" }, [x.org, x.location].filter(Boolean).join(" · ")), list(x.bullets)))));
}

function renderAwards(rows) {
  slot("awards").replaceChildren(...rows.map((a) =>
    h("li", { class: "award" },
      h("span", { class: "yr" }, a.year_label),
      h("div", {}, h("h3", {}, a.title), h("p", {}, [a.issuer, a.note].filter(Boolean).join(" · "))))));
}

const dialog = document.getElementById("detail");
let projects = [];
const serial = (p) => `SN HM-${String(p.sort_order).padStart(2, "0")}`;
// The tendon photo carries the same callouts as Fig. 1 in the About section.
const notes = (p) => p.slug === "tendon-compliant-mechanism" ? [...document.querySelectorAll(".fig .lbl")].map((n) => n.cloneNode(true)) : [];
function openProject(p) {
  dialog.querySelector(".detail-inner").replaceChildren(
    h("button", { class: "close", "aria-label": "Close project details", onclick: () => dialog.close() }, "×"),
    p.image_path && h("div", { class: "detail-hero" }, h("img", { src: IMG_BASE + p.image_path, alt: p.title }), notes(p)),
    h("div", { class: "detail-body" },
      h("p", { class: "sn" }, [serial(p), p.category, p.context, p.date_label].filter(Boolean).join(" · ")),
      h("h2", { id: "d-title" }, p.title),
      p.metric && h("span", { class: "tag" }, p.metric),
      h("h3", {}, "Objective"), h("p", {}, p.objective),
      h("h3", {}, "Process"), list(p.process),
      h("h3", {}, "Results"), list(p.results),
      h("h3", {}, "Skills used"), list(p.skills, "tags")));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  history.replaceState(null, "", `#project-${p.slug}`);
}
dialog.addEventListener("close", () => history.replaceState(null, "", "#projects"));
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
function openFromHash() {
  const m = location.hash.match(/^#project-(.+)$/);
  const p = m && projects.find((x) => x.slug === m[1]);
  if (p) openProject(p);
}
window.addEventListener("hashchange", openFromHash);

function renderProjects(rows) {
  projects = rows;
  const cards = rows.map((p) =>
    h("button", { class: "card", type: "button", "data-cat": p.category, onclick: () => openProject(p) },
      h("div", { class: "ph" }, p.image_path && h("img", { src: IMG_BASE + p.image_path, alt: "", loading: "lazy", width: 640, height: 800 }), notes(p)),
      h("div", { class: "cb" },
        h("span", { class: "sn" }, serial(p), p.featured && h("b", {}, " · FEATURED")),
        h("h3", {}, p.title),
        p.metric && h("span", { class: "tag" }, p.metric),
        h("p", {}, p.summary),
        h("p", { class: "ft" }, h("span", {}, p.category), h("span", {}, p.date_label || p.context || "")))));
  slot("projects").replaceChildren(...cards);

  const counts = rows.reduce((m, p) => m.set(p.category, (m.get(p.category) || 0) + 1), new Map());
  const filters = document.querySelector(".filters");
  const chip = (label, cat, n) => h("button", { class: "chip", type: "button", "aria-pressed": String(cat === null), onclick: (e) => {
    filters.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === e.currentTarget)));
    for (const c of cards) c.hidden = cat !== null && c.dataset.cat !== cat;
  } }, label, h("span", { class: "n" }, n));
  filters.replaceChildren(chip("All", null, rows.length), ...[...counts].map(([c, n]) => chip(c, c, n)));
  openFromHash();
}

function setCount(name, n) {
  const el = document.querySelector(`[data-count="${name}"]`);
  if (el) el.textContent = n;
}

const sections = {
  education: [renderEducation, "div"],
  skills: [renderSkills, "p"],
  projects: [renderProjects, "p"],
  experience: [renderExperience, "li"],
  awards: [renderAwards, "li"],
};
for (const [name, [render, cls]] of Object.entries(sections)) {
  get(name).then((rows) => { render(rows); setCount(name, rows.length); }).catch((e) => { console.error(e); fail(name, cls); });
}

// Mobile menu
const menuBtn = document.querySelector(".menu-btn");
const menu = document.getElementById("menu");
const setMenu = (open) => { menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); menuBtn.textContent = open ? "Close" : "Menu"; };
menuBtn.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

// Contact form
const form = document.getElementById("contact-form");
const status = form.querySelector(".form-status");
const messages = { name: "Add your name.", email: "Add a valid email address.", message: "Write a message." };
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  let firstBad = null;
  for (const id of ["name", "email", "message"]) {
    const input = form.elements[id];
    const bad = !input.value.trim() || !input.checkValidity();
    input.setAttribute("aria-invalid", String(bad));
    input.setAttribute("aria-describedby", `e-${id}`);
    document.getElementById(`e-${id}`).textContent = bad ? messages[id] : "";
    if (bad && !firstBad) firstBad = input;
  }
  if (firstBad) return firstBad.focus();

  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  status.className = "form-status mono";
  status.textContent = "Sending…";
  // Honeypot: bots fill the hidden field. Pretend success, send nothing.
  if (form.elements.company.value) { form.reset(); status.className += " ok"; status.textContent = "Message sent. Thanks."; btn.disabled = false; return; }
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), message: form.elements.message.value.trim(), honeypot: "" }),
    });
    if (!r.ok) throw new Error(r.status);
    form.reset();
    status.className += " ok";
    status.textContent = "Message sent. I'll reply by email.";
  } catch (err) {
    console.error(err);
    status.className += " bad";
    status.textContent = "That didn't send. Email hovigmelk@gmail.com instead.";
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("yr").textContent = new Date().getFullYear();
