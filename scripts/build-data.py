#!/usr/bin/env python3
"""Rebuilds the compact data files in data/ from the raw sources in sources/.

Sources (all public domain or openly licensed):
  sources/en_kjv.json                  King James Version (public domain), github.com/thiagobodruk/bible
  sources/Malayalam.xml                Malayalam Bible (1910 Benjamin Bailey revision, public domain),
                                       github.com/christos-c/bible-corpus
  sources/strongs-*-dictionary.js      Strong's Greek & Hebrew dictionaries (CC-BY-SA, Open Scriptures),
                                       github.com/openscriptures/strongs

Run:  python3 scripts/build-data.py
"""
import json, os, re, unicodedata
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sources')
OUT = os.path.join(ROOT, 'data')

# Old-style chillu sequences (consonant + virama + ZWJ) -> atomic chillu letters.
CHILLU = {
    'ണ്‍': 'ൺ',  # ണ്‍ -> ൺ
    'ന്‍': 'ൻ',  # ന്‍ -> ൻ
    'ര്‍': 'ർ',  # ര്‍ -> ർ
    'ല്‍': 'ൽ',  # ല്‍ -> ൽ
    'ള്‍': 'ൾ',  # ള്‍ -> ൾ
    'ക്‍': 'ൿ',  # ക്‍ -> ൿ
}


def norm_ml(s):
    s = unicodedata.normalize('NFC', s)
    for k, v in CHILLU.items():
        s = s.replace(k, v)
    # The ൌ (au length mark) legacy form and stray spaces
    s = s.replace('ൗ', 'ൌ') if False else s
    return re.sub(r'\s+', ' ', s).strip()


def build_kjv():
    with open(os.path.join(SRC, 'en_kjv.json'), encoding='utf-8-sig') as f:
        data = json.load(f)
    books = []
    for b in data:
        chapters = []
        for ch in b['chapters']:
            chapters.append([re.sub(r'\s+', ' ', v.replace('{', '').replace('}', '')).strip() for v in ch])
        books.append(chapters)
    assert len(books) == 66
    return {'id': 'KJV', 'name': 'King James Version', 'lang': 'en', 'books': books}


def build_mal(kjv):
    tree = ET.parse(os.path.join(SRC, 'Malayalam.xml'))
    order = []
    verses = {}
    for seg in tree.iter('seg'):
        _, book, ch, v = seg.get('id').split('.')
        if book not in order:
            order.append(book)
        verses[(book, int(ch), int(v))] = norm_ml(seg.text or '')
    assert len(order) == 66, len(order)
    books = []
    missing = 0
    for bi, code in enumerate(order):
        chapters = []
        for ci, kch in enumerate(kjv['books'][bi]):
            n = max(len(kch), max([v for (b, c, v) in verses if b == code and c == ci + 1] or [0]))
            row = []
            for vi in range(1, n + 1):
                t = verses.get((code, ci + 1, vi), '')
                if not t:
                    missing += 1
                row.append(t)
            chapters.append(row)
        books.append(chapters)
    print('Malayalam: missing verse slots', missing)
    return {'id': 'MAL1910', 'name': 'സത്യവേദപുസ്തകം (1910)', 'lang': 'ml', 'books': books}


def load_strongs(fn, var):
    txt = open(os.path.join(SRC, fn), encoding='utf-8').read()
    start = txt.index('var ' + var + ' = ') + len('var ' + var + ' = ')
    end = txt.rindex('};') + 1
    return json.loads(txt[start:end])


def build_lexicon():
    out = {}
    for fn, var in (('strongs-greek-dictionary.js', 'strongsGreekDictionary'),
                    ('strongs-hebrew-dictionary.js', 'strongsHebrewDictionary')):
        for k, e in load_strongs(fn, var).items():
            out[k] = {
                'l': e.get('lemma', ''),
                't': e.get('translit') or e.get('xlit', ''),
                'p': e.get('pron', ''),
                'd': (e.get('strongs_def') or '').strip(),
                'k': (e.get('kjv_def') or '').strip(),
                'r': (e.get('derivation') or '').strip(),
            }
    return out


def dump(obj, *path):
    p = os.path.join(OUT, *path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', p, os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    kjv = build_kjv()
    dump(kjv, 'bible', 'kjv.json')
    dump(build_mal(kjv), 'bible', 'mal.json')
    dump(build_lexicon(), 'lexicon', 'strongs.json')
