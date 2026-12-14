import test from 'node:test';
import assert from 'node:assert/strict';
import { addUsage, usageReport, usageCsv, findSection, alertText, alertOverlay } from '../src/shared/tools.js';
import { frameHtml, testPatternHtml } from '../src/shared/render.js';

test('song usage: once per song per day, report by dates, CSV for CCLI', () => {
  const amazing = { id: 's1', title: 'Amazing Grace', author: 'John Newton', ccli: '22025' };
  const holy = { id: 's2', title: 'Holy, Holy, Holy', author: 'Reginald Heber' };
  let log = [];
  log = addUsage(log, amazing, '2026-12-06');
  log = addUsage(log, amazing, '2026-12-06'); // same day: counted once
  log = addUsage(log, holy, '2026-12-06');
  log = addUsage(log, amazing, '2026-12-13');
  assert.equal(log.length, 3);
  const all = usageReport(log);
  assert.deepEqual(all.map((r) => [r.title, r.count]), [['Amazing Grace', 2], ['Holy, Holy, Holy', 1]]);
  assert.deepEqual(usageReport(log, '2026-12-10', '2026-12-31').map((r) => r.title), ['Amazing Grace']);
  const csv = usageCsv(all);
  assert.match(csv, /^Title,Author,CCLI song number/);
  assert.match(csv, /"Holy, Holy, Holy",Reginald Heber,,,1,2026-12-06/);
  assert.match(csv, /Amazing Grace,John Newton,22025,,2,2026-12-06 2026-12-13/);
});

test('jump to a part of the song: next chorus after the current line, wrapping round', () => {
  const part = (type, orderIndex) => ({ slide: { type, orderIndex } });
  // Verse 1 on two slides, the chorus on two slides, verse 2, the chorus again, then the bridge
  const items = [part('v', 0), part('v', 0), part('c', 1), part('c', 1), part('v', 2), part('c', 3), part('b', 4)];
  assert.equal(findSection(items, 0, 'c'), 2);
  assert.equal(findSection(items, 3, 'c'), 5); // in the chorus: the next one
  assert.equal(findSection(items, 5, 'c'), 2); // wraps round
  assert.equal(findSection(items, 2, 'v'), 4);
  assert.equal(findSection(items, -1, 'b'), 6);
  assert.equal(findSection(items, 0, 't'), -1);
});

test('alerts: presets fill in the number, and show over the screen', () => {
  assert.equal(alertText('nursery', '23'), 'Parent of child no. 23, please come to the nursery');
  assert.match(alertText('nursery', '7', 'ml'), /^കുട്ടി നമ്പർ 7/);
  assert.equal(alertText('custom', '  Lunch is served  '), 'Lunch is served');
  const ov = alertOverlay({ text: 'Hello', position: 'bottom' });
  assert.equal(ov.position, 'bottom');
  assert.equal(alertOverlay({ text: 'Hi', scroll: true }).type, 'ticker');
  assert.equal(alertOverlay(null), null);
  const html = frameHtml({ kind: 'blank', overlays: [ov] });
  assert.match(html, /Hello/);
});

test('test pattern draws edges, circles and the screen name', () => {
  const html = frameHtml({ kind: 'test', content: { name: 'Bethel Church' } });
  assert.match(html, /test-pattern/);
  assert.match(html, /Bethel Church/);
  assert.equal((testPatternHtml({}).match(/<circle/g) || []).length, 5);
});
