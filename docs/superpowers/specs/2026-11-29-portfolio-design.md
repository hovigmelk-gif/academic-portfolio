# Hovig Melkonyants — Portfolio Site Design

## Intent
A single-page portfolio for Hovig Melkonyants, 4th-year Biomedical Engineering (Hons) student at UTS, aimed at employers and internship/graduate recruiters. It must make the case for a career in **bionics**: strong in biosignals, implants, embedded systems and lab testing, with real measured results. It should look distinctive, not like a template.

## Goals
- Sections: Hero, Biography, Skills, Projects (all 18, filterable, expandable), Experience timeline, Awards, Contact (links + working form).
- Content lives in Supabase so new projects can be added with a DB insert and appear live, no redeploy.
- Hosted on Netlify from a private GitHub repo `academic-portfolio`; every push to `main` deploys.

## Non-goals
- No publications section (none exist yet). No blog, CMS UI, admin login, or multi-page routing.
- No framework or build step.

## Anti-goals
- Referees' names/contacts must never appear on the site or in the repo.
- Supabase secret key never in code or Netlify; only the publishable key.
- Must not read as AI-generated: no generic gradients, emoji icons, or filler copy.

## Constraints
- Supabase: **new project** (`hovig-portfolio`), separate from HM Project1 (free-plan 2nd slot).
- Netlify: **new site** linked to the repo; old `illustrious-daffodil-a60178` left untouched.
- Phone number 0401 139 623 is shown publicly (user's choice).
- Display name is exactly **"Hovig Melkonyants"** everywhere: hero, `<title>`, footer, meta/OG tags, Supabase seed content, monogram "HM". Never "Hovhanes" or "Hovhanes (Hovig)".

## Approaches
1. **Plain HTML/CSS/JS + runtime Supabase fetch** — chosen. Zero build, instant content updates; hero/bio static in HTML for SEO. Cost: brief loading state for dynamic sections.
2. Astro with build-time fetch — better SEO/first paint, but adds a framework and rebuild-on-change via webhooks. Rejected for maintenance cost.
3. Next.js — overkill for one page.

## Decided
- **Look: bold lab-instrument.** Dark clinical background, an ECG/biosignal trace motif in the hero, monospaced data labels for metrics (e.g. "−33% peak stress", "4,986 V/V gain"), one bright signal accent colour. Project cards with category colour chips.
- **Data model (Supabase, RLS on):**
  - `projects` (slug, title, category, context, date_label, summary, objective, process text[], results text[], skills text[], image_path, sort_order)
  - `experience` (role, org, start/end labels, summary, bullets text[], sort_order)
  - `skills` (category, items text[], sort_order)
  - `awards` (title, issuer, year_label, note, sort_order)
  - `contact_messages` (name, email, message, created_at) — anon INSERT only, no SELECT for anon; owner reads via dashboard/MCP.
  - Public tables: anon SELECT only.
  - Storage bucket `portfolio` (public read) for project images extracted from the portfolio PDF.
- **Contact form:** inserts into `contact_messages` via supabase-js with a hidden honeypot field; submissions with the honeypot filled are dropped client-side and rejected by a DB check (honeypot column must be empty).
- **Project categories** (filter chips): Biomechanics & Implants, Biosignals & Devices, Embedded Systems, Biomaterials & Diagnostics, Clinical Engineering, Mechanical Design & Fabrication, Product & UX Design.
- **Biography** written from the CV career objective: bionics ambition, what he wants from an internship (applying numerical/research skills to real biomedical problems, hands-on device experience).

## Left to the builder
- Exact palette, fonts, motion; which extracted image represents each project; mapping each project to a category; final bio copy; favicon/monogram "HM".
