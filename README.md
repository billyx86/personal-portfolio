# Mira Chen — Portfolio

Personal portfolio for **Mira Chen**, product designer & frontend engineer based in Oakland, CA.

> I design interfaces that feel inevitable.

## Aesthetic

- Dark charcoal editorial (`#121416`)
- Single cool teal accent (`#2dd4bf`)
- **Bricolage Grotesque** (display) + **Figtree** (body)
- Soft 12px radius language
- Asymmetric hero + bento work grid (not three equal cards)

## Sections

1. Sticky nav with mobile menu
2. Asymmetric hero with status panel
3. Selected work (asymmetric bento, 4 case studies)
4. About
5. Experience timeline (3 roles)
6. Skills groups
7. Contact form with toast feedback
8. Footer

## Run locally

The deployable static site lives in `public/` (that is what GitHub Pages
deploys). Open `public/index.html` or serve that folder:

```bash
npx serve public
# or
python3 -m http.server 8080 -d public
```

## CI

The CI workflow runs deploy-integrity tests (`npm test`, including verifying `public/og-image.png` and social meta tags) alongside an independent `sandbox` job that runs `npm ci && npm run typecheck && npm run build` in `tanstack-app/`. The GitHub Pages deploy workflow stays independent and uploads only `public/`.

## TanStack Start version

See `/tanstack-app` for the React + TanStack Start + Tailwind v4 source structure intended for the App Builder sandbox (`0.0.0.0:8080`).

## Persona (fictional demo)

| Field | Value |
|-------|-------|
| Name | Mira Chen |
| Role | Product designer & frontend engineer |
| Location | Oakland, CA |
| Skills | Design systems, React, TypeScript, motion, accessibility |
