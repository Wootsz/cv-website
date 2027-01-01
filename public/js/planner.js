// Percussion setup planner (/setup/). A setup is
//   { id, name, w, h, flip, names, v: 2, players: {1: 'name'}, items: [{ id, k, x, y, r, l, p, w, h, in, z }] }
// in centimetres, with 0,0 at the back left of the stage and the audience at
// the bottom. `in` is the id of the section ('block') an item belongs to: it
// moves and turns along with that section. `z` is its layer, 0 if absent. Setups live in localStorage; a shared link holds one after #s=.
(function () {
  const { KINDS, CATEGORIES, SETS, TEMPLATES } = window.PERC;
  const $ = id => document.getElementById(id);
  const svg = $('stage'), scroller = $('scroller'), NS = 'http://www.w3.org/2000/svg';
  const COLOURS = ['#b3372b', '#1f6aa5', '#3a7d34', '#8a4fa3', '#b8620e', '#0f7d80', '#a83a6e', '#5b5fc7', '#6b6a1e', '#555b66', '#7c4a2d', '#22577a'];
  const KEY = 'setups', MAX = 300;

  const TEXT = {
    en: {
      hint: 'Click an instrument to select it, or drag one onto the stage.', label: 'Name', player: 'Player', none: 'None', angle: 'Angle', w: 'Width', h: 'Depth',
      left: 'Turn left', right: 'Turn right', dup: 'Duplicate', del: 'Remove', many: n => n + ' selected', audience: 'Audience', untitled: 'Untitled',
      nobody: 'Select an instrument and choose a player number. The list per player appears here.', unassigned: 'No player yet', empty: 'Nothing on the stage yet.',
      copied: 'Link copied. Anyone who opens it gets their own copy.', copyThis: 'Copy this link:', opened: 'The shared setup was added to your setups.', badLink: "This link doesn't contain a setup that can be read.",
      sure: n => 'Delete “' + n + '”? This can\'t be undone.', full: 'The stage is full: ' + MAX + ' is the maximum.', nosave: "Your browser doesn't allow saving, so changes are lost when you leave. Use “Copy link” to keep them.",
      noimage: "The image couldn't be made. Try printing instead.", nothing: 'No instrument found.', copyOf: n => n + ' (copy)',
      section: 'Put in a section', delAll: 'Remove with contents', front: 'Bring to front', back: 'Send to back', resize: 'Drag to change the size of the stage',
      inch: 'Size', build: 'Edit toms…', buildNew: 'Tom setup', buildOld: 'Edit tom setup', place: 'Add to stage', apply: 'Save changes', toms: n => n + (n === 1 ? ' tom' : ' toms'), nth: n => 'Size of tom ' + n, takeOut: 'Remove'
    },
    nl: {
      hint: 'Klik op een instrument om het te selecteren, of sleep er een naar het podium.', label: 'Naam', player: 'Speler', none: 'Geen', angle: 'Hoek', w: 'Breedte', h: 'Diepte',
      left: 'Linksom draaien', right: 'Rechtsom draaien', dup: 'Dupliceren', del: 'Weghalen', many: n => n + ' geselecteerd', audience: 'Publiek', untitled: 'Naamloos',
      nobody: 'Selecteer een instrument en kies een spelernummer. Hier komt dan de lijst per speler.', unassigned: 'Nog geen speler', empty: 'Er staat nog niets op het podium.',
      copied: 'Link gekopieerd. Wie hem opent krijgt een eigen kopie.', copyThis: 'Kopieer deze link:', opened: 'De gedeelde opstelling is toegevoegd aan je opstellingen.', badLink: 'In deze link staat geen leesbare opstelling.',
      sure: n => '“' + n + '” verwijderen? Dit kan niet ongedaan worden gemaakt.', full: 'Het podium is vol: ' + MAX + ' is het maximum.', nosave: 'Je browser staat opslaan niet toe, dus wijzigingen zijn weg als je de pagina verlaat. Gebruik “Link kopiëren” om ze te bewaren.',
      noimage: 'De afbeelding kon niet worden gemaakt. Probeer te printen.', nothing: 'Geen instrument gevonden.', copyOf: n => n + ' (kopie)',
      section: 'In een sectie zetten', delAll: 'Weghalen met inhoud', front: 'Naar voorgrond', back: 'Naar achtergrond', resize: 'Sleep om het podium groter of kleiner te maken',
      inch: 'Maat', build: 'Toms aanpassen…', buildNew: 'Tomopstelling', buildOld: 'Tomopstelling aanpassen', place: 'Op het podium zetten', apply: 'Wijzigingen opslaan', toms: n => n + (n === 1 ? ' tom' : ' toms'), nth: n => 'Maat van tom ' + n, takeOut: 'Weghalen'
    }
  };
  const lang = () => document.documentElement.getAttribute('data-lang') === 'nl' ? 1 : 0;
  const T = () => TEXT[lang() ? 'nl' : 'en'];
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const uid = () => Math.random().toString(36).slice(2, 10);
  const norm = r => ((Math.round(r) % 360) + 540) % 360 - 180;
  const nameOf = i => i.l || KINDS[i.k].n[lang()];
  const rad = Math.PI / 180;

  // ---------- Data ----------
  // Everything from storage or a link passes through here, so nothing odd gets in.
  const num = (v, d, a, b) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  function clean(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.items)) return null;
    const s = { v: 2, id: str(o.id, 20) || uid(), name: str(o.name, 80), w: num(o.w, 1000, 200, 4000), h: num(o.h, 600, 200, 4000), flip: !!o.flip, names: o.names !== false, players: {}, items: [] };
    for (let p = 1; p <= COLOURS.length; p++) { const n = str(o.players && o.players[p], 40); if (n) s.players[p] = n; }
    const ids = new Map(), homes = [];
    for (const i of o.items.slice(0, MAX)) {
      if (!i || !Object.hasOwn(KINDS, i.k)) continue;
      const k = KINDS[i.k], it = { id: uid(), k: i.k, x: num(i.x, s.w / 2, 0, s.w), y: num(i.y, s.h / 2, 0, s.h), r: norm(num(i.r, 0, -3600, 3600)) };
      if (str(i.l, 60)) it.l = str(i.l, 60);
      if (Number.isInteger(i.p) && i.p >= 1 && i.p <= COLOURS.length) it.p = i.p;
      if (Number.isInteger(i.z) && i.z) it.z = clamp(i.z, -9999, 9999);
      if (k.size) { it.w = num(i.w, k.w, 20, 2000); it.h = num(i.h, k.h, 20, 2000); }
      s.items.push(it);
      if (i.id !== undefined) ids.set(i.id, it);
      homes.push(i.in);
    }
    // Setups from before sections could hold things: go by what lies inside them.
    s.items.forEach((it, n) => {
      if (it.k === 'block') return;
      const b = o.v === 2 ? ids.get(homes[n]) : sectionAt(s.items, it);
      if (b && b.k === 'block') it.in = b.id;
    });
    return s;
  }
  function fromTemplate(key) {
    const t = TEMPLATES[key], L = lang();
    return clean({ name: key === 'empty' ? '' : t.n[L], w: t.w, h: t.h, items: t.i.map(([k, x, y, r, o = {}]) => ({ k, x, y, r, ...o, l: o.l && o.l[L] })) });
  }

  let list = [], cur, sel = new Set(), several = false, zoom = 1, past = [], future = [], last = '', canSave = true;

  const content = () => JSON.stringify({ ...cur, id: 0 });
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    list = d && Array.isArray(d.list) ? d.list.map(clean).filter(Boolean) : [];
    if (!list.length) list = [fromTemplate('group')];
    open(list.find(s => s.id === (d && d.current)) || list[0]);
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ current: cur.id, list })); } catch (e) { if (canSave) { canSave = false; say(T().nosave); } }
  }
  function open(s) { cur = s; sel.clear(); past = []; future = []; last = content(); }
  // Call after every finished change: saves it and makes it undoable.
  function commit() {
    const now = content();
    if (now !== last) { past.push(last); if (past.length > 200) past.shift(); future = []; last = now; save(); }
    render();
  }
  function restore(json) {
    const s = JSON.parse(json);
    Object.assign(cur, s, { id: cur.id });
    sel = new Set([...sel].filter(id => cur.items.some(i => i.id === id)));
    last = json;
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(last);
    restore(from.pop());
    save(); render();
  }
  const chosen = () => cur.items.filter(i => sel.has(i.id));
  const size = i => [i.w || KINDS[i.k].w, i.h || KINDS[i.k].h];
  function half(i) { // half the width and height of the turned item
    const [w, h] = size(i), c = Math.abs(Math.cos(i.r * rad)), s = Math.abs(Math.sin(i.r * rad));
    return [(w * c + h * s) / 2, (w * s + h * c) / 2];
  }

  // ---------- Sections ----------
  const isSection = i => i.k === 'block';
  // The point x, y as seen from the middle of an item, along its own axes.
  const local = (i, x, y) => { const c = Math.cos(i.r * rad), n = Math.sin(i.r * rad); return [(x - i.x) * c + (y - i.y) * n, (y - i.y) * c - (x - i.x) * n]; };
  function contains(b, i) { const [w, h] = size(b), [x, y] = local(b, i.x, i.y); return Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2; }
  // The smallest section that an item lies in.
  const sectionAt = (items, i) => items.filter(b => isSection(b) && contains(b, i)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  function rehome(i) { const b = sectionAt(cur.items, i); if (b) i.in = b.id; else delete i.in; }
  // These items plus everything in the sections among them.
  function family(its) { const ids = new Set(its.map(i => i.id)); return cur.items.filter(i => ids.has(i.id) || ids.has(i.in)); }
  // After moving: things that moved by themselves join the section they now lie in, or leave theirs.
  function settle(its) { const ids = new Set(its.map(i => i.id)); its.forEach(i => { if (!isSection(i) && !ids.has(i.in)) rehome(i); }); }
  // After adding or resizing a section: take in what lies in it, let go of what doesn't.
  function absorb(b) {
    cur.items.forEach(i => {
      if (isSection(i)) return;
      if (i.in === b.id ? !contains(b, i) : !i.in && contains(b, i)) rehome(i);
    });
  }

  // ---------- Toms ----------
  // Every size is a kind of its own, so changing the size changes the kind.
  const TOMS = Object.keys(KINDS).filter(k => KINDS[k].c === 'toms' && KINDS[k].inch), isTom = i => TOMS.includes(i.k);
  // The tom setup that the chosen things form: two or more toms, or all toms of a section.
  function tomGroup() {
    const its = family(chosen()), toms = its.filter(i => !isSection(i)), blocks = its.filter(isSection);
    if (!toms.length || !toms.every(isTom) || blocks.length > 1) return null;
    const home = toms.every(i => i.in === toms[0].in) && cur.items.find(b => b.id === toms[0].in), all = home ? cur.items.filter(i => i.in === home.id) : [];
    if (home && all.every(isTom)) return { block: home, toms: all };
    return toms.length > 1 && !blocks.length ? { toms } : null;
  }
  function setInch(k) { chosen().filter(isTom).forEach(i => { i.k = k; }); commit(); }

  // ---------- Drawing the stage ----------
  const PADX = 15, PADY = 45;
  const world = document.createElementNS(NS, 'g');
  world.innerHTML = '<g class="floor"></g><g class="items"></g><g class="names" pointer-events="none"></g><g class="overlay"></g>';
  svg.append(world);
  const [floor, itemsG, namesG, overlay] = world.children;
  const nodes = new Map();
  let unit = 1; // centimetres per screen pixel
  let floorKey = '';

  let frozen = null; // { unit, left } while the stage is being resized, so that it doesn't rescale under the pointer

  function fit() {
    const vw = cur.w + PADX * 2, vh = cur.h + PADY * 2;
    const wide = scroller.clientWidth || 800;
    const fits = Math.min(wide, innerHeight * .8 * vw / vh);
    const base = Math.max(Math.min(fits, wide), vw * (wide < 600 ? .6 : .45)); // never too small to grab
    const px = Math.round(frozen ? vw / frozen.unit : base * zoom);
    svg.setAttribute('viewBox', `${-PADX} ${-PADY} ${vw} ${vh}`);
    svg.style.width = px + 'px';
    svg.style.height = Math.round(px * vh / vw) + 'px';
    svg.style.margin = frozen ? `0 0 0 ${frozen.left}px` : '0 auto';
    unit = vw / px;
  }
  const upright = () => cur.flip ? ' rotate(180)' : '';
  function label(x, y, dy, size, text, extra = '', ink = 'var(--text)', halo = 'var(--halo)') {
    return `<text transform="translate(${x.toFixed(1)} ${y.toFixed(1)})${upright()}" y="${dy.toFixed(1)}" font-size="${size.toFixed(1)}" text-anchor="middle" style="fill:${ink};stroke:${halo};stroke-width:${(size * .28).toFixed(1)};paint-order:stroke;stroke-linejoin:round" ${extra}>${esc(text)}</text>`;
  }
  function drawFloor() {
    const key = [cur.w, cur.h, cur.flip, lang()].join();
    if (key === floorKey) return;
    floorKey = key;
    const { w, h } = cur;
    let s = `<rect width="${w}" height="${h}" style="fill:var(--floor);stroke:var(--line2)" stroke-width="2"/>`;
    for (let x = 100; x < w; x += 100) s += `<path d="M${x} 0V${h}" style="stroke:var(--line)" stroke-width="1.2"/>`;
    for (let y = 100; y < h; y += 100) s += `<path d="M0 ${y}H${w}" style="stroke:var(--line)" stroke-width="1.2"/>`;
    s += label(w / 2, h + 24, 7, 20, T().audience, 'opacity=".75"') + label(w / 2, -22, 6, 15, `${metres(w)} × ${metres(h)} m`, 'opacity=".6"');
    floor.innerHTML = s;
    world.setAttribute('transform', cur.flip ? `rotate(180 ${w / 2} ${h / 2})` : '');
  }
  function drawItems() {
    const seen = new Set();
    // By layer. Within a layer: risers and sections first, then big to small, so that small things always lie on top and can be grabbed.
    const flat = i => +(i.k === 'riser' || isSection(i));
    const sorted = [...cur.items].sort((a, b) => { const [w, h] = size(a), [v, g] = size(b); return (a.z || 0) - (b.z || 0) || flat(b) - flat(a) || v * g - w * h; });
    sorted.forEach((i, n) => {
      seen.add(i.id);
      let g = nodes.get(i.id);
      const [w, h] = size(i), key = i.k + w + ',' + h;
      if (!g) {
        g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'item'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
        g.dataset.id = i.id;
        nodes.set(i.id, g);
      }
      if (g.dataset.key !== key) {
        g.dataset.key = key;
        g.innerHTML = KINDS[i.k].d(w, h) + `<rect class="hit" fill="transparent" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}"/>`;
      }
      g.setAttribute('transform', `translate(${i.x} ${i.y}) rotate(${i.r})`);
      g.setAttribute('aria-label', nameOf(i) + (i.p ? ', ' + playerName(i.p) : ''));
      g.setAttribute('aria-pressed', sel.has(i.id));
      if (itemsG.children[n] !== g) itemsG.insertBefore(g, itemsG.children[n] || null);
    });
    for (const [id, g] of nodes) if (!seen.has(id)) { g.remove(); nodes.delete(id); }
  }
  // Where the player's number goes: the top right corner as you see it. Round
  // things have no corner, so there it sits closer to the middle.
  function corner(i, up) {
    const [w, h] = size(i), q = Math.max(w, h) / Math.min(w, h) < 1.2 ? .36 : .48, c = Math.cos(i.r * rad), n = Math.sin(i.r * rad);
    return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * w * q * c - b * h * q * n, a * w * q * n + b * h * q * c])
      .reduce((m, p) => (p[0] - p[1] * 1.2) * up > (m[0] - m[1] * 1.2) * up ? p : m);
  }
  const fontSize = () => clamp(10.5 * unit, 9, 22);
  function drawNames() {
    const F = fontSize(), up = cur.flip ? -1 : 1;
    const full = new Set(cur.items.map(i => i.in));
    let s = '';
    for (const i of cur.items) {
      const k = KINDS[i.k], [hx, hy] = half(i);
      if (cur.names) {
        // Inside: shrink long names to the width they have there.
        const text = k.tag && !i.l ? k.tag : nameOf(i);
        if (full.has(i.id)) s += label(i.x, i.y - hy * up, -F * .35, F * 1.1, text); // above it, clear of what's in it
        else if (k.inside) s += label(i.x, i.y, F * .35, Math.max(F * .6, Math.min(F * 1.15, 1.9 * Math.max(hx, 30) / (text.length * .55))), text, ...(k.tag ? ['', '#2a2723', '#f1ece0'] : []));
        else s += label(i.x, i.y + hy * up, F * 1.02, F, text);
      }
      if (i.p) {
        const r = F * .72, [dx, dy] = corner(i, up), x = i.x + dx, y = i.y + dy;
        s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${COLOURS[i.p - 1]}" stroke="#fff" stroke-width="${(r * .14).toFixed(1)}"/>` +
          `<text transform="translate(${x.toFixed(1)} ${y.toFixed(1)})${upright()}" y="${(F * .33).toFixed(1)}" font-size="${(F * .92).toFixed(1)}" font-weight="700" text-anchor="middle" fill="#fff">${i.p}</text>`;
      }
    }
    namesG.innerHTML = s;
  }
  function drawOverlay(box) {
    const u = unit, its = chosen(), stroke = `fill="none" style="stroke:var(--accent)" stroke-width="${1.6 * u}"`;
    let s = edges(), hx, hy, cx, cy, r = 0;
    if (drag && drag.moved && drag.type === 'move') {
      // Light up the sections that the dragged things would join.
      const moving = drag.its.map(d => d.i), ids = new Set(moving.map(i => i.id));
      for (const b of new Set(moving.filter(i => !isSection(i) && !ids.has(i.in)).map(i => sectionAt(cur.items, i)))) {
        if (b) s += `<rect transform="translate(${b.x} ${b.y}) rotate(${b.r})" x="${-b.w / 2}" y="${-b.h / 2}" width="${b.w}" height="${b.h}" rx="12" style="fill:var(--accent);stroke:var(--accent)" fill-opacity=".15" stroke-width="${2 * u}"/>`;
      }
    }
    for (const i of its) {
      const [w, h] = size(i), g = 3 * u;
      s += `<g transform="translate(${i.x} ${i.y}) rotate(${i.r})" pointer-events="none"><rect x="${-w / 2 - g}" y="${-h / 2 - g}" width="${w + 2 * g}" height="${h + 2 * g}" rx="${3 * u}" ${stroke}/>` +
        (KINDS[i.k].noside ? '' : `<path d="M${-6 * u} ${-h / 2 - 13 * u}H${6 * u}L0 ${-h / 2 - 5 * u}Z" style="fill:var(--accent)"/>`) + '</g>';
    }
    if (its.length) {
      if (its.length === 1) { const i = its[0]; [hx, hy] = size(i).map(n => n / 2); cx = i.x; cy = i.y; r = i.r; }
      else { const b = bounds(its); cx = (b[0] + b[2]) / 2; cy = (b[1] + b[3]) / 2; hx = (b[2] - b[0]) / 2; hy = (b[3] - b[1]) / 2; }
      // The handle goes on the player's side, or another side if that is off the picture.
      const reach = 30 * u, m = 12 * u;
      const spots = [[0, -hy - reach], [0, hy + reach], [hx + reach, 0], [-hx - reach, 0]].map(([x, y]) => {
        const c = Math.cos(r * rad), n = Math.sin(r * rad);
        return { x, y, ok: inside(cx + x * c - y * n, cy + x * n + y * c, m) };
      });
      const at = spots.find(p => p.ok) || spots[0], edge = at.x ? [Math.sign(at.x) * hx, 0] : [0, Math.sign(at.y) * hy];
      s += `<g transform="translate(${cx} ${cy}) rotate(${r})"><path d="M${edge}L${at.x} ${at.y}" ${stroke} stroke-dasharray="${3 * u} ${3 * u}"/>` +
        `<g class="turn"><circle cx="${at.x}" cy="${at.y}" r="${18 * u}" fill="transparent"/><circle cx="${at.x}" cy="${at.y}" r="${8 * u}" style="fill:var(--accent);stroke:var(--floor)" stroke-width="${2 * u}"/></g></g>`;
      if (its.length === 1 && KINDS[its[0].k].size) s += grips(its[0]);
    }
    if (box) s += `<rect x="${Math.min(box[0], box[2])}" y="${Math.min(box[1], box[3])}" width="${Math.abs(box[2] - box[0])}" height="${Math.abs(box[3] - box[1])}" style="fill:var(--accent);stroke:var(--accent)" fill-opacity=".1" stroke-width="${u}"/>`;
    overlay.innerHTML = s;
  }
  // Handles on the sides and corners of something that can be resized.
  const cursorFor = a => ['ew', 'nwse', 'ns', 'nesw'][((Math.round(a / 45) % 4) + 4) % 4] + '-resize';
  function grips(i) {
    const u = unit, [w, h] = size(i), q = 4.5 * u, hit = clamp(Math.min(w, h) / 4, 7 * u, 14 * u);
    let s = '';
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
      if (!a && !b || !a && w < 60 * u || !b && h < 60 * u) continue;
      const x = a * w / 2, y = b * h / 2;
      s += `<g class="grip" data-a="${a}" data-b="${b}" style="cursor:${cursorFor(Math.atan2(b, a) / rad + i.r)}"><circle cx="${x}" cy="${y}" r="${hit}" fill="transparent"/><rect x="${x - q}" y="${y - q}" width="${2 * q}" height="${2 * q}" rx="${1.5 * u}" style="fill:var(--floor);stroke:var(--accent)" stroke-width="${1.8 * u}"/></g>`;
    }
    return `<g transform="translate(${i.x} ${i.y}) rotate(${i.r})">${s}</g>`;
  }
  // Handles on the edge of the stage itself: right, front and the corner between.
  function edges() {
    const u = unit, { w, h } = cur, pill = (x, y, a, b) => `<rect x="${x - a * u}" y="${y - b * u}" width="${2 * a * u}" height="${2 * b * u}" rx="${3 * u}" style="fill:var(--muted);stroke:var(--floor)" stroke-width="${1.5 * u}"/>`;
    const edge = (side, x, y, a, b, cursor) => `<g class="edge" data-side="${side}" style="cursor:${cursor}-resize"><title>${T().resize}</title><rect x="${x - (a + 6) * u}" y="${y - (b + 6) * u}" width="${2 * (a + 6) * u}" height="${2 * (b + 6) * u}" fill="transparent"/>${pill(x, y, a, b)}</g>`;
    let s = edge('w', w, h / 2, 3, 17, 'ew') + edge('h', w / 2, h, 17, 3, 'ns') + edge('wh', w, h, 6, 6, 'nwse');
    if (drag && drag.type === 'stage') s += label(w - 70 * u, h - 26 * u, 0, 17 * u, metres(w) + ' × ' + metres(h) + ' m');
    return s;
  }
  const metres = n => (n / 100).toLocaleString(lang() ? 'nl' : 'en');
  const inside = (x, y, m) => x > m - PADX && x < cur.w + PADX - m && y > m - PADY && y < cur.h + PADY - m;
  function bounds(its) {
    return its.reduce((b, i) => { const [hx, hy] = half(i); return [Math.min(b[0], i.x - hx), Math.min(b[1], i.y - hy), Math.max(b[2], i.x + hx), Math.max(b[3], i.y + hy)]; }, [1e9, 1e9, -1e9, -1e9]);
  }
  function drawStage(box) { drawFloor(); drawItems(); drawNames(); drawOverlay(box); }

  // ---------- Controls around the stage ----------
  const playerName = p => cur.players[p] || T().player + ' ' + p;
  const setValue = (el, v) => { if (el !== document.activeElement || el.type === 'checkbox') el[el.type === 'checkbox' ? 'checked' : 'value'] = v; };

  // "Put in a section" for loose things, "Remove with contents" for a filled section.
  function sectionButtons(its, role = '') {
    const ids = new Set(its.filter(isSection).map(i => i.id));
    return (its.some(i => !i.in) && !ids.size ? `<button type="button" ${role} data-do="section">${T().section}</button>` : '') +
      (cur.items.some(i => ids.has(i.in)) ? `<button type="button" ${role} data-do="delAll">${T().delAll}</button>` : '');
  }
  const layerButtons = (role = '') => ['front', 'back'].map(a => `<button type="button" ${role} data-do="${a}">${T()[a]}</button>`).join('');
  const buildButton = (role = '') => tomGroup() ? `<button type="button" ${role} data-do="build">${T().build}</button>` : '';
  let barKey = '';
  function drawBar() {
    const its = chosen(), t = T(), el = $('selection'), one = its.length === 1 ? its[0] : null;
    const toms = its.length && its.every(isTom), extra = sectionButtons(its) + buildButton(), key = [!!toms, lang(), its.length > 1 ? 'many' : one && one.id, extra].join();
    if (key !== barKey) { // only rebuild when something else is selected, so typing isn't interrupted
      barKey = key;
      const opts = `<option value="">${t.none}</option>` + COLOURS.map((c, n) => `<option>${n + 1}</option>`).join('');
      el.innerHTML = !its.length ? `<span>${t.hint}</span>` :
        (one ? `<input id="label" type="text" maxlength="60" autocomplete="off" aria-label="${t.label}">` : '<b id="count"></b>') +
        `<label>${t.player} <select id="player"><option value="mixed" hidden>…</option>${opts}</select></label>` +
        (toms ? `<label>${t.inch} <select id="inch"><option value="mixed" hidden>…</option>${TOMS.map(k => `<option value="${k}">${KINDS[k].tag}</option>`).join('')}</select></label>` : '') +
        `<button type="button" data-do="left" aria-label="${t.left}" title="${t.left}">⟲</button><button type="button" data-do="right" aria-label="${t.right}" title="${t.right}">⟳</button>` +
        (one ? `<label>${t.angle} <input id="angle" type="number" step="5"> °</label>` : '') +
        (one && KINDS[one.k].size ? `<label>${t.w} <input id="itemw" type="number" min="20" max="2000" step="10"> cm</label><label>${t.h} <input id="itemh" type="number" min="20" max="2000" step="10"> cm</label>` : '') +
        `<button type="button" data-do="dup">${t.dup}</button>${layerButtons()}${extra}<button type="button" data-do="del">${t.del}</button>`;
    }
    if (!its.length) return;
    if (one) {
      setValue($('label'), one.l || ''); $('label').placeholder = KINDS[one.k].n[lang()];
      setValue($('angle'), one.r);
      if (KINDS[one.k].size) { setValue($('itemw'), size(one)[0]); setValue($('itemh'), size(one)[1]); }
    } else $('count').textContent = t.many(its.length);
    if (toms) $('inch').value = its.every(i => i.k === its[0].k) ? its[0].k : 'mixed';
    $('player').value = its.every(i => i.p === its[0].p) ? its[0].p || '' : 'mixed';
  }

  // "2× Snare drum", and all timpani (and toms) as one entry: "Timpani (32″, 29″, 2× 26″)".
  const count = its => {
    const m = new Map(), more = (map, k) => map.set(k, (map.get(k) || 0) + 1), text = ([n, c]) => (c > 1 ? c + '× ' : '') + n;
    const sizes = {}; // per category: inches => how many
    its.forEach(i => { const { inch, c } = KINDS[i.k]; if (inch && !i.l) { more(sizes[c] = sizes[c] || new Map(), inch); m.set(sizes[c], c); } else more(m, nameOf(i)); });
    const inches = map => [...map].sort((a, b) => b[0] - a[0]).map(([n, c]) => text([n + '″', c])).join(', ');
    return [...m].map(e => e[0] instanceof Map ? `${CATEGORIES[e[1]][lang()]} (${inches(e[0])})` : text(e));
  };
  function drawLists() {
    const t = T(), el = $('players'), gear = cur.items.filter(i => !['player', 'conductor', 'block'].includes(i.k));
    const used = [...new Set(cur.items.filter(i => i.p).map(i => i.p))].sort((a, b) => a - b);
    if (!el.contains(document.activeElement)) {
      const rest = gear.filter(i => !i.p);
      el.innerHTML = !used.length ? `<p>${t.nobody}</p>` : used.map(p => `<div class="part"><b style="background:${COLOURS[p - 1]}">${p}</b>` +
        `<input type="text" maxlength="40" autocomplete="off" data-p="${p}" value="${esc(cur.players[p] || '')}" placeholder="${t.player} ${p}" aria-label="${t.player} ${p}"><span>${esc(count(cur.items.filter(i => i.p === p)).join(', '))}</span></div>`).join('') +
        (rest.length ? `<div class="part"><span><em>${t.unassigned}:</em> ${esc(count(rest).join(', '))}</span></div>` : '');
    }
    const order = Object.keys(KINDS);
    gear.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
    $('needed').innerHTML = gear.length ? count(gear).map(n => `<li>${esc(n)}</li>`).join('') : `<li>${t.empty}</li>`;
  }

  function render() {
    fit(); drawStage(); drawBar(); drawLists();
    $('setups').innerHTML = list.map(s => `<option value="${esc(s.id)}">${esc(s.name || T().untitled)}</option>`).join('');
    $('setups').value = cur.id;
    setValue($('name'), cur.name); $('name').placeholder = T().untitled;
    $('printtitle').textContent = cur.name;
    setValue($('width'), cur.w / 100); setValue($('depth'), cur.h / 100);
    setValue($('names'), cur.names); setValue($('flip'), cur.flip);
    $('undo').disabled = !past.length; $('redo').disabled = !future.length;
    $('zoomout').disabled = zoom <= .5; $('zoomin').disabled = zoom >= 4;
    $('several').setAttribute('aria-pressed', several);
  }
  let sayTimer;
  function say(text) { $('status').textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('status').textContent = ''; }, 8000); }

  function drawPalette() {
    const L = lang(), q = $('search').value.trim().toLowerCase(), entries = [...Object.entries(SETS), ...Object.entries(KINDS)];
    $('kinds').innerHTML = Object.entries(CATEGORIES).map(([c, n]) => {
      const mine = entries.filter(([, k]) => k.c === c && !k.hidden && (!q || (k.n.join(' ') + ' ' + n[L]).toLowerCase().includes(q)));
      return mine.length ? `<div><h3>${n[L]}</h3><div class="group">${mine.map(([id, k]) => `<button type="button" class="kind" data-kind="${id}">${picture(id)}<span>${esc((k.menu || k.n)[L])}</span></button>`).join('')}</div></div>` : '';
    }).join('') || `<p>${T().nothing}</p>`;
  }
  const parts = id => SETS[id] ? SETS[id].items : [{ k: id, x: 0, y: 0, r: 0 }];
  const extent = id => { const b = bounds(parts(id)); return [b[0] - 2, b[1] - 2, b[2] - b[0] + 4, b[3] - b[1] + 4]; };
  function picture(id, attrs = 'aria-hidden="true"') {
    return `<svg viewBox="${extent(id).join(' ')}" ${attrs}>` + parts(id).map(i => `<g transform="translate(${i.x} ${i.y}) rotate(${i.r})">${KINDS[i.k].d(...size(i))}</g>`).join('') + '</svg>';
  }

  // ---------- Changing things ----------
  function add(id, x, y) {
    if (SETS[id] && SETS[id].build) return openBuilder(null, x === undefined ? null : [x, y]);
    const its = parts(id).map(i => ({ ...i, id: uid(), ...(KINDS[i.k].size ? { w: KINDS[i.k].w, h: KINDS[i.k].h } : {}) }));
    if (cur.items.length + its.length > MAX) return say(T().full);
    const b = bounds(its), ox = (b[0] + b[2]) / 2, oy = (b[1] + b[3]) / 2, hx = (b[2] - b[0]) / 2, hy = (b[3] - b[1]) / 2;
    if (x === undefined) [x, y] = freeSpot(hx, hy);
    its.forEach(i => { i.x = round5(clamp(x + i.x - ox, 0, cur.w)); i.y = round5(clamp(y + i.y - oy, 0, cur.h)); });
    cur.items.push(...its);
    its.forEach(i => isSection(i) ? absorb(i) : rehome(i));
    sel = new Set(its.map(i => i.id));
    commit();
  }
  const round5 = n => Math.round(n / 5) * 5;
  // The free place nearest to the middle of the visible part of the stage.
  function freeSpot(hx, hy) {
    const a = scroller.getBoundingClientRect(), [cx, cy] = toStage(a.left + a.width / 2, a.top + a.height / 2);
    let best = null, d = 1e9;
    for (let x = hx + 5; x <= cur.w - hx - 5; x += 20) for (let y = hy + 5; y <= cur.h - hy - 5; y += 20) {
      const e = Math.hypot(x - cx, y - cy);
      if (e < d && !cur.items.some(i => { const [a, b] = half(i); return Math.abs(i.x - x) < a + hx + 5 && Math.abs(i.y - y) < b + hy + 5; })) { d = e; best = [x, y]; }
    }
    return best || [clamp(cx, 0, cur.w), clamp(cy, 0, cur.h)];
  }
  // Moves the items from where they started; the group stops at the stage's edge as a whole.
  function shift(start, dx, dy) {
    const xs = start.map(s => s.x), ys = start.map(s => s.y);
    dx = clamp(dx, -Math.min(...xs), cur.w - Math.max(...xs)); dy = clamp(dy, -Math.min(...ys), cur.h - Math.max(...ys));
    start.forEach(s => { s.i.x = s.x + dx; s.i.y = s.y + dy; });
  }
  const begin = its => its.map(i => ({ i, x: i.x, y: i.y, r: i.r, w: i.w, h: i.h }));
  // What a turn goes around: the middle of one item, or of all of them together.
  function pivot(its) {
    if (its.length === 1) return [its[0].x, its[0].y];
    return ['x', 'y'].map(a => { const v = its.map(i => i[a]); return (Math.min(...v) + Math.max(...v)) / 2; });
  }
  function turn(start, by, [cx, cy]) {
    const c = Math.cos(by * rad), n = Math.sin(by * rad), round = v => Math.round(v * 10) / 10;
    start.forEach(s => {
      s.i.x = clamp(round(cx + (s.x - cx) * c - (s.y - cy) * n), 0, cur.w);
      s.i.y = clamp(round(cy + (s.x - cx) * n + (s.y - cy) * c), 0, cur.h);
      s.i.r = norm(s.r + by);
    });
  }
  function duplicate() {
    const its = family(chosen());
    if (!its.length) return;
    if (cur.items.length + its.length > MAX) return say(T().full);
    const ids = new Map(its.map(i => [i.id, uid()]));
    const copies = its.map(i => ({ ...i, id: ids.get(i.id), ...(i.in && { in: ids.get(i.in) || i.in }) }));
    shift(begin(copies), 30, 30);
    cur.items.push(...copies);
    settle(copies);
    sel = new Set([...sel].map(id => ids.get(id)));
    commit();
  }
  function remove(its) {
    const ids = new Set(its.map(i => i.id));
    cur.items = cur.items.filter(i => !ids.has(i.id));
    cur.items.forEach(i => { if (ids.has(i.in)) rehome(i); });
    sel.clear(); commit();
  }
  // Draws a section around the chosen things.
  function makeSection() {
    const its = chosen().filter(i => !isSection(i));
    if (!its.length) return;
    if (cur.items.length >= MAX) return say(T().full);
    const b = bounds(its), up = n => Math.ceil((n + 30) / 10) * 10;
    const s = { id: uid(), k: 'block', x: clamp(Math.round((b[0] + b[2]) / 2), 0, cur.w), y: clamp(Math.round((b[1] + b[3]) / 2), 0, cur.h), r: 0, w: clamp(up(b[2] - b[0]), 20, 2000), h: clamp(up(b[3] - b[1]), 20, 2000) };
    cur.items.push(s);
    its.forEach(i => { i.in = s.id; });
    sel = new Set([s.id]);
    commit();
  }
  // Puts the chosen things (a section with its contents) above or below all others, keeping their own order.
  function toLayer(front) {
    const its = family(chosen()), rest = cur.items.filter(i => !its.includes(i));
    if (!its.length || !rest.length) return;
    const z = i => i.z || 0, low = Math.min(...its.map(z)), high = Math.max(...its.map(z));
    const by = front ? Math.max(...rest.map(z)) + 1 - low : Math.min(...rest.map(z)) - 1 - high;
    its.forEach(i => { i.z = clamp(z(i) + by, -9999, 9999); });
    commit();
  }
  function act(what) {
    if (what === 'dup') duplicate();
    else if (what === 'del') remove(chosen());
    else if (what === 'delAll') remove(family(chosen()));
    else if (what === 'section') makeSection();
    else if (what === 'build') openBuilder(tomGroup());
    else if (what === 'front' || what === 'back') toLayer(what === 'front');
    else if (sel.size) { const its = family(chosen()); turn(begin(its), what === 'left' ? -15 : 15, pivot(chosen())); settle(its); commit(); }
  }

  // ---------- Pointer ----------
  function toStage(x, y) {
    const p = new DOMPoint(x, y).matrixTransform(world.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  let drag = null;
  function startDrag(e, d) {
    drag = { ...d, pointer: e.pointerId, x0: e.clientX, y0: e.clientY, from: toStage(e.clientX, e.clientY), moved: false };
    svg.setPointerCapture(e.pointerId);
  }
  svg.addEventListener('pointerdown', e => {
    if (drag || e.button) return;
    if (document.activeElement && document.activeElement.matches('input, select')) document.activeElement.blur();
    const more = e.shiftKey || e.ctrlKey || e.metaKey || several;
    const el = e.target.closest('.item'), grip = e.target.closest('.grip'), edge = e.target.closest('.edge');
    if (e.target.closest('.turn')) {
      const c = pivot(chosen()), p = toStage(e.clientX, e.clientY);
      startDrag(e, { type: 'turn', its: begin(family(chosen())), c, r: sel.size === 1 ? chosen()[0].r : 0, a: Math.atan2(p[1] - c[1], p[0] - c[0]) });
    } else if (grip) {
      const its = begin(chosen());
      startDrag(e, { type: 'size', its, one: its[0], a: +grip.dataset.a, b: +grip.dataset.b });
    } else if (edge) {
      const b = bounds(cur.items), least = (n, now) => Math.min(now, Math.max(200, Math.ceil(n / 10) * 10));
      frozen = { unit, left: svg.getBoundingClientRect().left - scroller.getBoundingClientRect().left - scroller.clientLeft + scroller.scrollLeft };
      startDrag(e, { type: 'stage', side: edge.dataset.side, w: cur.w, h: cur.h, minw: least(b[2], cur.w), minh: least(b[3], cur.h) });
    } else if (el) {
      const id = el.dataset.id, had = sel.has(id);
      if (!had) { if (!more) sel.clear(); sel.add(id); }
      startDrag(e, { type: 'move', its: begin(family(chosen())), id, drop: had && more, only: had && !more });
      drawStage(); drawBar();
    } else if (e.pointerType === 'touch') {
      drag = { type: 'tap', pointer: e.pointerId, x0: e.clientX, y0: e.clientY };
    } else {
      startDrag(e, { type: 'box', keep: more ? new Set(sel) : new Set() });
    }
  });
  svg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointer || drag.type === 'tap') return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
    drag.moved = true;
    svg.classList.add('dragging');
    const [x, y] = toStage(e.clientX, e.clientY);
    let box;
    if (drag.type === 'move') {
      // Steps of 5 cm, measured at the grabbed item; Alt moves freely.
      const g = drag.its.find(s => s.i.id === drag.id), snap = e.altKey ? Math.round : round5;
      shift(drag.its, snap(g.x + x - drag.from[0]) - g.x, snap(g.y + y - drag.from[1]) - g.y);
    } else if (drag.type === 'turn') {
      const by = (Math.atan2(y - drag.c[1], x - drag.c[0]) - drag.a) / rad, s = e.shiftKey ? 1 : 5;
      turn(drag.its, Math.round((drag.r + by) / s) * s - drag.r, drag.c);
    } else if (drag.type === 'size') {
      // The opposite side stays where it is, so the middle moves along by half.
      const { one, a, b } = drag, snap = e.altKey ? Math.round : round5, c = Math.cos(one.r * rad), n = Math.sin(one.r * rad);
      const dx = x - drag.from[0], dy = y - drag.from[1], i = one.i;
      i.w = a ? clamp(snap(one.w + a * (dx * c + dy * n)), 20, 2000) : one.w;
      i.h = b ? clamp(snap(one.h + b * (dy * c - dx * n)), 20, 2000) : one.h;
      const mx = a * (i.w - one.w) / 2, my = b * (i.h - one.h) / 2;
      i.x = clamp(one.x + mx * c - my * n, 0, cur.w); i.y = clamp(one.y + mx * n + my * c, 0, cur.h);
    } else if (drag.type === 'stage') {
      const d = frozen.unit * (cur.flip ? -1 : 1), by10 = v => Math.round(v / 10) * 10;
      if (drag.side.includes('w')) cur.w = clamp(by10(drag.w + (e.clientX - drag.x0) * d), drag.minw, 4000);
      if (drag.side.includes('h')) cur.h = clamp(by10(drag.h + (e.clientY - drag.y0) * d), drag.minh, 4000);
      fit();
      if (drag.side.includes('w')) scroller.scrollLeft = scroller.scrollWidth;
      if (drag.side.includes('h')) scroller.scrollTop = scroller.scrollHeight;
      setValue($('width'), cur.w / 100); setValue($('depth'), cur.h / 100);
    } else {
      box = [...drag.from, x, y];
      const [a, b] = [Math.min(box[0], x), Math.max(box[0], x)], [c, d] = [Math.min(box[1], y), Math.max(box[1], y)];
      sel = new Set(drag.keep);
      cur.items.forEach(i => { if (i.x >= a && i.x <= b && i.y >= c && i.y <= d) sel.add(i.id); });
    }
    drawStage(box); drawBar();
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.pointer) return;
    const d = drag;
    drag = null; frozen = null;
    svg.classList.remove('dragging');
    if (e.type === 'pointercancel') { if (d.type !== 'tap') cancel(d); return; }
    if (!d.moved) {
      if (d.type === 'move' && d.drop) sel.delete(d.id);
      else if (d.type === 'move' && d.only) sel = new Set([d.id]);
      else if (d.type === 'box') sel = d.keep;
      else if (d.type === 'tap' && !several) sel.clear();
    } else if (d.type === 'move' || d.type === 'turn') settle(d.its.map(s => s.i));
    else if (d.type === 'size' && isSection(d.one.i)) absorb(d.one.i);
    commit();
    const [i] = chosen();
    if (!d.moved && d.type === 'move' && sel.size === 1 && !several && isTom(i)) openSizes(i);
  }
  function cancel(d) {
    frozen = null;
    if (d.its) d.its.forEach(({ i, x, y, r, w, h }) => Object.assign(i, { x, y, r }, w && { w, h }));
    if (d.type === 'stage') { cur.w = d.w; cur.h = d.h; }
    svg.classList.remove('dragging');
    render();
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  // Some phones ignore touch-action inside drawings and would scroll instead.
  svg.addEventListener('touchstart', e => { if (e.target.closest('.item, .turn, .grip, .edge')) e.preventDefault(); }, { passive: false });

  // ---------- Right-click menu ----------
  const menu = $('menu');
  function showMenu(x, y) {
    menu.hidden = false;
    menu.style.left = clamp(x, 6, Math.max(6, innerWidth - menu.offsetWidth - 6)) + 'px';
    menu.style.top = clamp(y, 6, Math.max(6, innerHeight - menu.offsetHeight - 6)) + 'px';
  }
  function sizeButtons(its) {
    return `<div role="group" aria-label="${T().inch}"><span>${T().inch}</span><div class="numbers inches">` +
      TOMS.map(k => `<button type="button" role="menuitemradio" aria-checked="${its.every(i => i.k === k)}" data-k="${k}">${KINDS[k].tag}</button>`).join('') + '</div></div>';
  }
  // Clicking a tom shows its sizes right next to it. The focus stays on the tom, so the keys keep working.
  function openSizes(i) {
    const g = nodes.get(i.id), r = g.querySelector('.hit').getBoundingClientRect();
    menu.innerHTML = sizeButtons([i]);
    showMenu(0, 0);
    const right = r.right + 14 + menu.offsetWidth < innerWidth;
    if (right || r.left - 14 - menu.offsetWidth > 0) showMenu(right ? r.right + 14 : r.left - 14 - menu.offsetWidth, r.top + r.height / 2 - menu.offsetHeight / 2);
    else showMenu(r.left + r.width / 2 - menu.offsetWidth / 2, r.bottom + 14 + menu.offsetHeight < innerHeight ? r.bottom + 14 : r.top - 40 - menu.offsetHeight);
  }
  function openMenu(x, y) {
    const t = T(), its = chosen(), p = its.every(i => i.p === its[0].p) ? its[0].p || 0 : -1, b = (what, text) => `<button type="button" role="menuitem" data-do="${what}">${text}</button>`;
    menu.innerHTML = (its.every(isTom) ? sizeButtons(its) : '') + `<div role="group" aria-label="${t.player}"><span>${t.player}</span><div class="numbers">` +
      COLOURS.map((c, n) => `<button type="button" role="menuitemradio" aria-checked="${p === n + 1}" data-p="${n + 1}" style="--c:${c}" aria-label="${esc(playerName(n + 1))}" title="${esc(playerName(n + 1))}">${n + 1}</button>`).join('') +
      `<button type="button" role="menuitemradio" aria-checked="${p === 0}" data-p="0" class="none">${t.none}</button></div></div>` +
      buildButton('role="menuitem"') + b('dup', t.dup) + layerButtons('role="menuitem"') + sectionButtons(its, 'role="menuitem"') + b('del', t.del);
    showMenu(x, y);
    menu.querySelector('button').focus({ preventScroll: true });
  }
  const closeMenu = () => { menu.hidden = true; };
  svg.addEventListener('contextmenu', e => {
    const el = e.target.closest('.item');
    if (!el) return;
    e.preventDefault();
    if (drag && drag.moved) return;
    drag = null; // Ctrl+click on a Mac starts a drag as well
    if (!sel.has(el.dataset.id)) sel = new Set([el.dataset.id]);
    render();
    const r = el.getBoundingClientRect(), keyboard = !e.clientX && !e.clientY;
    openMenu(keyboard ? r.left + r.width / 2 : e.clientX, keyboard ? r.top + r.height / 2 : e.clientY);
  });
  menu.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    closeMenu();
    if (b.dataset.do) act(b.dataset.do); else if (b.dataset.k) setInch(b.dataset.k); else setPlayer(+b.dataset.p);
    if (document.querySelector('dialog[open]')) return;
    const first = nodes.get([...sel][0]);
    if (first) first.focus({ preventScroll: true });
  });
  menu.addEventListener('contextmenu', e => e.preventDefault());
  menu.addEventListener('keydown', e => {
    const all = [...menu.querySelectorAll('button')], n = all.indexOf(document.activeElement);
    const to = { ArrowDown: n + 1, ArrowRight: n + 1, ArrowUp: n - 1, ArrowLeft: n - 1, Home: 0, End: -1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all.at(to % all.length).focus(); }
    else if (e.key === 'Escape') { closeMenu(); const el = nodes.get([...sel][0]); if (el) el.focus({ preventScroll: true }); }
    else if (e.key === 'Tab') closeMenu();
    e.stopPropagation(); // Delete, R and so on are for the stage
  });
  addEventListener('pointerdown', e => { if (!menu.contains(e.target)) closeMenu(); }, true);
  addEventListener('scroll', closeMenu, true);
  addEventListener('resize', closeMenu);
  addEventListener('blur', closeMenu);
  function setPlayer(p) { chosen().forEach(i => { if (p) i.p = p; else delete i.p; }); commit(); }

  // From the palette: a click adds, a drag (mouse or pen) drops it in place.
  let ghost = null, skipClick = false;
  $('kinds').addEventListener('pointerdown', e => {
    const b = e.target.closest('.kind');
    skipClick = false;
    if (!b || e.button || e.pointerType === 'touch') return;
    ghost = { id: b.dataset.kind, x0: e.clientX, y0: e.clientY, el: null, pointer: e.pointerId };
  });
  const endGhost = () => { if (ghost && ghost.el) ghost.el.remove(); ghost = null; };
  addEventListener('pointermove', e => {
    if (!ghost || e.pointerId !== ghost.pointer) return;
    if (!ghost.el) {
      if (Math.hypot(e.clientX - ghost.x0, e.clientY - ghost.y0) < 5) return;
      const [, , w, h] = extent(ghost.id), t = document.createElement('div');
      t.innerHTML = picture(ghost.id, `class="ghost" width="${w / unit}" height="${h / unit}"`);
      ghost.el = t.firstChild; ghost.w = w / unit; ghost.h = h / unit;
      if (cur.flip) ghost.el.style.transform = 'rotate(180deg)';
      document.body.append(ghost.el);
    }
    ghost.el.style.left = e.clientX - ghost.w / 2 + 'px';
    ghost.el.style.top = e.clientY - ghost.h / 2 + 'px';
  });
  addEventListener('pointerup', e => {
    if (!ghost || e.pointerId !== ghost.pointer) return;
    const g = ghost;
    endGhost();
    if (!g.el) return;
    skipClick = true;
    const a = scroller.getBoundingClientRect(), [x, y] = toStage(e.clientX, e.clientY);
    if (e.clientX > a.left && e.clientX < a.right && e.clientY > a.top && e.clientY < a.bottom && inside(x, y, 0)) add(g.id, x, y);
  });
  addEventListener('pointercancel', endGhost);
  $('kinds').addEventListener('dragstart', e => e.preventDefault());
  $('kinds').addEventListener('click', e => {
    const b = e.target.closest('.kind');
    if (b && !skipClick) add(b.dataset.kind);
    skipClick = false;
  });

  // ---------- Keyboard ----------
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && (drag || ghost)) {
      const d = drag; drag = null; endGhost(); skipClick = true;
      if (d) cancel(d);
      return;
    }
    if (drag || document.querySelector('dialog[open]') || e.target.closest('input, select, textarea')) return;
    const ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), item = e.target.closest('.item');
    const onStage = item || sel.size;
    if (key === 'escape' && !menu.hidden) return closeMenu();
    closeMenu();
    if (ctrl && key === 'z') { e.shiftKey ? step(future, past) : step(past, future); }
    else if (ctrl && key === 'y') step(future, past);
    else if (ctrl && key === 'a' && (item || sel.size)) { sel = new Set(cur.items.map(i => i.id)); render(); }
    else if (ctrl && key === 'd' && sel.size) duplicate();
    else if (ctrl || e.altKey) return;
    else if (item && (key === 'enter' || key === ' ')) {
      const id = item.dataset.id;
      if (e.shiftKey || several) sel.has(id) ? sel.delete(id) : sel.add(id); else sel = new Set([id]);
      render();
    }
    else if (!onStage || !sel.size) return;
    else if (key === 'escape') { sel.clear(); render(); }
    else if (key === 'delete' || key === 'backspace') act('del');
    else if (key === ']' || key === '[') act(key === ']' ? 'front' : 'back');
    else if (key === 'r') act(e.shiftKey ? 'left' : 'right');
    else if (key.startsWith('arrow')) {
      const n = (e.shiftKey ? 50 : 5) * (cur.flip ? -1 : 1), its = family(chosen());
      shift(begin(its), key === 'arrowleft' ? -n : key === 'arrowright' ? n : 0, key === 'arrowup' ? -n : key === 'arrowdown' ? n : 0);
      settle(its); commit();
    }
    else return;
    e.preventDefault();
  });

  // ---------- Selection bar ----------
  const bar = $('selection');
  bar.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) act(b.dataset.do); });
  bar.addEventListener('input', e => {
    const [i] = chosen(), v = e.target.value;
    if (!i) return;
    if (e.target.id === 'label') { if (v.trim()) i.l = v; else delete i.l; }
    else if (e.target.id === 'angle' && v !== '') turn(begin(family([i])), norm(+v) - i.r, [i.x, i.y]);
    else if (e.target.id === 'itemw' && +v >= 20) i.w = clamp(+v, 20, 2000);
    else if (e.target.id === 'itemh' && +v >= 20) i.h = clamp(+v, 20, 2000);
    else return;
    drawStage();
  });
  bar.addEventListener('change', e => {
    if (e.target.id === 'player') return setPlayer(+e.target.value);
    if (e.target.id === 'inch') return setInch(e.target.value);
    const [i] = chosen();
    if (i && isSection(i) && /^item/.test(e.target.id)) absorb(i);
    commit();
  });
  $('players').addEventListener('input', e => {
    const p = e.target.dataset.p, v = e.target.value;
    if (v.trim()) cur.players[p] = v; else delete cur.players[p];
  });
  $('players').addEventListener('change', commit);

  // ---------- Toolbars ----------
  const on = (id, fn, type = 'click') => $(id).addEventListener(type, fn);
  on('undo', () => step(past, future));
  on('redo', () => step(future, past));
  function zoomTo(z) {
    const cx = (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth, cy = (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight;
    zoom = clamp(z, .5, 4);
    render();
    scroller.scrollLeft = cx * scroller.scrollWidth - scroller.clientWidth / 2;
    scroller.scrollTop = cy * scroller.scrollHeight - scroller.clientHeight / 2;
  }
  on('zoomin', () => zoomTo(zoom * 1.25));
  on('zoomout', () => zoomTo(zoom / 1.25));
  on('several', () => { several = !several; render(); });
  on('names', e => { cur.names = e.target.checked; commit(); }, 'change');
  on('flip', e => { cur.flip = e.target.checked; commit(); }, 'change');
  const resize = (id, side, axis) => on(id, e => {
    const v = parseFloat(e.target.value);
    if (v > 0) {
      cur[side] = clamp(Math.round(v * 100), 200, 4000);
      cur.items.forEach(i => { i[axis] = Math.min(i[axis], cur[side]); });
    }
    e.target.value = cur[side] / 100;
    commit();
  }, 'change');
  resize('width', 'w', 'x'); resize('depth', 'h', 'y');

  on('name', e => { cur.name = e.target.value; }, 'input');
  on('name', commit, 'change');
  function switchTo(s) { open(s); zoom = 1; save(); render(); }
  on('setups', e => switchTo(list.find(s => s.id === e.target.value)), 'change');
  on('new', () => {
    $('templatelist').innerHTML = Object.entries(TEMPLATES).map(([k, t]) => `<button type="button" data-t="${k}">${t.n[lang()]}</button>`).join('');
    $('templates').showModal();
  });
  on('templatelist', e => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const s = fromTemplate(b.dataset.t);
    list.push(s); $('templates').close(); switchTo(s);
  });
  on('copy', () => { const s = clean({ ...cur, id: '', name: T().copyOf(cur.name || T().untitled) }); list.push(s); switchTo(s); });
  on('remove', () => {
    if (!confirm(T().sure(cur.name || T().untitled))) return;
    list = list.filter(s => s !== cur);
    if (!list.length) list = [fromTemplate('empty')];
    switchTo(list[list.length - 1]);
  });
  on('search', drawPalette, 'input');

  // ---------- Tom setup window ----------
  // plan: { shape, rows, gap, toms: kinds from the player's left to right (a block: row by row, the nearest first) }
  const START = () => ({ shape: 'row', rows: 2, gap: 4, toms: SETS.tomsetup.items.map(i => i.k) });
  const shell = k => KINDS[k].w / 2 - 1; // the tom without the feet of its stand
  const rowsOf = p => { const n = Math.min(p.rows, p.toms.length); let at = 0; return Array.from({ length: n }, (_, r) => p.toms.slice(at, at += Math.ceil((p.toms.length - at) / (n - r)))); };
  // Where the toms stand, around 0,0. The player is at the top, so their left is on the right.
  function lay(p) {
    const row = (ks, y) => {
      let x = 0;
      const out = ks.map((k, n) => { if (n) x -= shell(ks[n - 1]) + p.gap + shell(k); return { k, x, y }; });
      const mid = (shell(ks[0]) + x - shell(ks.at(-1))) / 2;
      out.forEach(t => { t.x -= mid; });
      return out;
    };
    let out;
    if (p.shape === 'block') {
      let y = 0, before = 0;
      out = rowsOf(p).flatMap((ks, n) => { const r = Math.max(...ks.map(shell)); if (n) y += before + p.gap + r; before = r; return row(ks, y); });
    } else if (p.shape === 'arc') {
      const d = p.toms.slice(1).map((k, n) => shell(p.toms[n]) + p.gap + shell(k)), R = Math.max(65, d.reduce((a, b) => a + b, 0) / 2.3);
      const a = [0];
      d.forEach(v => a.push(a.at(-1) + 2 * Math.asin(Math.min(1, v / 2 / R))));
      out = p.toms.map((k, n) => ({ k, x: R * Math.sin(a.at(-1) / 2 - a[n]), y: R * Math.cos(a.at(-1) / 2 - a[n]) }));
    } else out = row(p.toms, 0);
    const b = box(out), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    return out.map(t => ({ k: t.k, x: Math.round((t.x - cx) * 10) / 10, y: Math.round((t.y - cy) * 10) / 10 }));
  }
  const box = ts => bounds(ts.map(t => ({ ...t, r: 0 })));
  // The middle and the angle of toms that already stand there: the section's, or their own.
  function frameOf(toms, block) {
    if (block) return block;
    const r = toms.every(i => i.r === toms[0].r) ? toms[0].r : 0, b = box(toms.map(i => { const [x, y] = local({ x: 0, y: 0, r }, i.x, i.y); return { k: i.k, x, y }; }));
    const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, c = Math.cos(r * rad), n = Math.sin(r * rad);
    return { x: x * c - y * n, y: x * n + y * c, r };
  }
  // The plan behind toms that already stand there: whichever plan puts them closest to where they are.
  function readPlan(toms, block) {
    const mid = frameOf(toms, block), ts = toms.map(i => { const [x, y] = local(mid, i.x, i.y); return { k: i.k, x, y }; });
    const b = box(ts), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, leftFirst = (a, b) => b.x - a.x, byDepth = [...ts].sort((a, b) => a.y - b.y);
    let best, least = 1e9;
    for (const [shape, rows] of [['row', 1], ['arc', 1], ['block', 2], ['block', 3], ['block', 4]]) {
      if (rows > 1 && ts.length <= rows - (rows === 2)) continue;
      const order = rowsOf({ rows, toms: byDepth }).flatMap(r => r.sort(leftFirst));
      for (let gap = 0; gap <= 30; gap++) {
        const p = { shape, rows: Math.max(2, rows), gap, toms: order.map(t => t.k) };
        const off = lay(p).reduce((sum, t, n) => sum + Math.hypot(t.x + cx - order[n].x, t.y + cy - order[n].y), 0);
        if (off < least - .5) { least = off; best = p; }
      }
    }
    return best;
  }
  const builder = $('builder');
  let plan = START(), editing = null, spot = null;
  function openBuilder(group, at) {
    editing = group; spot = at;
    plan = group ? readPlan(group.toms, group.block) : START();
    $('together').checked = !group || !!group.block;
    drawBuilder0();
    builder.showModal();
    drawBuilder();
  }
  function drawBuilder0() {
    $('builder-title').textContent = editing ? T().buildOld : T().buildNew;
    $('builder-ok').textContent = editing ? T().apply : T().place;
  }
  function drawBuilder() {
    const t = T(), el = $('tompreview'), ts = lay(plan), b = box(ts), way = cur.flip ? -1 : 1, top = b[1] - 50;
    const W = el.clientWidth, H = el.clientHeight, scale = Math.min((W - 16) / (b[2] - b[0]), (H - 16) / (b[3] - top), 3), my = (top + b[3]) / 2;
    const X = x => W / 2 + x * scale * way, Y = y => H / 2 + (y - my) * scale * way, focus = [...el.querySelectorAll('select')].indexOf(document.activeElement);
    el.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true"><g transform="translate(${W / 2} ${H / 2}) scale(${scale * way}) translate(0 ${-my})">` +
      `<g transform="translate(0 ${b[1] - 27})">${KINDS.player.d()}</g>` + ts.map(i => `<g transform="translate(${i.x} ${i.y})">${KINDS[i.k].d()}</g>`).join('') + '</g></svg>' +
      ts.map((i, n) => {
        const d = Math.max(24, shell(i.k) * 2 * scale);
        return `<select data-n="${n}" aria-label="${t.nth(n + 1)}" title="${t.nth(n + 1)}" style="left:${X(i.x) - d / 2}px;top:${Y(i.y) - d / 2}px;width:${d}px;height:${d}px">` +
          TOMS.map(k => `<option value="${k}"${k === i.k ? ' selected' : ''}>${KINDS[k].tag}</option>`).join('') + (ts.length > 1 ? `<option value="">${t.takeOut}</option>` : '') + '</select>';
      }).join('');
    if (focus >= 0) el.querySelectorAll('select')[Math.min(focus, ts.length - 1)].focus();
    builder.querySelectorAll('[name="shape"]').forEach(r => { r.checked = r.value === plan.shape; });
    $('tomrows').hidden = plan.shape !== 'block';
    $('rows').value = plan.rows; $('gap').value = plan.gap; $('gapout').textContent = plan.gap + ' cm';
    $('tomcount').textContent = t.toms(ts.length);
    $('tomless').disabled = ts.length < 2; $('tommore').disabled = ts.length >= 16;
    $('tomsize').textContent = `${metres(Math.round(b[2] - b[0]))} × ${metres(Math.round(b[3] - b[1]))} m`;
  }
  // The next tom goes on in the same direction: smaller, or bigger if the last two went up.
  function addTom() {
    const n = TOMS.indexOf(plan.toms.at(-1)), up = plan.toms.length > 1 && TOMS.indexOf(plan.toms.at(-2)) < n;
    plan.toms.push(TOMS[clamp(n + (up ? 1 : -1), 0, TOMS.length - 1)]);
  }
  builder.addEventListener('click', e => {
    const id = (e.target.closest('button') || {}).id;
    if (id === 'tommore') addTom();
    else if (id === 'tomless') plan.toms.pop();
    else if (id === 'tomturn') plan.toms.reverse();
    else if (id === 'builder-ok') return placeToms();
    else return;
    drawBuilder();
  });
  builder.addEventListener('input', e => {
    const { id, name, value } = e.target, n = e.target.dataset.n;
    if (name === 'shape') plan.shape = value;
    else if (id === 'rows') plan.rows = +value;
    else if (id === 'gap') plan.gap = +value;
    else if (n !== undefined) { if (value) plan.toms[n] = value; else plan.toms.splice(n, 1); }
    else return;
    drawBuilder();
  });
  function placeToms() {
    const ts = lay(plan), b = box(ts), w = b[2] - b[0], h = b[3] - b[1], keep = $('together').checked, old = editing ? editing.toms : [], block = editing && editing.block;
    if (cur.items.length - old.length + ts.length + (keep && !block ? 1 : 0) > MAX) { builder.close(); return say(T().full); }
    const pad = keep ? 20 : 0, hx = w / 2 + pad, hy = h / 2 + pad, frame = old.length ? frameOf(old, block) : null, r = frame ? frame.r : 0, c = Math.cos(r * rad), n = Math.sin(r * rad);
    const at = frame ? [frame.x, frame.y] : spot || freeSpot(hx, hy);
    const [x, y] = [[at[0], hx, cur.w], [at[1], hy, cur.h]].map(([v, half, max]) => frame ? v : half * 2 > max ? max / 2 : clamp(Math.round(v), half, max - half));
    const all = key => old.length && old.every(i => i[key] === old[0][key]) && old[0][key];
    const its = ts.map(t => ({ id: uid(), k: t.k, x: clamp(x + t.x * c - t.y * n, 0, cur.w), y: clamp(y + t.x * n + t.y * c, 0, cur.h), r, ...(all('p') && { p: all('p') }), ...(all('z') && { z: all('z') }) }));
    cur.items = cur.items.filter(i => !old.includes(i) && !(block && !keep && i === block));
    cur.items.push(...its);
    if (keep) {
      const home = block || { id: uid(), k: 'block', x, y, r, l: 'Toms' };
      home.w = Math.ceil(hx * 2 / 10) * 10; home.h = Math.ceil(hy * 2 / 10) * 10;
      if (!block) cur.items.push(home);
      its.forEach(i => { i.in = home.id; });
      sel = new Set([home.id]);
    } else { its.forEach(rehome); sel = new Set(its.map(i => i.id)); }
    builder.close();
    commit();
  }
  addEventListener('resize', () => { if (builder.open) drawBuilder(); });
  // A click beside a window closes it.
  [builder, $('templates')].forEach(d => d.addEventListener('pointerdown', e => {
    const r = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
  }));

  // ---------- Sharing, image, print ----------
  const pack = s => {
    const place = new Map(s.items.map((i, n) => [i.id, n + 1]));
    return JSON.stringify({
      v: 2, n: s.name, w: s.w, h: s.h, f: +s.flip, s: +s.names, p: s.players,
      i: s.items.map(i => { const a = [i.k, i.x, i.y, i.r, i.l || 0, i.p || 0], b = place.get(i.in) || 0; return b || i.z ? [...a, i.w || 0, i.h || 0, b, i.z || 0] : i.w ? [...a, i.w, i.h] : a; })
    });
  };
  function link() {
    let bin = '';
    new TextEncoder().encode(pack(cur)).forEach(b => { bin += String.fromCharCode(b); });
    return location.origin + location.pathname + '#s=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function readLink() {
    if (!location.hash.startsWith('#s=')) return;
    let s = null;
    try {
      const bin = atob(location.hash.slice(3).replace(/-/g, '+').replace(/_/g, '/'));
      const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
      s = clean({ v: o.v, name: o.n, w: o.w, h: o.h, flip: o.f, names: !!o.s, players: o.p, items: o.i.map((a, n) => ({ id: n + 1, in: a[8], z: a[9], k: a[0], x: a[1], y: a[2], r: a[3], l: a[4], p: a[5], w: a[6], h: a[7] })) });
    } catch (e) {}
    history.replaceState(null, '', location.pathname + location.search);
    if (!s) return say(T().badLink);
    // Opening the same link twice shouldn't add it twice.
    const same = list.find(x => pack(x) === pack(s));
    if (!same) list.push(s);
    open(same || s); save();
    say(T().opened);
  }
  on('share', async () => {
    const url = link();
    try { await navigator.clipboard.writeText(url); say(T().copied); } catch (e) { prompt(T().copyThis, url); }
  });
  on('print', () => print());
  on('image', async () => {
    const vw = cur.w + PADX * 2, vh = cur.h + PADY * 2, head = cur.name ? 45 : 0, scale = Math.min(3, 3600 / Math.max(vw, vh + head));
    const copy = svg.cloneNode(true);
    copy.querySelector('.overlay').remove();
    copy.querySelectorAll('.hit').forEach(n => n.remove());
    copy.setAttribute('xmlns', NS);
    copy.setAttribute('viewBox', `${-PADX} ${-PADY - head} ${vw} ${vh + head}`);
    copy.setAttribute('width', vw * scale); copy.setAttribute('height', (vh + head) * scale);
    copy.setAttribute('style', '--floor:#fff;--line:#e6e6e6;--line2:#bbb;--text:#222;--halo:#fff;font-family:Segoe UI,Helvetica,Arial,sans-serif');
    if (head) copy.insertAdjacentHTML('beforeend', `<text x="${cur.w / 2}" y="${-PADY - 10}" font-size="28" font-weight="600" text-anchor="middle" fill="#222">${esc(cur.name)}</text>`);
    try {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
      await img.decode();
      const c = document.createElement('canvas');
      c.width = Math.round(vw * scale); c.height = Math.round((vh + head) * scale);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise(done => c.toBlob(done, 'image/png')), a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (cur.name || T().untitled).replace(/[\\/:*?"<>|]+/g, '-') + '.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { say(T().noimage); }
  });

  // "Who plays what" stays as the visitor left it.
  try { $('who').open = localStorage.getItem('setup-who') === '1'; } catch (e) {}
  on('who', e => { try { localStorage.setItem('setup-who', +e.target.open); } catch (x) {} }, 'toggle');

  // ---------- Start ----------
  function translate() {
    document.querySelectorAll('[data-en]').forEach(el => {
      const t = el.getAttribute(lang() ? 'data-nl' : 'data-en');
      el.setAttribute('aria-label', t);
      if (el.tagName === 'BUTTON') el.title = t;
      if (el.type === 'search') el.placeholder = t;
    });
    drawPalette(); render();
  }
  $('planner').hidden = false;
  load(); readLink(); translate();
  document.addEventListener('langchange', translate);
  addEventListener('hashchange', () => { readLink(); render(); });
  addEventListener('storage', e => { if (e.key === KEY && !drag) { load(); render(); } });
  // Only when the width changes: fit() itself can change the height.
  let wide = scroller.clientWidth;
  new ResizeObserver(() => { if (scroller.clientWidth !== wide && !drag) { wide = scroller.clientWidth; render(); } }).observe(scroller);
})();
