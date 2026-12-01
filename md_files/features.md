# Filation Homepage — Complete Feature Specification

Every model working on this project MUST read this file before making changes and verify every feature below before concluding.

---

## 1. Build, Bundling & Tooling
- **Vite + Tailwind CSS + PostCSS:** `vite.config.ts`, `tailwind.config.js`, and `postcss.config.js` must resolve properly from the project root so `npm run build` outputs compiled Tailwind CSS (significantly larger than `0.12 kB`).
- **Asset Bundling (12 Required Original Assets):**
  - `src/assets/logos/main-logo.png` (imported via ES module in `Header.jsx`)
  - `src/assets/logos/category-logo.png` (imported via ES module in `CategoryLogo.jsx`)
  - `src/assets/backgrounds/background-1.png` through `background-10.png` (imported via ES modules in `src/data/categories.js`)
  - All 12 PNGs must appear in `dist/assets/` after `npm run build` with zero 404s.
- **Linting:** `npm run lint` must run cleanly with zero errors (`eslint` installed and configured).
- **Security:** `index.html` must include a strict Content-Security-Policy `<meta>` tag, and no unsafe DOM/HTML sinks (`dangerouslySetInnerHTML`, `eval`, `innerHTML`) may exist.

---

## 2. Header & Branding (`src/components/Header.jsx`)
- Fixed minimal top header (`z-50`) rendered in `App.jsx`.
- Displays the original `main-logo.png` with preserved proportions and transparency.
- Remains legible across all 10 day-to-night backgrounds without overlapping the central carousel.
- No extra SaaS navbars, sidebars, login, pricing, or dashboard controls.

---

## 3. Data Architecture (`src/data/categories.js` & `src/data/environmentStages.js`)
- **`src/data/categories.js`:** Exports all 10 categories in order (`01` Images, `02` PDFs, `03` Documents, `04` Presentations, `05` Spreadsheets, `06` Text Files, `07` Data Files, `08` Web Documents, `09` E-books, `10` Fonts) with `id`, `number`, `title`, `description`, `color`, and `background` (ES import).
- **`src/data/environmentStages.js`:** Exports 10 environmental stages (`0`–`9`) defining `sunPos` (`x`, `y`), `sunOpacity`, `moonPos` (`x`, `y`), `moonOpacity`, `starOpacity`, and `skyTint`.

---

## 4. Category Logo & Card (`CategoryLogo.jsx` & `CategoryCard.jsx`)
- **`CategoryLogo.jsx`:** Uses CSS `maskImage` with the original `category-logo.png` and `backgroundColor: color` so the exact folded-F shape is tinted cleanly for all 10 category colours.
- **`CategoryCard.jsx`:** Renders `<CategoryLogo color={category.color} />`, `category.number` (`01`–`10`), `category.title`, `category.description`, and subtle active/inactive visual hierarchy without excessive glow/borders.

---

## 5. 3D GSAP Carousel (`App.jsx` / `CategoryCarousel.jsx` & `carouselAnimations.js`)
- Uses GSAP as the primary animation engine.
- **GSAP Lifecycle:** Creates `gsap.context()` once on mount for unmount cleanup — NEVER calls `ctx.revert()` on every `activeIndex` change (which snaps transforms back to 0).
- **True 3D Spatial Arrangement:** Uses CSS `perspective`, `transform-style: preserve-3d`, `translate3d` / `x`, `rotateY`, `translateZ`, and `scale`.
  - Centre card (`offset === 0`): largest, facing viewer, highest `zIndex`, full opacity.
  - Left (`offset === -1`) and Right (`offset === +1`) neighbours: smaller, shifted left/right, angled with `rotateY`, reduced prominence, partially visible.
  - Remaining cards smoothly hidden/positioned behind.
- **Continuous Looping:** Seamless wrap-around between slide 10 and slide 1 in both directions using signed wrapped offsets (`-5` to `+5`) so 10 → 1 and 1 → 10 step 1 slot instead of spinning 360°.

---

## 6. Background Scenes (`src/components/BackgroundScenes.jsx`)
- Maps `background-1.png`–`background-10.png` sequentially to the 10 categories.
- **Preloading:** Preloads all 10 background images on mount (`new Image()`) to prevent blank frames or loading flashes.
- **GSAP Crossfade:** Smoothly crossfades opacity between consecutive scenes in sync with the carousel, cleaned up via `gsap.context()` on unmount.

---

## 7. Celestial Day-to-Night System (`src/components/CelestialLayer.jsx`)
- **Sun:** Independently rendered SVG/CSS sun animated smoothly in `x`/`y` position and `opacity` across the sky via GSAP.
- **Moon:** Independently rendered SVG/CSS moon animated smoothly in both `x`/`y` position and `opacity` (fading in as evening/night arrives, coordinated with the sun).
- **Stars:** Memoized (`useMemo`) star positions/sizes/opacities (no `Math.random()` inside JSX render), fading in during night stages with subtle CSS twinkling.
- **Atmospheric Sky Tint:** Animated `skyTint` overlay from `environmentStages.js`.
- **GSAP Cleanup:** Uses a single mount-level `gsap.context()` or safe tween replacement (no per-slide `ctx.revert()` snap-back).

---

## 8. Navigation, Indicators, Memory & Accessibility (`useCarousel.js` & `CarouselIndicators.jsx`)
- **Wheel Navigation:** `{ passive: false }` listener calling `e.preventDefault()`, delta threshold to ignore trackpad noise, ref-based lock (`isLockedRef`) so `window` listeners are never torn down/re-attached per scroll.
- **Timer Cleanup:** Clears any `setTimeout` lock timer on unmount.
- **Keyboard Navigation:** `ArrowRight` (next) and `ArrowLeft` (previous).
- **Mobile Touch Navigation:** Horizontal swipe (`touchstart` / `touchend`) support.
- **Indicators (`CarouselIndicators.jsx`):** Displays 10 clickable/accessible indicator buttons (using `lucide-react` icons where appropriate) synced to `activeIndex` and `categories[activeIndex].color`.
- **Responsive Design & Reduced Motion:** Works cleanly on desktop, tablet, and mobile without header overlap, and respects `prefers-reduced-motion`.
