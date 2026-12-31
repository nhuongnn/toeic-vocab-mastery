import { describe, it } from 'node:test';
import assert from 'node:assert';
import { deleteSaved, isSavedFor, joinArticle, keepSaved, listSaved } from '../dev-english/blog/saved.ts';

const article = (title) => ({ url: 'https://a.dev/1', title, author: '', site: 'A', publishedAt: '', blocks: [] });
const entry = (id, more = {}) => ({ id, blogId: 'b', article: article(id), translation: {}, chat: [], ...more });
const copy = (value) => JSON.parse(JSON.stringify(value));

function createLocal(entries = []) {
  const map = new Map(entries.map((each) => [each.id, each]));
  return {
    map,
    read: async (id) => map.get(id),
    readAll: async () => [...map.values()],
    put: async (each) => Boolean(map.set(each.id, copy(each))),
    remove: async (id) => map.delete(id),
  };
}
function createRemote(userId = 'me') {
  const map = new Map();
  const remote = { map, userId, isDown: false };
  const online = (work) => async (...args) => {
    if (remote.isDown) throw new Error('offline');
    return work(...args);
  };
  return Object.assign(remote, {
    list: online(() => [...map.values()].map(({ id, blogId, article: { title, site }, savedAt }) => ({ id, blogId, title, site, savedAt }))),
    read: online((id) => map.get(id) ?? null),
    put: online((each) => void map.set(each.id, copy({ ...each, savedBy: undefined }))),
    remove: online((id) => void map.delete(id)),
  });
}
const ids = ({ rows }) => rows.map(({ id }) => id);
const at = (day) => `2026-12-${day}T00:00:00.000Z`;

describe('Dev English blogs: saved articles', () => {
  it('lists only what was saved, newest first, also when signed out', async () => {
    const local = createLocal([entry('old', { savedAt: at(10) }), entry('opened'), entry('new', { savedAt: at(20) })]);
    assert.deepStrictEqual(await listSaved(local, null).then(ids), ['new', 'old']);
  });

  it('sends articles saved before signing in, and shows them on another device', async () => {
    const [laptop, phone, remote] = [createLocal([entry('x', { savedAt: at(10) })]), createLocal(), createRemote()];
    assert.strictEqual((await listSaved(laptop, remote)).isComplete, true);
    assert.strictEqual(laptop.map.get('x').savedBy, 'me');
    assert.deepStrictEqual(await listSaved(phone, remote).then(ids), ['x']);
  });

  it('does not bring back an article deleted on another device', async () => {
    const [laptop, phone, remote] = [createLocal([entry('x', { savedAt: at(10) })]), createLocal(), createRemote()];
    await listSaved(laptop, remote);
    await deleteSaved('x', phone, remote);
    assert.deepStrictEqual(await listSaved(laptop, remote).then(ids), []);
    assert.ok(!isSavedFor(laptop.map.get('x'), 'me'));
    assert.strictEqual(remote.map.size, 0);
  });

  it('puts a deleted article back with its translation', async () => {
    const [local, remote] = [createLocal([entry('x', { savedAt: at(10), translation: { a: 'á' } })]), createRemote()];
    await listSaved(local, remote);
    const deleted = await deleteSaved('x', local, remote);
    assert.strictEqual(local.map.size + remote.map.size, 0);
    assert.deepStrictEqual(await keepSaved(deleted, local, remote), { isLocal: true, isSent: true });
    assert.deepStrictEqual(await listSaved(local, remote).then(ids), ['x']);
    assert.deepStrictEqual(remote.map.get('x').translation, { a: 'á' });
  });

  it('keeps an article here while the account cannot be reached, and deletes nothing then', async () => {
    const [local, remote] = [createLocal(), createRemote()];
    remote.isDown = true;
    assert.deepStrictEqual(await keepSaved(entry('x', { savedAt: at(10) }), local, remote), { isLocal: true, isSent: false });
    const list = await listSaved(local, remote);
    assert.deepStrictEqual([ids(list), list.isComplete], [['x'], false]);
    await assert.rejects(deleteSaved('x', local, remote));
    assert.ok(local.map.has('x'));
    remote.isDown = false;
    await listSaved(local, remote);
    assert.ok(remote.map.has('x'));
  });

  it('does not show or send what another account saved', async () => {
    const [local, mine, theirs] = [createLocal([entry('x', { savedAt: at(10) })]), createRemote('me'), createRemote('other')];
    await listSaved(local, mine);
    assert.deepStrictEqual(await listSaved(local, theirs).then(ids), []);
    assert.deepStrictEqual(await listSaved(local, null).then(ids), []);
    assert.strictEqual(theirs.map.size, 0);
    assert.strictEqual(local.map.get('x').savedBy, 'me');
  });

  it('joins the AI work of two devices', () => {
    const talk = [{ role: 'user', content: '?' }];
    const theirs = entry('x', { savedAt: at(10), translation: { a: 'á' }, chat: [] });
    const joined = joinArticle(entry('x', { translation: { b: 'bê' }, chat: talk }), theirs, 'me');
    assert.deepStrictEqual([joined.translation, joined.chat, joined.savedAt, joined.savedBy], [{ a: 'á', b: 'bê' }, talk, at(10), undefined]);
    // The talk was cleared on the other device.
    assert.deepStrictEqual(joinArticle(entry('x', { savedAt: at(10), savedBy: 'me', chat: talk }), theirs, 'me').chat, []);
  });
});
