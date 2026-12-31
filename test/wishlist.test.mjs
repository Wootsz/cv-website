// Tests the wishlist: reading links, prices and shop pages. No network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUrl, linkKey, nameFromUrl, parsePrice, similar, linksInText, toImport, toCsv, readWish } from '../public/notes/wish.js';
import { readProduct, checkLink, isPublic } from '../worker/product.js';

test('the same product has the same key', () => {
  assert.equal(cleanUrl('https://www.amazon.nl/Moscow-Puzzles/dp/0486270785/ref=sr_1_1?keywords=x&tag=y'), 'https://www.amazon.nl/dp/0486270785');
  assert.equal(linkKey('https://www.amazon.nl/gp/product/0486270785?th=1'), linkKey('https://amazon.nl/dp/0486270785'));
  assert.equal(linkKey('https://www.bol.com/nl/nl/p/een-boek/9300000012345678/?bltgh=abc'), linkKey('https://www.bol.com/be/nl/p/ander/9300000012345678/'));
  assert.equal(linkKey('https://shop.example.com/a?utm_source=x&id=2#top'), linkKey('https://shop.example.com/a/?id=2'));
  assert.notEqual(linkKey('https://shop.example.com/a?id=1'), linkKey('https://shop.example.com/a?id=2'));
  assert.equal(linkKey('javascript:alert(1)'), null);
  assert.equal(nameFromUrl('https://www.bol.com/nl/nl/p/metronoom-met-licht/9300000012345678/'), 'Metronoom met licht');
});

test('prices in every notation', () => {
  for (const [text, price] of [['€ 25,22', 25.22], ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1.234', 1234], ['26.5', 26.5], ['€12,-', 12], ['1.234.567', 1234567], ['gratis', null], ['', null]]) assert.equal(parsePrice(text), price, text);
});

test('similar names', () => {
  assert.ok(similar('Bach: Das Wohltemperierte Klavier I', 'Das wohltemperierte Klavier I - Bach (Henle)'));
  assert.ok(!similar('Chopin Nocturnes', 'Chopin Etudes'));
});

test('import from pasted text', () => {
  const found = toImport(linksInText(`Metronoom: https://www.bol.com/nl/nl/p/metronoom/9300000012345678/?x=1
https://www.bol.com/nl/nl/p/metronoom/9300000012345678/
https://www.bol.com/nl/nl/account/
Chopin
https://www.amazon.nl/dp/0486270785`));
  assert.deepEqual(found.map(f => f.name), ['Metronoom', 'Chopin']);
});

test('spreadsheets get no formulas, and odd data does not break a wish', () => {
  assert.match(toCsv([['=HYPERLINK("x")', 5]]), /"'=HYPERLINK\(""x""\)";"5"/);
  assert.equal(readWish('no json').name, 'no json');
  assert.deepEqual(readWish('{"name":"a","links":[{"url":"javascript:x"},null,{"url":"https://a.nl/b"}]}').links.map(l => l.url), ['https://a.nl/b']);
});

test('reading product pages', () => {
  const json = o => `<title>x</title><script type="application/ld+json">${JSON.stringify(o)}</script>`;
  const p = readProduct(json({ '@graph': [{ '@type': 'Product', name: 'Caf&eacute; &amp; Bar', image: ['/a.jpg'], offers: { price: '32.10', priceCurrency: 'EUR', availability: 'https://schema.org/OutOfStock' } }] }), 'https://a.nl/p');
  assert.deepEqual(p, { blocked: false, soldOut: true, name: 'Café & Bar', price: 32.1, currency: 'EUR', image: 'https://a.nl/a.jpg' });
  const m = readProduct(`<meta property="og:title" content="M&#246;cht'"><meta property="product:price:amount" content="12.00"><meta content="EUR" property="product:price:currency">`, 'https://a.nl/p');
  assert.equal(m.name, "Möcht'");
  assert.equal(m.price, 12);
  const named = name => readProduct(`<meta property="og:title" content="${name}">`, 'https://a.nl/p').name;
  assert.equal(named('Metronoom | bol'), 'Metronoom');
  assert.equal(named('First 50 Popular Songs - Simply arranged, must-know collection of rock and pop hits, and very much more'), 'First 50 Popular Songs');
  assert.ok(readProduct('<title>Amazon.nl</title>', 'https://www.amazon.nl/dp/0486270785').blocked);
});

test('link checks: gone, refused, and never inside a private network', async t => {
  const answers = {
    'https://a.nl/gone': new Response('', { status: 404 }), 'https://a.nl/no': new Response('', { status: 403 }),
    'https://a.nl/old/product': Response.redirect('https://a.nl/', 302), 'https://a.nl/': new Response('home', { headers: { 'Content-Type': 'text/html' } }),
    'https://a.nl/sneaky': Response.redirect('http://169.254.169.254/', 302),
  };
  const asked = [];
  t.mock.method(globalThis, 'fetch', async url => { asked.push(url); return answers[url]; });
  const status = async url => (await checkLink(url)).status;
  assert.equal(await status('https://a.nl/gone'), 'gone');
  assert.equal(await status('https://a.nl/no'), 'unknown');
  assert.equal(await status('https://a.nl/old/product'), 'gone');
  assert.equal(await status('https://a.nl/sneaky'), 'unknown');
  assert.ok(!asked.some(u => u.includes('169.254')));
  for (const bad of ['http://localhost/', 'http://10.0.0.1/', 'http://[::1]/', 'https://a.nl:8080/', 'file:///etc/passwd', 'https://www.wouterbrozius.nl/notes/', 'http://2130706433/']) assert.ok(!isPublic(bad), bad);
});
