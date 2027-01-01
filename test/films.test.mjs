// Tests the Watch tab: episodes, and what the Worker makes of TMDB's answers. No network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFilm, withStatus, nextEpisode, isWaiting, airDate, isStale, KEEP, sortFilms, sortOf, lengthOf, matches, ORDERS, newSeason, startSeason, tasteOf, pickOne } from '../public/notes/film.js';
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

  // A running season: TMDB lists episodes that haven't been broadcast.
  const weekly = { seasons: [{ n: 1, count: 8 }], aired: { season: 1, episode: 3, date: '2027-01-07' }, next: { season: 1, episode: 4, date: '2027-01-14' } };
  const on = episode => ({ type: 'tv', status: 'watching', season: 1, episode }), before = new Date(2027, 0, 13, 20), after = new Date(2027, 0, 14, 9);
  assert.deepEqual([3, 4, 5].map(e => isWaiting(on(e), weekly, before)), [false, true, true]);
  assert.deepEqual([3, 4, 5].map(e => isWaiting(on(e), weekly, after)), [false, false, true], 'broadcast since');
  assert.deepEqual([airDate(on(4), weekly), airDate(on(5), weekly)], ['2027-01-14', null]);
  weekly.trailer = null;
  assert.ok(!isStale(on(4), { ...weekly, at: +before }, +before));
  assert.ok(isStale(on(4), { ...weekly, at: +before }, +after), 'time for the next date');
  assert.equal(withStatus({ ...ended, status: 'watched' }, 'want').watched, 0);
});

test('details are refreshed in time and kept for less than 6 months', () => {
  const day = 864e5, now = 1000 * day, info = { at: now - 8 * day, trailer: null, ended: true };
  assert.ok(isStale({ status: 'want' }, info, now));
  assert.ok(!isStale({ status: 'watched' }, info, now));
  assert.ok(isStale({ status: 'watched' }, { at: now }, now), 'from before this was kept');
  assert.ok(isStale({ type: 'tv', status: 'watched' }, { ...info, ended: false }, now), 'there may be a new season');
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
      : { overview: /nl-NL/.test(url) ? '' : 'English', poster_path: '/abcdef.jpg', status: 'Ended', videos: { results: [{ site: 'YouTube', type: 'Teaser', key: 'someTeaser', official: true }, { site: 'Vimeo', type: 'Trailer', key: '12345678' }, { site: 'YouTube', type: 'Trailer', key: '"><script>' }, { site: 'YouTube', type: 'Trailer', key: 'goodTrailer' }] }, seasons: [{ season_number: 0, episode_count: 4 }, { season_number: 1, episode_count: 8 }] }));
  assert.deepEqual(await (await send('film?type=tv&id=3')).json(), {
    overview: { en: 'English', nl: '' }, poster: '/abcdef.jpg', minutes: null, seasons: [{ n: 1, count: 8, date: null }], aired: null, next: null, ended: true, trailer: 'goodTrailer', genres: [], anime: false, score: null, scores: null,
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

test('genres, anime, length and scores', async t => {
  let omdb = { Response: 'True', imdbRating: '8.1', Metascore: 'N/A', Ratings: [{ Source: 'Rotten Tomatoes', Value: '92%' }] }, asked;
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async url => {
    if (/omdbapi/.test(url)) { asked = new URL(url).searchParams; return Response.json(omdb); }
    return Response.json(/providers/.test(url) ? { results: {} } : { original_language: 'ja', vote_average: 8.456, vote_count: 9, episode_run_time: [], last_episode_to_air: { runtime: 24 }, external_ids: { imdb_id: 'tt1234567' },
      genres: [{ id: 16, name: /nl-NL/.test(url) ? 'Animatie' : 'Animation' }, { id: 10765, name: 'Sci-Fi & Fantasy' }], seasons: [{ season_number: 1, episode_count: 10 }] });
  });
  const get = async as => (await send('film?type=tv&id=3', { as })).json();
  const keyed = { ...env, OMDB_KEY: 'other-key' }, info = await get(keyed);
  assert.deepEqual([info.genres.map(g => g[0]), info.genres[0][2], info.anime, info.minutes, info.score], [[16, 878, 14], 'Animatie', true, 24, 8.5]);
  assert.deepEqual([info.scores, asked.get('i')], [{ rt: 92, meta: null, imdb: 8.1 }, 'tt1234567']);
  assert.ok(!JSON.stringify(info).includes('other-key'));
  assert.equal(lengthOf({ type: 'tv' }, info), 240);
  assert.equal(sortOf({ type: 'tv' }, info), 'anime');
  omdb = { Response: 'False', Error: 'Request limit reached!' };
  assert.equal((await get(keyed)).scores, null, 'try again later');
  omdb = { Response: 'False', Error: 'Error getting data: movie not found!' };
  assert.deepEqual((await get(keyed)).scores, {}, 'no use trying again');
});

test('sorting: unknown comes last either way', () => {
  const make = (title, year, rt, created) => ({ row: { created }, film: readFilm(JSON.stringify({ title, year })), info: rt === undefined ? undefined : { scores: { rt } } });
  const list = () => [make('The Beta', 2001, 50, 1), make('Alpha', null, undefined, 2), make('Gamma', 1990, 0, 3)];
  const names = (order, turned) => sortFilms(list(), order, turned).map(w => w.film.title).join();
  assert.equal(names('title'), 'Alpha,The Beta,Gamma');
  assert.equal(names('year'), 'The Beta,Gamma,Alpha');
  assert.equal(names('year', true), 'Gamma,The Beta,Alpha');
  assert.equal(names('rt'), 'The Beta,Gamma,Alpha');
  assert.equal(names('recent'), 'Gamma,Alpha,The Beta');
  for (const order of Object.keys(ORDERS)) names(order);
});

test('filters', () => {
  const any = { sort: '', genre: '', longest: '' };
  const w = { film: readFilm('{"title":"x"}'), info: { genres: [[28, 'Action', 'Actie']], minutes: 90 } }, plain = { film: w.film };
  assert.ok(matches(plain, any));
  for (const [change, yes] of [[{ sort: 'movie' }, true], [{ sort: 'anime' }, false], [{ genre: '28' }, true], [{ genre: '12' }, false], [{ longest: '90' }, true], [{ longest: '60' }, false]]) {
    assert.equal(matches(w, { ...any, ...change }), yes, JSON.stringify(change));
    if (!change.sort) assert.ok(!matches(plain, { ...any, ...change }));
  }
});

test('a new season of something you have seen', () => {
  const now = new Date(2027, 5, 1, 12), film = { type: 'tv', status: 'watched', watched: +new Date(2027, 0, 10) };
  const seasons = [{ n: 1, count: 8, date: '2026-01-01' }, { n: 2, count: 8, date: '2027-05-20' }];
  assert.deepEqual(newSeason(film, { seasons }, now), { n: 2, date: '2027-05-20', out: true });
  assert.equal(newSeason({ ...film, watched: +now }, { seasons }, now), null, 'seen after it came out');
  assert.equal(newSeason({ ...film, status: 'want' }, { seasons }, now), null);
  assert.equal(newSeason(film, undefined, now), null);
  const coming = { seasons: seasons.slice(0, 1), next: { season: 2, episode: 1, date: '2027-06-20' } };
  assert.deepEqual(newSeason(film, coming, now), { n: 2, date: '2027-06-20', out: false });
  const f = startSeason(film, 2);
  assert.deepEqual([f.status, f.season, f.episode, f.watched], ['watching', 2, 1, 0]);
});

test('a surprise: what suits your ratings has a better chance', () => {
  const one = (film, more) => ({ film, because: ['x'], against: 0, score: 7, genres: [], ...more });
  // How often the last of these is picked.
  const share = (found, taste) => { let n = 0; for (let i = 0; i < 1000; i++) if (pickOne(found, taste, () => (i + .5) / 1000).film === found.at(-1).film) n++; return n / 1000; };
  assert.equal(pickOne([]), null);
  assert.equal(share([one('a'), one('b')]), .5);
  assert.ok(share([one('a'), one('b', { because: ['x', 'y'] })]) > .6);
  assert.ok(share([one('a'), one('b', { against: 1 })]) < .25, 'goes with something you disliked');
  const rated = (rating, ...ids) => ({ film: { rating }, info: { genres: ids.map(id => [id]) } });
  const taste = tasteOf([rated(1, 27), rated(1, 27), rated(5, 35), rated(5, 35), rated(0, 18), { film: { rating: 5 } }]);
  assert.deepEqual([...taste], [[27, -1], [35, 1]]);
  assert.ok(share([one('a', { genres: [35] }), one('b', { genres: [27] })], taste) < .15);
  assert.ok(share([one('a', { genres: [18] }), one('b', { genres: [99] })], taste) === .5, 'no opinion');
});

test('similar titles: only good ones, as the type that was asked for', async t => {
  let asked;
  const good = { genre_ids: [10765, 18], id: 5, title: 'Good', vote_average: 7.5, vote_count: 900, release_date: '2001-01-01' };
  t.mock.method(globalThis, 'fetch', async url => { asked = new URL(url); return Response.json({ results: [good, { ...good, id: 6, vote_average: 5 }, { ...good, id: 7, vote_count: 3 }, { ...good, id: 8, adult: true }] }); });
  const { results } = await (await send('film-like?type=movie&id=1&lang=nl')).json();
  assert.deepEqual(results, [{ type: 'movie', tmdb: 5, title: 'Good', year: 2001, overview: '', poster: null, score: 7.5, genres: [878, 14, 18] }]);
  assert.deepEqual([asked.pathname, asked.searchParams.get('language')], ['/3/movie/1/recommendations', 'nl-NL']);
  assert.equal((await send('film-like?type=x&id=1')).status, 400);
});
