// Visits a shop page for the wishlist: is it still there, and what does it cost?
// It says honestly what it is. A shop that refuses is left alone: "unknown".
import { webUrl, isShort, cleanUrl, parsePrice } from '../public/notes/wish.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; personal-wishlist/1.0)',
  'Accept-Language': 'nl,en;q=0.8',
};
const MAX_PAGE = 1_500_000, MAX_PHOTO = 4_000_000;

/** Only ordinary public websites: no IP addresses, odd ports, internal names or this site itself. */
export function isPublic(text) {
  const url = webUrl(text);
  return !!url && !url.port && !/^[\d.]+$|^\[|\.$/.test(url.hostname)
    && !/(^|\.)(localhost|local|internal|lan|home|arpa|test|workers\.dev|wouterbrozius\.nl)$/.test(url.hostname);
}

async function visit(address, accept) {
  for (let hops = 0; hops < 6; hops++) {
    if (!isPublic(address)) throw new Error('Not a public address');
    const res = await fetch(address, { headers: { ...HEADERS, Accept: accept }, redirect: 'manual', signal: AbortSignal.timeout(12000) });
    const next = res.status >= 300 && res.status < 400 && res.headers.get('Location');
    if (!next) return { res, address };
    await res.body?.cancel();
    address = new URL(next, address).href;
  }
  throw new Error('Too many redirects');
}

async function read(res, max, whole) {
  const parts = [];
  let size = 0;
  for await (const part of res.body || []) {
    size += part.length;
    if (size > max) { if (whole) return null; break; } // leaving the loop cancels the rest
    parts.push(part);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', auml: 'ä', szlig: 'ß' };
const text = html => String(html ?? '').replace(/<[^>]*>/g, ' ')
  .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (all, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  }).replace(/\s+/g, ' ').trim();

function attributes(tag) {
  const found = {};
  for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) found[m[1].toLowerCase()] ??= m[2] ?? m[3];
  return found;
}

const list = x => Array.isArray(x) ? x : x == null ? [] : [x];
const isType = (node, type) => list(node?.['@type']).some(t => String(t).endsWith(type));

function structured(html) {
  const products = [];
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 6) return;
    if (Array.isArray(node)) { for (const n of node.slice(0, 50)) walk(n, depth + 1); return; }
    if (isType(node, 'Product') || isType(node, 'ProductGroup') || (node.offers && node.name)) products.push(node);
    else for (const key of ['@graph', 'mainEntity', 'itemListElement']) walk(node[key], depth + 1);
  };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1]), 0); } catch {} // broken data on the shop's side
  }
  return products[0];
}

/** What a product page says about itself. Anything it doesn't say is null. */
export function readProduct(html, address) {
  const meta = {}, item = {};
  for (const [tag] of html.matchAll(/<meta\b[^>]{1,3000}>/gi)) {
    const a = attributes(tag);
    if (a.property || a.name) meta[(a.property || a.name).toLowerCase()] ??= a.content;
    if (a.itemprop) item[a.itemprop.toLowerCase()] ??= a.content;
  }
  const product = structured(html);
  const offers = [...list(product?.offers), ...list(product?.hasVariant).flatMap(v => list(v?.offers))]
    .flatMap(o => [o, ...list(o?.offers)]).filter(o => o && typeof o === 'object');
  const priceOf = o => o.price ?? o.lowPrice ?? list(o.priceSpecification)[0]?.price;
  const number = v => typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v).trim()) ? Number(v) : parsePrice(v);
  const offered = offers.map(o => [number(priceOf(o) ?? ''), o.priceCurrency || list(o.priceSpecification)[0]?.priceCurrency]).filter(([p]) => p > 0).sort((a, b) => a[0] - b[0])[0];

  let name = text(product?.name || meta['og:title'] || item.name);
  let price = number(meta['product:price:amount'] ?? meta['og:price:amount'] ?? '') || offered?.[0] || number(item.price ?? '') || null;
  let currency = meta['product:price:currency'] || meta['og:price:currency'] || offered?.[1] || item.pricecurrency || null;
  let image = list(product?.image)[0];
  image = (typeof image === 'object' ? image?.url || image?.contentUrl : image) || meta['og:image:secure_url'] || meta['og:image'];
  let soldOut = offers.length > 0 && offers.filter(o => o.availability).length > 0
    && offers.filter(o => o.availability).every(o => /OutOfStock|SoldOut|Discontinued/i.test(o.availability));

  let blocked = false;
  if (/(^|\.)amazon\./.test(new URL(address).hostname)) {
    name = text(/id="productTitle"[^>]*>([^<]*)/.exec(html)?.[1]);
    blocked = !name; // a robot check instead of the product
    const box = html.indexOf('id="corePrice'), shown = /class="a-offscreen">\s*([^<]*\d[^<]*)</.exec(html.slice(Math.max(box, 0), Math.max(box, 0) + 20000))?.[1];
    if (box >= 0 && shown) {
      price = parsePrice(text(shown));
      currency = /€|&euro;/.test(shown) ? 'EUR' : /£/.test(shown) ? 'GBP' : /\$/.test(shown) ? 'USD' : null;
    }
    image = /"(https:[^"&]+)/.exec(text(/id="landingImage"[^>]*?data-a-dynamic-image="([^"]*)"/.exec(html)?.[1]))?.[1];
  }
  name = name.replace(/^[\s:;,–-]+|\s+-\s+SKU:.*$/g, '');
  if (!name) name = text(/<title[^>]*>([^<]*)/i.exec(html)?.[1]);
  // "Name | shop", and names with half the description behind them.
  name = name.replace(/\s+\|\s+[^|]{1,25}$/, '');
  if (name.length > 90) name = name.replace(/^(.{20,90}?)\s+[-–|]\s.*$/, '$1');
  try { image = image ? new URL(text(image), address).href : null; } catch { image = null; }
  return {
    blocked, soldOut,
    name: name.slice(0, 200) || null,
    price: price > 0 && price < 1e7 ? Math.round(price * 100) / 100 : null,
    currency: /^[A-Z]{3}$/.test(currency || '') ? currency : price ? 'EUR' : null,
    image,
  };
}

const NOTHING = { final: null, name: null, price: null, currency: null, image: null };

// Many shops send you to the home page when a product no longer exists.
const isHome = address => /^\/([a-z]{2}(-[a-z]{2})?\/?){0,2}$/i.test(new URL(address).pathname);

/** What an answer from a shop means. `html` is only asked for when it matters. */
async function judge(url, { status, type, address }, html) {
  if (status === 404 || status === 410) return { ...NOTHING, status: 'gone' };
  if (status !== 200) return { ...NOTHING, status: 'unknown' };
  if (!/html/.test(type)) return { ...NOTHING, status: 'ok' };
  if (isHome(address) && !isHome(url)) return { ...NOTHING, status: 'gone' };
  let decoder;
  try { decoder = new TextDecoder(/charset=["']?([\w-]+)/i.exec(type)?.[1] || 'utf-8'); } catch { decoder = new TextDecoder(); }
  const { blocked, soldOut, ...found } = readProduct(decoder.decode(await html()), address);
  if (blocked) return { ...NOTHING, status: 'unknown' };
  return { ...found, status: soldOut ? 'soldout' : 'ok', final: isShort(url) ? cleanUrl(address) : null };
}

export async function checkLink(url) {
  try {
    const { res, address } = await visit(url, 'text/html,application/xhtml+xml');
    let used = false;
    const found = await judge(url, { status: res.status, type: res.headers.get('Content-Type') || '', address }, () => { used = true; return read(res, MAX_PAGE); });
    if (!used) await res.body?.cancel();
    return found;
  } catch (e) {
    console.warn(JSON.stringify({ message: 'link check failed', error: String(e) }));
    return { ...NOTHING, status: 'unknown' };
  }
}

/**
 * A page the phone fetched: gzip of four lines (the link, the status or 0, the
 * content type, the address it ended at) and then the page. Null if it's malformed.
 */
export async function readVisit(request) {
  const data = await read(new Response(request.body.pipeThrough(new DecompressionStream('gzip'))), MAX_PAGE + 10_000);
  const lines = [];
  let at = 0;
  while (lines.length < 4) {
    const end = data.indexOf(10, at);
    if (end < 0 || end - at > 4000) return null;
    lines.push(new TextDecoder().decode(data.subarray(at, end)));
    at = end + 1;
  }
  const [url, status, type, address] = lines;
  return { url, found: () => isPublic(address) ? judge(url, { status: Number(status), type, address }, () => data.subarray(at)) : { ...NOTHING, status: 'unknown' } };
}

/** A product photo, for the app to shrink and keep. Null if it isn't usable, an error if it might work later. */
export async function fetchPhoto(url) {
  const { res } = await visit(url, 'image/avif,image/webp,image/*');
  const type = (res.headers.get('Content-Type') || '').split(';')[0].trim();
  if (res.status !== 200) { await res.body?.cancel(); throw new Error(`Photo: ${res.status}`); }
  if (!/^image\/(avif|webp|jpeg|png|gif)$/.test(type)) { await res.body?.cancel(); return null; }
  const data = await read(res, MAX_PHOTO, true);
  return data && { type, data };
}
