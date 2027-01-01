// Films and series from TMDB (themoviedb.org). Needs the secret TMDB_TOKEN, which
// stays here: the browser only ever talks to this Worker. Nothing is stored on the
// server; each device keeps a copy of at most 6 months, as TMDB's terms ask.
// With the secret OMDB_KEY, omdbapi.com adds the scores TMDB doesn't have.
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

const placeOf = e => e ? { season: e.season_number, episode: e.episode_number, date: e.air_date || null } : null;
const yearOf = date => Number(/^\d{4}/.exec(date || '')?.[0]) || null;
const language = lang => lang === 'nl' ? 'nl-NL' : 'en-US';

const brief = (r, type) => ({
  type, tmdb: r.id, title: r.title || r.name || '', year: yearOf(r.release_date || r.first_air_date), overview: r.overview || '', poster: r.poster_path || null,
});

export async function searchFilms(env, query, lang) {
  const found = await ask(env, 'search/multi', { query, language: language(lang), include_adult: 'false' });
  return (found?.results || []).filter(r => r.media_type === 'movie' || r.media_type === 'tv').map(r => brief(r, r.media_type));
}

/** What TMDB recommends to people who like this one; only what enough visitors thought was good. */
export async function similarFilms(env, type, id, lang) {
  const found = await ask(env, `${type}/${id}/recommendations`, { language: language(lang) });
  return (found?.results || []).filter(r => !r.adult && r.vote_count >= 50 && r.vote_average >= 6).map(r => ({
    ...brief(r, type), score: r.vote_average, genres: (r.genre_ids || []).flatMap(id => SPLIT[id]?.map(g => g[0]) || [id]),
  }));
}

// Series have combined genres; split up, a filter finds films and series alike.
const SPLIT = {
  10759: [[28, 'Action', 'Actie'], [12, 'Adventure', 'Avontuur']],
  10765: [[878, 'Science Fiction', 'Sciencefiction'], [14, 'Fantasy', 'Fantasy']],
  10768: [[10752, 'War', 'Oorlog']],
};
const genresOf = (en, nl) => (en.genres || []).flatMap(g => SPLIT[g.id] || [[g.id, g.name, nl?.genres?.find(x => x.id === g.id)?.name || g.name]]);

/** Critics at Rotten Tomatoes and Metacritic, and IMDb's visitors. Null without a key or answer. */
async function otherScores(env, imdb) {
  if (!env.OMDB_KEY) return null;
  if (!/^tt\d{5,12}$/.test(imdb || '')) return {};
  try {
    const res = await fetch(`https://www.omdbapi.com/?${new URLSearchParams({ i: imdb, apikey: env.OMDB_KEY.trim() })}`, { signal: AbortSignal.timeout(8000) });
    const found = await res.json();
    if (found.Response !== 'True') {
      if (/not found|incorrect imdb/i.test(found.Error)) return {};
      throw new Error(`${res.status} ${found.Error}`);
    }
    const number = text => { const n = parseFloat(text); return Number.isFinite(n) ? n : null; };
    return {
      rt: number((found.Ratings || []).find(r => r.Source === 'Rotten Tomatoes')?.Value),
      meta: number(found.Metascore), imdb: number(found.imdbRating),
    };
  } catch (e) {
    console.warn(JSON.stringify({ message: 'OMDb request failed', error: e.message })); // the rest is still useful
    return null;
  }
}

/** The id of the best trailer on YouTube, or null. */
function trailerOf(videos) {
  const good = videos.filter(v => v.site === 'YouTube' && /^[\w-]{6,20}$/.test(v.key) && ['Trailer', 'Teaser'].includes(v.type));
  const worth = v => (v.type === 'Trailer' ? 2 : 0) + (v.official ? 1 : 0);
  return good.sort((a, b) => worth(b) - worth(a))[0]?.key || null;
}

/** Everything shown about one film or series, or null if TMDB no longer has it. */
export async function filmDetails(env, type, id) {
  const [en, nl, where] = await Promise.all([
    ask(env, `${type}/${id}`, { language: language('en'), append_to_response: 'external_ids,videos', include_video_language: 'en,nl,null' }),
    ask(env, `${type}/${id}`, { language: language('nl') }),
    ask(env, `${type}/${id}/watch/providers`),
  ]);
  if (!en) return null;
  const here = where?.results?.[COUNTRY] || {};
  const names = (...kinds) => [...new Set(kinds.flatMap(k => here[k] || []).map(p => p.provider_name))];
  const scores = await otherScores(env, en.imdb_id || en.external_ids?.imdb_id);
  return {
    overview: { en: en.overview || '', nl: nl?.overview || '' },
    poster: nl?.poster_path || en.poster_path || null,
    // For a series: of one episode.
    minutes: en.runtime || en.episode_run_time?.[0] || en.last_episode_to_air?.runtime || null,
    genres: genresOf(en, nl),
    anime: en.original_language === 'ja' && !!en.genres?.some(g => g.id === 16),
    score: en.vote_count > 0 ? Math.round(en.vote_average * 10) / 10 : null, // TMDB's visitors, out of 10
    scores,
    // Season 0 holds the extras.
    seasons: (en.seasons || []).filter(s => s.season_number > 0 && s.episode_count > 0).map(s => ({ n: s.season_number, count: s.episode_count, date: s.air_date || null })),
    aired: placeOf(en.last_episode_to_air), next: placeOf(en.next_episode_to_air),
    ended: ['Ended', 'Canceled'].includes(en.status),
    trailer: trailerOf(en.videos?.results || []),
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
