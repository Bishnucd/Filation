import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  Document,
  FrameAnchorType,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LineRuleType,
  Packer,
  Paragraph,
  TextRun,
  TextWrappingType,
  VerticalPositionRelativeFrom,
} from 'docx';
import { encodeRgbaToPng, makeSolidColorPng } from './pngEncoder.js';

const FONT_MAP = [
  [/courier|consola|monaco|menlo|fira\s*code|jetbrains|source\s*code|mono/i, 'Courier New'],
  [/times\s*new\s*roman|timesroman|times/i, 'Times New Roman'],
  [/georgia/i, 'Georgia'],
  [/garamond/i, 'Garamond'],
  [/cambria/i, 'Cambria'],
  [/palatino|book\s*antiqua/i, 'Palatino Linotype'],
  [/verdana/i, 'Verdana'],
  [/tahoma/i, 'Tahoma'],
  [/trebuchet/i, 'Trebuchet MS'],
  [/segoe/i, 'Segoe UI'],
  [/roboto/i, 'Roboto'],
  [/inter/i, 'Inter'],
  [/lato/i, 'Lato'],
  [/open\s*sans/i, 'Open Sans'],
  [/montserrat/i, 'Montserrat'],
  [/poppins/i, 'Poppins'],
  [/arial|helvetica/i, 'Arial'],
  [/calibri/i, 'Calibri'],
  [/serif/i, 'Times New Roman'],
];

function mapPdfFontFamily(fontName = '', embeddedName = '', styleFamily = '') {
  const cleanEmbedded = String(embeddedName).replace(/^[A-Z]{6}\+/, '');
  const combined = `${cleanEmbedded} ${fontName} ${styleFamily}`;
  for (const [pattern, family] of FONT_MAP) {
    if (pattern.test(combined)) return family;
  }
  return 'Calibri';
}

function parsePdfColorHex(args, fallback = '111827') {
  if (!args || !args.length) return fallback;
  const first = args[0];
  if (typeof first === 'string' && first.startsWith('#')) {
    return first.slice(1).padEnd(6, '0').slice(0, 6);
  }
  if (args.length >= 3) {
    const scale = args[0] <= 1 && args[1] <= 1 && args[2] <= 1 ? 255 : 1;
    return [args[0], args[1], args[2]]
      .map((v) => Math.max(0, Math.min(255, Math.round(v * scale))).toString(16).padStart(2, '0'))
      .join('');
  }
  if (args.length === 1 && typeof first === 'number') {
    const g = Math.max(0, Math.min(255, Math.round(first <= 1 ? first * 255 : first))).toString(16).padStart(2, '0');
    return `${g}${g}${g}`;
  }
  return fallback;
}

function mulMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function estimateNaturalWidthPt(text, fontFamily, fontSize, isBold) {
  if (!text) return 0;
  const isMono = fontFamily === 'Courier New';
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (isMono) {
      sum += 0.6;
    } else if (ch === ' ') {
      sum += 0.27;
    } else if ('ijlI.,:;\'!|'.includes(ch)) {
      sum += 0.28;
    } else if ('mwMW@'.includes(ch)) {
      sum += 0.82;
    } else if (ch >= 'A' && ch <= 'Z') {
      sum += 0.64;
    } else {
      sum += 0.49;
    }
  }
  return sum * fontSize * (isBold ? 1.05 : 1);
}

/**
 * Server-side PDF -> DOCX layout reconstruction engine.
 * Extracts vector shapes, divider lines, embedded images, fonts, colors, spacing, and page-anchored frames.
 */
export async function convertPdfBytesToDocxOnServer(pdfBytes) {
  const bytes = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);
  const pdf = await pdfjsLib.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const previewPages = [];

  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1.0 });
    const pageWPt = viewport.width;
    const pageHPt = viewport.height;

    const embeddedImages = [];
    const vectorRects = [];
    const vectorLines = [];
    const textColorPoints = [];

    try {
      const opList = await page.getOperatorList();
      const seenImgs = new Set();
      let ctm = [1, 0, 0, 1, 0, 0];
      let textMatrix = [1, 0, 0, 1, 0, 0];
      const ctmStack = [];
      let fillHex = '111827';
      let strokeHex = '000000';
      let lineWidthPt = 1;

      for (let i = 0; i < opList.fnArray.length; i += 1) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i];
        if (fn === pdfjsLib.OPS.save) {
          ctmStack.push({ ctm: [...ctm], fillHex, strokeHex, lineWidthPt });
        } else if (fn === pdfjsLib.OPS.restore) {
          if (ctmStack.length) {
            const st = ctmStack.pop();
            ctm = st.ctm;
            fillHex = st.fillHex;
            strokeHex = st.strokeHex;
            lineWidthPt = st.lineWidthPt;
          }
        } else if (fn === pdfjsLib.OPS.transform && Array.isArray(args) && args.length >= 6) {
          ctm = mulMatrix(ctm, args);
        } else if (fn === pdfjsLib.OPS.beginText) {
          textMatrix = [1, 0, 0, 1, 0, 0];
        } else if (fn === pdfjsLib.OPS.setTextMatrix && args?.[0]) {
          const m = args[0];
          textMatrix = [m[0] ?? 1, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1, m[4] ?? 0, m[5] ?? 0];
        } else if (fn === pdfjsLib.OPS.moveText && Array.isArray(args) && args.length >= 2) {
          textMatrix = mulMatrix(textMatrix, [1, 0, 0, 1, args[0], args[1]]);
        } else if (fn === pdfjsLib.OPS.setFillRGBColor || fn === pdfjsLib.OPS.setFillGray) {
          fillHex = parsePdfColorHex(args, fillHex);
        } else if (fn === pdfjsLib.OPS.setStrokeRGBColor || fn === pdfjsLib.OPS.setStrokeGray) {
          strokeHex = parsePdfColorHex(args, strokeHex);
        } else if (fn === pdfjsLib.OPS.setLineWidth && typeof args?.[0] === 'number') {
          lineWidthPt = Math.max(0.5, args[0]);
        } else if (fn === pdfjsLib.OPS.showText) {
          const combinedTM = mulMatrix(ctm, textMatrix);
          textColorPoints.push({ x: combinedTM[4], y: combinedTM[5], color: fillHex });
        } else if (fn === pdfjsLib.OPS.constructPath && args?.[2]) {
          const pathOp = args[0];
          const mm = args[2];
          const minX = mm[0] ?? 0;
          const minY = mm[1] ?? 0;
          const maxX = mm[2] ?? 0;
          const maxY = mm[3] ?? 0;
          const x1 = ctm[0] * minX + ctm[2] * minY + ctm[4];
          const y1 = ctm[1] * minX + ctm[3] * minY + ctm[5];
          const x2 = ctm[0] * maxX + ctm[2] * maxY + ctm[4];
          const y2 = ctm[1] * maxX + ctm[3] * maxY + ctm[5];
          const leftPt = Math.max(0, Math.min(x1, x2));
          const rightPt = Math.min(pageWPt, Math.max(x1, x2));
          const bottomPt = Math.max(0, Math.min(y1, y2));
          const topPt = Math.min(pageHPt, Math.max(y1, y2));
          const wPt = rightPt - leftPt;
          const hPt = topPt - bottomPt;
          const topYPt = Math.max(0, pageHPt - topPt);

          const isFill =
            pathOp === pdfjsLib.OPS.fill ||
            pathOp === pdfjsLib.OPS.eoFill ||
            pathOp === pdfjsLib.OPS.fillStroke ||
            pathOp === pdfjsLib.OPS.eoFillStroke;
          const isStroke =
            pathOp === pdfjsLib.OPS.stroke ||
            pathOp === pdfjsLib.OPS.closeStroke ||
            pathOp === pdfjsLib.OPS.fillStroke ||
            pathOp === pdfjsLib.OPS.eoFillStroke;

          if (isFill && wPt >= 2 && hPt >= 1.5 && vectorRects.length < 200) {
            const isFullWhiteBg = fillHex.toLowerCase() === 'ffffff' && wPt > pageWPt * 0.85 && hPt > pageHPt * 0.85;
            if (!isFullWhiteBg) {
              vectorRects.push({ xPt: leftPt, topYPt, wPt, hPt, color: fillHex });
            }
          }
          if (isStroke && vectorLines.length < 300) {
            const sw = Math.max(0.75, lineWidthPt * Math.max(Math.hypot(ctm[0], ctm[1]), Math.hypot(ctm[2], ctm[3])));
            if ((hPt <= 2 && wPt >= 4) || (wPt <= 2 && hPt >= 4)) {
              vectorLines.push({
                xPt: leftPt,
                topYPt,
                wPt: Math.max(wPt, sw),
                hPt: Math.max(hPt, sw),
                color: strokeHex,
              });
            } else if (wPt >= 6 && hPt >= 6) {
              vectorLines.push(
                { xPt: leftPt, topYPt, wPt, hPt: sw, color: strokeHex },
                { xPt: leftPt, topYPt: topYPt + hPt - sw, wPt, hPt: sw, color: strokeHex },
                { xPt: leftPt, topYPt, wPt: sw, hPt, color: strokeHex },
                { xPt: leftPt + wPt - sw, topYPt, wPt: sw, hPt, color: strokeHex }
              );
            }
          }
        } else if (fn === pdfjsLib.OPS.paintImageXObject && args?.[0]) {
          const imgName = args[0];
          const wPt = Math.max(8, Math.hypot(ctm[0], ctm[1]));
          const hPt = Math.max(8, Math.hypot(ctm[2], ctm[3]));
          const xPt = Math.max(0, ctm[4]);
          const topYPt = Math.max(0, pageHPt - (ctm[5] + hPt));
          const key = `${imgName}:${Math.round(xPt)}:${Math.round(topYPt)}`;
          if (seenImgs.has(key)) continue;
          seenImgs.add(key);
          const imgObj = page.objs.has(imgName) ? page.objs.get(imgName) : null;
          if (imgObj && imgObj.width && imgObj.height && imgObj.data) {
            const channels =
              imgObj.data.length === imgObj.width * imgObj.height * 4
                ? 4
                : imgObj.data.length === imgObj.width * imgObj.height * 3
                  ? 3
                  : 1;
            const pngBuf = encodeRgbaToPng(imgObj.width, imgObj.height, imgObj.data, channels);
            embeddedImages.push({
              width: imgObj.width,
              height: imgObj.height,
              xPt,
              topYPt,
              wPt,
              hPt,
              dataUrl: `data:image/png;base64,${pngBuf.toString('base64')}`,
            });
          }
        }
      }
    } catch {
      // Ignore unusual operator list sequences
    }

    const matchColorForItem = (x, y) => {
      let bestColor = '111827';
      let bestDist = Infinity;
      for (let i = 0; i < textColorPoints.length; i += 1) {
        const pt = textColorPoints[i];
        const dist = Math.abs(pt.y - y) * 3 + Math.abs(pt.x - x);
        if (dist < bestDist) {
          bestDist = dist;
          bestColor = pt.color;
        }
      }
      return bestDist < 80 ? bestColor : '111827';
    };

    const textContent = await page.getTextContent();
    const linesMap = new Map();

    textContent.items.forEach((item) => {
      if (item.str === undefined || item.str === '') return;
      if (!item.str.trim() && !item.width) return;
      const tx = item.transform?.[4] ?? 0;
      const ty = item.transform?.[5] ?? 0;
      const yBucket = Math.round(ty / 2) * 2;
      const rawFontSize = Math.hypot(item.transform?.[0] ?? 11, item.transform?.[1] ?? 0);
      const fontSize = Math.max(6, Math.round(rawFontSize * 2) / 2);
      const styleObj = textContent.styles?.[item.fontName];
      const commonFont = item.fontName && page.commonObjs?.has(item.fontName) ? page.commonObjs.get(item.fontName) : null;
      const embeddedName = commonFont?.name || '';
      const fontFamily = mapPdfFontFamily(item.fontName, embeddedName, styleObj?.fontFamily);
      const combinedWeight = `${embeddedName} ${item.fontName || ''}`;
      const isBold = /bold|black|heavy|semibold|demi/i.test(combinedWeight);
      const isItalic = /italic|oblique/i.test(combinedWeight);

      const naturalW = estimateNaturalWidthPt(item.str, fontFamily, fontSize, isBold);
      const itemW = item.width > 0 ? item.width : naturalW;
      let letterSpacingPt = 0;
      let scalePct = 100;
      if (item.str.length > 1 && item.width > 0) {
        const diffPerChar = (item.width - naturalW) / (item.str.length - 1);
        if (Math.abs(diffPerChar) > 0.2) {
          letterSpacingPt = Number(Math.max(-2.5, Math.min(8, diffPerChar)).toFixed(2));
        } else if (naturalW > 0) {
          const ratio = Math.round((item.width / naturalW) * 100);
          if (Math.abs(100 - ratio) >= 3) {
            scalePct = Math.max(70, Math.min(130, ratio));
          }
        }
      }

      const color = matchColorForItem(tx, ty);
      if (!linesMap.has(yBucket)) linesMap.set(yBucket, []);
      linesMap.get(yBucket).push({
        x: tx,
        ty,
        width: itemW,
        str: item.str,
        fontSize,
        fontFamily,
        isBold,
        isItalic,
        color,
        letterSpacingPt,
        scalePct,
      });
    });

    const structuredLines = Array.from(linesMap.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => {
        const sorted = items.sort((a, b) => a.x - b.x);
        const leftIndentPt = Math.max(0, sorted[0]?.x ?? 0);
        const maxFontSize = Math.max(...sorted.map((i) => i.fontSize || 11));
        const avgTy = sorted.reduce((acc, i) => acc + i.ty, 0) / Math.max(1, sorted.length);
        const topYPt = Math.max(0, pageHPt - avgTy - maxFontSize * 0.85);

        const segments = [];
        let segRuns = [];
        let segX = leftIndentPt;
        let prevEnd = null;

        sorted.forEach((it) => {
          const gap = prevEnd !== null ? it.x - prevEnd : 0;
          if (prevEnd !== null && gap > 16) {
            if (segRuns.length) segments.push({ xPt: segX, runs: segRuns });
            segX = it.x;
            segRuns = [it];
          } else {
            if (prevEnd !== null && gap > it.fontSize * 0.22 && segRuns.length) {
              const spaceW = it.fontSize * 0.28;
              const spaces = Math.min(10, Math.max(1, Math.round(gap / spaceW)));
              segRuns.push({ ...it, str: ' '.repeat(spaces) + it.str });
            } else {
              segRuns.push(it);
            }
          }
          prevEnd = it.x + it.width;
        });
        if (segRuns.length) segments.push({ xPt: segX, runs: segRuns });

        const allRuns = segments.flatMap((s) => s.runs);
        return {
          text: sorted.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim(),
          runs: allRuns,
          segments,
          cells: segments.map((s) => s.runs),
          leftIndentPct: Math.min(85, Number(((leftIndentPt / Math.max(1, pageWPt)) * 100).toFixed(2))),
          leftIndentPt,
          topYPt,
          fontSize: maxFontSize,
          fontFamily: sorted[0]?.fontFamily || 'Calibri',
          isBold: sorted.some((i) => i.isBold),
        };
      })
      .filter((l) => l.text);

    const lines = structuredLines.map((l) => l.text);
    previewPages.push({
      pageNumber: p,
      width: Math.round(pageWPt * 1.25),
      height: Math.round(pageHPt * 1.25),
      pageWPt,
      pageHPt,
      embeddedImages,
      vectorRects,
      vectorLines,
      lines,
      structuredLines,
      text: lines.join('\n'),
    });
  }

  const sections = previewPages.map((p) => {
    const children = [];
    const toTextRun = (r) =>
      new TextRun({
        text: r.str,
        font: r.fontFamily || 'Calibri',
        size: Math.min(120, Math.max(12, Math.round((r.fontSize || 11) * 2))),
        bold: Boolean(r.isBold),
        italics: Boolean(r.isItalic),
        color: r.color || '111827',
        characterSpacing: r.letterSpacingPt ? Math.round(r.letterSpacingPt * 20) : undefined,
        scale: r.scalePct && r.scalePct !== 100 ? r.scalePct : undefined,
      });

    const backgroundRuns = [];
    const addFloatingShape = (xPt, topYPt, wPt, hPt, hexColor) => {
      const pngBuf = makeSolidColorPng(hexColor);
      backgroundRuns.push(
        new ImageRun({
          data: new Uint8Array(pngBuf),
          transformation: {
            width: Math.max(1, Math.round(wPt * (96 / 72))),
            height: Math.max(1, Math.round(hPt * (96 / 72))),
          },
          type: 'png',
          floating: {
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.PAGE,
              offset: Math.max(0, Math.round(xPt * 12700)),
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PAGE,
              offset: Math.max(0, Math.round(topYPt * 12700)),
            },
            wrap: { type: TextWrappingType.NONE },
            behindDocument: true,
          },
        })
      );
    };

    p.vectorRects.forEach((vr) => addFloatingShape(vr.xPt, vr.topYPt, vr.wPt, vr.hPt, vr.color));
    p.vectorLines.forEach((vl) => addFloatingShape(vl.xPt, vl.topYPt, vl.wPt, vl.hPt, vl.color));

    p.embeddedImages.forEach((em) => {
      const base64 = em.dataUrl.split(',')[1] || '';
      const imgBuf = Buffer.from(base64, 'base64');
      backgroundRuns.push(
        new ImageRun({
          data: new Uint8Array(imgBuf),
          transformation: {
            width: Math.max(12, Math.round(em.wPt * (96 / 72))),
            height: Math.max(12, Math.round(em.hPt * (96 / 72))),
          },
          type: 'png',
          floating: {
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.PAGE,
              offset: Math.round(em.xPt * 12700),
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PAGE,
              offset: Math.round(em.topYPt * 12700),
            },
            wrap: { type: TextWrappingType.NONE },
            behindDocument: true,
          },
        })
      );
    });

    if (backgroundRuns.length) {
      children.push(
        new Paragraph({
          children: backgroundRuns,
          spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
        })
      );
    }

    p.structuredLines.forEach((line) => {
      const lineHeightPt = Math.max(10, (line.fontSize || 11) * 1.18);
      line.segments.forEach((seg) => {
        const runs = seg.runs.map(toTextRun);
        const segWidthPt = Math.max(
          24,
          seg.runs.reduce((acc, r) => acc + (r.width || (r.str?.length || 1) * (r.fontSize || 11) * 0.55), 0)
        );
        const frameWidthPt = Math.min(Math.max(40, p.pageWPt - (seg.xPt || 0)), segWidthPt + 24);
        children.push(
          new Paragraph({
            frame: {
              position: {
                x: Math.max(0, Math.round((seg.xPt || 0) * 20)),
                y: Math.max(0, Math.round(line.topYPt * 20)),
              },
              width: Math.max(400, Math.round(frameWidthPt * 20)),
              height: Math.max(200, Math.round(lineHeightPt * 20)),
              anchor: {
                horizontal: FrameAnchorType.PAGE,
                vertical: FrameAnchorType.PAGE,
              },
              space: { horizontal: 0, vertical: 0 },
            },
            children: runs.length ? runs : [new TextRun({ text: line.text || ' ', size: 22 })],
            spacing: {
              before: 0,
              after: 0,
              line: Math.round(lineHeightPt * 20),
              lineRule: LineRuleType.EXACT,
            },
          })
        );
      });
    });

    return {
      properties: {
        page: {
          size: {
            width: Math.round(p.pageWPt * 20),
            height: Math.round(p.pageHPt * 20),
          },
          margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0, gutter: 0 },
        },
      },
      children: children.length ? children : [new Paragraph({ children: [new TextRun(' ')] })],
    };
  });

  const doc = new Document({ sections });
  const docxBuffer = await Packer.toBuffer(doc);
  return { docxBuffer, previewPages };
}
