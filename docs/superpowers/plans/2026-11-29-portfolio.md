# Portfolio Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** One-page portfolio for Hovig Melkonyants, content from Supabase, deployed on Netlify from GitHub.
**Architecture:** Static `index.html` + `styles.css` + `app.js` (ES module, supabase-js from CDN). Hero/bio static; skills, projects, experience, awards fetched at runtime; contact form inserts into `contact_messages`.
**Tech Stack:** HTML/CSS/vanilla JS, @supabase/supabase-js v2 (esm.sh), Supabase Postgres + Storage, Netlify.
**Spec:** `docs/superpowers/specs/2026-11-29-portfolio-design.md`

## Global Constraints
- Name shown exactly "Hovig Melkonyants"; monogram "HM".
- No referee data anywhere. Only publishable key in code/Netlify.
- Phone 0401 139 623, email hovigmelk@gmail.com, linkedin.com/in/hovig-melkonyants shown in Contact.
- Supabase project `hovig-portfolio` (new). Netlify: new site. Repo private `academic-portfolio`.

## Review Focus
- Supabase unreachable → dynamic sections show a readable error, page still usable.
- Filter with zero matches never happens (chips come from data) — chips derived from loaded projects.
- Project detail opened via keyboard → `<dialog>` with focus trap & Esc close (native).
- Contact form: honeypot filled → silently "sent", no insert; DB check also rejects. Empty/invalid email → native validation.
- Narrow phones (360px) → no horizontal scroll; cards single column.

---

### Task 1: Repo + content extraction
- [ ] git init in `academic-portfolio/`, `.gitignore`, private GitHub repo, push.
- [ ] Extract PDF images per page to `assets/projects/` (scratch), pick one per project.
- [ ] Write `supabase/seed.sql` from `content/*.md` (cleaned UTF-8).

### Task 2: Supabase
- [ ] Create project; migration `schema.sql` (tables in spec, RLS: anon select on public tables, anon insert only on contact_messages with `check (honeypot = '')` and length limits).
- [ ] Storage bucket `portfolio` public; upload images.
- [ ] Run seed; verify `select count(*) from projects` = 18.
- [ ] Verify anon cannot select contact_messages (expect 0 rows / denied).

### Task 3: Site
- [ ] `index.html`, `styles.css`, `app.js`, `config.js` (url + publishable key), favicon `favicon.svg`.
- [ ] Verify in browser: all 18 cards, filter works, dialog opens, form inserts a row.

### Task 4: Check + deploy
- [ ] Accessibility review (web-design-guidelines); Playwright at 375px and 1280px; fix.
- [ ] Netlify site linked to repo, env vars, deploy; verify live URL loads data.
