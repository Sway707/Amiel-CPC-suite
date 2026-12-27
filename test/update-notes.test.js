// Unit tests for the in-app update notice: the headline and change list come from the
// GitHub release notes (title line, then "- " items).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { releaseHighlights } from '../src/shared/changelog.js';

const realBody = fs.readFileSync(fileURLToPath(new URL('./fixtures/release-v25.0.0.txt', import.meta.url)), 'utf8');

test('update note: the real v25.0.0 release body gives the Live Beam AI headline and all six changes', () => {
  const r = releaseHighlights(realBody);
  assert.equal(r.title, 'New Live Beam AI: local speech that writes the words while someone speaks, with live captions in both directions');
  assert.equal(r.notes.length, 6);
  assert.match(r.notes[0], /^Live Beam has a new built-in speech engine, Live Beam AI\./);
  assert.ok(r.notes.some((n) => /background speech worker/.test(n)));
  assert.ok(r.notes.every((n) => !/Download page|https?:/.test(n)));
});

test('update note: wrapped lines join, headings and bold lose their markers, empty body gives nothing', () => {
  const r = releaseHighlights('# **Big fix**\r\n\r\n* First line\r\n  continues here\r\n* Second item\r\n\r\n---\r\n\r\nA paragraph after the list is not part of a change.\r\n');
  assert.equal(r.title, 'Big fix');
  assert.deepEqual(r.notes, ['First line continues here', 'Second item']);
  assert.deepEqual(releaseHighlights(''), { title: '', notes: [] });
  assert.deepEqual(releaseHighlights(null), { title: '', notes: [] });
});
