#!/usr/bin/env python3
"""Builds data/songs/hymns-en.json.gz, the built-in English hymn library.

Source: the public-domain hymn export that Hymnary.org (Calvin University) provided to
Open Christian Data: github.com/OpenChristianData/open-christian-data,
file data/hymns/hymnary-pd/collection.json (licence: public domain; Hymnary.org asks
that apps link to https://hymnary.org, which the Songs view does).

Run:  python3 scripts/build-hymns.py path/to/collection.json

Each hymn is stored as [title, author, year, sections, order, heading]:
  sections  [[id, "line\\nline"], ...]   ids like v1, v2, c
  order     "v1 c v2 c" or "" when the sections are sung once each, in order
  heading   the old hymnal heading when the first line is used as the title
"""
import gzip, html, json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'songs', 'hymns-en.json.gz')

REFRAIN_HEAD = re.compile(r'^\s*(refrain|chorus|ref|full chorus|cho)\.?\s*:?\s*(.*)$', re.I)
REFRAIN_TAIL = re.compile(r'\s*\[(refrain|chorus|r|refraom|ref\.?)\]\s*$', re.I)
NUM_HEAD = re.compile(r'^\s*(?:\((\d{1,2})\)|(\d{1,2})\.?)\s+(?=\S)')
ROMAN = re.compile(r'^\s*[IVX]{1,5}\.?\s*$')
AMEN = re.compile(r'^\s*a+men\.?\s*$', re.I)


def clean_line(s):
    s = html.unescape(html.unescape(s))
    s = unicodedata.normalize('NFC', s).replace(' ', ' ').replace('\\', '')
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'^[_\-–—*•]+\s*', '', s)
    return s


def person(a):
    # "Crosby, Fanny, 1820-1915" -> "Fanny Crosby"
    a = re.sub(r',?\s*(?:b\.|d\.|ca?\.|fl\.)?\s*\d{3,4}\??\s*(?:-\s*\d{0,4}\??)?\s*$', '', a.strip()).strip(' ,')
    parts = [p.strip() for p in a.split(',')]
    if len(parts) == 2 and parts[0] and parts[1] and not re.search(r'\d', a):
        return f'{parts[1]} {parts[0]}'
    return a


def unrun(stanzas):
    # a few hymns arrive with every line run together: "…the throne,In humble posture stand;On every…2. Envy…"
    out = []
    for st in stanzas:
        st = str(st)
        if '\n' in st or len(st) < 140:
            out.append(st); continue
        parts = re.split(r'(?<=[a-z,;:.!?’\'"])(?=\d{1,2}\.\s?[A-Z])', st)
        for part in parts:
            lines = re.split(r'(?<=[,;:.!?])(?=[A-Z“"‘(])', part)
            out.append('\n'.join(l.strip() for l in lines if l.strip()))
    return out


def convert(rec):
    sections, order = [], []
    chorus_text, tail_markers, verse = None, 0, 0
    for raw in unrun(rec.get('stanzas') or []):
        lines = [clean_line(l) for l in str(raw).split('\n')]
        lines = [l for l in lines if l]
        while lines and re.fullmatch(r'\d{1,4}', lines[0]):  # stray hymn numbers
            lines.pop(0)
        if lines and ROMAN.match(lines[0]):
            lines.pop(0)
        if not lines or (len(lines) == 1 and AMEN.match(lines[0])):
            continue
        refrain = False
        m = REFRAIN_HEAD.match(lines[0])
        if m and (not m.group(2) or lines[0].rstrip().endswith(':') or ':' in lines[0][:12]):
            refrain = True
            rest = m.group(2).strip()
            lines = ([rest] if rest else []) + lines[1:]
        has_tail = bool(REFRAIN_TAIL.search(lines[-1])) if lines else False
        if has_tail:
            lines[-1] = REFRAIN_TAIL.sub('', lines[-1]).strip()
            if not lines[-1]:
                lines.pop()
        if not lines:
            if has_tail and chorus_text is not None:
                order.append('c'); tail_markers += 1
            continue
        if refrain:
            text = '\n'.join(lines)
            if chorus_text is None:
                chorus_text = text
                sections.append(['c', text])
            elif text != chorus_text:
                n = sum(1 for s in sections if s[0].startswith('c')) + 1
                sections.append([f'c{n}', text]); order.append(f'c{n}'); continue
            order.append('c')
            continue
        m = NUM_HEAD.match(lines[0])
        if m:
            lines[0] = lines[0][m.end():]
        verse += 1
        vid = f'v{verse}'
        sections.append([vid, '\n'.join(lines)])
        order.append(vid)
        if has_tail:
            order.append('c'); tail_markers += 1
    if not sections:
        return None
    if chorus_text is not None and tail_markers == 0:
        # a refrain printed once is sung after every verse
        verses = [s[0] for s in sections if s[0].startswith('v')]
        order = []
        for v in verses:
            order += [v, 'c']
        order += [s[0] for s in sections if s[0].startswith('c') and s[0] != 'c']
    order = [o for o in order if any(s[0] == o for s in sections)]
    simple = order == [s[0] for s in sections]
    title = clean_line(rec.get('title') or '') or sections[0][1].split('\n')[0]
    author = '; '.join(filter(None, (person(a) for a in clean_line(rec.get('author') or '').split(';'))))
    year = rec.get('hymnal_year') or rec.get('year_written') or 0
    year = int(year) if str(year).isdigit() else 0
    # older hymnals head hymns with a theme ("Crucifixion to the world by the Death of CHRIST");
    # churches know those hymns by their first line, so that becomes the title
    heading = ''
    first = re.sub(r'[\s,;:.!?—–-]+$', '', sections[0][1].split('\n')[0]).strip('“”"‘’ ')
    key = lambda x: re.sub(r'[^a-z]', '', x.lower())
    if first and year and year < 1880 and not key(first).startswith(key(title)[:12]):
        heading, title = title, first
    return [title, author, year, sections, '' if simple else ' '.join(order), heading]


def main(src):
    data = json.load(open(src, encoding='utf-8'))['data']
    out, seen = [], set()
    for rec in data:
        if rec.get('language') != 'en':
            continue
        h = convert(rec)
        if not h:
            continue
        words = sum(len(s[1].split()) for s in h[3])
        if words < 12:
            continue
        key = re.sub(r'[^a-z]', '', h[0].lower()) + '|' + re.sub(r'[^a-z]', '', h[3][0][1].split('\n')[0].lower())
        if key in seen:
            continue
        seen.add(key)
        out.append(h)
    out.sort(key=lambda h: h[0].lower())
    raw = json.dumps({'source': 'Hymnary.org public-domain hymn export (via Open Christian Data)', 'link': 'https://hymnary.org', 'hymns': out},
                     ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with gzip.GzipFile(OUT, 'wb', compresslevel=9, mtime=0) as f:
        f.write(raw)
    print(f'{len(out)} hymns, {len(raw) / 1e6:.1f} MB raw, {os.path.getsize(OUT) / 1e6:.1f} MB gz -> {OUT}')


if __name__ == '__main__':
    main(sys.argv[1])
