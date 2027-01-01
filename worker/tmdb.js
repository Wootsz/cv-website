// Films and series from TMDB (themoviedb.org). Needs the secret TMDB_TOKEN, which
// stays here: the browser only ever talks to this Worker. Nothing is stored on the
// server; each device keeps a copy of at most 6 months, as TMDB's terms ask.
const API = 'https://api.themoviedb.org/3/';
const COUNTRY = 'NL';

/** `reason`: no-key | bad-key | failed */
export class TmdbError extends Error {
  constructor(reason, detail = '') { super(`${reason} ${detail}`); this.reason = reason; }
}

async function ask(env, path, params = {}) {
  if (!env.TMDB_TOKEN) throw new TmdbError('no-key');
  const res = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${env.TMDB_TOKEN.trim()}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  }).catch(e => { throw new TmdbError('failed', e.name); });
  if (res.ok) return res.json();
  await res.body?.cancel();
  if (res.status === 404) return null;
  throw new TmdbError(res.status === 401 ? 'bad-key' : 'failed', res.status);
}

const yearOf = date => Number(/^\d{4}/.exec(date || '')?.[0]) || null;
const language = lang => lang === 'nl' ? 'nl-NL' : 'en-US';

export async function searchFilms(env, query, lang) {
  const found = await ask(env, 'search/multi', { query, language: language(lang), include_adult: 'false' });
  return (found?.results || []).filter(r => r.media_type === 'movie' || r.media_type === 'tv').map(r => ({
    type: r.media_type, tmdb: r.id, title: r.title || r.name || '', year: yearOf(r.release_date || r.first_air_date),
    overview: r.overview || '', poster: r.poster_path || null,
  }));
}

/** Everything shown about one film or series, or null if TMDB no longer has it. */
export async function filmDetails(env, type, id) {
  const [en, nl, where] = await Promise.all([
    ask(env, `${type}/${id}`, { language: language('en') }),
    ask(env, `${type}/${id}`, { language: language('nl') }),
    ask(env, `${type}/${id}/watch/providers`),
  ]);
  if (!en) return null;
  const here = where?.results?.[COUNTRY] || {};
  const names = (...kinds) => [...new Set(kinds.flatMap(k => here[k] || []).map(p => p.provider_name))];
  return {
    overview: { en: en.overview || '', nl: nl?.overview || '' },
    poster: nl?.poster_path || en.poster_path || null,
    minutes: en.runtime || null,
    // Season 0 holds the extras.
    seasons: (en.seasons || []).filter(s => s.season_number > 0 && s.episode_count > 0).map(s => ({ n: s.season_number, count: s.episode_count })),
    ended: ['Ended', 'Canceled'].includes(en.status),
    stream: names('flatrate', 'free', 'ads'), rent: names('rent', 'buy'),
    link: /^https:\/\/www\.themoviedb\.org\//.test(here.link) ? here.link : null,
  };
}

export const isPoster = path => /^\/[\w-]{5,80}\.(jpg|png|webp)$/.test(path || '');

export async function fetchPoster(path, small) {
  const res = await fetch(`https://image.tmdb.org/t/p/${small ? 'w92' : 'w342'}${path}`, { signal: AbortSignal.timeout(8000) })
    .catch(e => { throw new TmdbError('failed', e.name); });
  if (res.ok && /^image\/(jpeg|png|webp)$/.test(res.headers.get('Content-Type'))) return res;
  await res.body?.cancel();
  if (res.status === 404) return null;
  throw new TmdbError('failed', res.status);
}
