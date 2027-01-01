// Tests the server side of the notes app against a throwaway local database.
//   npm test
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { getPlatformProxy } from 'wrangler';
import worker from '../worker/index.js';
import { titleOf, snippetOf, previewOf, tagsOf, readTodo, addItem, editItem, removeLine, clearDone, doneLines, putBack, renameTodo } from '../public/notes/text.js';
import { toggleTask } from '../public/notes/markdown.js';
import { zip } from '../public/notes/zip.js';

const DAY = 864e5;
let proxy, env;
before(async () => {
  proxy = await getPlatformProxy({ persist: false, envFiles: [] });
  env = { DB: proxy.env.DB, NOTES_DEV_OPEN: 'yes' };
  const sql = ['0001_notes', '0002_wishlist', '0003_phone_checks'].map(f => readFileSync(new URL(`../migrations/${f}.sql`, import.meta.url), 'utf8')).join('\n').replace(/--.*$/gm, '');
  for (const statement of sql.split(';')) if (statement.trim()) await env.DB.prepare(statement).run();
});
after(() => proxy.dispose());

const send = (path, { method = 'GET', body, headers = {}, as = env, host = 'http://localhost' } = {}) =>
  worker.fetch(new Request(`${host}/notes/${path}`, { method, body, headers: { 'X-Requested-With': 'XMLHttpRequest', ...headers } }), as);
const put = (id, note, as) => send(`api/notes/${id}`, {
  method: 'PUT', as,
  body: JSON.stringify({ body: '', pinned: 0, created: 1000, updated: 1000, deleted: 0, purged: 0, op: randomUUID(), base: 0, earlier: [], ...note }),
});
const list = async (since = 0) => (await (await send(`api/changes?since=${since}`)).json()).notes;

test('saving, changing and fetching a note', async () => {
  const id = randomUUID();
  const { rev } = await (await put(id, { body: 'one' })).json();
  const second = await (await put(id, { body: 'two', base: rev })).json();
  assert.ok(second.rev > rev);
  assert.equal((await list(rev)).find(n => n.id === id).body, 'two');
  assert.equal((await list(second.rev)).length, 0);
});

test('a write based on an old version is refused and changes nothing', async () => {
  const id = randomUUID();
  const { rev } = await (await put(id, { body: 'start' })).json();
  await put(id, { body: 'phone', base: rev });
  const res = await put(id, { body: 'laptop', base: rev });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).note.body, 'phone');
});

test('a retry after a lost answer is not a conflict', async () => {
  const id = randomUUID(), op = randomUUID();
  await put(id, { body: 'a', op });
  assert.equal((await put(id, { body: 'ab', base: 0, earlier: [op] })).status, 200);
});

test('bad input is refused', async () => {
  assert.equal((await put(randomUUID(), { body: 5 })).status, 400);
  assert.equal((await put(randomUUID(), { created: 'x' })).status, 400);
  assert.equal((await put('nope')).status, 404);
  assert.equal((await put(randomUUID(), { body: 'x'.repeat(500_001) })).status, 413);
  assert.equal((await send(`api/images/${randomUUID()}`, { method: 'PUT', body: '<svg/>', headers: { 'Content-Type': 'image/svg+xml' } })).status, 415);
});

test('images come back unchanged', async () => {
  const id = randomUUID(), body = crypto.getRandomValues(new Uint8Array(50_000));
  assert.equal((await send(`api/images/${id}`, { method: 'PUT', body, headers: { 'Content-Type': 'image/png' } })).status, 200);
  const res = await send(`api/images/${id}`);
  assert.equal(res.headers.get('Content-Type'), 'image/png');
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), body);
});

test('the nightly clean-up empties old trash and unused images only', async () => {
  const [old, recent, usedImage, unusedImage, keeper] = Array.from({ length: 5 }, () => randomUUID());
  for (const id of [usedImage, unusedImage]) await send(`api/images/${id}`, { method: 'PUT', body: 'x', headers: { 'Content-Type': 'image/png' } });
  await put(keeper, { body: `![](image:${usedImage})` });
  await put(old, { body: 'old', deleted: 1 });
  await put(recent, { body: 'recent', deleted: 1 });
  await env.DB.prepare('UPDATE notes SET deleted = ? WHERE id = ?').bind(Date.now() - 31 * DAY, old).run();
  await worker.scheduled({}, env);
  const notes = await list();
  assert.deepEqual([old, recent].map(id => notes.find(n => n.id === id)).map(n => [n.body, n.purged]), [['', 1], ['recent', 0]]);
  assert.equal(new Set(notes.map(n => n.rev)).size, notes.length);
  assert.equal((await send(`api/images/${unusedImage}`)).status, 200, 'kept for 30 days first');
  await env.DB.prepare('UPDATE images SET unused_since = ? WHERE unused_since IS NOT NULL').bind(Date.now() - 31 * DAY).run();
  await worker.scheduled({}, env);
  assert.equal((await send(`api/images/${unusedImage}`)).status, 404);
  assert.equal((await send(`api/images/${usedImage}`)).status, 200);
});

test('the widget key reads titles, and nothing else', async () => {
  await put(randomUUID(), { body: '# Shopping\n- [ ] milk', pinned: 1 });
  const { key } = await (await send('api/widget-key', { method: 'POST' })).json();
  const headers = { Authorization: `Bearer ${key}` }, as = { DB: env.DB };
  const { notes } = await (await send('widget', { headers, as })).json();
  assert.deepEqual([notes[0].title, notes[0].snippet], ['Shopping', 'milk']);
  assert.equal((await send('widget', { as })).status, 401);
  assert.equal((await send('api/changes', { headers, as })).status, 401);
  await send('api/widget-key', { method: 'DELETE' });
  assert.equal((await send('widget', { headers, as })).status, 401);
});

test('the launcher key changes to-do lists, and nothing else', async () => {
  const note = randomUUID(), old = randomUUID(), fresh = randomUUID();
  await put(note, { body: 'Private\nfirst line' });
  const { rev } = await (await put(old, { body: 'Shop\n- [ ] milk', kind: 'todo' })).json();
  const { key } = await (await send('api/launcher-key', { method: 'POST' })).json();
  const headers = { Authorization: `Bearer ${key}` }, as = { DB: env.DB };
  const write = (id, fields) => send(`launcher/${id}`, { method: 'PUT', as, headers,
    body: JSON.stringify({ body: '', pinned: 0, created: 1000, updated: 1000, op: randomUUID(), base: 0, earlier: [], ...fields }) });
  const read = async () => (await send('launcher', { headers, as })).json();

  const first = await read();
  assert.equal(first.todos.find(x => x.id === old).body, 'Shop\n- [ ] milk');
  assert.ok(first.notes.some(n => n.id === note) && !first.notes.some(n => n.id === old));
  assert.equal((await write(old, { body: 'Shop\n- [x] milk', base: rev })).status, 200);
  assert.equal((await write(old, { body: 'late', base: rev })).status, 409);
  assert.equal((await write(fresh, { body: 'New' })).status, 200);
  assert.equal((await (await send('api/changes?kinds=all')).json()).notes.find(n => n.id === fresh).kind, 'todo');

  assert.equal((await write(note, { body: 'overwritten', base: 99999 })).status, 403, 'a note');
  const now = (await read()).todos.find(x => x.id === old);
  await write(old, { body: 'still here', base: now.rev, deleted: 1, purged: 1, kind: 'note' });
  assert.equal((await read()).todos.find(x => x.id === old).body, 'still here', 'it cannot delete');
  assert.equal((await send('launcher', { as })).status, 401);
  assert.equal((await send('widget', { headers, as })).status, 401, 'not the key of the widget');
  assert.equal((await send('api/changes', { headers, as })).status, 401);
  await send('api/widget-key', { method: 'DELETE' });
  assert.equal((await send('launcher', { headers, as })).status, 200);
  await send('api/launcher-key', { method: 'DELETE' });
  assert.equal((await send('launcher', { headers, as })).status, 401);
});

test('reading and changing the text of a to-do list', () => {
  const body = '# Shop\n- [ ] milk\n- [x] bread\n\nrest';
  assert.deepEqual(readTodo(body), { title: 'Shop', items: [{ line: 1, done: false, text: 'milk' }, { line: 2, done: true, text: 'bread' }] });
  assert.equal(readTodo('- [ ] a').title, '');
  assert.equal(addItem(body, ' eggs\nham '), '# Shop\n- [ ] milk\n- [x] bread\n- [ ] eggs ham\n\nrest');
  assert.equal(addItem('Shop\n\n', 'eggs'), 'Shop\n- [ ] eggs\n\n');
  assert.equal(editItem(body, 2, 'bread', ' rye\n$& bread '), '# Shop\n- [ ] milk\n- [x] rye $& bread\n\nrest');
  assert.equal(editItem(body, 1, 'bread', 'rye'), '# Shop\n- [ ] milk\n- [x] rye\n\nrest', 'moved in the meantime');
  assert.equal(editItem(body, 1, 'gone', 'eggs'), addItem(body, 'eggs'), 'typing is never lost');
  assert.equal(editItem(body, 1, 'milk', '  '), body);
  assert.equal(removeLine(body, 1), '# Shop\n- [x] bread\n\nrest');
  assert.equal(putBack(clearDone(body), doneLines(body)), body);
  assert.equal(putBack('a\nd', [[1, 'b'], [2, 'c']]), 'a\nb\nc\nd');
  assert.equal(putBack('a', [[5, 'z']]), 'a\nz', 'the list got shorter');
  assert.equal(clearDone(body), '# Shop\n- [ ] milk\n\nrest');
  assert.equal(renameTodo(body, 'Food'), 'Food\n- [ ] milk\n- [x] bread\n\nrest');
  assert.equal(renameTodo('- [ ] a', 'Food'), 'Food\n- [ ] a');
});

test('sign-in: only a valid Access token gets in', async t => {
  const team = 'https://team.cloudflareaccess.com', algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const make = () => crypto.subtle.generateKey({ ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const [real, fake] = [await make(), await make()];
  const jwk = { ...await crypto.subtle.exportKey('jwk', real.publicKey), kid: 'k1' };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ keys: [jwk] }));
  const encode = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
  const sign = async (claims = {}, keys = real, header = {}) => {
    const text = `${encode({ alg: 'RS256', kid: 'k1', ...header })}.${encode({ iss: team, aud: ['aud1'], exp: Date.now() / 1000 + 60, ...claims })}`;
    return `${text}.${Buffer.from(await crypto.subtle.sign(algorithm, keys.privateKey, Buffer.from(text))).toString('base64url')}`;
  };
  const live = { DB: env.DB, ACCESS_TEAM: team, ACCESS_AUD: 'aud1' };
  const status = async (token, as = live, host = 'https://www.wouterbrozius.nl') =>
    (await send('api/changes', { as, host, headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} })).status;

  assert.equal(await status(await sign()), 200);
  assert.equal(await status(), 401, 'no token');
  assert.equal(await status('a.b.c'), 401, 'nonsense');
  assert.equal(await status(await sign({}, fake)), 401, 'wrong key');
  assert.equal(await status(await sign({ aud: ['other'] })), 401, 'other application');
  assert.equal(await status(await sign({ iss: 'https://evil.cloudflareaccess.com' })), 401, 'other team');
  assert.equal(await status(await sign({ exp: 1 })), 401, 'expired');
  assert.equal(await status(await sign({}, real, { alg: 'none' })), 401, 'other algorithm');
  assert.equal(await status(await sign(), { DB: env.DB, ACCESS_TEAM: '', ACCESS_AUD: '' }), 401, 'not configured');
  assert.equal(await status(null, env), 401, 'the local shortcut does not work on the real site');
  const res = await worker.fetch(new Request('https://www.wouterbrozius.nl/notes/api/changes', { headers: { 'Cf-Access-Jwt-Assertion': await sign() } }), live);
  assert.equal(res.status, 403, 'request from another website');
});

test('reading titles and tags from text', () => {
  assert.equal(titleOf('\n## **Idee** voor [site](https://x.nl)\nrest'), 'Idee voor site');
  assert.equal(snippetOf('a\n- [x] b\n```\nc'), 'b · c');
  assert.equal(previewOf('# T\n\n- [ ] a\n- [x] **b**\n- c\n![](image:x)\nd'), '☐ a\n☑ b\n• c\nd');
  assert.equal(previewOf('T\n1\n2\n3\n4\n5\n6\nMélk\n8', 'melk'), 'Mélk\n8');
  assert.deepEqual(tagsOf('# Kop\n#Één #b2, `#code` x#y (#c) https://a.nl/#z'), ['één', 'b2', 'c']);
  assert.equal(toggleTask('a\n  - [ ] b [ ]', 1), 'a\n  - [x] b [ ]');
  assert.equal(toggleTask('1. [x] b', 0), '1. [ ] b');
});

test('the export is a valid zip', async t => {
  const { execFileSync } = await import('node:child_process');
  const { writeFileSync, rmSync } = await import('node:fs');
  const file = `${process.env.TEMP || '/tmp'}/notes-test-${randomUUID()}.zip`;
  writeFileSync(file, new Uint8Array(await zip([{ name: 'é.md', data: new TextEncoder().encode('héllo'), time: Date.now() }, { name: 'images/a.png', data: new Uint8Array(9), time: Date.now() }]).arrayBuffer()));
  t.after(() => rmSync(file));
  const tar = process.platform === 'win32' ? `${process.env.SystemRoot}\\System32\\tar.exe` : 'bsdtar';
  try { assert.match(execFileSync(tar, ['-xOf', file, 'images/a.png']).toString('hex'), /^0{18}$/); }
  catch (e) { if (e.code === 'ENOENT') t.skip('no bsdtar here'); else throw e; }
});

test('wishes sync separately from notes', async () => {
  const id = randomUUID();
  const { rev } = await (await put(id, { kind: 'wish', body: '{"name":"Metronome"}' })).json();
  assert.ok(!(await list()).some(n => n.id === id), 'older versions of the app must not see it');
  const all = (await (await send(`api/changes?since=${rev - 1}&kinds=all`)).json()).notes;
  assert.equal(all.find(n => n.id === id).kind, 'wish');
  await put(id, { body: '{"name":"Metronome 2"}', base: rev }); // without kind: stays a wish
  assert.ok(!(await list()).some(n => n.id === id));
  assert.equal((await put(randomUUID(), { kind: 'other' })).status, 400);
  const { key } = await (await send('api/widget-key', { method: 'POST' })).json();
  const { notes } = await (await send('widget', { headers: { Authorization: `Bearer ${key}` } })).json();
  assert.ok(!notes.some(n => n.id === id));
});

test('the phone visits links that refuse the server, and nothing else', async t => {
  const url = 'https://www.bol.com/nl/nl/p/metronoom/9300000012345678/', id = randomUUID();
  let shop = () => new Response('', { status: 403 });
  t.mock.method(globalThis, 'fetch', async () => shop());
  const check = async () => (await send('api/link', { method: 'POST', body: JSON.stringify({ url }) })).json();
  const { key } = await (await send('api/widget-key', { method: 'POST' })).json();
  const headers = { Authorization: `Bearer ${key}` };
  const links = async () => (await send('widget?links', { headers })).text();
  const visit = (link, status, html, h = headers) => send('widget', { method: 'POST', headers: h, body: gzipSync(`${link}\n${status}\ntext/html; charset=utf-8\n${link}\n${html}`) });
  const page = price => `<meta property="og:title" content="Metronoom"><meta property="product:price:amount" content="${price}">`;

  assert.equal((await check()).status, 'unknown');
  assert.equal(await links(), '', 'not on the wishlist');
  const { rev } = await (await put(id, { kind: 'wish', body: JSON.stringify({ name: 'x', links: [{ url }] }) })).json();
  assert.equal(await links(), url + '\n');
  assert.equal((await visit(url, 200, page(5), {})).status, 401);
  assert.equal((await visit('https://a.nl/other', 200, page(5))).status, 409);
  assert.equal((await send('widget', { method: 'POST', headers, body: 'no gzip' })).status, 400);
  assert.deepEqual(await (await visit(url, 200, page(19.99))).json(), { status: 'ok' });
  assert.equal((await check()).price, 19.99);
  assert.equal(await links(), '', 'not again within 6 hours');
  assert.equal((await visit(url, 200, page(1))).status, 409);

  // Seven hours later the server is refused again: the phone's answer stays, and it may go again.
  await env.DB.prepare('UPDATE links SET checked = checked - ?1, refused = refused - ?1, phone = phone - ?1 WHERE url = ?2').bind(7 * 36e5, url).run();
  assert.equal((await check()).status, 'ok');
  assert.equal(await links(), url + '\n');
  assert.deepEqual(await (await visit(url, 404, '')).json(), { status: 'gone' });
  assert.equal((await check()).status, 'gone');
  await env.DB.prepare('UPDATE links SET phone = 0 WHERE url = ?').bind(url).run();
  await put(id, { kind: 'wish', base: rev, body: JSON.stringify({ name: 'x', bought: 5, links: [{ url }] }) });
  assert.equal(await links(), '', 'bought already');
});

test('films are saved, but never show up as notes', async () => {
  const id = randomUUID(), body = JSON.stringify({ title: 'Secret film' });
  assert.equal((await put(id, { kind: 'film', body })).status, 200);
  assert.ok(!(await list()).some(n => n.id === id), 'not for an old version of the app');
  const all = (await (await send('api/changes?since=0&kinds=all')).json()).notes;
  assert.equal(all.find(n => n.id === id)?.kind, 'film');
  for (const [name, path] of [['widget', 'widget'], ['launcher', 'launcher']]) {
    const { key } = await (await send(`api/${name}-key`, { method: 'POST' })).json();
    assert.ok(!(await (await send(path, { headers: { Authorization: `Bearer ${key}` } })).text()).includes('Secret film'), name);
  }
});
