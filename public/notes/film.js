// What a film or series on the watchlist is, without anything on screen.
// A row's body holds only what's yours: { type: movie | tv, tmdb: number or null, title,
// year, status, rating: 0-5, season, episode, watched: time or 0, note }. For a series,
// season and episode are the next one to watch. Details from TMDB (`info`, see
// worker/tmdb.js) are kept apart, as they are only a copy for a while.

export const STATUSES = ['want', 'watching', 'watched'];
const count = (n, max = 9999) => Number.isInteger(n) && n > 0 && n <= max ? n : 0;

export function readFilm(body) {
  let f;
  try { f = JSON.parse(body); } catch { f = null; }
  if (!f || typeof f !== 'object') f = { title: String(body).slice(0, 200) };
  return {
    ...f,
    type: f.type === 'tv' ? 'tv' : 'movie', tmdb: count(f.tmdb, 1e9) || null,
    title: String(f.title || ''), year: count(f.year) || null, note: String(f.note || ''),
    status: STATUSES.includes(f.status) ? f.status : 'want', rating: count(f.rating, 5),
    season: count(f.season), episode: count(f.episode), watched: Number(f.watched) || 0,
  };
}

export const keyOf = f => f.tmdb ? `${f.type}/${f.tmdb}` : null;

export function withStatus(film, status, now = Date.now()) {
  const f = { ...film, status, watched: status === 'watched' ? film.watched || now : 0 };
  if (f.type === 'tv' && status === 'watching' && !f.season) Object.assign(f, { season: 1, episode: 1 });
  return f;
}

const episodesIn = (info, season) => info?.seasons?.find(s => s.n === season)?.count || 0;

/** After watching the current episode: on to the next one, the next season, or done. */
export function nextEpisode(film, info, now = Date.now()) {
  const season = film.season || 1, episode = film.episode || 1, last = episodesIn(info, season);
  if (!last || episode < last) return { ...film, season, episode: episode + 1 };
  const later = info.seasons.map(s => s.n).filter(n => n > season).sort((a, b) => a - b)[0];
  if (!later && info.ended) return withStatus({ ...film, season, episode }, 'watched', now);
  return { ...film, season: later || season + 1, episode: 1 };
}

/** Is the next episode of a season that isn't there yet? */
export const isWaiting = (film, info) => film.type === 'tv' && film.status === 'watching' && !!info?.seasons?.length
  && film.season > Math.max(...info.seasons.map(s => s.n));
export const episodesOf = (film, info) => episodesIn(info, film.season);

const DAY = 864e5;
/** TMDB allows keeping its data for 6 months; this stays safely below that. */
export const KEEP = 170 * DAY;
/** Where something streams changes often, but matters less once you've seen it. */
export const isStale = (film, info, now = Date.now()) => !info || now - info.at > (film.status === 'watched' ? 60 : 7) * DAY;
