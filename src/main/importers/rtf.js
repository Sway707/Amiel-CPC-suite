// Minimal RTF -> plain text decoder, enough for song lyrics stored by EasyWorship and ProPresenter.
// Handles \par/\line, \uN? unicode escapes (Malayalam is stored this way), \'hh code-page bytes,
// and skips destination groups (fonttbl, colortbl, stylesheet, info, pictures...).
const SKIP_DEST = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'header', 'footer', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'xmlnstbl', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'expandedcolortbl', 'filetbl', 'revtbl', 'mmathPr', 'pgdsctbl', 'sdlistlevel']);

export function rtfToText(rtf) {
  if (!rtf || !rtf.startsWith('{\\rtf')) return rtf || '';
  let out = '';
  const stack = [];
  let skip = false;
  let uc = 1; // chars to skip after \u
  let pendingSkip = 0;
  let i = 0;
  const n = rtf.length;
  while (i < n) {
    const ch = rtf[i];
    if (ch === '{') {
      stack.push({ skip, uc });
      i++;
      if (rtf.startsWith('\\*', i)) skip = true;
      continue;
    }
    if (ch === '}') {
      const s = stack.pop() || { skip: false, uc: 1 };
      skip = s.skip; uc = s.uc;
      i++;
      continue;
    }
    if (ch === '\\') {
      const next = rtf[i + 1];
      if (next === '\\' || next === '{' || next === '}') {
        if (!skip) { if (pendingSkip) pendingSkip--; else out += next; }
        i += 2; continue;
      }
      if (next === "'") {
        const hex = rtf.substr(i + 2, 2);
        if (!skip) { if (pendingSkip) pendingSkip--; else out += String.fromCharCode(parseInt(hex, 16)); }
        i += 4; continue;
      }
      if (next === '\n' || next === '\r') { if (!skip) out += '\n'; i += 2; continue; }
      const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40));
      if (!m) { i++; continue; }
      const word = m[1];
      const arg = m[2] != null ? parseInt(m[2], 10) : null;
      i += m[0].length;
      if (SKIP_DEST.has(word)) { skip = true; continue; }
      if (skip) continue;
      switch (word) {
        case 'par': case 'line': case 'sect': case 'page': out += '\n'; break;
        case 'tab': out += '\t'; break;
        case 'uc': uc = arg ?? 1; break;
        case 'u': {
          let code = arg;
          if (code < 0) code += 65536;
          out += String.fromCharCode(code);
          pendingSkip = uc;
          break;
        }
        case 'emdash': out += '—'; break;
        case 'endash': out += '–'; break;
        case 'lquote': out += '‘'; break;
        case 'rquote': out += '’'; break;
        case 'ldblquote': out += '“'; break;
        case 'rdblquote': out += '”'; break;
        default: break;
      }
      continue;
    }
    if (ch === '\r' || ch === '\n') { i++; continue; }
    if (!skip) {
      if (pendingSkip) pendingSkip--;
      else out += ch;
    }
    i++;
  }
  return out.replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
