import assert from 'node:assert';
import { describe, it } from 'node:test';
import { introduceItem, createEmptyProgress, updateSession } from '../dev-english/progress.ts';
import { isSame, mergeProgress, syncProgress } from '../dev-english/sync.ts';
import { deleteNote, updateVideo } from '../dev-english/video/notes.ts';

const at = (minute) => new Date(Date.UTC(2026, 11, 28, 8, minute));
const note = (id) => ({ id, kind: 'phrase', text: id, meaningVi: '', useWhenVi: '', example: '', exampleVi: '', match: id, videoId: 'v', videoTitle: '', start: 0, end: 1, createdAt: at(0).toISOString() });
const withNotes = (progress, ...ids) => ({ ...progress, notes: { ...progress.notes, ...Object.fromEntries(ids.map((id) => [id, note(id)])) }, updatedAt: at(1).toISOString() });
const watch = (progress, id, time, minute) => updateVideo(progress, id, () => ({ title: id, time }), at(minute));

/** A server row that reorders keys as jsonb does, and browsers that use it. */
function createServer() {
  let row = null;
  const reorder = (value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().reverse().map((key) => [key, reorder(value[key])]))
      : value;
  const copy = (value) => reorder(JSON.parse(JSON.stringify(value)));
  const server = {
    reads: 0,
    writes: 0,
    get: () => row,
    set: (next) => (row = next),
    remote: {
      readRevision: async () => row?.revision ?? null,
      read: async () => (server.reads++, row && structuredClone(row)),
      insert: async (data) => {
        if (row) return false;
        server.writes++;
        row = { revision: 1, data: copy(data) };
        return true;
      },
      replace: async (data, revision) => {
        if (row?.revision !== revision) return false;
        server.writes++;
        row = { revision: revision + 1, data: copy(data) };
        return true;
      },
    },
  };
  return server;
}

function createBrowser(progress = createEmptyProgress()) {
  let base = null;
  const browser = {
    progress,
    read: () => browser.progress,
    update: (change) => (browser.progress = change(browser.progress)),
    readBase: () => base,
    writeBase: (next) => (base = structuredClone(next)),
  };
  return browser;
}

const sync = (browser, server) => syncProgress('me', browser, server.remote);

describe('Dev English sync', () => {
  it('compares without looking at the order of keys', () => {
    assert.ok(isSame({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1, d: undefined }));
    assert.ok(!isSame({ a: 1 }, { a: 2 }));
    assert.ok(!isSame([], {}));
  });

  it('joins what two browsers learned before they met', async () => {
    const server = createServer();
    const laptop = createBrowser(watch(withNotes(createEmptyProgress(), 'n1'), 'a', 10, 1));
    const phone = createBrowser(watch(withNotes(createEmptyProgress(), 'n2'), 'b', 20, 2));
    await sync(laptop, server);
    await sync(phone, server);
    await sync(laptop, server);
    assert.deepStrictEqual(Object.keys(laptop.progress.notes).sort(), ['n1', 'n2']);
    assert.ok(isSame(laptop.progress, phone.progress));
  });

  it('writes and downloads nothing when nothing changed', async () => {
    const server = createServer();
    const laptop = createBrowser(withNotes(createEmptyProgress(), 'n1'));
    await sync(laptop, server);
    await sync(laptop, server);
    await sync(laptop, server);
    assert.deepStrictEqual([server.writes, server.reads], [1, 0]);
  });

  it('carries deletions over instead of bringing the entry back', async () => {
    const server = createServer();
    const laptop = createBrowser(withNotes(createEmptyProgress(), 'n1', 'n2'));
    const phone = createBrowser();
    await sync(laptop, server);
    await sync(phone, server);
    phone.update((progress) => deleteNote(progress, 'n1', at(5)));
    await sync(phone, server);
    await sync(laptop, server);
    assert.deepStrictEqual(Object.keys(laptop.progress.notes), ['n2']);
  });

  it('keeps an entry that one side deleted and the other changed', () => {
    const base = watch(createEmptyProgress(), 'a', 10, 1);
    const gone = { ...base, videos: {} };
    assert.strictEqual(mergeProgress(base, gone, watch(base, 'a', 99, 3)).videos.a.time, 99);
  });

  it('restores a browser whose data was cleared, and an account whose row is gone', async () => {
    const server = createServer();
    const laptop = createBrowser(withNotes(createEmptyProgress(), 'n1'));
    await sync(laptop, server);
    laptop.progress = createEmptyProgress();
    await sync(laptop, server);
    assert.ok(laptop.progress.notes.n1);
    server.set(null);
    await sync(laptop, server);
    assert.ok(server.get().data.notes.n1);
    assert.ok(laptop.progress.notes.n1);
  });

  it('takes the newer side of an entry both changed, and keeps finished sessions and practised parts', () => {
    const base = createEmptyProgress();
    const mine = updateVideo(watch(base, 'a', 10, 5), 'a', () => ({ parts: { 0: { after: 'most' } } }), at(5));
    const theirs = updateVideo(watch(base, 'a', 70, 9), 'a', () => ({ parts: { 1: { after: 'half' } } }), at(9));
    const { a } = mergeProgress(base, mine, theirs).videos;
    assert.strictEqual(a.time, 70);
    assert.deepStrictEqual(Object.keys(a.parts), ['0', '1']);

    const done = updateSession(base, 's', () => ({ status: 'done' }), at(1));
    const started = updateSession(base, 's', () => ({ step: 2 }), at(9));
    assert.strictEqual(mergeProgress(base, started, done).sessions.s.status, 'done');
    assert.strictEqual(mergeProgress(base, done, started).sessions.s.status, 'done');

    const card = (lastReview) => ({ ...introduceItem(base, 'x', true, at(1)), cards: { 'x#type': { wordId: 'x#type', repetitions: 1, interval: 1, easinessFactor: 2.5, nextReview: lastReview, lastReview } } });
    const later = at(30).toISOString();
    assert.strictEqual(mergeProgress(base, card(at(2).toISOString()), card(later)).cards['x#type'].lastReview, later);
  });

  it('tries again when another device saved in between, and keeps both', async () => {
    const server = createServer();
    const laptop = createBrowser(withNotes(createEmptyProgress(), 'n1'));
    await sync(laptop, server);
    laptop.update((progress) => withNotes(progress, 'n2'));
    const { replace } = server.remote;
    server.remote.replace = async (...args) => {
      server.remote.replace = replace;
      const phone = createBrowser(withNotes(createEmptyProgress(), 'n3'));
      await sync(phone, server);
      return replace(...args);
    };
    await sync(laptop, server);
    assert.deepStrictEqual(Object.keys(server.get().data.notes).sort(), ['n1', 'n2', 'n3']);
    assert.deepStrictEqual(Object.keys(laptop.progress.notes).sort(), ['n1', 'n2', 'n3']);
  });

  it('keeps what the learner did while the request was on its way', async () => {
    const server = createServer();
    server.set({ revision: 4, data: withNotes(createEmptyProgress(), 'old') });
    const laptop = createBrowser(withNotes(createEmptyProgress(), 'n1'));
    const { replace } = server.remote;
    server.remote.replace = async (...args) => {
      laptop.update((progress) => withNotes(progress, 'late'));
      return replace(...args);
    };
    await sync(laptop, server);
    assert.deepStrictEqual(Object.keys(laptop.progress.notes).sort(), ['late', 'n1', 'old']);
    server.remote.replace = replace;
    await sync(laptop, server);
    assert.ok(server.get().data.notes.late);
  });

  it('does not overwrite progress of a later app version', async () => {
    const server = createServer();
    server.set({ revision: 2, data: { version: 2, cards: {} } });
    await assert.rejects(sync(createBrowser(withNotes(createEmptyProgress(), 'n1')), server));
    assert.strictEqual(server.get().data.version, 2);
  });
});
