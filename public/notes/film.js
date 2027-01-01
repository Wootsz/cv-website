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

const isLater = (a, b) => a.season > b.season || (a.season === b.season && a.episode > b.episode);
const today = now => new Date(now).toLocaleDateString('sv'); // YYYY-MM-DD

/** Hasn't the next episode been broadcast yet? */
export function isWaiting(film, info, now = Date.now()) {
  if (film.type !== 'tv' || film.status !== 'watching' || !info?.seasons?.length) return false;
  if (film.season > Math.max(...info.seasons.map(s => s.n))) return true;
  if (!info.aired || !isLater(film, info.aired)) return false;
  // Broadcast since these details were fetched?
  return !(info.next?.date && info.next.date <= today(now) && !isLater(film, info.next));
}
/** When the next episode is broadcast, if that's known: YYYY-MM-DD. */
export const airDate = (film, info) => info?.next && info.next.season === film.season && info.next.episode === film.episode ? info.next.date : null;
/** A season that came out after you'd seen it all: { n, date }, with a later `date` if it's only announced. */
export function newSeason(film, info, now = Date.now()) {
  if (film.type !== 'tv' || film.status !== 'watched' || !film.watched) return null;
  const since = today(film.watched), seasons = info?.seasons || [];
  const out = seasons.find(s => s.date && s.date > since && s.date <= today(now));
  if (out) return { n: out.n, date: out.date, out: true };
  return info?.next?.episode === 1 && info.next.date > today(now) ? { n: info.next.season, date: info.next.date, out: false } : null;
}
export const startSeason = (film, n) => ({ ...film, status: 'watching', watched: 0, season: n, episode: 1 });

export const episodesOf = (film, info) => episodesIn(info, film.season);

const DAY = 864e5;
/** TMDB allows keeping its data for 6 months; this stays safely below that. */
export const KEEP = 170 * DAY;
/** Where something streams changes often, but matters less once you've seen it. A series may get a new season. */
export const isStale = (film, info, now = Date.now()) => !info || (!info.missing && info.trailer === undefined)
  || (!!info.next?.date && info.next.date <= today(now) && today(info.at) < info.next.date) || now - info.at > (film.status === 'watched' && (film.type !== 'tv' || info.ended) ? 60 : 7) * DAY;

// ---------- Sorting and filtering ----------
/** movie | tv | anime */
export const sortOf = (film, info) => info?.anime ? 'anime' : film.type;
/** In minutes; for a series all episodes together. */
export function lengthOf(film, info) {
  if (!info?.minutes) return null;
  return film.type === 'tv' ? info.minutes * info.seasons.reduce((sum, s) => sum + s.count, 0) || null : info.minutes;
}

// What to sort by, and whether that starts with the highest. `w`: { row, film, info }.
export const ORDERS = {
  recent: { down: true, of: w => w.film.status === 'watched' ? w.film.watched : w.film.status === 'watching' ? w.row.updated : w.row.created },
  title: { down: false, of: w => w.film.title.replace(/^(the|an?|de|het|een)\s+/i, '') },
  year: { down: true, of: w => w.film.year },
  length: { down: false, of: w => lengthOf(w.film, w.info) },
  mine: { down: true, of: w => w.film.rating || null },
  rt: { down: true, of: w => w.info?.scores?.rt },
  imdb: { down: true, of: w => w.info?.scores?.imdb },
  meta: { down: true, of: w => w.info?.scores?.meta },
  tmdb: { down: true, of: w => w.info?.score },
};

/** Sorts in place. What isn't known comes last, whichever way round. */
export function sortFilms(list, order, turned = false) {
  const { down, of } = ORDERS[order] || ORDERS.recent, sign = down !== turned ? -1 : 1;
  return list.sort((a, b) => {
    const x = of(a), y = of(b);
    if (x == null || y == null) return (x == null) - (y == null) || b.row.created - a.row.created;
    return sign * (typeof x === 'string' ? x.localeCompare(y, undefined, { numeric: true }) : x - y) || b.row.created - a.row.created;
  });
}

/** filter: { sort, genre, longest }, each '' for anything. `longest` is for films, or one episode. */
export const matches = ({ film, info }, { sort, genre, longest }) =>
  (!sort || sortOf(film, info) === sort)
  && (!genre || !!info?.genres?.some(g => g[0] === Number(genre)))
  && (!longest || (!!info?.minutes && info.minutes <= Number(longest)));

// ---------- Surprise me ----------
/** What you think of each genre, from -2 (bad) to 2, going by your ratings. Careful with few of them. */
export function tasteOf(list) {
  const sums = new Map();
  for (const { film, info } of list) if (film.rating) for (const [id] of info?.genres || []) {
    const [sum, n] = sums.get(id) || [0, 0];
    sums.set(id, [sum + film.rating - 3, n + 1]);
  }
  return new Map([...sums].map(([id, [sum, n]]) => [id, sum / (n + 2)]));
}

/**
 * Picks one of `found`: [{ film, score, genres, because, against }], with how many titles you
 * liked (`because`) and disliked (`against`) it goes with. A better match has a better
 * chance, but it stays a surprise.
 */
export function pickOne(found, taste = new Map(), random = Math.random) {
  const weight = f => {
    const known = f.genres.filter(id => taste.has(id)).map(id => taste.get(id));
    const fits = known.length ? known.reduce((a, b) => a + b) / known.length : 0;
    return f.because.length * Math.max(.5, f.score - 5) * 3 ** fits * .25 ** f.against;
  };
  let left = random() * found.reduce((sum, f) => sum + weight(f), 0);
  return found.find(f => (left -= weight(f)) < 0) || found.at(-1) || null;
}
