import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSnapshot, STORAGE_KEY} from './storage.mjs';

function fakeStorage(initial = null) {
  const data = new Map(initial === null ? [] : [[STORAGE_KEY, initial]]);
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test('saves when the snapshot matches, including a first save', async () => {
  const storage = fakeStorage();
  assert.equal(await saveSnapshot(storage, undefined, null, 'first'), 'saved');
  assert.equal(await saveSnapshot(storage, undefined, 'first', 'next'), 'saved');
  assert.equal(storage.getItem(STORAGE_KEY), 'next');
});

test('refuses a stale save and leaves newer storage untouched without Web Locks', async () => {
  const storage = fakeStorage('newer');
  assert.equal(await saveSnapshot(storage, undefined, 'previous', 'overwrite'), 'changed');
  assert.equal(storage.getItem(STORAGE_KEY), 'newer');
});

test('checks for a newer value inside the lock, not before it', async () => {
  const storage = fakeStorage('previous');
  const locks = {request(name, options, callback) {
    assert.equal(name, STORAGE_KEY);
    assert.deepEqual(options, {ifAvailable: true});
    storage.setItem(STORAGE_KEY, 'newer');
    return callback({});
  }};
  assert.equal(await saveSnapshot(storage, locks, 'previous', 'overwrite'), 'changed');
  assert.equal(storage.getItem(STORAGE_KEY), 'newer');
});

test('does not write if another tab holds the lock', async () => {
  const storage = fakeStorage('previous');
  const locks = {request: (_name, _options, callback) => callback(null)};
  assert.equal(await saveSnapshot(storage, locks, 'previous', 'overwrite'), 'busy');
  assert.equal(storage.getItem(STORAGE_KEY), 'previous');
});

test('can replace unreadable storage only when it still matches what was confirmed', async () => {
  const storage = fakeStorage('{malformed');
  assert.equal(await saveSnapshot(storage, undefined, 'other', 'backup'), 'changed');
  assert.equal(await saveSnapshot(storage, undefined, '{malformed', 'backup'), 'saved');
});

test('does not report a failed storage write as saved', async () => {
  const storage = {getItem: () => null, setItem: () => { throw Error('storage full'); }};
  await assert.rejects(saveSnapshot(storage, undefined, null, 'next'), /storage full/);
});
