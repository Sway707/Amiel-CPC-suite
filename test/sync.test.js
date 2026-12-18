import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeSync, syncFileText, readSyncFile, writeSyncFile, SYNC_FILE } from '../src/main/sync.js';

const song = (id, title, updated) => ({ id, title, updated });

test('sync merge keeps items from both sides and the newest edit wins', () => {
  const local = { songs: [song('a', 'Church copy', 100), song('b', 'Only here', 100)], presentations: [], services: [], deleted: {} };
  const remote = { songs: [song('a', 'Home copy', 200), song('c', 'Only home', 150)], presentations: [], services: [], deleted: {} };
  const m = mergeSync(local, remote);
  assert.deepEqual(m.songs.map((x) => x.id), ['a', 'b', 'c']);
  assert.equal(m.songs.find((x) => x.id === 'a').title, 'Home copy');
  // equal times keep the local copy
  assert.equal(mergeSync({ songs: [song('x', 'Local', 5)], deleted: {} }, { songs: [song('x', 'Remote', 5)], deleted: {} }).songs[0].title, 'Local');
});

test('sync merge deletes: a delete beats an older edit, a newer edit brings the item back', () => {
  const local = { songs: [song('a', 'A', 100), song('b', 'B', 100), song('c', 'C', 100)], presentations: [], services: [], deleted: {} };
  const remote = { songs: [], presentations: [], services: [], deleted: { songs: { a: 200, b: 50, c: 50 } } };
  const m = mergeSync(local, remote);
  // a: delete (200) beats edit (100) -> gone; b: delete (50) older than edit (100) -> kept and tombstone dropped; c: same as b
  assert.deepEqual(m.songs.map((x) => x.id), ['b', 'c']);
  assert.equal(m.deleted.songs.a, 200);
  assert.equal(m.deleted.songs.b, undefined);
  assert.equal(m.deleted.songs.c, undefined);
});

test('sync file round-trip merges both computers through one shared folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deepam-sync-'));
  const file = path.join(dir, SYNC_FILE);
  try {
    // church computer syncs first
    const church = { songs: [song('a', 'Old', 100), song('b', 'Only church', 100)], presentations: [], services: [{ id: 's1', title: 'Sunday', updated: 100 }], deleted: {} };
    assert.equal(writeSyncFile(file, mergeSync(church, readSyncFile(file) || {})), true);
    assert.equal(writeSyncFile(file, mergeSync(church, readSyncFile(file))), false, 'no rewrite when nothing changed');
    assert.equal(readSyncFile(file).app, 'Deepam Suite Sync');
    // home computer adds a song, edits the plan, deletes song b
    const home = { songs: [song('c', 'Home song', 200)], presentations: [], services: [{ id: 's1', title: 'Sunday (home)', updated: 200 }], deleted: { songs: { b: 300 } } };
    const mergedHome = mergeSync(home, readSyncFile(file));
    assert.deepEqual(mergedHome.songs.map((x) => x.id), ['a', 'c']);
    assert.equal(mergedHome.services[0].title, 'Sunday (home)');
    assert.equal(writeSyncFile(file, mergedHome), true);
    // church syncs again and gets the home changes
    const mergedChurch = mergeSync(church, readSyncFile(file));
    assert.deepEqual(mergedChurch.songs.map((x) => x.id), ['a', 'c']);
    assert.equal(mergedChurch.services[0].title, 'Sunday (home)');
    assert.ok(mergedChurch.deleted.songs.b);
    // deleting on the church computer then reaching home removes it there too
    const church2 = { ...mergedChurch, songs: mergedChurch.songs.filter((x) => x.id !== 'c'), deleted: { ...mergedChurch.deleted, songs: { ...mergedChurch.deleted.songs, c: 400 } } };
    writeSyncFile(file, mergeSync(church2, readSyncFile(file)));
    const mergedHome2 = mergeSync(mergedHome, readSyncFile(file));
    assert.deepEqual(mergedHome2.songs.map((x) => x.id), ['a']);
    // stable text for the same library
    assert.equal(syncFileText(mergedHome2), syncFileText(mergeSync(mergedHome, readSyncFile(file))));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
