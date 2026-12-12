// Live-beam stress tests: sermons (Malayalam + English), every book in many spoken forms, songs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { report, mal, kjv } from './beam-harness.js';
import { MALAYALAM_SERMONS, ENGLISH_SERMONS } from './fixtures/beam-corpus.js';
import { generatedRun } from './beam-generated.js';
import { library, identifyRun, followRun } from './song-stress.js';

const quiet = !process.env.BEAM_VERBOSE;

test('Malayalam sermons: every passage found, no false alarms', () => {
  const r = report('Malayalam sermons', MALAYALAM_SERMONS, mal, !quiet);
  assert.equal(r.fn, 0, 'missed passages'); assert.equal(r.fp, 0, 'false alarms');
});

test('English sermons: every passage found, no false alarms', () => {
  const r = report('English sermons', ENGLISH_SERMONS, kjv, !quiet);
  assert.equal(r.fn, 0, 'missed passages'); assert.equal(r.fp, 0, 'false alarms');
});

test('Every book, random passages, Malayalam spoken forms', () => {
  const r = generatedRun(mal, 'ml', 4);
  assert.deepEqual(r.fails, []);
});

test('Every book, random passages, English spoken forms', () => {
  const r = generatedRun(kjv, 'en', 4);
  // "Job seven eight" without the word "chapter" is left alone on purpose: "job" is an everyday word
  assert.deepEqual(r.fails.filter((f) => !/“Job /.test(f)), []);
});

test('Songs: recognised and followed through noisy transcripts, 2000+ song library', () => {
  const songs = library(2000);
  const ml = songs.filter((s) => /^ml\d/.test(s.id) || s.id === 's6').slice(0, 60);
  const en = songs.filter((s) => /^en\d/.test(s.id) || /^s[0-5]$/.test(s.id)).slice(0, 60);
  for (const [name, set] of [['Malayalam', ml], ['English', en]]) {
    const id = identifyRun(songs, set, 0.3);
    assert.ok(id.ok / id.n >= 0.95, `${name} recognition ${id.ok}/${id.n}`);
    const f = followRun(set, 0.3);
    assert.ok(f.correct / f.total >= 0.98, `${name} following ${f.correct}/${f.total}`);
    assert.ok(f.wrongMoves <= 1, `${name} wrong jumps ${f.wrongMoves}`);
  }
});
