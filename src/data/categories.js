import bg1 from '../assets/backgrounds/background-1.png';
import bg2 from '../assets/backgrounds/background-2.png';
import bg3 from '../assets/backgrounds/background-3.png';
import bg4 from '../assets/backgrounds/background-4.png';
import bg5 from '../assets/backgrounds/background-5.png';
import bg6 from '../assets/backgrounds/background-6.png';
import bg7 from '../assets/backgrounds/background-7.png';
import bg8 from '../assets/backgrounds/background-8.png';
import bg9 from '../assets/backgrounds/background-9.png';
import bg10 from '../assets/backgrounds/background-10.png';

export const categories = [
  {
    id: 'images',
    number: '01',
    title: 'Images',
    description: 'Convert, resize, crop and cherish visual memories with ease.',
    color: '#3B82F6',
    background: bg1,
    tools: [
      { id: 'img-convert', shortName: 'Convert', name: 'Format Converter', description: 'Convert between JPEG, PNG, WebP, GIF, SVG, AVIF, BMP, TIFF, ICO, HEIC, and PDF with optional Target KB.' },
      { id: 'img-resize', shortName: 'Resize', name: 'Image Resizer', description: 'Resize by 10 measurement units or automatically by Target KB.' },
      { id: 'img-edit', shortName: 'Edit', name: 'Image Studio (Crop, Rotate, Filters)', description: 'Crop with zoom/pan, rotate to any angle, flip, and apply 20 filter controls & presets.' },
      { id: 'img-bg-remove', shortName: 'Remove BG', name: 'Background Remover', description: 'Auto-remove backgrounds or manually Erase/Restore with zoom and undo.' },
      { id: 'img-watermark', shortName: 'Watermark & EXIF', name: 'Watermark & EXIF Cleaner', description: 'Add watermarks, detect & selectively delete watermarks, and strip EXIF/GPS metadata.' },
    ],
  },
  {
    id: 'ebooks',
    number: '02',
    title: 'E-books',
    description: 'Convert EPUB and digital storybooks for effortless reading.',
    color: '#D97706',
    background: bg2,
    tools: [
      { id: 'ebook-convert', shortName: 'Convert', name: 'E-book Converter', description: 'Convert between EPUB, MOBI, AZW3, FB2, TXT, and PDF.' },
      { id: 'ebook-extract', shortName: 'Extract Text', name: 'Chapter & Text Extractor', description: 'Extract clean readable chapters, TXT, or HTML from an e-book.' },
      { id: 'ebook-meta', shortName: 'Metadata', name: 'Metadata Editor', description: 'Inspect and update title, author, publisher, language, and ISBN.' },
      { id: 'ebook-split', shortName: 'Split / Merge', name: 'Chapter Splitter & Merger', description: 'Split an e-book into parts or combine multiple e-books.' },
      { id: 'ebook-optimize', shortName: 'Optimize', name: 'E-book Size Optimizer', description: 'Shrink e-book payload size toward an optional Target KB.' },
    ],
  },
  {
    id: 'presentations',
    number: '03',
    title: 'Presentations',
    description: 'Build, edit and convert PPT and PPTX slide decks.',
    color: '#F59E0B',
    background: bg3,
    tools: [
      { id: 'ppt-convert', shortName: 'Convert', name: 'Presentation Converter', description: 'Convert between PPTX, PPT, ODP, KEY, and PDF.' },
      { id: 'ppt-notes', shortName: 'Extract Notes', name: 'Speaker Notes & Text', description: 'Export all slide text and speaker notes to TXT or HTML.' },
      { id: 'ppt-split', shortName: 'Split / Merge', name: 'Slide Splitter & Merger', description: 'Extract specific slide ranges or combine multiple decks.' },
      { id: 'ppt-to-img', shortName: 'To Images', name: 'Slides to Images / HTML', description: 'Export slide previews as shareable images or web slides.' },
      { id: 'ppt-compress', shortName: 'Compress', name: 'Deck Compressor', description: 'Shrink presentation file size toward a Target KB.' },
    ],
  },
  {
    id: 'text',
    number: '04',
    title: 'Text Files',
    description: 'Convert everyday notes, TXT, Markdown and RTF drafts.',
    color: '#64748B',
    background: bg4,
    tools: [
      { id: 'txt-convert', shortName: 'Convert', name: 'Text Format Converter', description: 'Convert between TXT, MD, RTF, LOG, HTML, and PDF.' },
      { id: 'txt-edit', shortName: 'Transform', name: 'Case, Line Endings & Clean', description: 'Switch UPPER/lower/Title case, LF/CRLF, and trim whitespace.' },
      { id: 'txt-regex', shortName: 'Find & Replace', name: 'Regex & Deduplicate', description: 'Search & replace with regex, remove duplicate lines, and sort.' },
      { id: 'txt-count', shortName: 'Word Count', name: 'Word & Reading Stats', description: 'Analyze words, characters, lines, and estimated reading time.' },
      { id: 'txt-split', shortName: 'Split / Join', name: 'Text Splitter & Joiner', description: 'Split large text/log files by line limit or merge multiple files.' },
    ],
  },
  {
    id: 'web',
    number: '05',
    title: 'Web Documents',
    description: 'Work cleanly with HTML, CSS and modern web formats.',
    color: '#06B6D4',
    background: bg5,
    tools: [
      { id: 'web-convert', shortName: 'Convert', name: 'Web Format Converter', description: 'Convert HTML to Markdown, PDF, clean TXT, or Base64.' },
      { id: 'web-format', shortName: 'Beautify / Minify', name: 'Code Beautifier & Minifier', description: 'Pretty-print or minify HTML, CSS, JS, and SVG.' },
      { id: 'svg-opt', shortName: 'SVG Tools', name: 'SVG Optimizer & Export', description: 'Optimize SVG paths or export clean SVG markup.' },
      { id: 'web-meta', shortName: 'Meta & SEO', name: 'Metadata & OG Inspector', description: 'Inspect <title>, Open Graph, and SEO meta tags.' },
      { id: 'html-strip', shortName: 'Strip Tags', name: 'HTML Tag & Script Stripper', description: 'Extract clean readable text without tags or scripts.' },
    ],
  },
  {
    id: 'data',
    number: '06',
    title: 'Data Files',
    description: 'Transform JSON, XML, YAML and structured CSV datasets.',
    color: '#EC4899',
    background: bg6,
    tools: [
      { id: 'data-convert', shortName: 'Convert', name: 'Data Format Converter', description: 'Convert between JSON, XML, YAML, TOML, CSV, and SQL INSERT.' },
      { id: 'json-format', shortName: 'Format & Validate', name: 'JSON Formatter & Validator', description: 'Pretty-print, minify, and validate JSON structure.' },
      { id: 'json-schema', shortName: 'Schema & Keys', name: 'JSON Schema Generator', description: 'Auto-generate a JSON Schema and inspect field types.' },
      { id: 'data-mask', shortName: 'Mask Data', name: 'Data Anonymizer', description: 'Mask emails, phone numbers, and sensitive IDs for safe sharing.' },
      { id: 'data-split', shortName: 'Split / Merge', name: 'Dataset Splitter', description: 'Split oversized JSON/NDJSON/CSV files into clean chunks.' },
    ],
  },
  {
    id: 'spreadsheets',
    number: '07',
    title: 'Spreadsheets',
    description: 'Manage budgets, XLSX, CSV and ODS financial ledgers.',
    color: '#8B5CF6',
    background: bg7,
    tools: [
      { id: 'sheet-convert', shortName: 'Convert', name: 'Spreadsheet Converter', description: 'Convert between CSV, TSV, XLSX, ODS, JSON, and PDF.' },
      { id: 'csv-delim', shortName: 'Delimiter', name: 'CSV Delimiter Switcher', description: 'Switch between comma, semicolon, tab, and pipe delimiters.' },
      { id: 'sheet-clean', shortName: 'Clean & Dedup', name: 'Row Cleaner & Deduplicator', description: 'Remove duplicate rows, drop blanks, and trim cells.' },
      { id: 'sheet-split', shortName: 'Split / Merge', name: 'Sheet Splitter', description: 'Split large spreadsheets by row count or merge files.' },
      { id: 'sheet-stats', shortName: 'Summary', name: 'Column & Row Inspector', description: 'Inspect headers, row counts, and flattened cell summary.' },
    ],
  },
  {
    id: 'fonts',
    number: '08',
    title: 'Fonts',
    description: 'Convert classic TTF, OTF and WOFF typefaces.',
    color: '#84CC16',
    background: bg8,
    tools: [
      { id: 'font-convert', shortName: 'Convert', name: 'Font Format Converter', description: 'Convert between WOFF2, WOFF, TTF, OTF, and EOT.' },
      { id: 'font-preview', shortName: 'Preview', name: 'Font Specimen Waterfall', description: 'Test live font rendering across custom text and sizes.' },
      { id: 'font-css', shortName: '@font-face CSS', name: 'CSS @font-face Generator', description: 'Generate ready-to-paste @font-face CSS rules.' },
      { id: 'font-glyphs', shortName: 'Glyph Map', name: 'Unicode & Glyph Inspector', description: 'Browse supported characters and glyph coverage.' },
      { id: 'font-meta', shortName: 'Metadata', name: 'Font Metadata Inspector', description: 'Inspect font family name, format, and file size.' },
    ],
  },
  {
    id: 'documents',
    number: '09',
    title: 'Documents',
    description: 'Edit and convert formal DOCX, DOC and ODT records.',
    color: '#10B981',
    background: bg9,
    tools: [
      { id: 'doc-convert', shortName: 'Convert', name: 'Document Converter', description: 'Convert between DOCX, DOC, ODT, RTF, TXT, and PDF.' },
      { id: 'doc-extract', shortName: 'Extract Text', name: 'Text & Structure Extractor', description: 'Pull out clean plain text from documents.' },
      { id: 'doc-split', shortName: 'Split / Merge', name: 'Document Splitter & Merger', description: 'Split long documents by section or merge files.' },
      { id: 'doc-clean', shortName: 'Clean Metadata', name: 'Revision & Metadata Cleaner', description: 'Strip author info, tracked changes, and hidden comments.' },
      { id: 'doc-compress', shortName: 'Compress', name: 'Document Compressor', description: 'Shrink document size toward a Target KB.' },
    ],
  },
  {
    id: 'pdfs',
    number: '10',
    title: 'PDFs',
    description: 'Merge, split, compress and preserve essential PDF archives.',
    color: '#EF4444',
    background: bg10,
    tools: [
      { id: 'pdf-convert', shortName: 'Convert', name: 'PDF Converter', description: 'Convert PDF to Word (DOCX), TXT, HTML, Images, or back to PDF.' },
      { id: 'pdf-organize', shortName: 'Split / Merge', name: 'Page Splitter & Merger', description: 'Split pages, extract ranges, or combine multiple PDFs.' },
      { id: 'pdf-compress', shortName: 'Compress', name: 'PDF Compressor', description: 'Reduce PDF file size toward a Target KB.' },
      { id: 'pdf-watermark', shortName: 'Watermark & Sign', name: 'Watermark & Clean', description: 'Stamp custom watermarks, page numbers, or strip overlays.' },
      { id: 'pdf-protect', shortName: 'Protect / OCR', name: 'Protect & OCR Text', description: 'Extract searchable OCR text or apply document protection.' },
    ],
  },
];
