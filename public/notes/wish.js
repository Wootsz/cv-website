// What a wish is, and everything about shop links that needs no screen or network.
// Used by the app and by the Worker.
import { fold } from './text.js';

// A wish: { name, must, note, photo: 'image:<id>' | null, bought: time | 0,
//           links: [{ url, price, start, currency }] }
// price is the last one typed or found, start the first one. auto: the name was
// made from the address, so the real one may replace it.
export function readWish(body) {
  let w;
  try { w = JSON.parse(body); } catch { w = null; }
  if (!w || typeof w !== 'object') w = { name: String(body).slice(0, 200) };
  return {
    ...w,
    name: String(w.name || ''), note: String(w.note || ''), must: !!w.must, bought: Number(w.bought) || 0,
    links: (Array.isArray(w.links) ? w.links : []).filter(l => l && webUrl(l.url)),
  };
}

export function webUrl(text) {
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !url.username && !url.password ? url : null;
  } catch { return null; }
}

const amazon = url => /(^|\.)amazon\.[a-z.]+$/.test(url.hostname)
  && /\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})(?=[/?]|$)/i.exec(url.pathname)?.[1].toUpperCase();
const bol = url => /(^|\.)bol\.com$/.test(url.hostname) && /\/(?:p|product)\/.*?(\d{10,})/.exec(url.pathname)?.[1];
const TRACKING = /^(utm_.*|gclid|fbclid|msclkid|dclid|mc_[ce]id|ref|ref_|referrer|bltgh?|promo|cid|awc|srsltid|_gl|igshid)$/i;

/** The address without tracking, so that the same product looks the same. */
export function cleanUrl(text) {
  const url = webUrl(text);
  if (!url) return null;
  const asin = amazon(url);
  if (asin) return `https://${url.hostname}/dp/${asin}`;
  if (bol(url)) url.search = '';
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  url.hash = '';
  return url.href.replace(/\?$/, '');
}

/** Two links with the same key are the same product at the same shop. */
export function linkKey(text) {
  const url = webUrl(cleanUrl(text));
  if (!url) return null;
  if (bol(url)) return 'bol.com/' + bol(url);
  const host = url.hostname.replace(/^(www|m)\./, '');
  url.searchParams.sort();
  return host + (amazon(url) ? '/' + amazon(url) : url.pathname.replace(/\/+$/, '') + url.search);
}

export const shopOf = text => (webUrl(text)?.hostname || '').replace(/^(www|m|shop)\./, '');
export const isShort = text => /^(amzn\.(to|eu|com|asia)|a\.co)$/.test(webUrl(text)?.hostname || '');

/** A readable name from the address itself, for shops that refuse automated visits. */
export function nameFromUrl(text) {
  const url = webUrl(text);
  if (!url) return '';
  const parts = url.pathname.split('/').map(p => { try { return decodeURIComponent(p); } catch { return p; } })
    .map(p => p.replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_+]+/g, ' ').trim())
    .filter(p => /\p{L}{3}/u.test(p) && p.includes(' '));
  const best = parts.sort((a, b) => b.length - a.length)[0] || '';
  const name = best.replace(/ (nr )?\d{5,}$/, '');
  return name && name[0].toUpperCase() + name.slice(1);
}

/** Does this look like the page of one product, rather than a menu or category? */
export function isProduct(text) {
  const url = webUrl(text);
  if (!url) return false;
  if (/(^|\.)amazon\./.test(url.hostname)) return !!amazon(url);
  if (/(^|\.)bol\.com$/.test(url.hostname)) return !!bol(url);
  return isShort(text) || /\/(product|products|p|item|artikel|sheetmusic)\/[^/]+/i.test(url.pathname) || /\d{4,}/.test(url.pathname);
}

/** "€ 1.234,56", "1,234.56", "12" → a number, or null. */
export function parsePrice(text) {
  let s = String(text ?? '').replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
  if (!/\d/.test(s)) return null;
  const at = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  const both = s.includes('.') && s.includes(',');
  // One separator followed by three digits is for thousands: 1.234
  const decimal = at >= 0 && (both || s.length - at - 1 !== 3) && s.indexOf(s[at]) === at;
  s = decimal ? s.slice(0, at).replace(/[.,]/g, '') + '.' + s.slice(at + 1) : s.replace(/[.,]/g, '');
  const n = Math.round(Number(s) * 100) / 100;
  return Number.isFinite(n) && n < 1e7 ? n : null;
}

const wordsOf = name => new Set(fold(name).match(/[\p{L}\p{N}]+/gu) || []);
/** Names that share most of their words: probably the same thing at another shop. */
export function similar(a, b) {
  const x = wordsOf(a), y = wordsOf(b);
  if (!x.size || !y.size) return false;
  const shared = [...x].filter(w => y.has(w)).length;
  return shared / (x.size + y.size - shared) >= 0.6 || (Math.min(x.size, y.size) >= 3 && shared === Math.min(x.size, y.size));
}

/** Web addresses in plain text, each with the text before it on the same line as its name. */
export function linksInText(text) {
  const found = [];
  let above = '';
  for (const line of text.split('\n')) {
    let from = 0;
    for (const m of line.matchAll(/https?:\/\/[^\s<>"]+/g)) {
      const url = m[0].replace(/[.,;:!?)\]]+$/, '');
      const before = line.slice(from, m.index).replace(/^[\s\-*•\d.)|;,"]+|[\s\-–:|;,"(\[]+$/g, '');
      found.push({ url, text: before || (from ? '' : above) });
      from = m.index + m[0].length;
    }
    above = from ? '' : line.trim();
  }
  return found;
}

/** One entry per product from raw links: [{ url, name, sure }] */
export function toImport(links) {
  const byKey = new Map();
  for (const { url, text } of links) {
    const key = linkKey(url);
    if (!key || !(webUrl(url).pathname.length > 1)) continue;
    // Known shops: only their product pages, not the menus around them.
    const sure = isProduct(url);
    if (!sure && /(^|\.)(amazon\.[a-z.]+|bol\.com)$/.test(webUrl(url).hostname)) continue;
    const name = text.replace(/\s+/g, ' ').trim().slice(0, 200);
    const old = byKey.get(key);
    if (!old) byKey.set(key, { url: cleanUrl(url), name, sure });
    // A product often has several links: photo, title, "add to cart". The title is mostly the longest.
    else if (name.length > old.name.length) old.name = name;
  }
  return [...byKey.values()].map(l => /\p{L}{2}/u.test(l.name) ? l : { ...l, name: nameFromUrl(l.url) || shopOf(l.url), auto: true });
}

/** For Excel: semicolons, and no text that would run as a formula. */
export function toCsv(rows) {
  const cell = v => {
    const s = String(v ?? '');
    return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  };
  return '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
