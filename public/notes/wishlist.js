// The wishlist tab. Wishes are stored and synced by store.js, like notes.
import { openDialog, setUnsaved, pop, arrive, offerUndo } from './ui.js';
import * as store from './store.js';
import { readWish, cleanUrl, linkKey, shopOf, nameFromUrl, parsePrice, similar, linksInText, toImport, toCsv, isProduct, isShort, webUrl } from './wish.js';

const $ = id => document.getElementById(id);

export const words = {
  en: {
    wishes: 'Wishlist', newWish: 'New wish', toGet: 'To get', boughtTab: 'Bought', emptyWishes: 'Nothing on your wishlist yet. Add something, or import a list.', emptyBought: 'Nothing bought yet.',
    sortMust: 'Must-haves first', sortPrice: 'Cheapest first', sortNew: 'Newest first', sortBy: 'Sort by', transfer: 'Import / export',
    total: (sum, n, missing) => `${sum} for ${n} item${n === 1 ? '' : 's'}${missing ? `, ${missing} without a price` : ''}`,
    checking: n => `Checking ${n} link${n === 1 ? '' : 's'}…`,
    ok: 'works', soldout: 'sold out', gone: 'gone', unknown: 'couldn’t check', unchecked: 'not checked yet',
    cheaper: x => `${x} cheaper than when added`, dearer: x => `${x} more than when added`,
    must: 'Must-have', got: 'Bought', wishName: 'Name', links: 'Where to buy it', linkField: 'Link', priceField: 'Price', addLink: 'Add another shop', removeLink: 'Remove this link',
    wishNote: 'Note (size, colour, edition…)', saveWish: 'Save', editWish: 'Edit wish', reading: 'Reading the page…', refused: 'This shop refuses the website. The Android app on your phone will try to find the price and photo, or fill them in yourself.', removePhoto: 'Remove photo', addPhoto: 'Choose photo',
    needName: 'Give it a name first.', badLink: 'This is not a web address: ', onList: name => `This product is already on your list: “${name}”. Open that one instead?`, looksLike: name => `This looks like “${name}”, which is already on your list. Add it anyway?`,
    nowBought: 'Moved to Bought', notBought: 'Back on the list',
    wishForever: 'Delete this wish forever? This cannot be undone.',
    import: 'Import', importText: 'Open your wishlist at a webshop, select the whole page, copy it, and paste it here. Links in plain text work too. Paste the same list again later to update its prices.', paste: 'Paste here',
    importFound: (fresh, known) => `${fresh} new, ${known} already on your list.`, importNone: 'No product links found in this.', isKnown: 'already on your list', isSimilar: name => `looks like “${name}”`,
    addN: n => `Add ${n}`, added: (n, updated) => `${n} added${updated ? `, ${updated} price${updated === 1 ? '' : 's'} updated` : ''}.`, updateN: n => `Update ${n} price${n === 1 ? '' : 's'}`,
    exportWishes: 'Export', share: 'Share as text', csv: 'Download for Excel', copied: 'Copied.', toShop: 'Save at a webshop', toShopText: 'Shops don’t let other apps add to your wishlist there. Open each product here and save it at the shop.',
  },
  nl: {
    wishes: 'Verlanglijst', newWish: 'Nieuwe wens', toGet: 'Te kopen', boughtTab: 'Gekocht', emptyWishes: 'Je verlanglijst is nog leeg. Voeg iets toe of importeer een lijst.', emptyBought: 'Nog niets gekocht.',
    sortMust: 'Must-haves eerst', sortPrice: 'Goedkoopste eerst', sortNew: 'Nieuwste eerst', sortBy: 'Sorteren', transfer: 'Import / export',
    total: (sum, n, missing) => `${sum} voor ${n} item${n === 1 ? '' : 's'}${missing ? `, ${missing} zonder prijs` : ''}`,
    checking: n => `${n} link${n === 1 ? '' : 's'} controleren…`,
    ok: 'werkt', soldout: 'uitverkocht', gone: 'bestaat niet meer', unknown: 'kon niet controleren', unchecked: 'nog niet gecontroleerd',
    cheaper: x => `${x} goedkoper dan bij toevoegen`, dearer: x => `${x} duurder dan bij toevoegen`,
    must: 'Must-have', got: 'Gekocht', wishName: 'Naam', links: 'Waar te koop', linkField: 'Link', priceField: 'Prijs', addLink: 'Nog een winkel toevoegen', removeLink: 'Deze link verwijderen',
    wishNote: 'Notitie (maat, kleur, uitgave…)', saveWish: 'Opslaan', editWish: 'Wens bewerken', reading: 'Pagina lezen…', refused: 'Deze winkel weigert de website. De Android-app op je telefoon probeert de prijs en foto te vinden, of vul ze zelf in.', removePhoto: 'Foto verwijderen', addPhoto: 'Foto kiezen',
    needName: 'Geef eerst een naam op.', badLink: 'Dit is geen webadres: ', onList: name => `Dit product staat al op je lijst: “${name}”. Die openen?`, looksLike: name => `Dit lijkt op “${name}”, dat al op je lijst staat. Toch toevoegen?`,
    nowBought: 'Verplaatst naar Gekocht', notBought: 'Terug op de lijst',
    wishForever: 'Deze wens definitief verwijderen? Dit kan niet ongedaan worden gemaakt.',
    import: 'Importeren', importText: 'Open je verlanglijst bij een webshop, selecteer de hele pagina, kopieer die en plak hem hier. Links in gewone tekst werken ook. Plak dezelfde lijst later opnieuw om de prijzen bij te werken.', paste: 'Plak hier',
    importFound: (fresh, known) => `${fresh} nieuw, ${known} al op je lijst.`, importNone: 'Hier staan geen productlinks in.', isKnown: 'staat al op je lijst', isSimilar: name => `lijkt op “${name}”`,
    addN: n => `${n} toevoegen`, added: (n, updated) => `${n} toegevoegd${updated ? `, ${updated} prij${updated === 1 ? 's' : 'zen'} bijgewerkt` : ''}.`, updateN: n => `${n} prij${n === 1 ? 's' : 'zen'} bijwerken`,
    exportWishes: 'Exporteren', share: 'Delen als tekst', csv: 'Downloaden voor Excel', copied: 'Gekopieerd.', toShop: 'Bewaren bij een webshop', toShopText: 'Webshops laten andere apps niets toevoegen aan je verlanglijst daar. Open elk product hier en bewaar het bij de winkel.',
  },
};

let app; // { t, lang, say, syncSoon, shrink, imageUrl } from app.js
let t;
let tab = 'toGet', sort = localStorage.getItem('wish-sort') || 'must';
let checks = {}; // link → what the last check found; kept for offline use
let waiting = 0; // links still being checked

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null && c !== false));
  return e;
};
const money = (amount, currency = 'EUR') => {
  try { return new Intl.NumberFormat(app.lang() === 'nl' ? 'nl-NL' : 'en-IE', { style: 'currency', currency }).format(amount); } catch { return `${currency} ${amount}`; }
};

// ---------- Reading wishes ----------
const parsed = new Map(); // id → { body, wish }
function wishOf(row) {
  let p = parsed.get(row.id);
  if (p?.body !== row.body) { p = { body: row.body, wish: readWish(row.body) }; parsed.set(row.id, p); }
  return p.wish;
}
const all = () => [...store.wishes.values()].filter(r => !r.purged).map(row => ({ row, id: row.id, wish: wishOf(row) }));
const active = () => all().filter(w => !w.row.deleted);

function linkNow(link) {
  const check = checks[link.url];
  const found = check?.price != null;
  return { url: link.url, status: check?.status || 'unchecked', price: found ? check.price : link.price ?? null, currency: (found ? check.currency : link.currency) || 'EUR', start: link.start ?? null, startCurrency: link.currency || 'EUR' };
}
const bestOf = wish => wish.links.map(linkNow).filter(l => l.price != null && l.status !== 'gone')
  .sort((a, b) => (a.status === 'soldout') - (b.status === 'soldout') || a.price - b.price)[0];

const saveWish = (id, before, wish) => store.saveBody(id, before, JSON.stringify(wish), 'wish');

// ---------- Drawing ----------
const cards = new Map();

function card({ row, id, wish }) {
  const links = wish.links.map(linkNow), best = bestOf(wish);
  const key = JSON.stringify([row.body, links, row.deleted, app.lang()]);
  const old = cards.get(id);
  if (old?.key === key) return old.item;

  const open = el('button', { type: 'button', className: 'wish-open', onclick: () => edit(id) });
  if (wish.photo) {
    const img = el('img', { alt: '', hidden: true });
    app.imageUrl(wish.photo.slice(6)).then(url => { if (url) { img.src = url; img.hidden = false; } }, () => {});
    open.append(img);
  }
  const change = best?.start != null && best.currency === best.startCurrency ? Math.round((best.price - best.start) * 100) / 100 : 0;
  open.append(el('span', { className: 'wish-text' },
    el('b', { textContent: wish.name }),
    best && el('span', { className: 'wish-price', textContent: money(best.price, best.currency) }),
    change !== 0 && el('small', { className: change < 0 ? 'good' : '', textContent: t(change < 0 ? 'cheaper' : 'dearer')(money(Math.abs(change), best.currency)) }),
    wish.must && el('small', { className: 'must', textContent: '★ ' + t('must') }),
    wish.note && el('small', { className: 'wish-note', textContent: wish.note })));

  const shops = el('div', { className: 'wish-shops' }, ...links.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity)).map(l => {
    const a = el('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer', className: 'shop ' + l.status },
      el('span', { textContent: shopOf(l.url) + (l.price != null ? ' ' + money(l.price, l.currency) : '') }),
      el('small', { textContent: ({ ok: '✓ ', gone: '✕ ', soldout: '! ', unknown: '? ' }[l.status] || '') + t(l.status) }));
    return a;
  }));

  const foot = el('div', { className: 'wish-foot' });
  if (row.deleted) {
    foot.append(el('button', { type: 'button', textContent: t('restore'), onclick: () => store.setFields(id, { deleted: 0 }).then(app.syncSoon) }),
      el('button', { type: 'button', className: 'danger', textContent: t('forever'), onclick: () => { if (confirm(t('wishForever'))) store.purge(id).then(app.syncSoon); } }));
    open.disabled = true;
  } else {
    const box = el('input', { type: 'checkbox', checked: !!wish.bought });
    box.onchange = () => setBought(id, box.checked ? Date.now() : 0);
    foot.append(el('label', {}, box, t('got')));
  }
  const item = el('li', {}, open, links.length ? shops : null, foot);
  cards.set(id, { key, item });
  return item;
}

async function setBought(id, bought, undoing = false) {
  const row = store.wishes.get(id), was = wishOf(row).bought || 0;
  cards.delete(id); // its box was changed by hand, so it can't be used again
  try { await saveWish(id, row.body, { ...wishOf(row), bought }); } catch (e) { console.error(e); app.say(t('saveFailed')); draw(); return; }
  app.syncSoon();
  if (!undoing) offerUndo(t(bought ? 'nowBought' : 'notBought'), () => setBought(id, was, true)); // the card just went to the other list
}

export function draw() {
  if (document.body.dataset.tab !== 'wishes') return;
  const lists = { toGet: w => !w.row.deleted && !w.wish.bought, bought: w => !w.row.deleted && w.wish.bought, trash: w => w.row.deleted };
  const found = all().filter(lists[tab]);
  const price = w => bestOf(w.wish)?.price ?? Infinity;
  const newest = (a, b) => b.row.created - a.row.created;
  const orders = { must: (a, b) => b.wish.must - a.wish.must || newest(a, b), price: (a, b) => (price(a) === price(b) ? 0 : price(a) - price(b)) || newest(a, b), new: newest };
  found.sort(tab === 'trash' ? (a, b) => b.row.deleted - a.row.deleted : tab === 'bought' ? (a, b) => b.wish.bought - a.wish.bought : orders[sort] || orders.must);

  for (const b of document.querySelectorAll('[data-wishes]')) b.setAttribute('aria-pressed', b.dataset.wishes === tab);
  $('wish-sort').value = sort;
  $('wish-sort').classList.toggle('off', tab !== 'toGet'); // keeps its place
  const items = found.map(card), ul = $('wish-list');
  if (items.length !== ul.children.length || items.some((x, i) => x !== ul.children[i])) ul.replaceChildren(...items);
  for (const id of cards.keys()) if (!store.wishes.has(id)) cards.delete(id);
  $('wish-empty').hidden = found.length > 0;
  $('wish-empty').textContent = t({ toGet: 'emptyWishes', bought: 'emptyBought', trash: 'emptyTrash' }[tab]);

  const sums = new Map(), priced = found.map(w => bestOf(w.wish)).filter(Boolean);
  for (const b of priced) sums.set(b.currency, (sums.get(b.currency) || 0) + b.price);
  $('wish-total').textContent = tab === 'trash' || !found.length ? '' :
    t('total')([...sums].map(([c, s]) => money(s, c)).join(' + ') || money(0), found.length, found.length - priced.length)
    + (waiting ? ' · ' + t('checking')(waiting) : '');
}

// ---------- Checking links ----------
const HOURS6 = 6 * 60 * 60 * 1000;
const asked = new Map(); // link → when this page last asked the server
// A refused link may have been visited by the phone since, so ask the server again
// after a minute. That doesn't bother the shop: the server knows when it last tried.
const isFresh = url => checks[url] && (Date.now() - (asked.get(url) || 0) < 50_000
  || (checks[url].status !== 'unknown' && Date.now() - checks[url].checked < HOURS6));
const asking = new Map(); // link → running request

function ask(url) {
  if (isFresh(url)) return Promise.resolve(checks[url]);
  if (!asking.has(url)) {
    asking.set(url, store.checkLink(url).then(found => {
      asked.set(url, Date.now());
      if (found) { checks[url] = found; store.setMeta('checks', checks).catch(console.error); }
      return found;
    }).finally(() => asking.delete(url)));
  }
  return asking.get(url);
}

// The first price and the photo are part of the wish itself, so they are kept.
async function complete(id, url, found) {
  const row = store.wishes.get(id);
  if (!row || row.deleted || row.purged || editing?.id === id) return; // while it's being changed: next time
  const wish = structuredClone(wishOf(row)), link = wish.links.find(l => l.url === url);
  if (!link) return;
  let changed = false;
  if (link.start == null && found.price != null) {
    Object.assign(link, { price: found.price, start: found.price, currency: found.currency || 'EUR' });
    changed = true;
  }
  if (wish.auto && found.name) {
    wish.name = found.name;
    delete wish.auto;
    changed = true;
  }
  const image = found.image || link.image;
  if (wish.photo === undefined && image) {
    const photo = await makePhoto(await store.fetchPhoto(image).catch(() => undefined));
    if (photo !== undefined) { wish.photo = photo; changed = true; }
  }
  const now = store.wishes.get(id);
  if (changed && now?.body === row.body && !now.deleted && !now.purged && editing?.id !== id) { await saveWish(id, row.body, wish); app.syncSoon(); }
}

// undefined: no answer, try again another time. null: this product has no usable photo.
async function makePhoto(blob) {
  if (blob === undefined) return undefined;
  if (!blob) return null;
  try { return 'image:' + await store.addImage(await app.shrink(blob, 480)); } catch { return null; }
}

let checkingAll = false;
export async function checkAll(quiet = false) {
  if (checkingAll || !navigator.onLine || document.body.dataset.tab !== 'wishes') return;
  checkingAll = true;
  const jobs = active().filter(w => !w.wish.bought).flatMap(w => w.wish.links.map(l => ({ id: w.id, link: l })))
    .filter(({ id, link }) => !isFresh(link.url) || (link.start == null && checks[link.url].price != null) || (wishOf(store.wishes.get(id)).auto && checks[link.url].name) || (wishOf(store.wishes.get(id)).photo === undefined && (checks[link.url].image || link.image)));
  waiting = quiet ? 0 : jobs.length;
  draw();
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      try {
        const found = await ask(job.link.url);
        if (found) await complete(job.id, job.link.url, found);
      } catch (e) { jobs.length = 0; console.warn(e); } // offline or signed out: no use going on
      waiting = quiet ? 0 : jobs.length;
      draw();
    }
  };
  await Promise.all([work(), work(), work()]);
  waiting = 0;
  checkingAll = false;
  draw();
}

// ---------- Adding and editing ----------
let editing = null; // { id, body, wish }

function linkRow(link = {}) {
  const url = el('input', { type: 'url', className: 'link-url', value: link.url || '', placeholder: 'https://', inputMode: 'url', autocomplete: 'off' });
  const price = el('input', { type: 'text', className: 'link-price', inputMode: 'decimal', autocomplete: 'off', value: link.price != null ? String(linkNow(link).price.toFixed(2)).replace('.', app.lang() === 'nl' ? ',' : '.') : '' });
  url.setAttribute('aria-label', t('linkField'));
  price.setAttribute('aria-label', t('priceField'));
  price.placeholder = t('priceField');
  const remove = el('button', { type: 'button', textContent: '✕', title: t('removeLink') });
  remove.setAttribute('aria-label', t('removeLink'));
  const row = el('div', { className: 'link-row' }, url, price, remove);
  row.link = link;
  price.dataset.shown = price.value;
  remove.onclick = () => { row.remove(); if (!$('wish-links').children.length) $('wish-links').append(linkRow()); };
  url.onchange = () => readPage(row);
  return row;
}

async function readPage(row) {
  const input = row.querySelector('.link-url'), price = row.querySelector('.link-price'), session = editing;
  // Shops' own Share buttons put text around the link.
  const typed = linksInText(input.value)[0]?.url || (input.value.trim() && !/^https?:/i.test(input.value.trim()) ? 'https://' + input.value.trim() : input.value.trim());
  const url = cleanUrl(typed);
  if (!url) return;
  input.value = url;
  const twin = findLink(url, session.id);
  if (twin) {
    if (confirm(t('onList')(twin.wish.name))) { edit(twin.id); return; }
  }
  $('wish-message').textContent = t('reading');
  const found = await ask(url).catch(() => null);
  if (session !== editing || !$('wish-dialog').open) return;
  if (found?.final && input.value === url) input.value = found.final;
  if (!$('wish-name').value.trim()) {
    $('wish-name').value = found?.name || nameFromUrl(found?.final || url);
    if (!found?.name) session.auto = $('wish-name').value;
  }
  if (!price.value && found?.price != null) price.value = price.dataset.shown = String(found.price.toFixed(2)).replace('.', app.lang() === 'nl' ? ',' : '.');
  if (found?.currency) row.link = { ...row.link, currency: found.currency };
  $('wish-message').textContent = found?.price != null ? '' : t('refused');
}

const findLink = (url, except) => {
  const key = linkKey(url);
  return active().find(w => w.id !== except && w.wish.links.some(l => linkKey(l.url) === key));
};

function edit(id, start = {}) {
  const row = id && store.wishes.get(id);
  const wish = row ? structuredClone(wishOf(row)) : { name: start.name || '', must: false, note: '', bought: 0, links: start.url ? [{ url: start.url }] : [] };
  editing = { id: row ? id : crypto.randomUUID(), body: row ? row.body : '', wish, isNew: !row };
  $('wish-title').textContent = t(row ? 'editWish' : 'newWish');
  $('wish-name').value = wish.name;
  $('wish-must').checked = wish.must;
  $('wish-note').value = wish.note;
  $('wish-links').replaceChildren(...(wish.links.length ? wish.links : [{}]).map(linkRow));
  $('wish-delete').hidden = !row;
  $('wish-message').textContent = '';
  drawPhoto();
  openDialog($('wish-dialog'));
  if (start.url || start.name) setUnsaved($('wish-dialog')); // shared from elsewhere
  if (!row) {
    $('wish-links').querySelector('.link-url').focus();
    if (start.url) readPage($('wish-links').firstChild);
  }
}

function drawPhoto() {
  const { photo } = editing.wish, img = $('wish-photo');
  img.hidden = true;
  $('photo-remove').hidden = !photo;
  if (photo) app.imageUrl(photo.slice(6)).then(url => { if (url && editing?.wish.photo === photo) { img.src = url; img.hidden = false; } }, () => {});
}

async function saveDialog() {
  const { id, body, wish, isNew } = editing;
  const links = [];
  for (const row of $('wish-links').children) {
    const typed = row.querySelector('.link-url').value.trim(), priceBox = row.querySelector('.link-price');
    if (!typed) continue;
    const url = cleanUrl(typed) || cleanUrl('https://' + typed);
    if (!url) { $('wish-message').textContent = t('badLink') + typed; return; }
    if (links.some(l => linkKey(l.url) === linkKey(url))) continue;
    const same = row.link.url === url ? row.link : { currency: row.link.currency };
    // An untouched price is left as it was, so it isn't mistaken for one typed by hand.
    const price = priceBox.value === priceBox.dataset.shown && same.url ? same.price ?? null : parsePrice(priceBox.value);
    links.push({ ...same, url, price, start: same.start ?? price, currency: same.currency || 'EUR' });
  }
  const typedName = $('wish-name').value.trim();
  const name = typedName || (links[0] && (nameFromUrl(links[0].url) || shopOf(links[0].url)));
  const auto = !typedName || typedName === editing.auto || (wish.auto && typedName === wish.name) || undefined;
  if (!name) { $('wish-message').textContent = t('needName'); $('wish-name').focus(); return; }
  if (isNew) {
    const twin = links.map(l => findLink(l.url, id)).find(Boolean);
    if (twin && confirm(t('onList')(twin.wish.name))) { edit(twin.id); return; }
    const like = !twin && active().find(w => similar(w.wish.name, name));
    if (like && !confirm(t('looksLike')(like.wish.name))) return;
  }
  try {
    await saveWish(id, body, { ...wish, auto, name: name.slice(0, 200), must: $('wish-must').checked, note: $('wish-note').value.trim(), links });
  } catch (e) { console.error(e); $('wish-message').textContent = t('saveFailed'); return; }
  $('wish-dialog').close();
  if (isNew) tab = 'toGet';
  app.syncSoon();
  draw();
  if (isNew) arrive(cards.get(id)?.item);
  checkAll();
}

// ---------- Import ----------
let candidates = [];

// Links in a copied web page, each with the price and photo that stand next to it.
function linksInPage(html) {
  const page = new DOMParser().parseFromString(html, 'text/html'); // inert: runs and loads nothing
  const anchors = [...page.querySelectorAll('a[href]')].filter(a => webUrl(a.getAttribute('href')));
  const keys = new Map(anchors.filter(a => isProduct(a.getAttribute('href'))).map(a => [a, linkKey(a.getAttribute('href'))]));
  return anchors.map(a => {
    const url = a.getAttribute('href'), found = { url, text: a.textContent.trim() || a.title || a.querySelector('img')?.alt || '' };
    if (!keys.has(a)) return found;
    // The largest block around this link that mentions no other product.
    let box = a;
    while (box.parentElement && box.parentElement !== page.body && [...box.parentElement.querySelectorAll('a[href]')].every(b => !keys.has(b) || keys.get(b) === keys.get(a))) box = box.parentElement;
    // With spaces between the elements, so that a name and a price don't run together.
    const pieces = [], walker = page.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) pieces.push(walker.currentNode.data);
    const text = pieces.join(' ').replace(/\s+/g, ' ').replace(/(\d[,.]) (\d\d)\b/g, '$1$2');
    const price = /(?:€|EUR)\s?(\d[\d.,]*)/.exec(text)?.[1] || /(\d[\d.,]*)\s?(?:€|EUR)/.exec(text)?.[1] || /\b(\d{1,4},\d\d)\b/.exec(text)?.[1];
    const image = [...box.querySelectorAll('img[src]')].map(i => i.getAttribute('src')).find(webUrl);
    return { ...found, price: price ? parsePrice(price) : null, image };
  });
}

function readImport(html, text) {
  const raw = html ? linksInPage(html) : [];
  const links = raw.some(l => isProduct(l.url)) ? raw : [...raw, ...linksInText(text)];
  const extra = new Map(); // key → price and photo
  for (const l of links) {
    const key = linkKey(l.url), old = extra.get(key) || {};
    extra.set(key, { price: old.price ?? l.price ?? null, image: old.image || l.image });
  }
  const mine = active();
  candidates = toImport(links).slice(0, 300).map(c => {
    const known = findLink(c.url), more = extra.get(linkKey(c.url));
    return { ...c, ...more, known, like: !known && mine.find(w => similar(w.wish.name, c.name)) };
  });
  const names = [];
  for (const c of candidates) { // duplicates within the pasted list itself
    if (!c.known && !c.like) { const twin = names.find(n => similar(n, c.name)); if (twin) c.like = { wish: { name: twin } }; }
    names.push(c.name);
  }
  const fresh = candidates.filter(c => !c.known);
  $('import-found').textContent = candidates.length ? t('importFound')(fresh.length, candidates.length - fresh.length) : t('importNone');
  $('import-list').replaceChildren(...candidates.map(c => {
    c.box = el('input', { type: 'checkbox', checked: !c.known && !c.like && c.sure, disabled: !!c.known, onchange: countImport });
    return el('li', {}, el('label', {}, c.box, el('span', {}, c.name, el('small', { textContent:
      [shopOf(c.url), c.price != null && money(c.price), c.known ? t('isKnown') : c.like && t('isSimilar')(c.like.wish.name)].filter(Boolean).join(' · ') }))));
  }));
  countImport();
}

const newPrices = () => candidates.filter(c => c.known && c.price != null && c.known.wish.links.find(l => linkKey(l.url) === linkKey(c.url))?.price !== c.price);
function countImport() {
  const n = candidates.filter(c => c.box.checked).length, updates = newPrices().length;
  $('import-add').hidden = !n && !updates;
  $('import-add').textContent = n ? t('addN')(n) : t('updateN')(updates);
}

async function doImport() {
  $('import-add').disabled = true;
  try {
    const chosen = candidates.filter(c => c.box.checked), updates = newPrices();
    for (const { url, name, auto, price, image } of chosen) {
      await saveWish(crypto.randomUUID(), '', { name, auto, must: false, note: '', bought: 0, links: [{ url, price, start: price, currency: 'EUR', image }] });
    }
    for (const c of updates) {
      const row = store.wishes.get(c.known.id), wish = structuredClone(wishOf(row));
      const link = wish.links.find(l => linkKey(l.url) === linkKey(c.url));
      link.price = c.price;
      link.start ??= c.price;
      await saveWish(row.id, row.body, wish);
    }
    $('transfer-message').textContent = t('added')(chosen.length, updates.length);
    resetImport();
    tab = 'toGet';
    app.syncSoon();
    draw();
    drawExport();
    checkAll();
  } catch (e) { console.error(e); $('transfer-message').textContent = t('saveFailed'); }
  $('import-add').disabled = false;
}

function resetImport() {
  candidates = [];
  $('import-paste').value = '';
  $('import-list').replaceChildren();
  $('import-found').textContent = '';
  $('import-add').hidden = true;
}

// ---------- Export ----------
const wanted = () => active().filter(w => !w.wish.bought);

export const asText = () => wanted().map(({ wish }) => {
  const best = bestOf(wish);
  return [`${wish.must ? '★ ' : ''}${wish.name}${best ? ` (${money(best.price, best.currency)})` : ''}`, wish.note, ...wish.links.map(l => l.url)].filter(Boolean).join('\n');
}).join('\n\n');

export const asCsv = () => toCsv([[t('wishName'), t('must'), t('got'), t('priceField'), '', t('linkField'), t('wishNote')],
  ...active().flatMap(({ wish }) => (wish.links.length ? wish.links.map(linkNow) : [{}]).map(l =>
    [wish.name, wish.must ? '★' : '', wish.bought ? new Date(wish.bought).toLocaleDateString('sv') : '', l.price != null ? l.price.toFixed(2).replace('.', ',') : '', l.currency || '', l.url || '', wish.note]))]);

function drawExport() {
  const shops = new Map();
  for (const { wish } of wanted()) for (const l of wish.links) {
    if (!shops.has(shopOf(l.url))) shops.set(shopOf(l.url), []);
    shops.get(shopOf(l.url)).push([wish.name, l.url]);
  }
  $('export-shops').replaceChildren(...[...shops].sort((a, b) => b[1].length - a[1].length).map(([shop, items]) =>
    el('details', {}, el('summary', { textContent: `${shop} (${items.length})` }), el('ul', {}, ...items.map(([name, url]) => {
      const a = el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: name });
      a.onclick = () => a.classList.add('opened');
      return el('li', {}, a);
    })))));
}

// ---------- Start ----------
/** Text shared from a shop's app: mostly a name with a link in it. */
export function addShared(text) {
  const link = linksInText(text)[0];
  const url = link && cleanUrl(link.url), twin = url && findLink(url);
  if (twin) { edit(twin.id); $('wish-message').textContent = t('isKnown'); return; }
  const words = text.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  edit(null, { url, name: words.length > 3 && words.length < 150 ? words : '' });
}

export function show() {
  draw();
  checkAll();
}

export async function setup(tools) {
  app = tools;
  t = tools.t;
  $('new-wish').onclick = () => edit(null);
  for (const b of document.querySelectorAll('[data-wishes]')) b.onclick = () => { tab = b.dataset.wishes; draw(); $('wish-list').scrollTop = 0; pop($('wish-list'), { opacity: .3 }, 110); };
  $('wish-sort').onchange = e => { sort = e.target.value; localStorage.setItem('wish-sort', sort); draw(); };
  $('add-link').onclick = () => { const row = linkRow(); $('wish-links').append(row); row.querySelector('input').focus(); };
  $('wish-form').onsubmit = e => { e.preventDefault(); saveDialog(); };
  $('wish-cancel').onclick = () => $('wish-dialog').close();
  $('wish-dialog').onclose = () => { if (!$('wish-dialog').open) editing = null; }; // this comes a moment later; it may be open again
  $('wish-delete').onclick = async () => {
    const { id } = editing;
    await store.setFields(id, { deleted: Date.now() });
    $('wish-dialog').close();
    app.syncSoon();
    offerUndo(t('trashed'), () => store.setFields(id, { deleted: 0 }).then(app.syncSoon));
  };
  $('photo-remove').onclick = () => { editing.wish.photo = null; drawPhoto(); setUnsaved($('wish-dialog')); };
  $('photo-add').onclick = () => $('photo-file').click();
  $('photo-file').onchange = async e => {
    const [file] = e.target.files, session = editing;
    e.target.value = '';
    if (file) setUnsaved($('wish-dialog'));
    const photo = file && await makePhoto(file);
    if (session !== editing) return;
    if (photo) { editing.wish.photo = photo; drawPhoto(); setUnsaved($('wish-dialog')); } else if (file) $('wish-message').textContent = t('imageFailed');
  };

  $('open-transfer').onclick = () => { resetImport(); $('transfer-message').textContent = ''; drawExport(); openDialog($('transfer')); };
  $('import-paste').addEventListener('paste', e => {
    const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
    if (!html) return; // the input event below handles plain text
    e.preventDefault();
    $('import-paste').value = text.slice(0, 2000);
    readImport(html, text);
  });
  $('import-paste').oninput = e => readImport('', e.target.value);
  $('import-add').onclick = doImport;
  $('share-wishes').onclick = async () => {
    const text = asText();
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: t('wishes'), text });
      else { await navigator.clipboard.writeText(text); $('transfer-message').textContent = t('copied'); }
    } catch (e) { if (e.name !== 'AbortError') $('transfer-message').textContent = t('failed'); }
  };
  $('csv-wishes').onclick = () => {
    const url = URL.createObjectURL(new Blob([asCsv()], { type: 'text/csv' }));
    el('a', { href: url, download: `wishlist-${new Date().toLocaleDateString('sv')}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  checks = (await store.getMeta('checks')) || {};
}
