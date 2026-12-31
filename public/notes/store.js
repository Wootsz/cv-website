// Notes and images live in this browser's database (IndexedDB), so everything
// works offline. sync() exchanges changes with the server when it can.

const API = '/notes/api/';
const channel = new BroadcastChannel('notes');

/** All notes on this device, by id. */
export const notes = new Map();
/** Called with no arguments whenever notes may have changed. */
let changed = () => {};
/** offline | signin | error | ok | busy */
export let status = 'ok';
let statusChanged = () => {};

// ---------- Local database ----------
const opening = new Promise((resolve, reject) => {
  const req = indexedDB.open('notes', 2);
  req.onupgradeneeded = e => {
    if (e.oldVersion < 1) {
      req.result.createObjectStore('notes', { keyPath: 'id' });
      req.result.createObjectStore('images', { keyPath: 'id' });
      req.result.createObjectStore('meta');
    }
    req.transaction.objectStore('images').createIndex('uploaded', 'uploaded');
  };
  req.onsuccess = () => {
    // Another tab has a newer version of the app: make way, and join it.
    req.result.onversionchange = () => { req.result.close(); location.reload(); };
    resolve(req.result);
  };
  req.onerror = () => reject(req.error);
});

const done = req => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

// Runs fn(store) in one transaction and waits until the result is really stored.
async function within(name, mode, fn) {
  const db = await opening;
  const tx = db.transaction(name, mode);
  const finished = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
  const result = await fn(tx.objectStore(name));
  await finished;
  return result;
}

export const getMeta = key => within('meta', 'readonly', s => done(s.get(key)));
const setMeta = (key, value) => within('meta', 'readwrite', s => done(s.put(value, key)));

async function reload() {
  const all = await within('notes', 'readonly', s => done(s.getAll()));
  notes.clear();
  for (const n of all) notes.set(n.id, n);
  changed();
}

function announce() {
  channel.postMessage('changed');
  return reload();
}

export async function start(onChange, onStatus) {
  changed = onChange;
  statusChanged = onStatus;
  channel.onmessage = reload; // another tab changed something
  await reload();
}

const fresh = (id, body, now = Date.now()) =>
  ({ id, body, pinned: 0, created: now, updated: now, deleted: 0, purged: 0, rev: 0, dirty: 1, ops: [] });

function copyOf(note) {
  const [first, ...rest] = note.body.split('\n');
  return { ...fresh(crypto.randomUUID(), [`${first} (conflict copy)`, ...rest].join('\n')), created: note.created };
}

// Stores new text. `before` is the text the editor started from: if the stored
// text is something else by now (changed on another device), keep that as a copy.
export async function saveBody(id, before, body) {
  await within('notes', 'readwrite', async s => {
    const n = await done(s.get(id));
    if (n && !n.purged && n.body !== before && n.body !== body) s.put(copyOf(n));
    s.put({ ...(n || fresh(id, body)), body, updated: Date.now(), deleted: 0, purged: 0, dirty: 1 });
  });
  await announce();
}

// Changes other fields: pinned, deleted, purged.
export async function setFields(id, fields) {
  await within('notes', 'readwrite', async s => {
    const n = await done(s.get(id));
    if (n) s.put({ ...n, ...fields, dirty: 1 });
  });
  await announce();
}

/** Removes a note that never left this device; otherwise deletes it everywhere. */
export async function purge(id) {
  await within('notes', 'readwrite', async s => {
    const n = await done(s.get(id));
    if (!n) return;
    if (!n.rev && !n.ops.length) s.delete(id);
    else s.put({ ...n, body: '', purged: 1, dirty: 1 });
  });
  await announce();
}

// ---------- Images ----------
export async function addImage(blob) {
  const image = { id: crypto.randomUUID(), type: blob.type, data: await blob.arrayBuffer(), uploaded: 0 };
  await within('images', 'readwrite', s => done(s.put(image)));
  return image.id;
}

/** The image as a Blob: from this device, else from the server. Null if unavailable. */
export async function getImage(id) {
  const local = await within('images', 'readonly', s => done(s.get(id)));
  if (local) return new Blob([local.data], { type: local.type });
  const res = await call(`images/${id}`).catch(() => null);
  if (!res?.ok) return null;
  const image = { id, type: res.headers.get('Content-Type'), data: await res.arrayBuffer(), uploaded: 1 };
  await within('images', 'readwrite', s => done(s.put(image)));
  return new Blob([image.data], { type: image.type });
}

// ---------- Sync ----------
class SignedOut extends Error {}
class Offline extends Error {}
const stopsSync = e => { if (e instanceof SignedOut || e instanceof Offline) throw e; return e; };

// Access answers 401 instead of its sign-in page because of this header.
async function call(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    redirect: 'manual',
    signal: AbortSignal.timeout(30000),
    headers: { 'X-Requested-With': 'XMLHttpRequest', ...options.headers },
  }).catch(e => { throw new Offline(e.message); });
  if (res.status === 401 || res.type === 'opaqueredirect') throw new SignedOut();
  return res;
}

const waitingImages = () => within('images', 'readonly', s => done(s.index('uploaded').getAllKeys(0)));

async function pushImage(id) {
  const image = await within('images', 'readonly', s => done(s.get(id)));
  if (!image) return;
  const res = await call(`images/${id}`, { method: 'PUT', headers: { 'Content-Type': image.type }, body: image.data });
  if (!res.ok) throw new Error(`Image not accepted: ${res.status}`);
  await within('images', 'readwrite', s => done(s.put({ ...image, uploaded: 1 })));
}

async function pushNote(id) {
  const op = crypto.randomUUID();
  // Remember the attempt first. If the answer gets lost, the server can tell
  // from `earlier` that the version it has came from here, so it's no conflict.
  const sent = await within('notes', 'readwrite', async s => {
    const n = await done(s.get(id));
    if (n?.dirty) s.put({ ...n, ops: [...n.ops, op].slice(-20) });
    return n;
  });
  if (!sent?.dirty) return;
  const { body, pinned, created, updated, deleted, purged, rev, ops } = sent;
  const res = await call(`notes/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body, pinned, created, updated, deleted, purged, op, base: rev, earlier: ops }),
  });
  if (!res.ok && res.status !== 409) throw new Error(`Note not accepted: ${res.status}`);
  const answer = await res.json();

  await within('notes', 'readwrite', async s => {
    const n = await done(s.get(id));
    if (!n) return;
    if (res.ok) {
      if (n.purged && purged) { s.delete(id); return; }
      const same = ['body', 'pinned', 'deleted', 'purged'].every(k => n[k] === sent[k]);
      s.put({ ...n, rev: answer.rev, deleted: same ? answer.deleted : n.deleted, dirty: same ? 0 : 1, ops: [] });
      return;
    }
    // Changed on another device too. Edited text always beats a deletion, and
    // if both sides edited, the other version is kept as a separate note.
    const theirs = answer.note;
    const gone = x => x.deleted || x.purged;
    if (theirs.body !== n.body && gone(n) && !gone(theirs)) {
      s.put({ ...theirs, dirty: 0, ops: [] });
    } else {
      if (theirs.body !== n.body && !gone(n) && !gone(theirs)) s.put(copyOf(theirs));
      s.put({ ...n, rev: theirs.rev, dirty: 1, ops: [] });
    }
  });
  if (!res.ok) again = true;
}

async function pull() {
  for (let more = true; more;) {
    const since = (await getMeta('since')) || 0;
    const res = await call(`changes?since=${since}`);
    if (!res.ok) throw new Error(`Could not fetch notes: ${res.status}`);
    const answer = await res.json();
    more = answer.more;
    if (!answer.notes.length) break;
    await within('notes', 'readwrite', async s => {
      for (const theirs of answer.notes) {
        const mine = await done(s.get(theirs.id));
        // Unsent changes here: pushing them will sort out the difference.
        if (mine && (mine.dirty || mine.rev >= theirs.rev)) continue;
        if (theirs.purged) s.delete(theirs.id);
        else s.put({ ...theirs, dirty: 0, ops: [] });
      }
    });
    await setMeta('since', answer.notes.at(-1).rev);
    await announce();
  }
}

let again = false, running = false;

function setStatus(value) {
  status = value;
  statusChanged();
}

export async function sync() {
  if (running) { again = true; return; }
  running = true;
  setStatus('busy');
  let result = 'ok';
  try {
    await navigator.locks.request('notes-sync', async () => { // one tab at a time
      let rounds = 0;
      do {
        again = false;
        let problem;
        await reload();
        // One bad image or note must not hold up the others.
        for (const id of await waitingImages()) await pushImage(id).catch(e => { problem = stopsSync(e); });
        for (const n of [...notes.values()].filter(n => n.dirty)) {
          await pushNote(n.id).catch(e => { problem = stopsSync(e); });
        }
        await pull();
        if (problem) throw problem;
      } while (again && ++rounds < 5);
    });
    if (!await getMeta('member')) await setMeta('member', true);
  } catch (e) {
    result = e instanceof SignedOut ? 'signin' : e instanceof Offline ? 'offline' : 'error';
    if (result === 'error') console.error(e);
  }
  running = false;
  await reload();
  setStatus(result);
}

export const hasUnsent = () => [...notes.values()].some(n => n.dirty);
export const hasUnsentImages = async () => (await waitingImages()).length > 0;

// ---------- Phone widget and signing out ----------
export async function newWidgetKey() {
  const res = await call('widget-key', { method: 'POST' });
  if (!res.ok) throw new Error(res.status);
  return (await res.json()).key;
}
export async function removeWidgetKey() {
  const res = await call('widget-key', { method: 'DELETE' });
  if (!res.ok) throw new Error(res.status);
}

export async function forgetDevice() {
  for (const name of ['notes', 'images', 'meta']) await within(name, 'readwrite', s => done(s.clear()));
  channel.postMessage('changed');
}

export const exportable = () => [...notes.values()].filter(n => !n.deleted && !n.purged && n.body.trim());
