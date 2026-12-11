import test from 'node:test';
import assert from 'node:assert/strict';
import { frameParts, frameHtml, formatClock, timerAttrs, GROUP_COLORS } from '../src/shared/render.js';
import { Timers } from '../src/renderer/control/timers.js';
import { mediaKind, mediaTitle } from '../src/renderer/control/audio.js';

const song = { kind: 'song', content: { lines: ['Amazing grace'] }, theme: {} };

test('background layer: operator background overrides the theme, slide text stays separate', () => {
  const p = frameParts({ ...song, background: { type: 'video', src: 'loop.webm', dim: 0.3 } }, 'main', { mediaBase: '/media/' });
  assert.match(p.bg, /<video[^>]+src="\/media\/loop\.webm"/);
  assert.doesNotMatch(p.content, /<video/);
  assert.match(p.content, /Amazing grace/);
  // same background, different slide -> same key, so the projector keeps the video playing
  const p2 = frameParts({ ...song, content: { lines: ['How sweet the sound'] }, background: { type: 'video', src: 'loop.webm', dim: 0.3 } }, 'main', { mediaBase: '/media/' });
  assert.equal(p.bgKey, p2.bgKey);
  assert.notEqual(p.content, p2.content);
});

test('slides with their own theme keep their background', () => {
  const p = frameParts({ kind: 'slide', content: { type: 'text', body: 'x', theme: { bg: { type: 'color', color: '#abcdef' } } }, background: { type: 'color', color: '#000000' } });
  assert.match(p.bg, /#abcdef/);
});

test('black hides every layer', () => {
  const p = frameParts({ kind: 'black', overlays: [{ type: 'text', text: 'Name' }] });
  assert.equal(p.overlays, '');
  assert.equal(p.content, '');
  assert.match(p.bg, /black/);
});

test('overlays: positions, types and escaping', () => {
  const html = frameHtml({ kind: 'blank', overlays: [
    { type: 'text', text: 'Rev. <b>Thomas</b>', sub: 'ഞായറാഴ്ച', position: 'lower' },
    { type: 'image', src: 'logo.png', position: 'tr' },
    { type: 'ticker', text: 'Welcome', position: 'top' },
    { type: 'clock', position: 'br' },
    { type: 'timer', text: 'Starts in', timer: { end: 1234 }, position: 'center' },
  ] }, 'main', { mediaBase: '/media/' });
  assert.match(html, /pos-lower/);
  assert.match(html, /Rev\. &lt;b&gt;Thomas&lt;\/b&gt;/);
  assert.match(html, /src="\/media\/logo\.png"/);
  assert.match(html, /ov-ticker/);
  assert.match(html, /data-clock/);
  assert.match(html, /data-timer="1234"/);
});

test('overlays also appear on the OBS lower-third output', () => {
  const p = frameParts({ ...song, overlays: [{ type: 'image', src: 'logo.png', position: 'tr' }] }, 'lower');
  assert.match(p.overlays, /logo\.png/);
  assert.equal(p.bg, '');
});

test('clock formatting and timer attributes', () => {
  assert.equal(formatClock(65), '1:05');
  assert.equal(formatClock(-5), '-0:05');
  assert.equal(formatClock(3725), '1:02:05');
  assert.equal(timerAttrs({ end: 5 }), 'data-timer="5"');
  assert.equal(timerAttrs({ start: 7 }), 'data-up="7"');
  assert.equal(timerAttrs({ text: '4:00' }), 'data-frozen="1"');
  assert.ok(GROUP_COLORS.c && GROUP_COLORS.v && GROUP_COLORS.c !== GROUP_COLORS.v);
});

function fakeApi(list = []) {
  return { timers: { list: async () => list, save: async (t) => t, delete: async () => true } };
}

test('countdown timer: start, pause keeps remaining time, reset', async () => {
  const T = new Timers(fakeApi([{ id: 'a', name: 'Service', type: 'countdown', minutes: 5 }]), () => {});
  await T.load();
  assert.deepEqual(T.resolve('a'), { text: '5:00' });
  T.start('a');
  const r = T.resolve('a');
  assert.ok(r.end > Date.now() + 299_000 && r.end <= Date.now() + 300_000);
  T.run.get('a').end -= 60_000; // pretend a minute passed
  T.pause('a');
  assert.equal(T.resolve('a').text, '4:00');
  T.reset('a');
  assert.equal(T.display('a'), '5:00');
});

test('stopwatch counts up and count-down-to-time is always running', async () => {
  const T = new Timers(fakeApi([{ id: 'u', type: 'up' }, { id: 't', type: 'until', until: '23:59' }]), () => {});
  await T.load();
  T.start('u');
  T.run.get('u').start -= 90_000;
  assert.equal(T.display('u'), '1:30');
  assert.ok(T.isRunning('t'));
  const end = Timers.untilEnd('10:30', new Date('2026-12-13T09:00:00'));
  assert.equal(new Date(end).getHours(), 10);
  assert.equal(new Date(end).getMinutes(), 30);
});

test('media helpers', () => {
  assert.equal(mediaKind('abc123-song.mp3'), 'audio');
  assert.equal(mediaKind('x.webm'), 'video');
  assert.equal(mediaKind('x.JPG'), 'image');
  assert.equal(mediaTitle('mxjgo9tt-Sunrise_background.png'), 'Sunrise background');
});
