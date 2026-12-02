# Filation Homepage & Workspace — Complete Feature Specification

Every model working on this project MUST read this file before making changes and verify every feature below before concluding.

---

## 1. Build, Bundling & Tooling
- **Vite + Tailwind CSS + PostCSS:** `vite.config.ts`, `tailwind.config.js`, and `postcss.config.js` resolve from the project root so `npm run build` outputs compiled Tailwind CSS.
- **Asset Bundling:**
  - `src/assets/logos/category-logo.png` (imported via ES module in `CategoryLogo.jsx`)
  - `src/assets/backgrounds/background-1.png` through `background-10.png` (imported via ES modules in `src/data/categories.js`)
  - All assets bundle cleanly into `dist/assets/` with zero 404s.
- **Linting & Security:** `npm run lint` passes with zero errors and zero warnings. `index.html` includes a strict Content-Security-Policy `<meta>` tag.

---

## 2. Homepage Experience (Phase 1)
- **Minimal Viewport:** No top-left logo or top-right text on the homepage.
- **Background Scenes (`BackgroundScenes.jsx`):** Pre-decodes all 10 landscape PNGs on mount (`img.decode()`) and transitions via GPU-composited `opacity` + `scale` with monotonic `zCounterRef` layering.
- **Celestial Morphing Search Orb (`CelestialLayer.jsx`):** Single orb curving along an upper-sky compass arc (`top: 18% -> 7% -> 18%`), morphing from golden-orange **Sun** to crisp **Moon**, exiting right → entering left on `10 ↔ 1` wrap-around, and toggling a faint search bar on click.
- **Continuous 10-Category Loop (`App.jsx` & `CategoryCard.jsx`):** All 10 categories sit in translucent glass boxes simultaneously visible around the active center card, aligned to the character's age progression.
- **Free Continuous Input & 3s Auto-Shift (`useCarousel.js`):** Supports wheel, 4-way mouse-drag, 4-way touch-swipe, keyboard arrows, and 3-second auto-advance (pauses when search or workspace is open).

---

## 3. Category Workspace & Browser Safe Space (Phase 2)
- Clicking the active center category zooms its glass box open (`p-2.5 sm:p-4 md:p-5`) over a lightly blurred background (`backdrop-blur-[5px]`) with a bare `X` close button at the top-right edge.
- **Browser Safe Space:** Opens to the Input Zone (Upload, Drag & Drop, Paste `Ctrl+V`, or URL). Uploaded items appear as selectable thumbnails with `+` Add More and per-item delete, persisting across back-navigation while the tab stays open and clearing automatically when closed.
- **100-Tool Workspace (`ImageToolEditor.jsx` & `UniversalToolEditor.jsx`):**
  - Selecting a Safe Space item reveals the category's 10 heading-only tool cards with top-right hover `i` tooltips (`z-50`).
  - Selecting a tool opens its live editor: **Download** button at the top, **Before → After** preview in the center, and simplified controls + hover `i` info badges at the bottom.

---

## 4. Complete 100-Tool Catalog (10 Categories × 10 Options)

### 1. Images
1. **Image Format Converter** (`Convert`) — Convert between PNG, JPG, WebP, AVIF, GIF, BMP, and TIFF.
2. **Image Resizer** (`Resize`) — Resize by exact pixels, percentage, or presets.
3. **Image Compressor** (`Compress`) — Target an exact file size with lossy or lossless compression.
4. **Image Cropper** (`Crop`) — Crop freely or to locked aspect ratios (1:1, 16:9, 4:3).
5. **Rotate & Flip** (`Rotate & Flip`) — Rotate 90°/180°/custom angles and mirror horizontally or vertically.
6. **Background Remover** (`Remove BG`) — Remove or replace backgrounds with clean transparency.
7. **Image to PDF** (`To PDF`) — Combine one or more images into a single PDF document.
8. **Watermark Adder** (`Watermark`) — Stamp custom text or logo watermarks with opacity control.
9. **Color & Filter Editor** (`Filters`) — Adjust brightness, contrast, saturation, grayscale, or sepia.
10. **EXIF Metadata Remover** (`Strip EXIF`) — Strip GPS location, camera info, and hidden metadata.

### 2. E-books
1. **E-book Format Converter** (`Convert`) — Convert between EPUB, MOBI, AZW3, FB2, and PDF.
2. **EPUB to PDF** (`EPUB to PDF`) — Export e-books into printable, page-numbered PDFs.
3. **PDF to EPUB** (`PDF to EPUB`) — Reflow PDFs into mobile-friendly EPUB e-books.
4. **EPUB Validator & Repair** (`Validate`) — Check EPUB structure and fix broken chapters or links.
5. **Cover Image Editor** (`Cover Art`) — Replace, resize, or extract e-book cover art.
6. **Metadata Editor** (`Metadata`) — Edit title, author, ISBN, publisher, and language.
7. **Chapter Splitter & Merger** (`Split / Merge`) — Split an e-book into parts or merge multiple EPUBs.
8. **Font & Margin Customizer** (`Typography`) — Adjust reading font, line spacing, and page margins.
9. **Text / HTML Extractor** (`Extract Text`) — Extract clean plain text or HTML chapters.
10. **E-book Size Optimizer** (`Optimize`) — Compress embedded images inside EPUBs.

### 3. Presentations
1. **Presentation Converter** (`Convert`) — Convert between PPT, PPTX, ODP, and Keynote.
2. **PPTX to PDF** (`PPTX to PDF`) — Export slide decks into fixed-layout PDFs.
3. **PDF to PPTX** (`PDF to PPTX`) — Turn PDF pages back into editable slides.
4. **Slides to Images** (`To Images`) — Export each slide as high-res PNG or JPG.
5. **Images to Presentation** (`From Images`) — Build a slide deck from a batch of images.
6. **Presentation Compressor** (`Compress`) — Shrink embedded media and images.
7. **Deck Merger** (`Merge`) — Combine multiple PPTX decks into one.
8. **Slide Splitter** (`Split`) — Extract specific slide ranges into a new file.
9. **Speaker Notes Extractor** (`Notes`) — Export speaker notes to TXT or DOCX.
10. **Media Extractor** (`Media`) — Extract embedded images, audio, and video clips.

### 4. Text Files
1. **Text Format Converter** (`Convert`) — Convert between TXT, MD, RTF, and LOG.
2. **Markdown to HTML / PDF** (`MD Render`) — Render Markdown with clean styling.
3. **Line Ending Converter** (`Line Endings`) — Switch between CRLF, LF, and CR.
4. **Character Encoding Converter** (`Encoding`) — Convert between UTF-8, UTF-16, and ASCII.
5. **Case Converter** (`Case`) — Transform to UPPERCASE, lowercase, Title, or camelCase.
6. **Duplicate Line Remover** (`Deduplicate`) — Strip repeated lines and sort A–Z / Z–A.
7. **Find & Replace (Regex)** (`Find / Replace`) — Batch search and replace with regex support.
8. **Word & Character Counter** (`Word Count`) — Analyze word count, lines, and reading time.
9. **Text File Splitter & Joiner** (`Split / Join`) — Split large files by line count or merge them.
10. **Whitespace Cleaner** (`Clean Space`) — Trim trailing spaces, blank lines, and extra tabs.

### 5. Web Documents
1. **HTML to PDF / Image** (`To PDF`) — Render HTML pages into PDFs or PNG screenshots.
2. **HTML / CSS / JS Minifier** (`Minify`) — Strip comments and whitespace for production.
3. **Code Beautifier** (`Beautify`) — Pretty-print messy HTML, CSS, and SVG.
4. **HTML to Markdown** (`To Markdown`) — Convert web markup into clean Markdown.
5. **SVG Optimizer & Converter** (`SVG Tools`) — Compress SVG paths or export to PNG/WebP/PDF.
6. **CSS to SCSS / Inline CSS** (`Inline CSS`) — Convert stylesheets or inline CSS for emails.
7. **Favicon Generator** (`Favicon`) — Generate multi-size .ico and PNG app icons.
8. **Metadata & OG Inspector** (`Meta Tags`) — Preview and edit Open Graph and SEO tags.
9. **Base64 Asset Encoder** (`Base64`) — Convert images or fonts to Base64 data URIs.
10. **HTML Tag Stripper** (`Strip Tags`) — Extract clean readable text from HTML.

### 6. Data Files
1. **Data Format Converter** (`Convert`) — Convert between JSON, XML, YAML, TOML, and CSV.
2. **JSON Formatter & Validator** (`JSON Format`) — Pretty-print, minify, and validate JSON.
3. **JSON to CSV / Excel** (`JSON to CSV`) — Flatten nested JSON arrays into tables.
4. **CSV / Excel to JSON** (`CSV to JSON`) — Parse tabular rows into structured JSON.
5. **XML / YAML Validator** (`Validate`) — Validate syntax and structure against schemas.
6. **Data Diff & Compare** (`Diff`) — Highlight added, removed, and changed keys.
7. **JSON Schema Generator** (`Schema`) — Auto-generate a JSON Schema from sample data.
8. **SQL Insert Generator** (`To SQL`) — Convert CSV or JSON into SQL INSERT statements.
9. **Data Anonymizer / Masker** (`Mask Data`) — Mask emails, phones, and IDs for safe testing.
10. **Large Data Splitter** (`Split`) — Split oversized JSON/NDJSON/CSV into chunks.

### 7. Spreadsheets
1. **Spreadsheet Converter** (`Convert`) — Convert between XLSX, XLS, ODS, CSV, and TSV.
2. **Spreadsheet to PDF** (`To PDF`) — Export sheets with fit-to-page scaling.
3. **PDF Table to Excel / CSV** (`PDF Tables`) — Extract tables from PDFs into XLSX or CSV.
4. **Sheet Merger** (`Merge`) — Combine workbooks or CSVs into one XLSX.
5. **Workbook Splitter** (`Split`) — Export each tab into separate files.
6. **Duplicate Row Remover** (`Deduplicate`) — Remove duplicate rows by chosen columns.
7. **Column & Row Cleaner** (`Clean Rows`) — Reorder, rename, filter, or drop blank rows.
8. **Formula Stripper** (`Flatten`) — Flatten formulas into static calculated values.
9. **CSV Delimiter Converter** (`Delimiter`) — Switch between comma, semicolon, tab, or pipe.
10. **Spreadsheet Compressor** (`Compress`) — Strip unused styles and bloated media.

### 8. Fonts
1. **Font Format Converter** (`Convert`) — Convert between TTF, OTF, WOFF, WOFF2, and EOT.
2. **Font Subsetter** (`Subset`) — Strip unused glyphs/languages to shrink size.
3. **Font Previewer & Waterfall** (`Preview`) — Test sample text across sizes and weights.
4. **Glyph Map Inspector** (`Glyphs`) — Browse every Unicode character inside a font.
5. **CSS @font-face Generator** (`@font-face`) — Export ready-to-paste @font-face rules.
6. **Font Metadata Editor** (`Metadata`) — View and edit family name, weight, and copyright.
7. **Variable Font Explorer** (`Variable`) — Preview and export static instances.
8. **Font Compressor (WOFF2)** (`Compress`) — Convert TTF/OTF into ultra-light WOFF2.
9. **Font Pair Tester** (`Pair Test`) — Compare heading and body fonts side by side.
10. **SVG to Icon Font Builder** (`Icon Font`) — Bundle custom SVG icons into an icon font.

### 9. Documents
1. **Document Converter** (`Convert`) — Convert between DOCX, DOC, ODT, RTF, and TXT.
2. **DOCX / ODT to PDF** (`To PDF`) — Export documents to print-ready PDFs.
3. **PDF to Editable DOCX** (`PDF to DOCX`) — Convert PDFs back into editable Word files.
4. **Document Merger** (`Merge`) — Combine multiple DOCX or ODT files into one.
5. **Document Splitter** (`Split`) — Split long documents by page or heading.
6. **Document Compressor** (`Compress`) — Shrink embedded images inside DOCX files.
7. **Text & Image Extractor** (`Extract`) — Pull out plain text or embedded pictures.
8. **Header & Page Number Tool** (`Headers`) — Add, edit, or strip headers and footers.
9. **Document Compare** (`Compare`) — Compare two versions and highlight differences.
10. **Metadata & Revision Cleaner** (`Clean Meta`) — Strip author info, tracked changes, and comments.

### 10. PDFs
1. **PDF Merger** (`Merge`) — Combine multiple PDFs into one ordered document.
2. **PDF Splitter** (`Split`) — Extract pages or split every page into separate PDFs.
3. **PDF Compressor** (`Compress`) — Reduce PDF file size with quality presets.
4. **PDF to Images** (`To Images`) — Export PDF pages as high-DPI PNG or JPG.
5. **PDF Page Organizer** (`Organize`) — Reorder, rotate, duplicate, or delete pages.
6. **PDF Protector** (`Protect`) — Lock PDFs with passwords and encryption.
7. **PDF Unlocker** (`Unlock`) — Remove authorized password restrictions.
8. **PDF Sign & Annotate** (`Sign`) — Add signatures, stamps, highlights, or notes.
9. **Watermark & Page Numbers** (`Watermark`) — Stamp watermarks or page numbering across pages.
10. **PDF OCR** (`OCR`) — Make scanned PDFs searchable and selectable.
