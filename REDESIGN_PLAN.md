# Neuro-Pulse — Problem Audit & Full Redesign Implementation Plan

**Read this first:** this document is written so a developer with almost no prior context on this project can pick it up and execute it top to bottom. It does three things:

1. **Audits** what's actually broken — technically and visually — in the current app.
2. **Defines a new design system** ("Clinical Calm"), referencing [reve.com](https://reve.com), Linear, Stripe, and — importantly — this project's *own* `presenter.html`, which is already the best-designed page in the repo and should be the seed for everything else.
3. **Gives a step-by-step build order**, file by file, token by token, so nothing is left to guesswork.

Companion visual artifact (colors, type specimens, component mocks, redesigned organ/buddy concepts) is linked at the end — look at it side-by-side with this doc.

---

## 0. What this project actually is (for context)

Neuro-Pulse is a student mental-health web app:
- **Backend** (`backend/main.py`, FastAPI): takes 15 psychological/academic metrics, runs them through a scaler → PCA → SVM pipeline (`neuro_pulse_*.pkl`), returns a stress classification. Also has an SSE `/stream` endpoint that fabricates fake "live wearable" data for demo purposes.
- **Frontend** (`frontend/`): a static multi-page site —
  - `index.html` — marketing landing page (3D neural-network background, feature cards)
  - `dashboard.html` — the main app: sliders for the 15 metrics, live predictions, a "bento grid" of cards, and a set of 5 cartoon "organ" mascots (brain/heart/eye/lungs/stomach) that animate based on your vitals, plus a floating "buddy" character
  - `science.html` — explains the ML pipeline
  - `presenter.html` — a self-contained interactive explainer/pitch page with its **own, different, better** visual language

This is a solo/student project (no git repo currently exists, no README, no tests). Treat this plan as the spec for turning it into something that could sit in a portfolio next to real product work.

---

## 1. Problem Audit

### 1.1 The "AI slop" design problems (why it currently reads as generic)

These are the specific, nameable reasons the current UI reads as a template rather than a designed product. Each one is fixable — they're listed so you know exactly what "reduce the AI slop" means in concrete terms, not vibes.

1. **The color palette is the single most overused "AI startup" triad on the internet right now**: violet `#6c5ce7` + mint/teal `#00cec9` + coral `#fd79a8`/`#ff6b6b`, on a `#0f0f1a` near-black. This exact combination (and its neighbors) shows up on countless AI-tool landing pages, Coolors "trending" palettes, and Dribbble shots tagged "SaaS dashboard 2024." It's not wrong, it's just **anonymous** — it signals "made with an AI palette generator," not "considered by a designer."
2. **The product speaks two different visual languages.** `index.html`, `dashboard.html`, and `science.html` use the violet/mint/coral + Space Grotesk/Inter + glassmorphism system. `presenter.html` uses a completely different, more restrained navy system (`#08111a` void, muted "mist"/"dim" text, `Newsreader` serif + `JetBrains Mono`, single shifting "mood" accent). **`presenter.html` is the better page.** Nobody would guess these are the same product. This is the single highest-leverage fix: standardize the *whole app* on `presenter.html`'s instincts, not the other way around.
3. **Glassmorphism + neon drop-shadows + pill-shaped buttons + a 3-column "bento grid"** is, as of 2023–2025, the default output of "make me a modern AI dashboard" — recognizable at a glance as templated. See `.feature-card { backdrop-filter: blur(16px); border: 1px solid rgba(108,92,231,0.2) }` in `landing.css`, repeated near-identically in `science.html`'s inline `<style>` block.
4. **Emoji are used as the icon system.** 🧠 🫀 ✨ 💧 🎵 ⚠️ 🚨 😴 👋 appear in `index.html`, `dashboard.html`, `mascot.js`, and `animations.js` as literal UI icons and inside copy. Emoji-as-icon is the fastest visual "tell" of an unfinished or AI-generated interface — real products use a drawn icon set with consistent stroke width.
5. **The organs have cutesy anthropomorphic faces** (blush cheeks, blinking eyes, mouths that frown/smile, sweat drops) that speak in jokey first-person lines: *"BP is rising! 😰"*, *"My anxiety is spiking!"*, *"So sleepy... zzz 😴"* (`mascot.js` lines ~6–32). For a product whose stated mission is SDG 3 / student mental health, turning anxiety and depression scores into a kawaii character cracking one-liners **undercuts the seriousness of the subject matter** it claims to care about. This is the biggest "buddy/organs don't feel real" complaint, and it's a content/tone problem as much as a visual one.
6. **The buddy mascot is a generic "chibi robot"** (visor face, antenna, rounded gradient body — `dashboard.html` lines 27–86) that **physically chases the user's mouse cursor everywhere, forever** (`mascot.js` `initBuddy()`, `document.addEventListener('mousemove', ...)`, no way to turn it off). Constant unsolicited cursor-following is a well-known UX anti-pattern (it's the "Clippy problem") — it reads as clingy, not alive, and offers the user zero control.
7. **Motion is applied everywhere, uniformly, via bouncy elastic easing** (`easeOutElastic`, `cubic-bezier(0.34, 1.56, 0.64, 1)` on nearly every hover/transition). When *everything* springs and bounces, motion stops communicating meaning — it becomes noise. Premium products use motion sparingly and specifically.
8. **No `prefers-reduced-motion` support anywhere**, despite constant looping animation (organs floating, lungs breathing, heart beating, buddy following cursor, neural background particles) — this is also an accessibility gap (see §1.2).
9. **Confetti + "celebration" animation for a "low stress" reading** (`checkCelebration` in `mascot.js`) — infantilizing for what's meant to be a credible wellness tool.
10. **Duplicated, drifting design tokens.** `index.css` defines `--violet`, `--mint`, `--coral`... `landing.css` separately defines `--accent-violet`, `--accent-mint`... with slightly different values and no shared source. `science.html` then redefines a third set of one-off styles in an inline `<style>` tag. There is no single source of truth for color/type/spacing.

### 1.2 Technical & structural problems

| # | Problem | Where | Why it matters |
|---|---|---|---|
| 1 | No version control at all — not a git repo | project root | Zero rollback safety, no history, can't diff changes, can't collaborate |
| 2 | Dead/stray files at repo root: `untitled0.py`, `untitled0 (1).py` (raw Colab notebook exports), `multi_objective_model.joblib` (unused — grep confirms only the abandoned notebook references it, `backend/main.py` never loads it) | root | Confuses anyone new to the repo about which model is canonical |
| 3 | `temp_test/` contains a separate ad-hoc Node/Playwright scratch project (`package.json`, `node_modules`, screenshot scripts) sitting inside the main project | root | Should be `.gitignore`d or moved to `tools/` once git exists |
| 4 | No `.gitignore` | root | `.venv/`, `node_modules/`, `__pycache__/` would get committed as-is |
| 5 | `requirements.txt` has **no version pins** (`fastapi`, `uvicorn`, `scikit-learn`, `joblib`, `pandas`, `numpy`, `sse-starlette` — no versions) | `backend/requirements.txt` | A fresh scikit-learn version can silently produce different predictions than the one the `.pkl` files were trained with — this is a correctness risk, not just hygiene |
| 6 | `ProfileData` Pydantic model has no field bounds (`ge=`, `le=`) even though every UI slider has a min/max | `backend/main.py` `ProfileData` | Anyone hitting `/predict` directly (or a future mobile client) can send `anxiety_level=99999` and get undefined model behavior |
| 7 | If the `.pkl` models fail to load, the backend **silently swaps in a fake heuristic** (`base_stress = (anxiety + depression) / 48`) with no signal to the frontend that it's not using the real trained model | `backend/main.py` `predict_stress` | A "science-based" product should never silently degrade to a guess without telling the UI/user |
| 8 | `MODEL_DIR` is a relative `"../"` from the backend file's location | `backend/main.py` | Fragile if the app is ever run with a different working directory or packaged |
| 9 | `/stream` fabricates random synthetic data forever, but the UI's "Live Stream" button doesn't label it as simulated | `dashboard.html`, `mascot.js` | Could mislead a user into thinking it's real wearable telemetry |
| 10 | CORS wildcard `allow_origins=["*"]` | `backend/main.py` | Fine for local dev; must be locked down before any real deployment |
| 11 | No shared header/nav component — the same nav markup is hand-duplicated across `index.html`, `dashboard.html`, `science.html` | frontend | Any nav change means editing 3+ files by hand and they will drift (they already have) |
| 12 | No build tooling at all — raw `<script>` tags, three.js/anime.js pulled from CDN, manual `?v=7` cache-busting query strings | frontend | Works, but means no minification, no bundling, no dead-code elimination, and "bump the version number" is a manual, error-prone ritual |
| 13 | Zero automated tests (frontend or backend) | everywhere | No safety net for the refactor this plan proposes |
| 14 | No favicon anywhere in the repo | frontend | Small but a real, easy-to-fix production polish gap |
| 15 | Accessibility: color-only status indication (health rings, mood colors), no ARIA labels on sliders beyond implicit `<label>`, decorative emoji have no text alternative, the buddy has no way to be muted/disabled, focus states are not visibly styled anywhere | frontend | Real accessibility failures, not just nice-to-haves |
| 16 | Performance: a full-viewport, fixed, always-on three.js scene (400 nodes + 600 edges, custom GLSL shaders) runs continuously behind every dashboard interaction, stacked with anime.js infinite loops on 5 organs simultaneously (heartbeat, breathing, floating, blinking) | `three-scene.js`, `mascot.js` | Real risk of jank/battery drain on mid-range laptops and most phones; no low-power/reduced-motion fallback exists |
| 17 | Buddy-follows-cursor has no touch-device equivalent (there is no cursor on mobile) | `mascot.js` | Feature silently does nothing useful on touch, but the animation loop still runs |

---

## 2. The New Design Direction — "Clinical Calm"

### 2.1 References (and what to take from each)

You explicitly asked to use **reve.com** and other best-in-class product sites as anchors. Here's exactly what to borrow from where — not "make it look like X," but "take this *principle* from X":

- **[reve.com](https://reve.com)** → *Restraint and confidence.* Reve's site is almost entirely white space, one or two muted text links instead of a wall of colored buttons, no competing gradients behind content, generous section padding, and imagery that's allowed to be the only loud thing on the page. Takeaway for Neuro-Pulse: **stop decorating everything.** Cards, badges, and CTAs should be quiet by default; the *data* (your vitals, your prediction) should be the loudest thing on screen, not the chrome around it.
- **[Linear.app](https://linear.app)** → *Precise dark neutrals, not colored-black.* Linear's dark surfaces are near-black with a cool, almost imperceptible undertone — not tinted purple/navy like a "gamer" theme. Hairline 1px borders (`rgba(255,255,255,.08)` territory), one accent color used sparingly, motion kept to ~150–250ms with standard easing, monospace reserved strictly for data/IDs/labels.
- **[Stripe.com](https://stripe.com)** → *Density without clutter, and illustration that's geometric, not cute.* Stripe proves you can show a lot of real data on one screen and still feel calm, through strict typographic hierarchy and consistent spacing — not by adding more decoration.
- **This project's own `presenter.html`** → *Your best instinct is already in the repo.* Its `void`/`deep`/`slate` navy scale, `mist`/`dim` text hierarchy, `Newsreader` serif for the emotional "caption" copy, `JetBrains Mono` for system chrome, and single shifting "mood" accent (`synapse` calm → `signal` neutral → `ember` warm → `alert` high-stress) is the actual foundation to build the rest of the site on. **Don't invent a new system — extract `presenter.html`'s tokens into the shared design system and retrofit everything else to match it.**
- **Awwwards "Minimal" collection** (`https://www.awwwards.com/awwwards/collections/minimal/`) → browse this for 15 minutes before starting for a feel of current best-in-class restraint — note how navigation stays out of the way and lets content/data carry the page.

### 2.2 Design tokens (single source of truth)

Create **one file**, `frontend/css/tokens.css`, that every page imports first. This replaces the three drifting copies of `:root` variables.

```css
/* frontend/css/tokens.css */
:root {
  /* ---- Surfaces (extracted + refined from presenter.html) ---- */
  --void:   #08111a;   /* page background */
  --deep:   #0d1b26;   /* raised surface (cards) */
  --slate:  #14232f;   /* secondary raised surface (nested panels, inputs) */
  --line:   rgba(255, 255, 255, 0.08); /* hairline borders — ALWAYS use this, never a solid color */

  /* ---- Text ---- */
  --mist:   #c9d8e8;   /* primary text */
  --dim:    #6f8698;   /* secondary / muted text */
  --faint:  #445666;   /* tertiary / disabled text */

  /* ---- The ONE semantic "mood" system — this is the only color that changes meaning ---- */
  --mood-calm:     #7bf1c4; /* low stress / healthy */
  --mood-neutral:  #5fa8ff; /* moderate */
  --mood-elevated: #ff9a63; /* elevated concern */
  --mood-high:     #ff5c7a; /* high stress / alert */
  --mood: var(--mood-calm); /* JS sets this dynamically to one of the four above */

  /* ---- Typography ---- */
  --font-serif: 'Newsreader', Georgia, serif;         /* emotional/human copy: hero lines, tips, buddy speech */
  --font-display: 'Space Grotesk', sans-serif;        /* UI headings, buttons, nav */
  --font-mono: 'JetBrains Mono', monospace;            /* labels, data values, timestamps, badges */

  /* ---- Spacing scale (strict 4px base) ---- */
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px; --space-4: 16px;
  --space-5: 24px; --space-6: 32px; --space-7: 48px; --space-8: 64px; --space-9: 96px;

  /* ---- Radius ---- */
  --radius-sm: 8px; --radius-md: 14px; --radius-lg: 20px;

  /* ---- Motion (see §2.4) ---- */
  --ease-standard: cubic-bezier(0.2, 0.8, 0.3, 1);
  --dur-fast: 150ms; --dur-base: 220ms; --dur-slow: 400ms;
}

@media (prefers-color-scheme: light) {
  /* Optional: only build this if you decide to support light mode — see §6.3 */
}
```

**Delete** the `:root` blocks in `index.css` and `landing.css` and the inline `<style>` root vars in `science.html`. Every page's `<head>` should load `tokens.css` **before** its page-specific stylesheet:

```html
<link rel="stylesheet" href="css/tokens.css">
<link rel="stylesheet" href="css/dashboard.css">
```

### 2.3 Typography rules

Three typefaces, each with **one job** — never mix their roles:

| Font | Role | Example use |
|---|---|---|
| `Newsreader` (serif) | Human, emotional, or narrative copy | Hero headline, wellness tips, buddy's speech, section intros |
| `Space Grotesk` | Structural UI | Nav, buttons, card titles, section labels |
| `JetBrains Mono` | Machine/data | Vital values, timestamps, status pills, chart axis labels, the `SDG 3 · student wellness` tagline |

Type scale (use `clamp()` for responsive headlines, exactly as `presenter.html` already does):

```css
--text-hero: clamp(2.75rem, 6vw, 5rem);
--text-h1:   clamp(2rem, 4vw, 3rem);
--text-h2:   1.5rem;
--text-body: 1rem;
--text-small: 0.85rem;
--text-micro: 0.7rem; /* mono labels only, always uppercase, letter-spacing: 0.14em */
```

Drop `Inter` entirely — it's the single most common "default AI dashboard body font" and doesn't pair distinctly with the rest of the system. `Space Grotesk` alone can carry UI body copy at the sizes this app uses.

### 2.4 Motion rules

1. **Default easing is `--ease-standard`** (`cubic-bezier(0.2, 0.8, 0.3, 1)`), not elastic/bounce. Reserve elastic easing for **exactly one** moment of delight max per page (e.g., the wellness score number landing), not every hover.
2. **Nothing loops forever unless it's communicating live state.** A heartbeat animation tied to actual BP data = fine, keep it. A generic "float up and down forever" idle animation on every card = cut it.
3. **Every animation must respect `prefers-reduced-motion`.** Add this once, globally, in `tokens.css`:
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: 0.01ms !important;
       animation-iteration-count: 1 !important;
       transition-duration: 0.01ms !important;
       scroll-behavior: auto !important;
     }
   }
   ```
4. Hover states: `transform: translateY(-2px)` + border-color shift, `--dur-fast`, no colored glow shadows. Save shadow-with-color for the single "mood" indicator only.

### 2.5 Iconography

Stop using emoji as icons. Adopt one icon set, used at one consistent stroke width, everywhere:

- **Recommended: [Phosphor Icons](https://phosphoricons.com/)** (regular weight, 1.5px stroke) or **[Lucide](https://lucide.dev/)** — both are free, open, and have an SVG-per-icon or a single web-font/sprite you can self-host (no CDN dependency needed, download the SVGs directly into `frontend/assets/icons/`).
- Icon sizing: 20px in body/cards, 16px in mono-label contexts, 28px only in the hero/feature-card slots that currently hold 🧠/🫀/✨.
- Emoji may remain **only** inside genuinely conversational, quoted text if you keep any buddy dialogue — never as a structural icon.

### 2.6 Components: what changes concretely

- **Cards**: flat `var(--deep)` background, `1px solid var(--line)`, `border-radius: var(--radius-lg)`, **no** `backdrop-filter: blur()`, **no** colored box-shadow. On hover: border brightens to `rgba(255,255,255,0.14)`, nothing else.
- **Buttons**: one primary style (solid `var(--mood)` background, dark text, `border-radius: 10px` — not a full pill/50px radius, that's part of the "AI slop" pill-button cliché too) and one secondary style (transparent, `1px solid var(--line)`, text `var(--mist)`). No third/fourth button variant.
- **Status/mood indication**: keep the health-ring concept (it's genuinely good — a thin circular progress ring is a legitimate, non-generic pattern) but drive its color from the single `--mood-*` scale, not five unrelated colors.
- **Bento grid**: keep the layout *idea* (it's a reasonable dashboard pattern) but tighten gaps to the 4px spacing scale and remove the glow/glass treatment from each cell.

---

## 3. Making the organs and buddy actually feel "real"

This is the part you specifically flagged, so it gets its own detailed section. The core diagnosis: **the current organs and buddy read as fake because they're built like plush toys (faces, blush, jokes) instead of like something with actual physiology or actual craft behind its motion.** "Real" doesn't mean "photorealistic" — reve.com's whole point is that restraint reads as more credible than decoration. Two paths, in order of effort:

### 3.1 Path A — Medical-editorial illustration (recommended first step, no new tools required)

Redesign each organ SVG to look like a **clean anatomical/editorial illustration** — think the style used in Headspace's body illustrations, Complete Anatomy's app UI, or the "isometric organs" illustration sets you'll find searching Dribbble/Behance for **"flat anatomy illustration"** or **"medical editorial illustration"**. Concretely:

1. **Remove all faces.** No eyes, no mouths, no blush, no sweat drops. An organ that doesn't need a face to be readable is automatically less "cartoon toy," more "diagram that's alive."
2. **Keep the health ring** around each organ — that's your state indicator now, doing the job the face used to do.
3. **Communicate state through physiologically-motivated motion instead of expression**:
   - Heart: beat *rate* (not squash amount) maps to blood pressure — a real heart doesn't get "wider," it beats faster under stress. Animate `transform: scale()` subtly (1 → 1.03, not 1 → 1.18) but let **duration** carry the signal (300ms beat = stressed, 800ms = calm).
   - Lungs: expansion *rate and depth* maps to the bullying/career-concern composite, same principle — subtle scale, timing communicates state, not a cartoon gasp.
   - Brain: a soft internal glow/opacity pulse mapped to anxiety+depression composite, not a change in facial expression.
   - Eye: pupil dilation and a genuine eyelid-close animation (this one's already closest to "real" in the current code — keep the eyelid-droop mechanic, drop the face-emotion framing around it).
   - Stomach: the fuel-gauge bar concept is good and not cartoonish — keep it, drop the face.
4. **Kill the joke speech bubbles entirely.** Replace `PHRASES` in `mascot.js` (the "My anxiety is spiking! 🤕" lines) with a single-word clinical status label per organ: `Optimal` / `Stable` / `Elevated` / `Strained` — mono font, small, quiet, appears on hover only (keep the hover-reveal mechanic, it's a fine pattern — just change what it says).
5. **Redraw the SVG paths themselves** in a more considered, less "clip-art" style: fewer, more confident curves; a restrained 2-tone gradient fill per organ using the mood palette instead of each organ having its own unrelated brand color (currently purple brain / red heart / cyan lungs / orange stomach — unify them under the shared mood system so the *whole crew* shifts color together under stress, which will actually read as more "alive" and connected than five independently-colored mascots).
6. **Where to source/redraw**: You (or a designer on Fiverr/Upwork/Dribbble "hire me") can trace over reference anatomy line art, or use **Reve itself** (`reve.com` — since you referenced it, it's genuinely good for exactly this: generating clean, consistent-style flat illustration sets from a text prompt like *"minimal flat vector illustration of a human heart, no face, two-tone gradient, medical editorial style, transparent background"*) to generate a **consistent set of 5 organ illustrations in one style pass**, then hand-trace/simplify the output into clean SVG paths (a generated image is a starting *reference*, not something to ship raster — redraw as vector so it stays crisp and animatable).

### 3.2 Path B — Rigged animation with Rive (upgrade path, more effort, most "alive" result)

If you want the organs/buddy to feel *genuinely* alive rather than "well-drawn but still tweened divs," the real unlock is **[Rive](https://rive.app)**: a free tool (desktop app + web runtime) built exactly for this — designers rig a vector character with bones/meshes and state machines, then drive that state machine from your app's real data (stress score, BP, etc.) via a tiny JS runtime (`@rive-app/canvas`).

- This replaces `anime.js` path-morphing (which is what's making the current mouth/eye animations feel stiff and puppet-like) with actual interpolated skeletal animation — squash, stretch, secondary motion (things settling, overshooting slightly, following through) — the actual ingredients of "alive" motion in animation.
- Concretely: design one organ (start with the heart, it's the simplest) in Rive with 2–3 states (calm/moderate/high), export the `.riv` file to `frontend/assets/rive/`, wire it up with `new rive.Rive({ src: 'assets/rive/heart.riv', canvas, stateMachines: 'Stress', autoplay: true })` and drive its input from `state.predictions.stress` on every update instead of calling `anime()` on SVG path `d` attributes.
- Do this for the buddy first if you only have time for one — it's the single element most responsible for the "cheap mascot" feeling because it's the only one that's supposed to feel like a character with agency, not a data-viz element.

### 3.3 The buddy specifically

The chibi-robot-that-chases-your-cursor pattern is the biggest single "fake" tell. Redesign direction:

1. **Stop the constant cursor-chase.** Give the buddy a fixed home position (bottom-right, as it visually defaults to) and only move/animate it when it has something to *do* — reacting to a slider change, reacting to a new prediction, prompting a breathing break. Idle = it rests quietly at home with a slow, subtle breathing-scale loop (not tracking the mouse pixel-by-pixel).
2. **Simplify the character.** The current "chibi robot with visor" is a generic character-design trope. Two credible directions:
   - **Minimal abstract mark**: a soft glowing orb/blob (a single shape, mood-colored, with a subtle noise/breathing distortion) — closer to how Notion AI or ChatGPT's own subtle "thinking" indicators behave: present, responsive, never the visual star of the page. Easiest to build well with plain SVG/CSS, no illustration skill required.
   - **A simple, considered character** (if you want a "buddy" with personality) redrawn once, properly, in the same medical-editorial style as the organs (so it visually belongs to the same "crew"), then rigged in Rive per §3.2.
3. **Always give the user an off switch.** Add a visible mute/hide toggle for the buddy (accessibility + basic respect for the user) — a small icon near the buddy or in a settings menu. This alone fixes one of the clearest "not-a-real-product" tells (real products let you turn off intrusive assistants; only prototypes force them on you forever).
4. **Rewrite its voice.** Drop "Push!", "Pulling...", "Heavy!" (mid-drag) and the exclamation-heavy mood lines. A calmer, sparser voice reads as more trustworthy: short, declarative, no more than one line, mono font matching the rest of the system's "system voice" (this also matches `presenter.html`'s existing `.caption.buddyline` style — reuse it).

---

## 4. Step-by-step build order

Work in this order. Each phase is independently shippable/testable — don't try to do everything at once.

### Phase 0 — Project hygiene (30–60 min)

1. `git init` in the project root; add a `.gitignore` covering `.venv/`, `**/node_modules/`, `__pycache__/`, `*.pyc`, `temp_test/node_modules/`.
2. Delete or archive `untitled0.py`, `untitled0 (1).py`, and `multi_objective_model.joblib` — confirm first (`grep -r multi_objective_model backend/`) that nothing loads them (already confirmed in this audit: nothing does). Move the model-training notebooks into an `archive/notebooks/` folder if you want to keep them for reference rather than deleting outright.
3. Move `temp_test/` scratch scripts into a `tools/` folder (rename to something descriptive like `tools/visual-check/`) or delete if no longer needed — don't leave ad-hoc test scripts sitting at repo root.
4. Pin `backend/requirements.txt` versions: run `pip freeze` in the working `.venv` and lock exact versions actually used to train/serve the current `.pkl` files.
5. Write a short `README.md`: what the project is, how to run the backend (`uvicorn backend.main:app --reload`), how to open the frontend, which model files are canonical.
6. Add a favicon (`frontend/assets/favicon.svg` — a simplified version of the brand mark already in `dashboard.html`'s `.brand-icon` SVG works fine), reference it in every page's `<head>`.

### Phase 1 — Design tokens foundation (1–2 hrs)

1. Create `frontend/css/tokens.css` exactly as specified in §2.2.
2. Update the Google Fonts `<link>` in every HTML page's `<head>` to load `Newsreader`, `Space Grotesk`, and `JetBrains Mono` only (drop `Inter`):
   ```html
   <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;1,6..72,300&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
   ```
3. Download your chosen icon set's SVGs (Phosphor or Lucide) for the ~15 icons you actually need (brain, heart, lungs, eye, stomach, sleep, alert, check, play/pause, settings, mute, close, arrow, chevron, sparkle) into `frontend/assets/icons/`.
4. Add the `prefers-reduced-motion` global override from §2.4 to `tokens.css`.

### Phase 2 — Backend correctness fixes (1–2 hrs)

1. Add `Field(ge=..., le=...)` bounds to every field in `ProfileData` matching the slider min/max already defined in the HTML.
2. Add a `model_source: "trained" | "fallback"` key to the `/predict` and `/stream` response payloads so the frontend can visibly flag when it's not using the real model (e.g., a small "simulated" badge).
3. Replace the relative `MODEL_DIR = os.path.join(os.path.dirname(__file__), "..")` with an explicit, documented path (or an environment variable `MODEL_DIR` with that as the default), and fail loudly (log + a `/health` field) rather than silently degrading, if models don't load.
4. Restrict CORS `allow_origins` to explicit values before any real deployment (keep `["*"]` fine for local dev, just don't ship it that way).
5. Add a `simulated: true` flag to every `/stream` payload and surface it in the dashboard UI near the "Live Stream" toggle so it's honest about being synthetic data.

### Phase 3 — Shared layout / de-duplication (2–4 hrs)

Since there's no build tool, the pragmatic no-framework fix is a tiny static include step. Two options, pick one:

- **Option 1 (simplest, no new dependency)**: write the header/nav markup once in a `partials/nav.html` file and a ~15-line Node or Python script (`tools/build.js` or `tools/build.py`) that string-replaces a `<!-- NAV --> ` placeholder in each page at "build" time, writing output to a `dist/` folder you actually deploy. Keeps everything else exactly as-is (still no bundler).
- **Option 2 (if you're open to a light framework)**: introduce **Astro** or **11ty** purely for HTML templating/partials (not for the interactive dashboard logic, which stays as plain JS modules) — genuinely the standard, low-overhead tool for "static multi-page site with shared header," and worth it if you'll keep adding pages.

Either way: **write the nav/header markup exactly once**, referenced everywhere.

### Phase 4 — Rebuild `index.html` (landing page) (half day)

Apply reve.com's core lesson directly: cut decoration, let the message and one clear action carry the page.

1. Replace `.hero-badge` "SDG 3: Good Health & Well-being" pill with a small mono-font eyebrow label (no pill/glow), matching `presenter.html`'s `.wordmark`/`.chapter` treatment.
2. Rewrite the hero headline in the serif (`Newsreader`) for its emotional half ("Meet your inner crew" line) paired with `Space Grotesk` for the structural half — mirroring the font-role split from §2.3, not one uniform display font.
3. Replace the three emoji feature icons with the icon set from Phase 1.
4. Feature cards: flat surface per §2.6, remove `backdrop-filter`/glow.
5. Keep the three.js neural background but reduce `NODE_COUNT`/`EDGE_COUNT` (see Phase 10) and recolor its palette to the new `--mood` scale instead of hardcoded violet/mint/coral hex values in `three-scene.js`.
6. One primary CTA ("Launch Dashboard"), one quiet secondary text link ("Learn more") — drop the two-pill-buttons-side-by-side pattern in favor of reve.com's understated-link approach for the secondary action.

### Phase 5 — Rebuild `dashboard.html` shell (half day)

1. Swap `index.css`'s card/header/slider styles to the new token-driven flat style (§2.6).
2. Slider thumbs: keep the custom-thumb mechanic (it's fine), recolor from the mood scale instead of three unrelated slider-color classes (`slider-coral`/`slider-violet`/`slider-mint`).
3. Predictions panel: keep structure, apply new type scale (mono for values, Space Grotesk for labels).
4. Chart (`charts.js`): recolor from hardcoded `#6c5ce7`/`#a29bfe` to `var(--mood)` read at draw-time; this makes the chart automatically match the current stress state instead of always being violet regardless of what it's showing.
5. Add the "simulated data" badge next to the stream toggle (from Phase 2 backend change).
6. Add a visible settings/mute affordance (a small icon button in the header) that at minimum lets the user disable the buddy and reduce motion — wire it to add a `.reduced-motion` class on `<body>` that your CSS/JS checks alongside the OS-level `prefers-reduced-motion`.

### Phase 6 — Organs (1–3 days depending on path chosen)

Follow §3.1 (Path A, do this first) for all five organs:
1. Redraw/re-source each SVG without a face, in the shared two-tone mood-gradient style.
2. Update `mascot.js`: delete the `PHRASES` object and `showOrganSpeech` joke-line logic; replace with the clinical status-label mechanic described in §3.1.4.
3. Update each `update<Organ>()` function to drive beat/breath **rate + subtle scale** rather than mouth-path morphing and blush opacity.
4. Unify all five organs' fill gradients to derive from `var(--mood)` rather than five independent hardcoded palettes.
5. If pursuing Path B (Rive) afterward, start with just the heart as a pilot before converting all five.

### Phase 7 — Buddy (half day for Path A redesign, +1–2 days if rigging in Rive)

1. Replace the chibi-robot SVG with either the minimal orb mark or a redrawn character matching the organs' style (§3.3.2).
2. Rewrite `initBuddy()` in `mascot.js`: remove the permanent `mousemove` cursor-chase; keep a fixed home position with a subtle idle breathing loop; keep (and simplify) the "fly to slider/score and react" behavior for actual events, since that part is purposeful, not clingy.
3. Rewrite buddy dialogue lines (§3.3.4) — short, mono, calm, reusing `presenter.html`'s `.caption.buddyline` styling as the pattern.
4. Add the mute/hide toggle from Phase 5.

### Phase 8 — Unify `science.html` and finalize `presenter.html` as the reference (half day)

1. Delete `science.html`'s inline `<style>` block; move its `.science-card`/`.pipeline`/`.pipe-node` rules into a proper `frontend/css/science.css` built on `tokens.css`, replacing the violet/glassmorphism styling with the flat-surface system.
2. Audit `presenter.html` against the new `tokens.css` values and reconcile any small hex differences (its `--void`/`--mist`/`--dim` etc. should now literally point at the shared tokens rather than defining its own local copies) so all four pages provably share one palette.

### Phase 9 — Accessibility pass (half day)

1. Add visible `:focus-visible` outlines (`2px solid var(--mood)`, offset 2px) globally — currently there are none.
2. Add `aria-label`s to icon-only buttons (mute toggle, stream toggle icon state, breathing-guide dismiss).
3. Ensure every slider has a properly associated `<label for="...">` (verify current markup — likely has visible text labels already via `.vital-name`, just confirm `for`/`id` pairing is correct).
4. Verify text/background contrast for `--dim` (`#6f8698`) on `--void`/`--deep` meets WCAG AA (4.5:1) for body text sizes — nudge lighter if it fails a contrast checker (e.g., WebAIM's contrast checker).
5. Confirm the global `prefers-reduced-motion` rule from Phase 1 actually kills the three.js idle drift and anime.js infinite loops (three.js needs a manual JS check too — CSS media queries don't stop a `requestAnimationFrame` loop; gate the idle-drift math in `three-scene.js`'s `animate()` behind a `matchMedia('(prefers-reduced-motion: reduce)')` check, and reduce `pulseIntensity`/drift to 0 when true).

### Phase 10 — Performance pass (half day)

1. Reduce `NODE_COUNT` (400 → ~150) and `EDGE_COUNT` (600 → ~220) in `three-scene.js`, or pause the three.js render loop entirely when the tab is backgrounded (`document.visibilitychange`) and when the dashboard's organ cards are the focus (it's a landing-page background element, it doesn't need to run behind the whole dashboard too).
2. Cap devicePixelRatio (already done, `Math.min(devicePixelRatio, 2)` — good, keep it).
3. Consolidate the many separate `anime()` infinite loops in `mascot.js`'s `startIdleAnimations()` into fewer, coordinated timelines where possible, and gate all of them behind the reduced-motion check from Phase 9.
4. Lazy-init the three.js scene only when `#three-container` is actually in viewport (landing page hero) rather than unconditionally on `DOMContentLoaded`.

### Phase 11 — QA checklist before calling it done

- [x] Every page loads `tokens.css` and no page defines its own competing `:root` color variables — verified: all 4 pages load it; `index.css`'s `:root` is a documented legacy-alias block (Phase 5, for the not-yet-restyled organ/buddy rules), `presenter.html`'s is a 2-line alias (`--synapse`/`--ember` → shared mood tiers, Phase 8).
- [x] Zero emoji remain as structural icons — full sweep across every `.html`/`.js`/`.css` file found none. The only match anywhere (`presenter.html`) is `←`/`→` inside a `title="Previous line (←)"` keyboard-shortcut hint, already paired with a proper `aria-label` — not the anti-pattern.
- [x] Zero `backdrop-filter: blur()` + colored glow combos remain — 3 uses of `backdrop-filter` remain (`landing.css` sticky nav, `index.css` breathing-guide overlay scrim, `presenter.html`'s intro gate scrim), all neutral blur with no colored glow paired — legitimate modal/nav blur, not the removed card-glassmorphism pattern.
- [~] All buttons are one of exactly two variants — **not literally true**, and worth being honest about: `.btn-primary`/`.btn-secondary` (landing CTAs) are the canonical pair, but `.btn-ghost` (dashboard toolbar link), `.btn-icon` (icon-only toggles), and `.btn-stream` (toggle w/ active state) also exist. These are legitimate distinct *component types* (icon-only controls and stateful toggles aren't expressible as a text-button primary/secondary pair), and all draw from the same tokens (`var(--line-strong)` borders, `var(--dim)`/`var(--mist)` text, 10px radius, same transition timing) — so the *visual language* is unified even though the class taxonomy is 5 names, not 2. Flagging rather than silently checking this box.
- [x] `prefers-reduced-motion: reduce` visibly stops all looping animation, including three.js drift — verified via DOM check (toggle sets `html.reduced-motion`) and code review of the `matchMedia`/class checks added to `three-scene.js` and `mascot.js` in Phase 9. Exception (intentional): the breathing-guide's pacing circle keeps animating, since that motion is the exercise, not decoration.
- [x] Buddy has a visible, working mute/hide control and no longer tracks the cursor at all times — verified via screenshot: clicking "Hide companion" removes it from the page; `initBuddy()` no longer attaches a `mousemove` listener.
- [x] Organs have no faces; status communicated via ring color + rate/timing + a mono status word only — verified via screenshot in both calm and high-stress injected states.
- [x] Backend `/predict` and `/stream` responses include a `model_source`/`simulated` flag and the UI visibly reflects it — **was only half true until this pass**: `simulated` was wired to the UI in Phase 5, but `model_source` was fetched from the API and silently discarded in `api.js`, never reaching the dashboard. Fixed here: `state.predictions.model_source` is now populated from both `/predict` and `/stream`, and a red "Fallback model" badge appears next to "Simulated data" whenever it's not `"trained"` — verified with a screenshot showing both badges.
- [x] `ProfileData` rejects out-of-range values — `POST {"anxiety_level": 999}` returns `422` with a clear validation message (confirmed live).
- [~] Lighthouse run on `dashboard.html` — **not run**: Lighthouse isn't installed in this environment and pulling it in would mean a large fresh dependency download just for this one check. Reasoned assessment instead: performance-favorable (no raster images anywhere, reduced three.js particle counts, capped DPR, `visibilitychange`-gated render loop) but two external CDN dependencies (three.js, anime.js from jsdelivr) are a known, unaddressed cost. Accessibility work in Phase 9 was substantial but unverified against a real axe/Lighthouse run — recommend actually running Chrome DevTools → Lighthouse on `dashboard.html` yourself; it's one click and gives a real number instead of my estimate.
- [x] Contrast-checked all text/background pairs at AA — computed by hand in Phase 9: `--mist`/`--dim` pass comfortably (~13:1 / ~5:1 on `--void`); `--faint` is intentionally sub-AA and now documented as reserved for decorative micro-labels only, after moving the one place that actually needed AA (the simulated-data disclosure) to `--dim`.
- [x] `git log` shows real incremental commits, not one giant "redesign" commit — 11 commits, phase-ordered (`git log --oneline`). Note: since nothing was committed *during* the actual work, git can only snapshot each file's current content — files touched by a single phase got a clean phase-only commit, but files touched across many phases (`dashboard.html`, `index.css`, `mascot.js`) could only be attributed to one commit each (their most defining phase), carrying later phases' edits to them baked in silently. Each such commit says so explicitly in its message. This is the closest a retroactive reconstruction can get to true incremental history — doing this live, committing after each phase, avoids the problem entirely next time.

---

## 5. Reference downloads

You asked me to flag when reference material is worth downloading rather than just described. I did **not** download or save any images/screenshots from reve.com or other sites in this pass — I only analyzed their structure via a text fetch. If it would help to have actual visual references on hand while you build (screenshots of reve.com's hero/section layout, Linear's dashboard chrome, an Awwwards "Minimal" collection page, or Dribbble/Behance search results for "flat anatomy illustration"), say the word and I'll pull those down into a `references/` folder in the project so you have them side-by-side while implementing. I'd rather ask than fill your repo with screenshots you didn't want.

## 6. Open decisions worth a quick answer before you start

1. **Path A vs Path B for organs/buddy** (§3.1 vs §3.2) — Path A is a CSS/SVG-only redesign doable this week; Path B (Rive rigging) is the more genuinely "alive" result but is a multi-day illustration+animation investment, possibly worth outsourcing the character design.
2. ~~**Static build step or not** (§Phase 3 Option 1 vs 2)~~ — **Resolved: Option 1.** `tools/build.js` (no dependencies) resolves `<!-- @include nav --> ` against `frontend/partials/nav.html` and writes the result to `dist/`, which `backend/main.py` now serves. Run `node tools/build.js` (or `--watch`) after editing anything under `frontend/`. See `README.md` → "Frontend build".
3. **Light mode** — this plan specs dark-only (matching the current app and `presenter.html`). Confirm that's still the intent before Phase 1.

---

*Companion visual style guide (color tokens, type specimens, component previews, before/after organ & buddy concepts) is published separately — see the artifact link in the same reply as this document.*
