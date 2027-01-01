// Tests the Watch tab: episodes, and what the Worker makes of TMDB's answers. No network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFilm, withStatus, nextEpisode, isWaiting, isStale, KEEP } from '../public/notes/film.js';
import worker from '../worker/index.js';

const env = { NOTES_DEV_OPEN: 'yes', TMDB_TOKEN: 'test-token' };
const send = (path, { as = env, ...options } = {}) =>
  worker.fetch(new Request(`http://localhost/notes/api/${path}`, { ...options, headers: { 'X-Requested-With': 'XMLHttpRequest' } }), as);
const search = (body, as) => send('film-search', { method: 'POST', body: JSON.stringify(body), as });

test('a film is read whatever is in it', () => {
  assert.equal(readFilm('no json').title, 'no json');
  const f = readFilm('{"type":"x","status":"y","rating":9,"season":-1,"tmdb":"a"}');
  assert.deepEqual([f.type, f.status, f.rating, f.season, f.tmdb], ['movie', 'want', 0, 0, null]);
});

test('from episode to episode, season to season, to the end', () => {
  const info = { seasons: [{ n: 1, count: 2 }, { n: 2, count: 1 }], ended: false };
  let f = withStatus(readFilm('{"type":"tv","title":"x"}'), 'watching');
  const at = () => [f.season, f.episode];
  assert.deepEqual(at(), [1, 1]);
  f = nextEpisode(f, info); assert.deepEqual(at(), [1, 2]);
  f = nextEpisode(f, info); assert.deepEqual(at(), [2, 1]);
  const ended = nextEpisode(f, { ...info, ended: true }, 5);
  assert.deepEqual([ended.status, ended.watched], ['watched', 5]);
  f = nextEpisode(f, info); assert.deepEqual(at(), [3, 1]);
  assert.ok(isWaiting(f, info));
  assert.ok(!isWaiting(f, { seasons: [...info.seasons, { n: 3, count: 8 }] }), 'the new season is there');
  assert.equal(nextEpisode(f).episode, 2, 'without details it just counts');
  assert.equal(withStatus({ ...ended, status: 'watched' }, 'want').watched, 0);
});

test('details are refreshed in time and kept for less than 6 months', () => {
  const day = 864e5, now = 1000 * day, info = { at: now - 8 * day };
  assert.ok(isStale({ status: 'want' }, info, now));
  assert.ok(!isStale({ status: 'watched' }, info, now));
  assert.ok(KEEP < 181 * day);
});

test('searching sends the key to TMDB only, and leaves people out', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([String(url), options.headers.Authorization]);
    return Response.json({ results: [
      { media_type: 'movie', id: 1, title: 'A', release_date: '1999-03-30', overview: 'o', poster_path: '/abcdef.jpg' },
      { media_type: 'person', id: 2, name: 'B' }, { media_type: 'tv', id: 3, name: 'C', first_air_date: '', poster_path: null }] });
  });
  const res = await search({ query: 'a & b', lang: 'nl' });
  const text = await res.text();
  assert.ok(!text.includes('test-token'));
  assert.deepEqual(JSON.parse(text).results, [{ type: 'movie', tmdb: 1, title: 'A', year: 1999, overview: 'o', poster: '/abcdef.jpg' }, { type: 'tv', tmdb: 3, title: 'C', year: null, overview: '', poster: null }]);
  const url = new URL(calls[0][0]);
  assert.deepEqual([url.host, url.searchParams.get('query'), url.searchParams.get('language'), calls[0][1]], ['api.themoviedb.org', 'a & b', 'nl-NL', 'Bearer test-token']);
  assert.equal((await search({ query: ' ' })).status, 400);
});

test('details: Dutch streaming only, no extras as a season', async t => {
  t.mock.method(globalThis, 'fetch', async url => Response.json(
    /providers/.test(url) ? { results: { US: { flatrate: [{ provider_name: 'Hulu' }] }, NL: { link: 'https://www.themoviedb.org/tv/3/watch?locale=NL', flatrate: [{ provider_name: 'Netflix' }], ads: [{ provider_name: 'Netflix' }], buy: [{ provider_name: 'Shop' }] } } }
      : { overview: /nl-NL/.test(url) ? '' : 'English', poster_path: '/abcdef.jpg', status: 'Ended', seasons: [{ season_number: 0, episode_count: 4 }, { season_number: 1, episode_count: 8 }] }));
  assert.deepEqual(await (await send('film?type=tv&id=3')).json(), {
    overview: { en: 'English', nl: '' }, poster: '/abcdef.jpg', minutes: null, seasons: [{ n: 1, count: 8 }], ended: true,
    stream: ['Netflix'], rent: ['Shop'], link: 'https://www.themoviedb.org/tv/3/watch?locale=NL' });
});

test('problems: no key, refused key, unknown film, odd input', async t => {
  let status = 401;
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status }));
  t.mock.method(console, 'warn', () => {});
  const none = await search({ query: 'x' }, { NOTES_DEV_OPEN: 'yes' });
  assert.deepEqual([none.status, await none.json(), mock.mock.callCount()], [503, { error: 'no-key' }, 0]);
  const bad = await search({ query: 'x' });
  assert.deepEqual([bad.status, await bad.json()], [502, { error: 'bad-key' }]);
  status = 404;
  assert.equal((await send('film?type=movie&id=1')).status, 404);
  const before = mock.mock.callCount();
  for (const path of ['film?type=person&id=1', 'film?type=movie&id=../x', 'poster?path=/../3/account', 'poster?path=//evil.nl/a.jpg', 'poster']) assert.equal((await send(path)).status, 400, path);
  assert.equal(mock.mock.callCount(), before, 'nothing was fetched');
  assert.equal((await send('film-search')).status, 404, 'wrong method');
  assert.equal((await send('film?type=movie&id=1', { as: {} })).status, 401, 'strangers');
});
