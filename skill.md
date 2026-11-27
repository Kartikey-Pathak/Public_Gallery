---
name: the-vault-design
description: Design system, layout, motion and copy rules for "The Vault", a quiet, editorial, image-led personal gallery site (Next.js + Framer Motion). Use this skill whenever the user asks to build, extend, restyle or add a section/component to The Vault, or wants a page that matches its look - warm off-white canvas, floating ring of image cards, scroll-revealed statement text with inline pill images, mono micro-labels, and a giant cropped wordmark footer. Also use it for any "calm, minimal, taste-driven gallery / portfolio-adjacent" page, even if the user doesn't say "Vault".
---

# The Vault - Design & Build Skill

A single-page, image-led gallery titled **"Places I'd rather be."** It feels calm, slow and curated. The images do the talking; the UI stays out of the way. Everything below was derived from a full-page screenshot, so values marked *(approx.)* are estimates - verify against the live site/repo if exact matching matters.

## 1. Stack

- Next.js (App Router) + React + TypeScript
- Framer Motion for all animation (`motion`, `useScroll`, `useTransform`, `useMotionValue`, `useSpring`)
- Tailwind CSS (or CSS variables) for styling
- Deployed on Vercel
- Fonts via `next/font` (no layout shift)

## 2. Design tokens

```css
:root {
  --bg:        #f1f0ed;  /* warm off-white canvas (approx.) */
  --ink:       #111113;  /* near-black text and wordmark */
  --ink-soft:  #6b6b6b;  /* captions, muted links */
  --ink-ghost: #d9d8d5;  /* unrevealed scroll text */
  --line:      #dcdbd7;  /* 1px hairline dividers */
  --fade-cool: #d6dfe1;  /* bottom gradient tint behind the big wordmark (approx.) */
  --radius-card: 6px;    /* image cards */
  --radius-pill: 999px;  /* inline pill images */
  --shadow-card: 0 10px 30px rgba(0,0,0,.12), 0 2px 6px rgba(0,0,0,.06);
}
```

Rules:
- One neutral palette only. **No accent color.** Color comes exclusively from the images.
- Background is a flat warm off-white, never pure white. The footer fades from `--bg` down into a cool blue-grey.

## 3. Typography

| Role | Style |
|---|---|
| Display / headings / body | Clean neo-grotesk sans (Inter Display, Geist or similar), tight tracking (about -0.02em), medium weight |
| Emphasis | **Italic serif** for the "voice" words (e.g. *rather be.*, *it's about to say something.*) - Instrument Serif or similar, lighter gray in scroll text |
| Micro-labels | Monospace (Geist Mono / JetBrains Mono), 10-11px, UPPERCASE, wide tracking (0.12-0.2em) |
| Footer wordmark | Ultra-heavy grotesk, uppercase, tight tracking, fluid size so it spans the full container width |

- Hero H1: ~56-64px desktop, two lines, line-height ~1.05. Second line italic.
- Scroll statements: ~36-44px, centered, line-height ~1.2.
- Body/links: 13-14px. Mono captions: 10-11px.

## 4. Page structure (top to bottom)

1. **Wordmark (top-left):** `THE-VAULT`, mono, uppercase, tiny, letter-spaced. No nav bar.
2. **Hero:** centered H1 *"Places I'd / rather be."* with a small gray subline *"A few frames I never got tired of."* A **ring of ~8 floating image cards** orbits/surrounds the headline.
3. **Scroll statement section:** large centered text that reveals on scroll (see section 6), with inline pill images.
4. **Footer** (hairline top border, generous padding):
   - Left: *"Made slowly, / in Ahmedabad."*
   - Right (mono, small): live local time `Ahmedabad · HH:MM`, then link `↑ Back to the ring`
   - Three columns with mono labels: **FIND ME** (Portfolio, GitHub, LinkedIn, Blog) | **OTHER WORK** (Mokuso, Shipyard, then muted/disabled Koe, Kura) | **CREDITS**
   - Credits copy: *"Images are not mine. Taste is."* / underlined link *"If an image is yours, tell me →"* / *"★ Star it on GitHub →"* / mono line *"Built with Next.js and Framer Motion."*
   - Centered mono hint `MOVE YOUR CURSOR`
   - **Giant `THE VAULT` wordmark**, near-black, full container width, cropped by the bottom edge of the page, sitting on a vertical gradient (`--bg` -> `--fade-cool`).

## 5. Components

### 5.1 Image Ring (hero)
- ~8 cards in an elliptical arrangement around the H1. Cards vary slightly in size (~110-160px wide, 16:10 aspect) and sit at different distances/heights so it feels loosely scattered, not geometric.
- Card: `object-cover`, `border-radius: 6px`, soft diffuse shadow, no border.
- Idle: slow continuous float/orbit (very low amplitude, long duration, eased).
- Interaction: cards respond to cursor (parallax - nearer cards move more) and hovering a card lifts/scales it slightly (~1.05) and brings it forward in z-order.
- Subject matter of the imagery (keep consistent when adding images): painterly/anime-style scenes of quiet skies, waterfalls, vintage cars and garages, motorcycles, propeller and cargo planes at golden hour or dusk, golden fields, someone coding at a desk. Warm, cinematic, nostalgic, a little lonely.
- Footer link `↑ Back to the ring` smooth-scrolls to the top.

### 5.2 Scroll-revealed statement text
- Centered paragraphs, each 2-3 short lines. Copy is fragmentary and poetic:
  - "Quiet skies. Old machines. Rooms where someone is building something."
  - "Empty roads. Planes waiting for the sun to go down."
  - "Light that looks like [pill image] *it's about to say something.*"
- Unrevealed text is `--ink-ghost`; as each line/word scrolls into the middle of the viewport it transitions to `--ink`. Implement with `useScroll` + `useTransform` mapping progress to per-word opacity/color.
- Italic-serif phrases stay lighter (reduced opacity) than the sans phrases.
- **Inline pill images:** small rounded-full image (~100x28px, cropped from a scene) sitting on the text baseline between words, same height as the cap-height of the text. They can subtly expand or shift as the line activates.

### 5.3 Footer links
- Sans 13-14px, `--ink`. Hover: underline slides in. Muted links (Koe, Kura) use `--ink-soft` and are non-interactive ("coming soon").
- Text links with arrows (`→`) are underlined with a thin 1px line offset 2-3px.

### 5.4 Giant wordmark
- SVG or text sized with `clamp()` / `vw` units so it always hugs the left/right container padding.
- Cursor-reactive: respond to pointer position (e.g. subtle weight/skew shift, gradient/light sweep, or per-letter offset) driven by `useMotionValue` + `useSpring`. Hint label `MOVE YOUR CURSOR` sits above it.
- The bottom of the letters is intentionally clipped (`overflow: hidden` on a container shorter than the glyph height).

### 5.5 Live clock
- Client-only (`useEffect` + `setInterval`, avoid hydration mismatch), formatted `HH:MM` in `Asia/Kolkata`, mono 10-11px, `--ink-soft`.

## 6. Motion principles

- Slow, soft, unhurried. Default easing: `[0.22, 1, 0.36, 1]` (ease-out-expo-ish) or springs with `stiffness ~80-120`, `damping ~20-30`.
- Durations 0.6-1.2s for entrances; ambient float loops 6-12s.
- Entrances: fade + 12-24px upward translate, staggered 60-100ms.
- Never bounce, shake, or use flashy transitions. Motion should feel like drifting.
- Respect `prefers-reduced-motion`: disable the orbit/parallax and show text fully revealed.

## 7. Layout & spacing

- Max content width ~1200-1400px, centered, with ~64-96px side padding in the footer content (columns are inset further than the wordmark).
- Hero is ~100vh. Large vertical rhythm between sections (120-200px).
- Footer columns on a 3-col grid with ~60-80px gaps; collapse to 1 column on mobile.
- Mobile: ring condenses to fewer/smaller cards or a vertical drift; H1 scales to ~36-44px; giant wordmark still spans full width.

## 8. Voice & copy

- Lowercase-feeling, short, human, a little wry. Declarative fragments, no marketing language, no CTAs beyond credits and GitHub.
- Honest attribution is part of the brand: images are curated, not owned, and creators are invited to get in touch.
- Keep any new copy to the same register: *"Made slowly."*, *"Taste is."*

## 9. Do / Don't

**Do**
- Let imagery carry color and emotion; keep UI monochrome.
- Use mono uppercase micro-labels for all meta text.
- Keep generous whitespace and one idea per screen.
- Optimize images with `next/image` (`sizes`, `priority` for hero cards, blur placeholders).

**Don't**
- Add nav bars, buttons with fills, gradients on text, drop-shadowed UI chrome, or any accent color.
- Use more than three type roles (sans, italic serif, mono).
- Use stock-photo or photorealistic imagery that breaks the painterly, cinematic mood.
- Add heavy borders or card containers around text sections.

## 10. Implementation checklist

1. Set up fonts (`next/font`) and the CSS variables above.
2. Build `<Hero>` with `<ImageRing>` (array of `{src, alt, x, y, w, rotate, depth}` config for the cards).
3. Build `<Statement>` using scroll-linked per-word reveal, supporting inline `<Pill src />` tokens.
4. Build `<Footer>` with clock, link columns, credits, and `<GiantWordmark>`.
5. Wire cursor tracking (shared `useMotionValue` for x/y) to ring parallax and wordmark effect.
6. Add reduced-motion and mobile fallbacks.
7. Verify: no hydration warnings, LCP image prioritized, smooth 60fps scroll, Lighthouse a11y >= 95 (alt text on every image, sufficient contrast for `--ink-soft` on `--bg`).