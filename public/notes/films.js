// The Watch tab: films and series. They are stored and synced by store.js, like notes.
import * as store from './store.js';
import { readFilm, keyOf, withStatus, nextEpisode, isWaiting, airDate, episodesOf, isStale, KEEP, sortOf, lengthOf, sortFilms, matches, ORDERS, newSeason, startSeason, tasteOf, pickOne } from './film.js';
import { fold } from './text.js';
import { toCsv } from './wish.js';
import { openDialog, pop, arrive, offerUndo } from './ui.js';

const $ = id => document.getElementById(id);

export const words = {
  en: {
    films: 'Watch', newFilm: 'Add', want: 'To watch', watching: 'Watching', watched: 'Watched', film: 'Film', series: 'Series',
    emptyWant: 'Nothing to watch yet. Add a film or series.', emptyWatching: 'You’re not in the middle of anything.', emptyWatched: 'Nothing watched yet.',
    findFilm: 'Add a film or series', filmQuery: 'Title', searching: 'Searching…', nothingFound: 'Nothing found.', plainAdd: title => `“${title}” without details:`, seenIt: 'Seen', choose: 'Choose',
    noKey: 'Searching isn’t set up yet: the TMDB key is missing. You can already add a title yourself.', badKey: 'TMDB doesn’t accept the key. Enter it again on the server.', searchOffline: 'Searching needs a connection. You can still add a title yourself.',
    filmStatus: 'Status', rating: 'Your rating', stars: n => `${n} star${n === 1 ? '' : 's'}`, season: 'Season', episode: 'Next episode', filmNote: 'Note', filmTitle: 'Title', findDetails: 'Find poster and details',
    at: (s, e, n) => `Season ${s}, episode ${e}${n ? ` of ${n}` : ''}`, seen: e => `Episode ${e} watched`, upToDate: (s, e) => `Up to date. Waiting for season ${s}${e > 1 ? `, episode ${e}` : ''}`, airs: (s, e, day) => `Season ${s}, episode ${e} airs ${day}`,
    minutes: n => `${n} min`, seasons: n => `${n} season${n === 1 ? '' : 's'}`, streams: x => `Streams on ${x}`, rents: x => `Rent or buy: ${x}`, nowhere: 'Not streaming in the Netherlands', whereToWatch: 'Where to watch',
    filmForever: 'Delete this forever? This cannot be undone.', streamSource: 'Where it streams:', scoreSource: 'Other scores:',
    anime: 'Anime', clearFilter: 'Clear filters', turnOrder: 'Reverse the order', kind: 'Type', genre: 'Genre', longest: 'Length', all: 'All',
    order_recent: 'Latest', order_title: 'Name', order_year: 'Year', order_length: 'Duration', order_mine: 'Your rating', order_rt: 'Rotten Tomatoes', order_imdb: 'IMDb', order_meta: 'Metacritic', order_tmdb: 'TMDB score',
    seasonOut: n => `Season ${n} is out`, seasonComing: (n, day) => `Season ${n} starts ${day}`, watchSeason: n => `Watch season ${n}`, nNew: n => `${n} new`, trailer: 'Trailer',
    surprise: 'Surprise me', addToList: 'Add to list', alreadySeen: 'Already seen', another: 'Another one', watchTrailer: 'Watch trailer', findTrailer: 'Find the trailer', surpriseOffline: 'This needs a connection.', because: title => `Because you liked “${title}”`, picking: 'Picking something…',
    likeFirst: 'First give a few titles of this kind 4 or 5 stars. Titles added without details don’t count.', noSurprise: 'You’ve had everything I could find. Rate some more titles, or try again to start over.',
    noMatch: 'Nothing matches these filters.', perEpisode: n => `${n} min per episode`, inTotal: h => `${h} hours in total`,
  },
  nl: {
    films: 'Kijken', newFilm: 'Toevoegen', want: 'Te kijken', watching: 'Bezig', watched: 'Gezien', film: 'Film', series: 'Serie',
    emptyWant: 'Nog niets om te kijken. Voeg een film of serie toe.', emptyWatching: 'Je bent nergens mee bezig.', emptyWatched: 'Nog niets gezien.',
    findFilm: 'Film of serie toevoegen', filmQuery: 'Titel', searching: 'Zoeken…', nothingFound: 'Niets gevonden.', plainAdd: title => `“${title}” zonder details:`, seenIt: 'Gezien', choose: 'Kiezen',
    noKey: 'Zoeken is nog niet ingesteld: de TMDB-sleutel ontbreekt. Je kunt al wel zelf een titel toevoegen.', badKey: 'TMDB accepteert de sleutel niet. Voer hem opnieuw in op de server.', searchOffline: 'Voor zoeken is verbinding nodig. Zelf een titel toevoegen kan wel.',
    filmStatus: 'Status', rating: 'Jouw cijfer', stars: n => `${n} ster${n === 1 ? '' : 'ren'}`, season: 'Seizoen', episode: 'Volgende aflevering', filmNote: 'Notitie', filmTitle: 'Titel', findDetails: 'Poster en details zoeken',
    at: (s, e, n) => `Seizoen ${s}, aflevering ${e}${n ? ` van ${n}` : ''}`, seen: e => `Aflevering ${e} gezien`, upToDate: (s, e) => `Helemaal bij. Wachten op seizoen ${s}${e > 1 ? `, aflevering ${e}` : ''}`, airs: (s, e, day) => `Seizoen ${s}, aflevering ${e} komt ${day}`,
    minutes: n => `${n} min`, seasons: n => `${n} seizoen${n === 1 ? '' : 'en'}`, streams: x => `Te zien op ${x}`, rents: x => `Huren of kopen: ${x}`, nowhere: 'In Nederland niet te streamen', whereToWatch: 'Waar te zien',
    filmForever: 'Dit definitief verwijderen? Dit kan niet ongedaan worden gemaakt.', streamSource: 'Waar het te zien is:', scoreSource: 'Andere scores:',
    anime: 'Anime', clearFilter: 'Filters wissen', turnOrder: 'Volgorde omdraaien', kind: 'Soort', genre: 'Genre', longest: 'Duur', all: 'Alles',
    order_recent: 'Nieuwste', order_title: 'Naam', order_year: 'Jaar', order_length: 'Duur', order_mine: 'Jouw cijfer', order_rt: 'Rotten Tomatoes', order_imdb: 'IMDb', order_meta: 'Metacritic', order_tmdb: 'TMDB-score',
    seasonOut: n => `Seizoen ${n} is uit`, seasonComing: (n, day) => `Seizoen ${n} begint ${day}`, watchSeason: n => `Seizoen ${n} kijken`, nNew: n => `${n} nieuw`, trailer: 'Trailer',
    surprise: 'Verras me', addToList: 'Op de lijst', alreadySeen: 'Al gezien', another: 'Iets anders', watchTrailer: 'Trailer bekijken', findTrailer: 'Trailer zoeken', surpriseOffline: 'Hiervoor is verbinding nodig.', because: title => `Omdat je “${title}” goed vond`, picking: 'Iets uitzoeken…',
    likeFirst: 'Geef eerst een paar titels van deze soort 4 of 5 sterren. Titels zonder details tellen niet mee.', noSurprise: 'Je hebt alles gehad wat ik kon vinden. Beoordeel meer titels, of probeer het opnieuw om weer vooraan te beginnen.',
    noMatch: 'Niets past bij deze filters.', perEpisode: n => `${n} min per aflevering`, inTotal: h => `${h} uur in totaal`,
  },
};

let app, t; // { t, lang, say, syncSoon } from app.js
let tab = 'want';
let order = localStorage.getItem('film-order') || 'recent', turned = localStorage.getItem('film-turned') === 'yes';
const ANY = { sort: '', genre: '', longest: '' };
let filter = { ...ANY };
let infos = {}; // `movie/11` → details from TMDB and when they were fetched (`at`)
let queue = Promise.resolve();

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null && c !== false));
  return e;
};

const rows = () => [...store.films.values()].filter(r => !r.purged).map(row => { const film = readFilm(row.body); return { row, id: row.id, film, info: infoOf(film) }; });
const infoOf = film => infos[keyOf(film)];
// Drawn here instead of loaded, so they're there at once and offline.
function starsOf(n) {
  const SVG = 'http://www.w3.org/2000/svg', box = el('span', { className: 'film-stars', role: 'img', ariaLabel: `${t('rating')}: ${t('stars')(n)}` });
  for (let i = 1; i <= 5; i++) {
    const svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', i <= n ? 'on' : '');
    path.setAttribute('d', 'M12 1.8l3.15 6.4 7.05 1.02-5.1 4.97 1.2 7.03L12 17.9l-6.3 3.32 1.2-7.03-5.1-4.97 7.05-1.02z');
    svg.append(path);
    box.append(svg);
  }
  return box;
}
function waitingFor(film, info) {
  const date = airDate(film, info);
  if (!date) return t('upToDate')(film.season, film.episode);
  return t('airs')(film.season, film.episode, dayOf(date));
}
function dayOf(date) {
  const day = new Date(date + 'T12:00');
  return day.toLocaleDateString(app.lang() === 'nl' ? 'nl-NL' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(day.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
}
const KIND = { movie: 'film', tv: 'series', anime: 'anime' };
const factsOf = (film, info) => [t(KIND[sortOf(film, info)]), film.year, info?.minutes && t(film.type === 'tv' ? 'perEpisode' : 'minutes')(info.minutes), info?.seasons?.length && t('seasons')(info.seasons.length)].filter(Boolean).join(' · ');
const nameOf = genre => genre[app.lang() === 'nl' ? 2 : 1];
const genresOf = info => (info?.genres || []).map(nameOf).join(', ');
const scoresOf = info => {
  const number = n => n.toLocaleString(app.lang() === 'nl' ? 'nl-NL' : 'en-GB', { minimumFractionDigits: 1 }), { rt, imdb, meta } = info?.scores || {};
  return [rt != null && `Rotten Tomatoes ${rt}%`, imdb != null && `IMDb ${number(imdb)}`, meta != null && `Metacritic ${meta}`, info?.score != null && `TMDB ${number(info.score)}`].filter(Boolean).join(' · ');
};
const overviewOf = info => info?.overview?.[app.lang()] || info?.overview?.en || '';
const whereOf = info => !info || info.missing ? '' : info.stream.length ? t('streams')(info.stream.join(', ')) : info.rent.length ? t('rents')(info.rent.join(', ')) : t('nowhere');

/** Changes a film as it is at that moment, one change after the other. */
function change(id, how) {
  queue = queue.then(async () => {
    const before = store.films.get(id)?.body;
    if (before === undefined) return;
    const after = JSON.stringify(how(readFilm(before)));
    if (after !== before) await store.saveBody(id, before, after, 'film');
    app.syncSoon();
    return true;
  }).catch(e => { console.error(e); app.say(t('saveFailed')); return false; });
  return queue;
}

// ---------- Posters ----------
const posters = new Map(); // path → promise of a blob: URL
function posterUrl(path, small = false) {
  const key = (small ? 's' : '') + path;
  if (!posters.has(key)) {
    posters.set(key, store.getPoster(path, small).then(blob => blob && URL.createObjectURL(blob)).catch(() => null)
      .then(url => { if (!url) posters.delete(key); return url; }));
  }
  return posters.get(key);
}
function poster(path, small) {
  const img = el('img', { alt: '', hidden: true }), frame = el('span', { className: 'poster' }, img);
  if (path) posterUrl(path, small).then(url => { if (url) { img.src = url; img.hidden = false; } });
  return frame;
}

// ---------- Drawing ----------
const cards = new Map(); // id → the card as last drawn, and what it was drawn from

function card({ row, id, film, info }) {
  const season = newSeason(film, info);
  const key = JSON.stringify([row.body, row.deleted, info, app.lang(), isWaiting(film, info), season]), old = cards.get(id);
  if (old?.key === key) return old.item;
  const where = film.status === 'watched' ? '' : whereOf(info), waiting = isWaiting(film, info);
  const busy = film.type === 'tv' && film.status === 'watching';
  const open = el('button', { type: 'button', className: 'wish-open', disabled: !!row.deleted, onclick: () => edit(id) }, film.tmdb && poster(info?.poster),
    el('span', { className: 'wish-text' },
      el('b', { textContent: film.title }),
      film.rating > 0 && starsOf(film.rating),
      el('small', { textContent: factsOf(film, info) }),
      genresOf(info) && el('small', { textContent: genresOf(info) }),
      scoresOf(info) && el('small', { className: 'film-scores', textContent: scoresOf(info) }),
      busy && el('small', { className: 'good', textContent: waiting ? waitingFor(film, info) : t('at')(film.season || 1, film.episode || 1, episodesOf(film, info)) }),
      season && el('small', { className: 'good', textContent: season.out ? t('seasonOut')(season.n) : t('seasonComing')(season.n, dayOf(season.date)) }),
      where && el('small', { textContent: where }),
      overviewOf(info) && el('small', { className: 'film-overview', textContent: overviewOf(info) }),
      film.note && el('small', { className: 'wish-note', textContent: film.note })));
  const foot = el('div', { className: 'wish-foot' });
  if (row.deleted) {
    foot.append(el('button', { type: 'button', textContent: t('restore'), onclick: () => store.setFields(id, { deleted: 0 }).then(app.syncSoon) }),
      el('button', { type: 'button', className: 'danger', textContent: t('forever'), onclick: () => { if (confirm(t('filmForever'))) store.purge(id).then(app.syncSoon); } }));
  } else {
    const status = el('select', {}, ...['want', 'watching', 'watched'].map(s => el('option', { value: s, textContent: t(s) })));
    status.value = film.status;
    status.setAttribute('aria-label', `${t('filmStatus')}: ${film.title}`);
    status.onchange = () => cards.delete(id) && change(id, f => withStatus(f, status.value));
    foot.append(status);
    if (busy && !waiting) foot.append(el('button', { type: 'button', textContent: '✓ ' + t('seen')(film.episode || 1), onclick: e => {
      e.target.disabled = true; // a double tap must not skip an episode
      change(id, f => nextEpisode(f, infoOf(f)));
    } }));
  }
  if (season?.out && !row.deleted) foot.append(el('button', { type: 'button', textContent: '▶ ' + t('watchSeason')(season.n), onclick: () => {
    tab = 'watching';
    change(id, f => startSeason(f, season.n));
  } }));
  const item = el('li', {}, open, foot);
  cards.set(id, { key, item });
  return item;
}

export function draw() {
  if (document.body.dataset.tab !== 'films') return;
  for (const update of marks) update();
  const all = rows(), inTab = (w, name) => name === 'trash' ? w.row.deleted : !w.row.deleted && w.film.status === name;
  const here = all.filter(w => inTab(w, tab)), filtered = tab !== 'trash' && Object.values(filter).some(Boolean);
  const found = filtered ? here.filter(w => matches(w, filter)) : here;
  if (tab === 'trash') found.sort((a, b) => b.row.deleted - a.row.deleted);
  else sortFilms(found, order, turned);
  const isNew = w => !w.row.deleted && !!newSeason(w.film, w.info)?.out, fresh = all.filter(isNew).length;
  if (tab === 'watched' && order === 'recent') found.sort((a, b) => isNew(b) - isNew(a));
  drawChoices(here, found.length);
  for (const b of document.querySelectorAll('[data-films]')) {
    const name = b.dataset.films, n = all.filter(w => inTab(w, name)).length;
    b.setAttribute('aria-pressed', name === tab);
    b.textContent = t(name) + (n && name !== 'trash' ? ` ${n}` : '') + (name === 'watched' && fresh ? ` · ${t('nNew')(fresh)}` : '');
  }
  const items = found.map(card), ul = $('film-list');
  if (items.length !== ul.children.length || items.some((x, i) => x !== ul.children[i])) ul.replaceChildren(...items);
  for (const id of cards.keys()) if (!store.films.has(id)) cards.delete(id);
  $('film-empty').hidden = found.length > 0;
  $('film-empty').textContent = here.length ? t('noMatch') : t({ want: 'emptyWant', watching: 'emptyWatching', watched: 'emptyWatched', trash: 'emptyTrash' }[tab]);
}

// The choices are what's in this list, with how many there are of each. Nothing here may
// change size when a filter is set or cleared, so the button to clear them keeps its place.
function drawChoices(here, left) {
  $('film-tools').hidden = tab === 'trash';
  const chosen = Object.values(filter).filter(Boolean).length;
  $('film-order').value = order;
  $('film-turn').textContent = ORDERS[order].down !== turned ? '↓' : '↑';
  $('film-count').textContent = chosen ? `${left} / ${here.length}` : '';
  $('film-clear').classList.toggle('off', !chosen);
  const count = pairs => { // [value, label] of every film → options, most common first
    const found = new Map();
    for (const [value, label] of pairs) found.set(String(value), [label, (found.get(String(value))?.[1] || 0) + 1]);
    return [...found].sort((a, b) => b[1][1] - a[1][1] || a[1][0].localeCompare(b[1][0])).map(([value, [label, n]]) => [value, label, n]);
  };
  const fill = (name, title, options) => {
    const mine = filter[name], lang = app.lang();
    for (const [value, label] of options) labels.set(lang + name + value, label);
    // A choice that isn't in this list stays visible, or it's unclear why the list is empty.
    if (mine && !options.some(([value]) => value === mine)) options.push([mine, labels.get(lang + name + mine) || mine]);
    const box = $('film-by-' + name), key = JSON.stringify([options, mine, lang]);
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      // Closed, it reads "Genre" or "Drama"; the counts are for choosing.
      box.replaceChildren(el('option', { value: '', textContent: t(mine ? 'all' : title) }),
        ...options.map(([value, label, n]) => el('option', { value, textContent: value === mine ? label.replace(' min', '′') : label + (n ? ` (${n})` : '') })));
    }
    box.value = mine;
    box.classList.toggle('on', !!mine);
  };
  fill('sort', 'kind', count(here.map(w => [sortOf(w.film, w.info), t(KIND[sortOf(w.film, w.info)])])));
  fill('genre', 'genre', count(here.flatMap(w => (w.info?.genres || []).map(g => [g[0], nameOf(g)]))));
  fill('longest', 'longest', [30, 60, 90, 120, 150].map(n => [String(n), `≤ ${n} min`]));
}
const labels = new Map(); // names of choices seen before

// ---------- Details from TMDB ----------
let refreshing = false, refreshAgain = false, askedScores = 0;
/** Fetches details that are missing or old. Without a key or connection, what's here stays. */
export async function refreshAll() {
  if (!navigator.onLine || document.body.dataset.tab !== 'films') return;
  if (refreshing) { refreshAgain = true; return; } // something was added in the meantime
  refreshing = true;
  const jobs = [...new Map(rows().filter(w => !w.row.deleted && w.film.tmdb && isStale(w.film, infoOf(w.film))).map(w => [keyOf(w.film), w.film])).values()];
  // Without scores from elsewhere (no key, or no answer then): ask for one, and if it has them now, for all.
  const bare = rows().filter(w => !w.row.deleted && w.info?.scores === null && !jobs.some(f => keyOf(f) === keyOf(w.film))).map(w => w.film);
  if (bare.length && Date.now() - askedScores > 60_000) { askedScores = Date.now(); jobs.push(bare.shift()); }
  const work = async () => {
    for (let film; (film = jobs.shift());) {
      try {
        infos[keyOf(film)] = { ...await store.filmDetails(film.type, film.tmdb) || { missing: true, stream: [], rent: [], seasons: [] }, at: Date.now() };
        if (infos[keyOf(film)].scores) jobs.push(...bare.splice(0));
        await store.setMeta('films', infos);
        draw();
        if ($('film-dialog').open) showDetails(editing);
      } catch (e) { jobs.length = 0; refreshAgain = false; console.warn(e); } // no key, offline or signed out: no use going on
    }
  };
  refreshAgain = false;
  await Promise.all([work(), work(), work()]);
  refreshing = false;
  if (refreshAgain) refreshAll();
}

// Forgets details and posters that are too old to keep, or that nothing uses any more.
async function forgetOld() {
  const used = new Set(rows().map(w => keyOf(w.film)));
  const kept = Object.entries(infos).filter(([key, info]) => used.has(key) && Date.now() - info.at < KEEP);
  if (kept.length !== Object.keys(infos).length) {
    infos = Object.fromEntries(kept);
    await store.setMeta('films', infos);
  }
  await store.cleanPosters(new Set(kept.map(([, info]) => info.poster)), KEEP);
}

// ---------- Searching and adding ----------
let searchTimer, turn = 0, detailsFor = null; // detailsFor: id of a title added by hand, to complete

function openSearch(id = null, query = '') {
  detailsFor = id;
  $('film-query').value = query;
  $('film-results').replaceChildren();
  $('film-message').textContent = '';
  $('film-plain').hidden = true;
  openDialog($('film-search'));
  $('film-query').focus();
  if (query) search();
}

const problemOf = e => ({ 'no-key': 'noKey', 'bad-key': 'badKey' }[e.message] || (navigator.onLine ? 'failed' : 'searchOffline'));

async function search() {
  clearTimeout(searchTimer);
  const mine = ++turn, query = $('film-query').value.trim();
  $('film-plain').hidden = !query || !!detailsFor;
  $('film-plain-text').textContent = t('plainAdd')(query);
  if (query.length < 2) { $('film-results').replaceChildren(); $('film-message').textContent = ''; return; }
  $('film-message').textContent = t('searching');
  let found = [], problem = '';
  try { found = await store.searchFilms(query, app.lang()); } catch (e) { problem = problemOf(e); }
  if (mine !== turn) return;
  $('film-message').textContent = problem ? t(problem) : found.length ? '' : t('nothingFound');
  marks = [];
  $('film-results').replaceChildren(...found.map(result));
}

const findRow = film => rows().find(w => !w.row.deleted && keyOf(w.film) === keyOf(film));

// ---------- Surprise me ----------
const similar = new Map(); // what TMDB recommends with a title, for as long as the app is open
const offered = new Set(); // already suggested

let kind = localStorage.getItem('film-surprise') === 'tv' ? 'tv' : 'movie';

async function surprise(type = kind) {
  kind = type;
  localStorage.setItem('film-surprise', type);
  const mine = ++lookTurn, say = (text, film) => {
    $('look-message').textContent = text;
    $('look-film').hidden = !film;
    $('look-next').disabled = false;
  };
  for (const b of document.querySelectorAll('[data-surprise]')) b.setAttribute('aria-pressed', b.dataset.surprise === type);
  $('look-kinds').hidden = $('look-next').hidden = false;
  if (!$('film-look').open) { $('look-film').hidden = true; openDialog($('film-look')); }
  const rated = rows().filter(w => !w.row.deleted && w.film.rating && w.film.tmdb);
  const some = test => rated.filter(w => w.film.type === type && test(w.film.rating)).map(w => [Math.random(), w.film]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const liked = some(r => r >= 4), disliked = some(r => r <= 2).slice(0, 6);
  if (!liked.length) return say(t('likeFirst'));
  // The last one stays in view meanwhile, so the window doesn't jump.
  $('look-message').textContent = t('picking');
  for (const b of ['look-next', 'look-add', 'look-seen']) $(b).disabled = true;
  // In the trash counts as known too: that's something you didn't want.
  const known = new Set(rows().map(w => keyOf(w.film)));
  const listOf = async f => {
    const key = app.lang() + keyOf(f);
    if (!similar.has(key)) similar.set(key, await store.similarFilms(f.type, f.tmdb, app.lang()));
    return [f.title, similar.get(key)];
  };
  let found = [], problem = '';
  try {
    const against = new Map();
    for (const [, list] of await Promise.all(disliked.map(listOf))) for (const film of list) against.set(keyOf(film), (against.get(keyOf(film)) || 0) + 1);
    while (liked.length && !found.length) {
      const lists = await Promise.all(liked.splice(0, 4).map(listOf));
      const byKey = new Map();
      for (const [title, list] of lists) for (const { score, genres, ...film } of list) {
        const key = keyOf(film);
        if (known.has(key) || offered.has(key)) continue;
        if (!byKey.has(key)) byKey.set(key, { film, score, genres, because: [], against: against.get(key) || 0 });
        byKey.get(key).because.push(title);
      }
      found = [...byKey.values()];
    }
  } catch (e) { problem = problemOf(e); }
  if (mine !== lookTurn) return;
  const one = pickOne(found, tasteOf(rated));
  if (!one) {
    if (!problem) offered.clear();
    return say(t(problem === 'searchOffline' ? 'surpriseOffline' : problem || 'noSurprise'));
  }
  offered.add(keyOf(one.film));
  const info = await lookUp(one.film);
  if (mine !== lookTurn) return;
  say(t('because')(one.because[0]), one.film);
  showLook(one.film, info);
  pop($('look-film'), { opacity: 0 });
}

// ---------- A title that isn't on the list yet ----------
let lookTurn = 0, looking = null; // the title in view
const looked = new Map(); // their details, for as long as the app is open

/** Undefined if they can't be fetched; what the search knows is shown then. */
async function lookUp(film) {
  const key = keyOf(film);
  if (!looked.has(key)) {
    try { looked.set(key, { ...await store.filmDetails(film.type, film.tmdb), at: Date.now() }); } catch (e) { console.warn(e); }
  }
  return looked.get(key);
}

async function look(film) {
  const mine = ++lookTurn;
  $('look-kinds').hidden = $('look-next').hidden = true;
  $('look-message').textContent = '';
  $('look-film').hidden = false;
  showLook(film, looked.get(keyOf(film)));
  openDialog($('film-look'));
  const info = await lookUp(film);
  if (mine === lookTurn) showLook(film, info);
}

function showLook(film, info) {
  if (!info?.seasons) info = undefined; // TMDB has no details
  looking = film;
  $('look-title').textContent = film.title;
  $('look-facts').textContent = [factsOf(film, info), genresOf(info), scoresOf(info)].filter(Boolean).join('\n');
  $('look-where').textContent = info ? whereOf(info) || '' : '';
  $('look-about').textContent = info && overviewOf(info) || film.overview;
  // Without a trailer at TMDB: search for it.
  const trailer = info?.trailer ? 'https://www.youtube.com/watch?v=' + info.trailer
    : 'https://www.youtube.com/results?search_query=' + encodeURIComponent([film.title, film.year, 'trailer'].filter(Boolean).join(' '));
  $('look-trailer').href = trailer;
  $('look-trailer').textContent = '▶ ' + t(info?.trailer ? 'watchTrailer' : 'findTrailer');
  const picture = el('a', { href: trailer, target: '_blank', rel: 'noopener noreferrer', ariaLabel: $('look-trailer').textContent.slice(2) }, poster(film.poster || info?.poster));
  $('look-poster').replaceChildren(picture);
  $('film-look').scrollTop = 0;
  markLook();
}
function markLook() {
  if (!looking) return;
  const known = findRow(looking);
  $('look-mark').textContent = known ? '✓ ' + t(known.film.status) : '';
  $('look-add').disabled = !!known;
  $('look-seen').disabled = known?.film.status === 'watched';
}

async function keepLook(seen) {
  if (!looking) return;
  const { type, tmdb, title, year } = looking, own = { type, tmdb, title, year }, info = looked.get(keyOf(own));
  $('look-add').disabled = $('look-seen').disabled = true; // a double tap must not add it twice
  if (info?.seasons) { infos[keyOf(own)] = info; await store.setMeta('films', infos); }
  if (seen) await addSeen(own, findRow(own));
  else await addFilm(own);
  markLook();
  refreshAll();
}

let marks = []; // for every search result: shows whether it's on the list by now
function result(film) {
  const mark = el('small', { className: 'good' });
  const open = el('button', { type: 'button', className: 'wish-open', onclick: () => { const known = findRow(film); known ? edit(known.id) : look(film); } }, poster(film.poster, true), el('span', { className: 'wish-text' },
    el('b', { textContent: film.title }), el('small', { textContent: factsOf(film) }), mark, el('small', { className: 'film-overview', textContent: film.overview })));
  const { type, tmdb, title, year } = film, own = { type, tmdb, title, year };
  const add = el('button', { type: 'button', textContent: t(detailsFor ? 'choose' : 'newFilm') }), seen = el('button', { type: 'button', textContent: t('seenIt') });
  for (const b of [add, seen]) b.setAttribute('aria-label', `${b.textContent}: ${title}`);
  const once = action => async () => {
    add.disabled = seen.disabled = true; // a double tap must not add it twice
    await action();
    add.disabled = seen.disabled = false;
    refreshAll();
  };
  add.onclick = once(async () => {
    if (!detailsFor) return addFilm(own);
    await change(detailsFor, f => ({ ...f, ...own }));
    $('film-search').close();
  });
  seen.onclick = once(() => addSeen(own, findRow(film)));
  const update = () => {
    const known = findRow(film);
    mark.textContent = known ? '✓ ' + t(known.film.status) : '';
    open.disabled = !!detailsFor;
    add.hidden = !!known;
    seen.hidden = !!detailsFor || known?.film.status === 'watched';
  };
  marks.push(update);
  update();
  return el('li', {}, open, el('div', { className: 'film-actions' }, add, seen));
}

/** Returns its id, or null if it couldn't be saved. */
async function addFilm(film, status = 'want') {
  const id = crypto.randomUUID();
  try {
    await store.saveBody(id, '', JSON.stringify(withStatus(readFilm(JSON.stringify(film)), status)), 'film');
  } catch (e) { console.error(e); $('film-message').textContent = $('look-message').textContent = t('saveFailed'); return null; }
  tab = status;
  app.syncSoon();
  draw();
  arrive(cards.get(id)?.item);
  return id;
}

/** Already watched: save it as such, and open it to rate it. The search stays open underneath. */
async function addSeen(film, known) {
  if (known) await change(known.id, f => withStatus(f, 'watched'));
  const id = known ? known.id : await addFilm(film, 'watched');
  if (id) edit(id);
  return id;
}

async function addPlain(seen) {
  const title = $('film-query').value.trim().slice(0, 200);
  if (!title) return;
  const twin = rows().find(w => !w.row.deleted && fold(w.film.title) === fold(title));
  if (seen) { if (!await addSeen({ title }, twin)) return; }
  else if (twin) edit(twin.id);
  else if (!await addFilm({ title })) return;
  $('film-search').close();
}

// ---------- One film or series ----------
let editing = null; // id

// The part that isn't typed by hand, so it can be redrawn while the rest is being filled in.
function showDetails(id) {
  const row = store.films.get(id);
  if (!row) return;
  const film = readFilm(row.body), info = infoOf(film);
  $('film-heading').textContent = film.title;
  const hours = film.type === 'tv' && Math.round(lengthOf(film, info) / 60);
  $('film-facts').textContent = [factsOf(film, info), hours > 0 && t('inTotal')(hours), genresOf(info), scoresOf(info)].filter(Boolean).join('\n');
  $('film-poster').replaceChildren(poster(info?.poster));
  $('film-poster').hidden = !info?.poster;
  $('film-about').textContent = overviewOf(info);
  const where = [info?.stream?.length && t('streams')(info.stream.join(', ')), info?.rent?.length && t('rents')(info.rent.join(', '))].filter(Boolean);
  $('film-where').replaceChildren(...(where.length ? where : [whereOf(info)]).filter(Boolean).map(textContent => el('p', { textContent })),
    el('p', { className: 'film-links' }, ...[info?.trailer && ['https://www.youtube.com/watch?v=' + info.trailer, '▶ ' + t('trailer')], info?.link && [info.link, t('whereToWatch')]].filter(Boolean)
      .map(([href, textContent]) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent }))));
}

function edit(id) {
  const row = store.films.get(id);
  if (!row) return;
  const film = readFilm(row.body);
  editing = id;
  showDetails(id);
  $('film-title-row').hidden = $('film-type-row').hidden = $('film-details').hidden = !!film.tmdb;
  $('film-title').value = film.title;
  $('film-type').value = film.type;
  $('film-status').value = film.status;
  $('film-note').value = film.note;
  $('film-season').value = film.season || '';
  $('film-episode').value = film.episode || '';
  for (const r of $('film-rating').querySelectorAll('input')) r.checked = Number(r.value) === film.rating;
  showParts();
  filled = fieldsNow();
  openDialog($('film-dialog'));
}
function showParts() {
  $('film-place').hidden = $('film-type').value !== 'tv';
  const rating = Number($('film-rating').querySelector(':checked')?.value) || 0;
  for (const label of $('film-rating').querySelectorAll('label')) label.classList.toggle('on', Number(label.firstChild.value) <= rating);
}

let filled = {}; // the fields as they were when it opened
function fieldsNow() {
  const number = box => Math.min(9999, Math.max(0, Math.round(Number($(box).value)) || 0));
  return {
    status: $('film-status').value,
    type: $('film-type').value, title: $('film-title').value.trim().slice(0, 200), note: $('film-note').value.trim(),
    rating: Number($('film-rating').querySelector(':checked')?.value) || 0, season: number('film-season'), episode: number('film-episode'),
  };
}

/** False if it couldn't be saved; the dialog stays open then. */
async function saveDialog() {
  // Only what was changed here: the rest may have been changed on another device in the meantime.
  const { status, ...fields } = Object.fromEntries(Object.entries(fieldsNow()).filter(([name, value]) => value !== filled[name]));
  const saved = await change(editing, f => {
    const next = { ...f, ...fields, title: fields.title || f.title };
    if (next.season && !next.episode) next.episode = 1;
    if (next.episode && !next.season) next.season = 1;
    return withStatus(next, status || next.status);
  });
  if (saved) $('film-dialog').close();
  return saved;
}

// ---------- Export ----------
export const asCsv = () => toCsv([[t('filmTitle'), '', '', t('filmStatus'), t('rating'), t('season'), t('episode'), t('watched'), t('filmNote')],
  ...rows().filter(w => !w.row.deleted).map(({ film: f }) => [f.title, f.year || '', t(f.type === 'tv' ? 'series' : 'film'), t(f.status), f.rating || '', f.season || '', f.episode || '',
    f.watched ? new Date(f.watched).toLocaleDateString('sv') : '', f.note])]);

// ---------- Start ----------
export function show() {
  draw();
  refreshAll();
}

export async function setup(tools) {
  app = tools;
  t = tools.t;
  for (const b of document.querySelectorAll('[data-films]')) b.onclick = () => { tab = b.dataset.films; redraw(); };
  $('new-film').onclick = () => openSearch();
  const redraw = () => { draw(); $('film-scroll').scrollTop = 0; pop($('film-list'), { opacity: .3 }, 110); };
  for (const name of Object.keys(ANY)) $('film-by-' + name).onchange = e => { filter[name] = e.target.value; redraw(); };
  $('film-clear').onclick = () => { filter = { ...ANY }; redraw(); $('film-by-sort').focus(); }; // the button itself disappears
  const keepOrder = () => { localStorage.setItem('film-order', order); localStorage.setItem('film-turned', turned ? 'yes' : ''); redraw(); };
  if (!ORDERS[order]) order = 'recent';
  $('film-order').onchange = e => { order = e.target.value; turned = false; keepOrder(); };
  $('film-turn').onclick = () => { turned = !turned; keepOrder(); };
  $('film-query').oninput = () => { clearTimeout(searchTimer); turn++; searchTimer = setTimeout(search, 400); };
  $('film-search-form').onsubmit = e => { e.preventDefault(); search(); };
  $('film-surprise').onclick = $('look-next').onclick = () => surprise();
  for (const b of document.querySelectorAll('[data-surprise]')) b.onclick = () => surprise(b.dataset.surprise);
  $('look-add').onclick = () => keepLook(false);
  $('look-seen').onclick = () => keepLook(true);
  $('look-close').onclick = () => $('film-look').close();
  $('film-look').onclose = () => { lookTurn++; looking = null; };
  $('film-plain-add').onclick = () => addPlain(false);
  $('film-plain-seen').onclick = () => addPlain(true);
  $('film-close').onclick = () => $('film-search').close();
  $('film-search').onclose = () => { clearTimeout(searchTimer); turn++; };
  $('film-details').onclick = async () => { const id = editing, title = $('film-title').value.trim(); if (await saveDialog()) openSearch(id, title); };
  $('film-rating').append(...[1, 2, 3, 4, 5].map(n => {
    const star = el('input', { type: 'radio', name: 'rating', value: n, className: 'unseen' });
    star.setAttribute('aria-label', n);
    // Tapping the chosen star again takes the rating away.
    let was = false;
    const label = el('label', {}, star, '★');
    label.onpointerdown = () => { was = star.checked; };
    star.onclick = () => { if (was) star.checked = false; was = false; showParts(); };
    star.onchange = () => { showParts(); pop(label, { transform: 'scale(.75)' }); };
    return label;
  }));
  $('film-type').onchange = showParts;
  $('film-form').onsubmit = e => { e.preventDefault(); saveDialog(); };
  $('film-cancel').onclick = () => $('film-dialog').close();
  $('film-delete').onclick = async () => {
    $('film-dialog').close();
    const id = editing;
    await store.setFields(id, { deleted: Date.now() });
    app.syncSoon();
    offerUndo(t('trashed'), () => store.setFields(id, { deleted: 0 }).then(app.syncSoon));
  };
  infos = (await store.getMeta('films')) || {};
}
/** Once the films on this device are loaded. */
export const tidy = () => forgetOld().catch(console.warn);
