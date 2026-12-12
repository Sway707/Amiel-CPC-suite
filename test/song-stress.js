// Song stress: recognise which song is being sung, and follow it slide by slide, from noisy speech-engine
// text (Malayalam and English), in a library padded with thousands of similar-sounding decoys.
import fs from 'node:fs';
import { parseLyrics, songSlides, identifySong, SongFollower, defaultOrder } from '../src/shared/songs.js';

let seed = 3;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// Typical speech-engine mistakes on sung Malayalam
const ML_SWAPS = [['ീ', 'ി'], ['ി', 'ീ'], ['ൂ', 'ു'], ['ൻ', 'ന്'], ['ൾ', 'ള്'], ['ർ', 'ര്'], ['ള', 'ല'], ['ഴ', 'ള'], ['ഷ', 'ശ'], ['ണ', 'ന'], ['റ', 'ര'], ['ത്ത', 'ത'], ['ക്ക', 'ക'], ['േ', 'െ'], ['ോ', 'ൊ']];
export function garble(text, level) {
  const out = [];
  for (let w of text.split(/\s+/)) {
    if (!w) continue;
    if (rnd() < level * 0.5) continue; // word lost
    if (/[ഀ-ൿ]/.test(w)) {
      for (const [a, b] of ML_SWAPS) if (w.includes(a) && rnd() < level) w = w.replace(a, b);
      if (rnd() < level * 0.3 && w.endsWith('ാ')) w = w.slice(0, -1);
    } else if (rnd() < level * 0.6) {
      w = w.toLowerCase().replace(/[.,;:!?'’]/g, '').replace(/ee/, 'e').replace(/th/, 't');
    }
    if (rnd() < level * 0.25 && out.length) out[out.length - 1] += w; // run together
    else out.push(w);
    if (rnd() < level * 0.15) out.push(rnd() < 0.5 ? 'ഓ' : 'ആ'); // sung fillers
  }
  return out.join(' ');
}

const mkSong = (id, title, lyrics) => { const sections = parseLyrics(lyrics); return { id, title, sections, order: defaultOrder(sections) }; };

export function library(decoys = 2000) {
  const starter = JSON.parse(fs.readFileSync(new URL('../data/songs/starter.json', import.meta.url)));
  const songs = starter.map((s, i) => mkSong(`s${i}`, s.title, s.lyrics));
  // Malayalam targets and decoys in the same register: Psalms and hymn-like passages, 4-line stanzas
  const mal = JSON.parse(fs.readFileSync(new URL('../data/bible/mal.json', import.meta.url)));
  const kjv = JSON.parse(fs.readFileSync(new URL('../data/bible/kjv.json', import.meta.url)));
  const stanza = (verses) => verses.join(' ').split(/(?<=[,;.])\s+/).reduce((acc, part) => { const last = acc[acc.length - 1]; if (last && last.split(' ').length < 5) acc[acc.length - 1] = `${last} ${part}`; else acc.push(part); return acc; }, []).slice(0, 4).join('\n');
  let n = 0;
  for (const [bible, lang] of [[mal, "ml"], [kjv, "en"]]) { n = 0;
    for (let c = 0; c < bible.books[18].length && n < decoys; c++) { // Psalms
      const ch = bible.books[18][c];
      if (ch.length < 6) continue;
      const chorus = stanza(ch.slice(0, 2));
      const lyr = `Verse 1\n${stanza(ch.slice(2, 4))}\n\nChorus\n${chorus}\n\nVerse 2\n${stanza(ch.slice(4, 6))}`;
      const s = mkSong(`${lang}${c}`, `${lang} Psalm ${c + 1}`, lyr);
      s.order = ['v1', 'c', 'v2', 'c'].filter((id) => s.sections.some((x) => x.id === id));
      songs.push(s); n++;
    }
    for (let b = 0; b < 66 && n < decoys; b++) for (let c = 0; c < bible.books[b].length && n < decoys && b !== 18; c += 1) {
      const ch = bible.books[b][c];
      if (ch.length < 4) continue;
      songs.push(mkSong(`${lang}d${b}_${c}`, `${lang} decoy ${b}.${c}`, `${stanza(ch.slice(0, 2))}\n\n${stanza(ch.slice(2, 4))}`)); n++;
    }
  }
  return songs;
}

/** Identify: sing the first slide (garbled) and check the song is the top suggestion. */
export function identifyRun(songs, targets, level) {
  let ok = 0, wrong = 0, none = 0;
  const keys = new Map();
  for (const t of targets) {
    const slides = songSlides(t);
    const sung = garble(slides.slice(0, 2).map((s) => s.lines.join(' ')).join(' '), level);
    const r = identifySong(songs, sung, keys);
    if (!r.length) none++; else if (r[0].song.id === t.id) ok++; else wrong++;
  }
  return { ok, wrong, none, n: targets.length };
}

/** Follow: the song is live; sing it line by line and see the slide move with the singing. */
export function followRun(targets, level) {
  let correct = 0, total = 0, wrongMoves = 0, late = 0;
  for (const t of targets) {
    const slides = songSlides(t);
    const f = new SongFollower();
    f.load(slides, 0);
    const heard = [];
    for (let i = 0; i < slides.length; i++) {
      for (const line of slides[i].lines) {
        heard.push(garble(line, level));
        const moved = f.update(heard.slice(-3).join(' '), heard[heard.length - 1]);
        if (moved && moved.index !== i && slides[moved.index].sectionId !== slides[i].sectionId) wrongMoves++;
      }
      total++;
      if (f.current === i || slides[f.current].sectionId === slides[i].sectionId) correct++; else late++;
    }
  }
  return { correct, total, wrongMoves, late };
}
