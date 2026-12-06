# Save Point Log

## 2026-12-01 — Full Integration & Bug Fixes
- **src/App.jsx**: Wired `Header`, `BackgroundScenes`, `CelestialLayer`, `CategoryCard` (inside 3D carousel), and `CarouselIndicators`. Fixed GSAP lifecycle bug by removing per-slide `ctx.revert()` and implemented true 3D spatial logic (`perspective`, `rotateY`, `translateZ`).
- **src/components/Header.jsx**: Created to display `main-logo.png` at the top.
- **src/components/CategoryLogo.jsx**: Created to render the folded-F logo using CSS `mask-image` tinted with category colors.
- **src/components/CategoryCard.jsx**: Updated to render `CategoryLogo`, `category.number` (01-10), title, and description.
- **src/components/BackgroundScenes.jsx**: Fixed GSAP crossfade lifecycle and added image preloading on mount to prevent flashes.
- **src/components/CelestialLayer.jsx**: Completely overhauled. Rendered independent Sun and Moon with coordinate-based animations from `environmentStages.js`. Memoized stars to prevent re-render jumps and added twinkling.
- **src/components/CarouselIndicators.jsx**: Created interactive navigation dots with `lucide-react` support.
- **src/hooks/useCarousel.js**: Added `goToIndex`, touch swipe support, horizontal wheel navigation with `{ passive: false }`, and timer cleanup on unmount. Respects `prefers-reduced-motion`.
- **src/data/environmentStages.js**: Added `moonPos` coordinates for all 10 stages.
- **eslint.config.js**: Configured ESLint v9 for React/GSAP project.
- **index.html**: Added strict Content-Security-Policy meta tag.
- **package.json**: Added required ESLint plugins to `devDependencies`.

---

## 2026-12-01 — Final 5-Bug Fix
- **src/components/BackgroundScenes.jsx**: Fixed `cat.bg` → `cat.background` (was `url(undefined)`). Replaced per-slide GSAP timeline with mount-level `gsap.context()` using `overwrite: 'auto'`.
- **src/components/CategoryCard.jsx**: Fixed `String(category.id).padStart(2, '0')` → `category.number` (was printing 'images', 'pdfs', etc. instead of '01'–'10').
- **src/components/CelestialLayer.jsx**: Fixed `shadow` → `boxShadow` on sun and moon (invalid CSS property). Removed per-slide `ctx.revert()` from `useEffect([activeIndex, stars])`; now uses mount-level `gsap.context()` with cleanup only on unmount. Stars memoized with `useMemo` (no `Math.random()` in render).
- **src/App.jsx**: Removed per-slide `ctx.revert()`; single mount-level `gsap.context()` for unmount cleanup only. Added signed wrapped offsets for smooth 10 → 1 wrap-around (1 slot step instead of 360° spin). Replaced invalid Tailwind class `transform-style-3d` with `style={{ transformStyle: 'preserve-3d' }}`.

---

## 2026-12-01 — Final 3-Bug Fix
- **vite.config.ts**: Added `server: { host: 'localhost', port: 5173, open: true }` for auto-open browser.
- **src/App.jsx**: Removed `<CarouselIndicators />` from render. Reduced carousel card footprint to `w-[72vw] max-w-[360px]`, tighter spacing `x: offset * 260`, scale `1.05` active, `0.8` neighbors.
- **src/components/CategoryCard.jsx**: Reduced padding to `p-5`, smaller heading `text-3xl md:text-4xl`, smaller number label `text-xs`.
- **src/hooks/useCarousel.js**: Fixed scroll freeze deadlock. Removed `activeIndex` from listener `useEffect` deps. Added `navigateRef`/`goToIndexRef` for stable callbacks. Clear previous `lockTimer` before starting new one. Timer cleanup only on unmount in separate `useEffect([], ...)`. Kept `{ passive: false }` on wheel, keyboard, and touch navigation.
- **src/data/environmentStages.js**: Replaced solid opaque `skyTint` hex values with subtle translucent `rgba` tints so background illustrations remain clearly visible.
- **src/components/CelestialLayer.jsx**: Fixed wrap-around detection using `prevIndexRef` (only triggering exit-right/enter-left on true `9 -> 0` and `0 -> 9` transitions), initialized orb position/color on mount, and removed unused `useMemo`.
- **src/components/BackgroundScenes.jsx**: Restored background image preloading on mount, removed conflicting React inline `opacity` styles, and used `prevIndexRef` for layered GSAP scale+blur reveal.
- **src/App.jsx**: Fixed outgoing card detection using `prevIndexRef` and mount-level `gsap.set` initialization.
- **.gitignore**: Created to exclude `node_modules/`, `dist/`, `.env*`, and logs for local Git versioning.
- **src/hooks/useCarousel.js**: Added velocity-sensitive wheel/drag/swipe step calculation (`1`–`3` slides based on distance & speed) and a 3-second auto-advance interval that resets on manual navigation and pauses when `isPaused` is true.
- **src/data/categories.js**: Aligned all 10 categories to the visual character's age progression from childhood (`01 Images`) to old age (`10 PDFs`).
- **src/App.jsx & src/components/CelestialLayer.jsx**: Connected `isSearchOpen` state so auto-shift pauses while the search bar is open.
- **src/components/CategoryCard.jsx & src/App.jsx**: Added 3-slot icon-rail transitions where previous/next categories render as small clickable `CategoryLogo` icons on the left and right of the active center card, smoothly popping in/out with GSAP on wheel, drag, swipe, keyboard, and 3s auto-shift.
- **src/data/environmentStages.js & src/components/CelestialLayer.jsx**: Increased orb size to `w-20 h-20`, lowered opacity (`0.45`–`0.58`), added smooth radial-gradient + soft edge blur, and curved the path into an upper-sky compass arc (`top: 18% -> 7% -> 18%`) clear of the center carousel.
- **src/data/environmentStages.js & src/components/CelestialLayer.jsx**: Refined sun into a bright golden-white core with warm orange outer fade, sharpened moon edges, and generalized wrap-around exit-right/enter-left detection.
- **src/App.jsx & src/components/CategoryCard.jsx**: Made all 10 categories simultaneously visible in a continuous horizontal loop inside translucent glass boxes, with seamless back-side wrapping.
- **src/hooks/useCarousel.js**: Replaced step-jumping & lockouts with free continuous wheel/drag/touch stepping (`±1` per threshold).
- **src/main.jsx**: Enabled `gsap.ticker.lagSmoothing(0)` and `gsap.defaults({ force3D: true })` for native refresh-rate (VSync) GPU compositing.
- **src/components/BackgroundScenes.jsx**: Removed heavy 4K `blur()` filter animation, added `img.decode()` preloading, and switched to monotonic `zCounterRef` layering so rapid/continuous scrolling never snaps or drops frames.
- **src/components/CelestialLayer.jsx**: Stored the active orb timeline in `orbTlRef` and killed any previous timeline/tweens immediately on `activeIndex` updates so rapid scrolling never causes delayed `.set()` callbacks to yank or tweak the sun/moon position.
- **src/data/categories.js**: Added `tools` array (10 tools per category, 100 total).
- **src/components/CategoryWorkspace.jsx**: Created GSAP zoom-in/zoom-out category workspace overlay with blurred background preservation, `X` close button, 10-tool grid, and tool-level Upload/Drop/Paste view.
- **src/hooks/useCarousel.js & src/App.jsx**: Added `isDisabled` support and wired clicking the active center card to open `CategoryWorkspace`.
- **src/data/categories.js**: Added `shortName` to all 100 tools for clean heading-only tool cards.
- **src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Implemented live client-side HTML5 Canvas image processing (Convert, Resize, Compress with target KB + Lossy/Lossless, Crop, Rotate & Flip, Watermark, Filters) with top Download button, Before → After center preview, and minimal bottom controls + hover `i` tooltips.
- **src/components/CategoryWorkspace.jsx**: Adjusted outer inset & subtle blur, removed circle around `X`, removed dots/body text from tool cards, and added `z-50` hover `i` tooltips.
- **src/App.jsx & src/components/CategoryWorkspace.jsx**: Implemented browser-session Safe Space (`safeSpaceByCat`) with Upload/Drop/Paste/URL input, selectable thumbnail strip, `+` Add More button, delete per item, and automatic cleanup on tab close; expanded workspace inset to `p-2.5 sm:p-4 md:p-5`.
- **md_files/features.md**: Updated with the complete 100-tool catalog across all 10 categories and cleaned up legacy entries.
- **src/utils/textDataProcessor.js & src/utils/docFontProcessor.js**: Implemented client-side processing for all 90 non-image tools across Text, Web, Data, Spreadsheets, Fonts, E-books, Presentations, Documents, and PDFs.
- **src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Added `removeBackgroundSimple` and `imageToPdf` (valid PDF binary) with PDF Ready preview support.
- **src/components/UniversalToolEditor.jsx & src/components/CategoryWorkspace.jsx**: Wired all 9 remaining categories to live Before → After editors with top Download and simplified bottom controls.
- **src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Expanded `img-convert` to 8 formats (`JPG`, `PNG`, `WebP`, `AVIF`, `GIF`, `BMP`, `ICO`, `SVG`) with real ICO/SVG binary/markup generation.
- **src/utils/textDataProcessor.js & src/components/UniversalToolEditor.jsx**: Expanded `data-convert` (`XML`, `YAML`, `TOML`, `CSV`, `JSON`) and added multi-format target selectors across Text, Fonts, E-books, Presentations, Documents, and Spreadsheets.
- **vite.config.ts, package.json & src/tests/allTools.test.js**: Added Vitest v2 (`npm test`) and verified all 100 tools across all categories and formats.
- **src/components/CategoryWorkspace.jsx**: Removed URL input, added Safe Space multi-select + Select All, and rendered tool editors inside a second smaller nested popup (`z-50`).
- **src/components/ManualBgCanvas.jsx**: Added interactive canvas for `Remove BG` with Manual `Erase`/`Restore` dropdown, Brush size, Zoom (`1x`–`3.5x`), and Undo.
- **src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Upgraded all 10 Image tools (10 Convert formats, 10 Resize units + OR Target KB without spinner arrows, Lossy+Lossless Target KB, non-distorting Crop+Zoom/Pan, Angle slider, 10-format `To Other Format` + PDF Target KB, 5 Watermark types + Delete Watermark, and 20 Filter options).
- **src/index.css & src/tests/allTools.test.js**: Added `.no-spinners` CSS rule and expanded Vitest coverage for all new Image capabilities.
- **src/components/CategoryWorkspace.jsx & src/components/ImageToolEditor.jsx**: Expanded nested tool popup to nearly match the first popup's size, lightened its glass & backdrop blur (`bg-black/35`, `backdrop-blur-[2px]` outer), and compacted the bottom control bar.
- **src/components/CategoryWorkspace.jsx**: Isolated 1st popup GSAP animation to mount-only, set 2nd popup inset to `p-5 sm:p-8 md:p-10` (exact equal step from 1st popup), removed extra backdrop dimming (`bg-transparent`), and added smooth zoom-out on close (`handleCloseTool`).
- **src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Added optional Target Size dropdown (`Original` / presets / `Custom KB`) to `Convert` so any output format (e.g. PNG at 70 KB) can target a specific KB size.
- **src/components/ImageToolEditor.jsx**: Upgraded from single-file preview to multi-image Before → After preview rows for every selected Safe Space file, with individual download buttons and batch `Download All`.
- **src/data/categories.js, src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Consolidated Images into 5 tools (`Convert`, `Resize`, `Edit` [Crop/Rotate/Filters], `Remove BG`, `Watermark & EXIF` with detected-watermark dropdown + EXIF strip), added `Save` button per image row, synchronized numeric inputs on all sliders, centered Crop Zoom (`-100..+100`), and Target KB across tools.
- **src/components/CategoryWorkspace.jsx**: Changed tool selection cards to centered `aspect-square` tiles (`max-w-[165px]`).
- **src/components/ImageToolEditor.jsx**: Implemented ~68%/32% split layout with switchable Right/Left sidebar (`sidebarSide`) and `SettingRow` directional alignment (labels right/controls left on Right side; labels left/controls right on Left side).
- **src/components/CategoryWorkspace.jsx**: Enlarged Safe Space thumbnails to `h-20 w-20` and tool squares to `max-w-[220px]`.
- **src/utils/imageProcessor.js & src/components/ImageToolEditor.jsx**: Added format descriptions to `CONVERT_IMAGE_FORMATS`, rendered Convert formats as a 5×2 grid with hover `i` tooltips, added matching white `Download` button on the right of every image row, and added `Select All` vs `Individual Mode` per-image settings.
- **src/components/CategoryWorkspace.jsx & src/components/ImageToolEditor.jsx**: Enlarged tool squares (`lg:max-w-[260px]`), widened options sidebar (`md:w-[37%]`), added `SidebarSection` grouping, larger controls, and responsive smartphone-stacked vs laptop/desktop split layout.
- **src/data/categories.js**: Consolidated all 9 remaining categories to 5 high-impact tools each (50 tools total across 10 categories).
- **src/components/UniversalToolEditor.jsx & src/components/CategoryWorkspace.jsx**: Rebuilt `UniversalToolEditor` to match `ImageToolEditor` (multi-file Before -> After previews, matching white per-file `Download` button, `Select All` vs `Individual Mode`, switchable `Left`/`Right` `SidebarSection` panel, and 2-column format grids with hover `i` tooltips).
- **src/utils/textDataProcessor.js, src/utils/docFontProcessor.js & src/tests/allTools.test.js**: Updated processors and Vitest assertions for all 50 consolidated tools.
- **src/utils/pdfProcessor.js, src/components/PdfToolEditor.jsx & src/components/CategoryWorkspace.jsx**: Built full client-side PDF studio using `pdfjs-dist`, `pdf-lib`, `docx`, and `jszip` (8-format Convert with real DOCX, draggable/number-shuffle Merge & Split, 10-option Compress, live PDF Watermark Add/Delete, and Protected Self-Destruct/Timer Vault + OCR).
- **index.html & src/tests/allTools.test.js**: Updated CSP `worker-src` for PDF.js and added PDF studio Vitest tests.
- **src/utils/pdfProcessor.js & src/components/PdfToolEditor.jsx**: Upgraded PDF->DOCX to generate editable paragraphs, bold headings, and bordered multi-column tables without redundant page screenshots; fixed PDF Watermark Y-coordinate + added Color selector and instant live overlay preview; added OCR Language, Output, Layout, and Cleanup options.
- **src/utils/pdfProcessor.js & src/components/PdfToolEditor.jsx**: Preserved exact PDF fonts (`mapPdfFontFamily`), sampled per-run foreground colors (`sampleTextColorHex`), 2pt Y-bucket line grouping with `item.width` spacing/indentation, and individual embedded raster image extraction (`embeddedImages` via `page.getOperatorList()` + `page.objs.get()`) in both generated `.docx` files and the live right-hand DOCX preview.
- **src/utils/pdfProcessor.js & src/components/PdfToolEditor.jsx**: Upgraded PDF->DOCX conversion and live preview to 1:1 page geometry (`page.size` + zero margin), `page.commonObjs` font resolution, canvas-calibrated `characterSpacing`/`letterSpacingPt` and half-point font sizes, `TabStopType.LEFT` column positioning, exact vertical `before`/`LineRuleType.EXACT` spacing, CTM-positioned `floating` embedded images, and `cqw`-scaled `(x%, y%)` live preview.
- **src/utils/pdfProcessor.js & src/components/PdfToolEditor.jsx**: Added client-side PDF vector rectangle/line extraction (`vectorRects`, `vectorLines` via `OPS.constructPath`), `behindDocument` floating shape layers in `.docx`, `FrameAnchorType.PAGE` editable Word `frame`s for zero-drift `(x, y)` text positioning, horizontal glyph `scalePct` calibration, and vector shape rendering in the live DOCX preview.
- **src/components/UniversalToolEditor.jsx**: Aligned all remaining 8 categories (`ebooks`, `presentations`, `text`, `web`, `data`, `spreadsheets`, `fonts`, `documents`) to `PdfToolEditor`'s UI/UX — card header bars with right-aligned `Download`, tall `max-h-72` white-page/table/SVG/font Before -> After previews, draggable & number-shuffle `Merge`/`Split` cards, and synchronized slider + numeric sidebar controls.
- **server/pngEncoder.js, server/pdfLayoutEngine.js & server/index.js**: Built free zero-native-dependency Node.js backend (`GET /api/health`, `POST /api/pdf/to-docx`) running the server-side PDF-to-DOCX layout engine (`pdfjs-dist/legacy` + `docx` + `zlib` PNG encoder).
- **src/utils/pdfProcessor.js, vite.config.ts, package.json & scripts/dev-all.mjs**: Wired `/api/pdf/to-docx` with automatic in-browser fallback, added Vite `/api` proxy to `127.0.0.1:3001`, and configured `npm run dev` to start both backend and frontend together.
- **src/components/UniversalToolEditor.jsx & server/index.js**: Hardened against XSS and API exposure per `security-checklist` — replaced `dangerouslySetInnerHTML` SVG preview with safe `<img>` data-URI rendering, added explicit localhost CORS allowlist, security headers (`nosniff`, `DENY`, `no-referrer`, `no-store`), `%PDF-` magic-byte validation, and non-leaky error responses.
