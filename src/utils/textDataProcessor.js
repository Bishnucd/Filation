/**
 * Client-side processors for Text Files, Web Documents, Data Files, and Spreadsheets (40 tools).
 */

function parseCsvRows(text, delimiter = ',') {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => line.split(delimiter).map((cell) => cell.trim()));
}

function toCsv(rows, delimiter = ',') {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const str = String(cell ?? '');
          return str.includes(delimiter) || str.includes('"')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        })
        .join(delimiter)
    )
    .join('\n');
}

export function processTextTool(toolId, rawText, opts = {}) {
  const baseName = opts.baseName || 'output';
  switch (toolId) {
    case 'txt-convert': {
      const ext = opts.targetExt || 'md';
      const content = ext === 'rtf' ? `{\\rtf1\\ansi ${rawText.replace(/\n/g, '\\par ')}}` : rawText;
      return { content, ext, mime: 'text/plain' };
    }
    case 'md-render': {
      const html = rawText
        .replace(/^### (.*)$/gm, '<h3>$1</h3>')
        .replace(/^## (.*)$/gm, '<h2>$1</h2>')
        .replace(/^# (.*)$/gm, '<h1>$1</h1>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br/>\n');
      return { content: `<!DOCTYPE html><html><body>\n${html}\n</body></html>`, ext: 'html', mime: 'text/html' };
    }
    case 'txt-eol': {
      const normalized = rawText.replace(/\r\n|\r/g, '\n');
      const eol = opts.eol === 'crlf' ? '\r\n' : opts.eol === 'cr' ? '\r' : '\n';
      return { content: normalized.split('\n').join(eol), ext: 'txt', mime: 'text/plain' };
    }
    case 'txt-encoding': {
      const cleaned = opts.encoding === 'ascii'
        ? rawText.replace(/[^\x20-\x7E\r\n\t]/g, '?')
        : rawText;
      return { content: cleaned, ext: 'txt', mime: 'text/plain;charset=utf-8' };
    }
    case 'txt-case': {
      const mode = opts.caseMode || 'upper';
      let content = rawText;
      if (mode === 'upper') content = rawText.toUpperCase();
      else if (mode === 'lower') content = rawText.toLowerCase();
      else if (mode === 'title') content = rawText.replace(/\b\w/g, (c) => c.toUpperCase());
      return { content, ext: 'txt', mime: 'text/plain' };
    }
    case 'txt-dedup': {
      const lines = rawText.split(/\r?\n/);
      const unique = Array.from(new Set(lines));
      if (opts.sortOrder === 'asc') unique.sort();
      if (opts.sortOrder === 'desc') unique.sort().reverse();
      return { content: unique.join('\n'), ext: 'txt', mime: 'text/plain' };
    }
    case 'txt-regex': {
      try {
        const re = new RegExp(opts.findPattern || '', 'g');
        return { content: rawText.replace(re, opts.replaceText ?? ''), ext: 'txt', mime: 'text/plain' };
      } catch {
        return { content: rawText, ext: 'txt', mime: 'text/plain', note: 'Invalid regex' };
      }
    }
    case 'txt-count': {
      const words = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;
      const lines = rawText ? rawText.split(/\r?\n/).length : 0;
      const chars = rawText.length;
      const mins = Math.max(1, Math.ceil(words / 200));
      const report = `File: ${baseName}\nWords: ${words}\nCharacters: ${chars}\nLines: ${lines}\nEstimated Reading Time: ~${mins} min`;
      return { content: report, ext: 'txt', mime: 'text/plain' };
    }
    case 'txt-split': {
      const limit = Math.max(1, Number(opts.lineLimit) || 50);
      const lines = rawText.split(/\r?\n/).slice(0, limit);
      return { content: lines.join('\n'), ext: 'txt', mime: 'text/plain' };
    }
    case 'txt-clean':
    default: {
      const content = rawText
        .split(/\r?\n/)
        .map((l) => l.trimEnd())
        .filter((l, idx, arr) => l !== '' || (idx > 0 && arr[idx - 1] !== ''))
        .join('\n')
        .trim();
      return { content, ext: 'txt', mime: 'text/plain' };
    }
  }
}

export function processWebTool(toolId, rawText, opts = {}) {
  switch (toolId) {
    case 'web-minify': {
      const content = rawText
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      return { content, ext: opts.ext || 'html', mime: 'text/html' };
    }
    case 'web-beautify': {
      const content = rawText.replace(/>\s*</g, '>\n<').replace(/\{\s*/g, ' {\n  ').replace(/;\s*/g, ';\n  ');
      return { content, ext: 'html', mime: 'text/html' };
    }
    case 'html-to-md': {
      const content = rawText
        .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
        .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
        .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
        .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
        .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
        .replace(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)')
        .replace(/<[^>]+>/g, '')
        .trim();
      return { content, ext: 'md', mime: 'text/markdown' };
    }
    case 'svg-opt': {
      const content = rawText.replace(/<!--[\s\S]*?-->/g, '').replace(/\s{2,}/g, ' ').trim();
      return { content, ext: 'svg', mime: 'image/svg+xml' };
    }
    case 'web-base64': {
      const encoded = btoa(unescape(encodeURIComponent(rawText)));
      return { content: `data:text/plain;base64,${encoded}`, ext: 'txt', mime: 'text/plain' };
    }
    case 'web-meta': {
      const title = rawText.match(/<title[^>]*>(.*?)<\/title>/i)?.[1] || 'Untitled';
      const metas = Array.from(rawText.matchAll(/<meta\s+[^>]*>/gi)).map((m) => m[0]);
      return { content: `Title: ${title}\n\nMeta Tags (${metas.length}):\n${metas.join('\n')}`, ext: 'txt', mime: 'text/plain' };
    }
    case 'html-strip':
    default: {
      const content = rawText
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return { content, ext: 'txt', mime: 'text/plain' };
    }
  }
}

export function processDataTool(toolId, rawText, opts = {}) {
  let parsedJson = null;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    parsedJson = null;
  }

  switch (toolId) {
    case 'json-format': {
      if (!parsedJson) return { content: 'Invalid JSON syntax', ext: 'txt', mime: 'text/plain' };
      const content = opts.minify ? JSON.stringify(parsedJson) : JSON.stringify(parsedJson, null, 2);
      return { content, ext: 'json', mime: 'application/json' };
    }
    case 'json-to-csv': {
      const arr = Array.isArray(parsedJson) ? parsedJson : parsedJson ? [parsedJson] : [];
      if (!arr.length) return { content: 'Provide a JSON array of objects.', ext: 'txt', mime: 'text/plain' };
      const headers = Array.from(new Set(arr.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o) : []))));
      const rows = [headers, ...arr.map((o) => headers.map((h) => o?.[h] ?? ''))];
      return { content: toCsv(rows), ext: 'csv', mime: 'text/csv' };
    }
    case 'csv-to-json': {
      const rows = parseCsvRows(rawText);
      if (rows.length < 2) return { content: '[]', ext: 'json', mime: 'application/json' };
      const [headers, ...body] = rows;
      const out = body.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
      return { content: JSON.stringify(out, null, 2), ext: 'json', mime: 'application/json' };
    }
    case 'json-schema': {
      if (!parsedJson) return { content: 'Invalid JSON input.', ext: 'txt', mime: 'text/plain' };
      const sample = Array.isArray(parsedJson) ? parsedJson[0] : parsedJson;
      const props = Object.fromEntries(
        Object.entries(sample || {}).map(([k, v]) => [k, { type: Array.isArray(v) ? 'array' : typeof v }])
      );
      return {
        content: JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', properties: props }, null, 2),
        ext: 'json',
        mime: 'application/json',
      };
    }
    case 'data-sql': {
      const table = opts.tableName || 'records';
      const rows = parseCsvRows(rawText);
      if (rows.length < 2) return { content: '-- Provide CSV rows with header', ext: 'sql', mime: 'text/sql' };
      const [headers, ...body] = rows;
      const sql = body
        .map((r) => `INSERT INTO ${table} (${headers.join(', ')}) VALUES (${r.map((v) => `'${String(v).replace(/'/g, "''")}'`).join(', ')});`)
        .join('\n');
      return { content: sql, ext: 'sql', mime: 'text/sql' };
    }
    case 'data-mask': {
      const masked = rawText
        .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '***@***.***')
        .replace(/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '***-***-****');
      return { content: masked, ext: 'txt', mime: 'text/plain' };
    }
    case 'data-split': {
      const limit = Math.max(1, Number(opts.lineLimit) || 25);
      return { content: rawText.split(/\r?\n/).slice(0, limit).join('\n'), ext: 'txt', mime: 'text/plain' };
    }
    case 'data-convert':
    default: {
      const target = opts.targetExt || 'xml';
      if (parsedJson) {
        if (target === 'yaml') {
          const yaml = Array.isArray(parsedJson)
            ? parsedJson.map((item) => `- ${Object.entries(item || {}).map(([k, v]) => `${k}: ${v}`).join('\n  ')}`).join('\n')
            : Object.entries(parsedJson).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n');
          return { content: yaml, ext: 'yaml', mime: 'text/yaml' };
        }
        if (target === 'toml') {
          const toml = Object.entries(Array.isArray(parsedJson) ? parsedJson[0] || {} : parsedJson)
            .map(([k, v]) => `${k} = ${JSON.stringify(v)}`)
            .join('\n');
          return { content: toml, ext: 'toml', mime: 'text/plain' };
        }
        if (target === 'csv') {
          const arr = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
          const headers = Array.from(new Set(arr.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o) : []))));
          const rows = [headers, ...arr.map((o) => headers.map((h) => o?.[h] ?? ''))];
          return { content: toCsv(rows), ext: 'csv', mime: 'text/csv' };
        }
        const xml = `<root>\n${Object.entries(parsedJson).map(([k, v]) => `  <${k}>${String(v)}</${k}>`).join('\n')}\n</root>`;
        return { content: xml, ext: 'xml', mime: 'application/xml' };
      }
      return { content: rawText, ext: target, mime: 'text/plain' };
    }
  }
}

export function processSpreadsheetTool(toolId, rawText, opts = {}) {
  const rows = parseCsvRows(rawText, opts.inDelim || ',');
  switch (toolId) {
    case 'csv-delim': {
      const outDelim = opts.outDelim === 'tab' ? '\t' : opts.outDelim === 'semi' ? ';' : opts.outDelim === 'pipe' ? '|' : ',';
      return { content: toCsv(rows, outDelim), ext: opts.outDelim === 'tab' ? 'tsv' : 'csv', mime: 'text/csv' };
    }
    case 'sheet-dedup': {
      const seen = new Set();
      const unique = rows.filter((r) => {
        const key = r.join('|');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return { content: toCsv(unique), ext: 'csv', mime: 'text/csv' };
    }
    case 'sheet-clean': {
      const cleaned = rows.filter((r) => r.some((cell) => cell !== ''));
      return { content: toCsv(cleaned), ext: 'csv', mime: 'text/csv' };
    }
    case 'sheet-split': {
      const limit = Math.max(2, Number(opts.rowLimit) || 20);
      return { content: toCsv(rows.slice(0, limit)), ext: 'csv', mime: 'text/csv' };
    }
    default:
      return { content: toCsv(rows), ext: 'csv', mime: 'text/csv' };
  }
}
