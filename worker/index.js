// The server side of the notes app at /notes/. All other pages are static
// files that never reach this code (see run_worker_first in wrangler.jsonc).
import { isOwner } from './auth.js';
import { checkLink, fetchPhoto, isPublic, readVisit } from './product.js';
import { searchFilms, similarFilms, filmDetails, fetchPoster, isPoster, TmdbError } from './tmdb.js';
import { titleOf, snippetOf } from '../public/notes/text.js';

const TRASH_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
const MAX_BODY = 500_000;   // characters
const MAX_IMAGE = 1_000_000; // bytes; stored as base64 it must stay below D1's 2 MB per row
const IMAGE_TYPES = ['image/webp', 'image/jpeg', 'image/png', 'image/gif'];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const FIELDS = 'id, kind, body, pinned, created, updated, deleted, purged, rev';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status, error) => json({ error }, status);

async function changes(url, env) {
  const since = Number(url.searchParams.get('since')) || 0;
  // A device that still runs the version without a wishlist would show wishes as notes.
  const kinds = url.searchParams.get('kinds') === 'all' ? '' : "AND kind = 'note'";
  const { results } = await env.DB.prepare(`SELECT ${FIELDS} FROM notes WHERE rev > ? ${kinds} ORDER BY rev LIMIT 50`).bind(since).all();
  return json({ notes: results, more: results.length === 50 });
}

const isTime = n => Number.isSafeInteger(n) && n > 0;

// Saves a note if the device had seen the latest version; otherwise answers
// 409 with that version, and the device sorts it out without losing text.
async function putNote(id, request, env, fixed = {}) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY * 4) return fail(413, 'Note too long');
  let n;
  try { n = { ...await request.json(), ...fixed }; } catch { return fail(400, 'Not JSON'); }
  if (typeof n?.body !== 'string' || !isTime(n.created) || !isTime(n.updated) || !UUID.test(n.op) ||
      !Number.isSafeInteger(n.base) || !Array.isArray(n.earlier) || !n.earlier.every(op => UUID.test(op)) || !['note', 'wish', 'todo', 'film', undefined].includes(n.kind)) return fail(400, 'Bad note');
  if (n.body.length > MAX_BODY) return fail(413, 'Note too long');

  const now = Date.now();
  const saved = await env.DB.prepare(`
    INSERT INTO notes (id, body, pinned, created, updated, deleted, purged, op, rev, kind)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, (SELECT COALESCE(MAX(rev), 0) + 1 FROM notes), ?11)
    ON CONFLICT (id) DO UPDATE SET
      body = excluded.body, pinned = excluded.pinned, updated = excluded.updated, purged = excluded.purged,
      op = excluded.op, rev = excluded.rev,
      deleted = CASE WHEN excluded.deleted > 0 AND notes.deleted > 0 THEN notes.deleted ELSE excluded.deleted END
    WHERE notes.rev = ?9 OR notes.op IN (SELECT value FROM json_each(?10))
    RETURNING ${FIELDS}`)
    .bind(id, n.purged ? '' : n.body, n.pinned ? 1 : 0, Math.min(n.created, now), Math.min(n.updated, now),
      n.deleted ? now : 0, n.purged ? 1 : 0, n.op, n.base, JSON.stringify(n.earlier), n.kind || 'note')
    .first();
  if (saved) return json({ rev: saved.rev, deleted: saved.deleted });
  return json({ note: await env.DB.prepare(`SELECT ${FIELDS} FROM notes WHERE id = ?`).bind(id).first() }, 409);
}

async function putImage(id, request, env) {
  const type = request.headers.get('Content-Type');
  if (!IMAGE_TYPES.includes(type)) return fail(415, 'Unsupported image type');
  if (Number(request.headers.get('Content-Length')) > MAX_IMAGE) return fail(413, 'Image too large');
  const data = new Uint8Array(await request.arrayBuffer());
  if (!data.length || data.length > MAX_IMAGE) return fail(413, 'Image too large');
  await env.DB.prepare('INSERT INTO images (id, type, data, created) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
    .bind(id, type, data.toBase64(), Date.now()).run();
  return json({ ok: true });
}

async function getImage(id, env) {
  const image = await env.DB.prepare('SELECT type, data FROM images WHERE id = ?').bind(id).first();
  if (!image) return fail(404, 'No such image');
  return new Response(Uint8Array.fromBase64(image.data), {
    headers: { 'Content-Type': image.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' },
  });
}

// ---------- Wishlist links ----------
const CHECK_AGAIN = 6 * 60 * 60 * 1000; // often enough, without bothering the shops

async function urlFrom(request) {
  const { url } = await request.json().catch(() => ({}));
  return typeof url === 'string' && url.length < 2000 && isPublic(url) ? url : null;
}

async function link(request, env) {
  const url = await urlFrom(request);
  if (!url) return fail(400, 'Not a web address');
  const known = await env.DB.prepare('SELECT * FROM links WHERE url = ?').bind(url).first();
  const now = Date.now();
  if (known && now - Math.max(known.checked, known.refused) < CHECK_AGAIN) return json(known);
  const found = await checkLink(url);
  if (found.status !== 'unknown') return json(await saveLink(env, url, found, { refused: 0, phone: known?.phone || 0 }));
  // Refused here, but what the phone saw recently still counts.
  if (known && known.status !== 'unknown' && now - known.phone < 3 * DAY) {
    return json(await env.DB.prepare('UPDATE links SET refused = ? WHERE url = ? RETURNING *').bind(now, url).first());
  }
  return json(await saveLink(env, url, found, { refused: now, phone: known?.phone || 0 }));
}

// Without an answer, the name and price from the last visit are still the best there are.
const saveLink = (env, url, found, { refused, phone }) => env.DB.prepare(`
  INSERT INTO links (url, checked, status, final, name, price, currency, image, refused, phone) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
  ON CONFLICT (url) DO UPDATE SET checked = ?2, status = ?3, final = COALESCE(?4, final), name = COALESCE(?5, name),
    currency = CASE WHEN ?6 IS NULL THEN currency ELSE ?7 END, price = COALESCE(?6, price), image = COALESCE(?8, image),
    refused = ?9, phone = ?10
  RETURNING *`).bind(url, Date.now(), found.status, found.final, found.name, found.price, found.currency, found.image, refused, phone).first();

async function photo(request) {
  const url = await urlFrom(request);
  if (!url) return fail(404, 'No photo');
  let found;
  try { found = await fetchPhoto(url); } catch { return fail(502, 'No answer'); }
  if (!found) return fail(404, 'No photo');
  return new Response(found.data, { headers: { 'Content-Type': found.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
}

// ---------- Films and series ----------
async function films(what, request, url, env) {
  try {
    if (what === 'film-search') {
      const { query, lang } = await request.json().catch(() => ({}));
      if (typeof query !== 'string' || !query.trim() || query.length > 200) return fail(400, 'Nothing to search for');
      return json({ results: await searchFilms(env, query.trim(), lang) });
    }
    if (what === 'film' || what === 'film-like') {
      const type = url.searchParams.get('type'), id = url.searchParams.get('id');
      if (!['movie', 'tv'].includes(type) || !/^\d{1,9}$/.test(id)) return fail(400, 'Not a film');
      if (what === 'film-like') return json({ results: await similarFilms(env, type, id, url.searchParams.get('lang')) });
      const found = await filmDetails(env, type, id);
      return found ? json(found) : fail(404, 'No such film');
    }
    const path = url.searchParams.get('path');
    if (!isPoster(path)) return fail(400, 'Not a poster');
    const res = await fetchPoster(path, url.searchParams.has('small'));
    if (!res) return fail(404, 'No such poster');
    return new Response(res.body, { headers: { 'Content-Type': res.headers.get('Content-Type'), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (!(e instanceof TmdbError)) throw e;
    if (e.reason !== 'no-key') console.warn(JSON.stringify({ message: 'TMDB request failed', error: e.message }));
    return fail(e.reason === 'no-key' ? 503 : 502, e.reason); // not 401: that would mean signed out
  }
}

// ---------- Phone widget ----------
// The widget can't sign in, so it has its own key. With it, the Android app can
// read the titles and first lines below, and visit wishlist links for shops that
// refuse the server. Making a new key disconnects the old one.
async function hash(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toHex();
}

// `name`: widget | launcher. Each has its own key, so one can be disconnected without the other.
async function newKey(name, env) {
  const key = crypto.getRandomValues(new Uint8Array(32)).toHex();
  await env.DB.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value')
    .bind(name, await hash(key)).run();
  return json({ key });
}

async function hasKey(name, request, env) {
  const key = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '')?.[1];
  // Comparing hashes: response timing reveals nothing useful about the key.
  return !!key && !!await env.DB.prepare('SELECT 1 FROM meta WHERE key = ? AND value = ?').bind(name, await hash(key)).first();
}

async function latestNotes(env) {
  const { results } = await env.DB.prepare(`SELECT id, substr(body, 1, 600) AS body, pinned FROM notes
    WHERE deleted = 0 AND purged = 0 AND kind = 'note' ORDER BY pinned DESC, updated DESC LIMIT 20`).all();
  return results.map(n => ({ id: n.id, title: titleOf(n.body), snippet: snippetOf(n.body), pinned: !!n.pinned }));
}

async function linksForPhone(env) {
  const { results } = await env.DB.prepare(`SELECT links.url FROM links WHERE refused > 0 AND phone < ?1 AND EXISTS (
      SELECT 1 FROM notes, json_each(CASE WHEN json_valid(notes.body) THEN notes.body ELSE '{}' END, '$.links') AS l
      WHERE kind = 'wish' AND deleted = 0 AND purged = 0 AND json_valid(notes.body)
        AND NOT COALESCE(json_extract(notes.body, '$.bought'), 0) AND json_extract(l.value, '$.url') = links.url)
    ORDER BY phone LIMIT 10`).bind(Date.now() - CHECK_AGAIN).all();
  return results.map(r => r.url);
}

async function phoneVisit(request, env) {
  const visit = request.body && await readVisit(request).catch(() => null);
  if (!visit) return fail(400, 'Bad visit');
  // Only for links that were asked for, so the key can't be used to store anything else.
  if (!(await linksForPhone(env)).includes(visit.url)) return fail(409, 'Not asked for');
  const known = await env.DB.prepare('SELECT * FROM links WHERE url = ?').bind(visit.url).first();
  const found = await visit.found(), now = Date.now();
  if (found.status === 'unknown') await env.DB.prepare('UPDATE links SET phone = ? WHERE url = ?').bind(now, visit.url).run();
  else await saveLink(env, visit.url, found, { refused: known.refused, phone: now });
  return json({ status: found.status });
}

async function widget(request, url, env) {
  if (!await hasKey('widget', request, env)) return fail(401, 'Not connected');
  if (request.method === 'POST') return phoneVisit(request, env);
  if (url.searchParams.has('links')) {
    return new Response((await linksForPhone(env)).map(l => l + '\n').join(''), { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
  }
  return json({ notes: await latestNotes(env) });
}

// ---------- Launcher ----------
// The home screen app (github.com/Wootsz/wouter-launcher). Its key can read and change
// to-do lists, and read titles and first lines of notes. It can't delete a list.
async function launcher(request, url, env) {
  if (!await hasKey('launcher', request, env)) return fail(401, 'Not connected');
  const id = url.pathname.slice('/notes/launcher/'.length);
  if (!id && request.method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT id, body, pinned, created, rev FROM notes
      WHERE deleted = 0 AND purged = 0 AND kind = 'todo' ORDER BY created LIMIT 100`).all();
    return json({ todos: results, notes: await latestNotes(env) });
  }
  if (UUID.test(id) && request.method === 'PUT') {
    const known = await env.DB.prepare('SELECT kind FROM notes WHERE id = ?').bind(id).first();
    if (known && known.kind !== 'todo') return fail(403, 'Not a to-do list');
    return putNote(id, request, env, { kind: 'todo', deleted: 0, purged: 0 });
  }
  return fail(404, 'Not found');
}

// ---------- Routes ----------
async function api(request, url, env) {
  const [kind, id, extra] = url.pathname.slice('/notes/api/'.length).split('/');
  const { method } = request;
  if (!await isOwner(request, env)) return fail(401, 'Not signed in');
  // Access shows its sign-in page before a visit to this address gets here.
  if (kind === 'login') return new Response(null, { status: 302, headers: { Location: '/notes/', 'Cache-Control': 'no-store' } });
  // Other websites can't send this header, so they can't act on the owner's behalf.
  if (request.headers.get('X-Requested-With') !== 'XMLHttpRequest') return fail(403, 'Missing header');

  if (extra === undefined) {
    if (kind === 'changes' && !id && method === 'GET') return changes(url, env);
    if (kind === 'link' && !id && method === 'POST') return link(request, env);
    if (kind === 'photo' && !id && method === 'POST') return photo(request);
    if ({ 'film-search': 'POST', film: 'GET', 'film-like': 'GET', poster: 'GET' }[kind] === method && !id) return films(kind, request, url, env);
    const app = { 'widget-key': 'widget', 'launcher-key': 'launcher' }[kind];
    if (app && !id && method === 'POST') return newKey(app, env);
    if (app && !id && method === 'DELETE') {
      await env.DB.prepare('DELETE FROM meta WHERE key = ?').bind(app).run();
      return json({ ok: true });
    }
    if (UUID.test(id)) {
      if (kind === 'notes' && method === 'PUT') return putNote(id, request, env);
      if (kind === 'images' && method === 'PUT') return putImage(id, request, env);
      if (kind === 'images' && method === 'GET') return getImage(id, env);
    }
  }
  return fail(404, 'Not found');
}

async function cleanUp(env) {
  const now = Date.now(), limit = now - TRASH_DAYS * DAY;
  const { results } = await env.DB.prepare('SELECT id FROM notes WHERE purged = 0 AND deleted > 0 AND deleted < ? LIMIT 500').bind(limit).all();
  // One statement per note, so that each gets its own rev.
  const purge = env.DB.prepare(`UPDATE notes SET body = '', purged = 1, op = '', rev = (SELECT MAX(rev) + 1 FROM notes)
    WHERE id = ? AND deleted > 0 AND deleted < ?`);
  const used = "EXISTS (SELECT 1 FROM notes WHERE purged = 0 AND instr(body, 'image:' || images.id))";
  await env.DB.batch([
    ...results.map(n => purge.bind(n.id, limit)),
    env.DB.prepare(`UPDATE images SET unused_since = NULL WHERE unused_since IS NOT NULL AND ${used}`),
    env.DB.prepare(`UPDATE images SET unused_since = ? WHERE unused_since IS NULL AND NOT ${used}`).bind(now),
    env.DB.prepare('DELETE FROM images WHERE unused_since < ?').bind(limit),
    env.DB.prepare('DELETE FROM links WHERE checked < ?').bind(limit),
  ]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/notes/api/')) return await api(request, url, env);
      if (url.pathname === '/notes/widget' && ['GET', 'POST'].includes(request.method)) return await widget(request, url, env);
      if (/^\/notes\/launcher(\/|$)/.test(url.pathname)) return await launcher(request, url, env);
    } catch (e) {
      console.error(JSON.stringify({ message: 'notes request failed', method: request.method, path: url.pathname, error: String(e) }));
      return fail(500, 'Something went wrong');
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env) {
    await cleanUp(env);
  },
};
