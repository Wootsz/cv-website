// The instruments for the percussion setup page (/setup/), seen from above.
// Sizes are in centimetres. Each drawing is centred on 0,0 and the player
// stands at the top (negative y), facing down towards the audience. So the
// player's left hand is on the RIGHT of the drawing: that's where low notes go.
//
// To add one: copy a line in KINDS. id: { c: category, n: [English, Dutch],
// w, h: size, d: (w, h) => drawing }. Optional: inside (name is drawn in the
// middle), size (the visitor can change the size), noside (no player side).
// Never rename an id: saved setups and shared links use it.
//
// Sizes of the big instruments are the makers' own footprints (Yamaha YM-5100A,
// YV-3710, YX-500R, YCHS7018 and TP-8300R timpani, Adams Alpha 4.3). The
// malletKATs, koto and cimbalom have published sizes too; the rest is estimated
// from drum and cymbal sizes.
window.PERC = (function () {
  const STAND = '#857f77', DARK = '#3d3a37', STEEL = '#b4bbc4', BRASS = '#d9b04a', BRASS2 = '#a97f22',
    SKIN = '#f1ece0', WOOD = '#b5804e', WOOD2 = '#8a5a30', ROSE = '#8d4a2f', ROSE2 = '#6d3420';
  const f = n => Math.round(n * 10) / 10;

  // ---------- Drawing helpers ----------
  const rect = (x, y, w, h, fill, rx = 0, stroke = 'none', sw = 1) =>
    `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const circ = (x, y, r, fill, stroke = 'none', sw = 1) =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const line = (x1, y1, x2, y2, stroke = STAND, sw = 3) =>
    `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
  const path = (d, fill, stroke = 'none', sw = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  const at = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r})">${s}</g>`;
  const range = n => Array.from({ length: n }, (_, i) => i);

  const cymbal = (x, y, r) => circ(x, y, r, BRASS, BRASS2, 1.2) + circ(x, y, r * .72, 'none', BRASS2, .5) +
    circ(x, y, r * .46, 'none', BRASS2, .5) + circ(x, y, r * .2, '#ecc968', BRASS2, .7) + circ(x, y, 1.3, DARK);
  const drum = (x, y, r, shell) => range(8).map(i => {
    const a = (i + .5) * Math.PI / 4;
    return circ(x + Math.cos(a) * r * .97, y + Math.sin(a) * r * .97, Math.max(1.2, r * .07), STAND);
  }).join('') + circ(x, y, r * .95, shell, DARK, .8) + circ(x, y, r * .82, SKIN, '#c9c1b0', .8);
  const tripod = r => [90, 210, 330].map(a => line(0, 0, Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r)).join('');

  // Bars like a piano keyboard, low notes at the player's left (right in the
  // drawing), naturals nearest to the player. `first` is the lowest note.
  function bars(w, h, naturals, first, c) {
    const notes = 'CDEFGAB', start = notes.indexOf(first);
    const inner = w - 10, step = inner / naturals;
    const len = t => h * (.47 - .2 * t); // bars get shorter towards the high end
    const top = c.y || 0;
    let s = path(`M${w / 2} ${f(top - h * .5)}L${-w / 2} ${f(top - h * .31)}V${f(top + h * .31)}L${w / 2} ${f(top + h * .5)}Z`, c.frame, DARK, 1);
    for (let i = 0; i < naturals; i++) {
      const t = i / (naturals - 1), x = inner / 2 - (i + .5) * step, l = len(t);
      s += rect(x - step * .43, top - l, step * .86, l - h * .02, c.bar, .8, c.edge, .5);
      if (i < naturals - 1 && !'EB'.includes(notes[(start + i) % 7])) {
        s += rect(x - step * .93, top + h * .02, step * .86, l - h * .03, c.sharp || c.bar, .8, c.edge, .5);
      }
    }
    return s;
  }
  const mallet = (naturals, first, colours) => (w, h) => bars(w, h, naturals, first, colours);
  const ROSEWOOD = { frame: '#5a534c', bar: ROSE, sharp: ROSE2, edge: '#4a2315' };
  const METAL = { frame: '#5f666f', bar: '#d8dde3', sharp: '#c3cad2', edge: '#8d959f' };

  // d: the bowl. The frame is wider, and the pedal sticks out towards the player.
  const timpano = (d, w, h) => {
    const y = (h - d) / 2 - 3, x = w / 2 - 3;
    return [-1, 1].map(a => line(0, y - d * .28, a * x, y - d * .28, STAND, 6) + line(0, y + d * .28, a * x, y + d * .28, STAND, 6)).join('') +
      path(`M-10 ${f(y - d / 2 + 3)}L-7 ${f(-h / 2)}H7L10 ${f(y - d / 2 + 3)}Z`, STAND, DARK, .8) +
      circ(0, y, d / 2, '#b8693a', '#7c3f1d', 1.5) + circ(0, y, d / 2 - 4, SKIN, '#c9c1b0', 1) + circ(0, y, d / 2 - 11, 'none', '#ddd5c3', 1);
  };
  const kettle = (inch, cm, w, h) => ({
    c: 'timpani', n: ['Timpani ' + inch + '″', 'Pauk ' + inch + '″'], inch, tag: inch + '″', w, h, inside: true, d: () => timpano(cm, w, h)
  });
  const RED = '#7a2e22';
  const tom = (inch, r) => ({ c: 'toms', n: ['Tom ' + inch + '″', 'Tom ' + inch + '″'], tag: inch + '″', w: r * 2 + 4, h: r * 2 + 4, inside: true, d: () => tripod(r + 1) + drum(0, 0, r, RED) });
  // Rubber pads in two rows, laid out like a keyboard from C to C.
  const kat = naturals => (w, h) => {
    const step = (w - 22) / naturals, x = i => (w - 22) / 2 - 7 - (i + .5) * step;
    return rect(-w / 2, -h / 2, w, h, '#2b2a2c', 3, '#77716a', 1) + rect(w / 2 - 13, -h / 2 + 4, 9, 7, '#7fb7a4', 1) +
      range(naturals).map(i => rect(x(i) - step * .44, -h / 2 + 3, step * .88, h * .42, '#8b8f96', 1) +
        (i < naturals - 1 && i % 7 !== 2 && i % 7 !== 6 ? rect(x(i) - step * .94, h * .03, step * .88, h * .38, '#5d6168', 1) : '')).join('');
  };
  // Four rows of bars lying across, low notes (long bars) nearest to the player.
  const fourRows = (w, h) => {
    const rows = 11, step = (h - 8) / rows, wide = y => w * (.94 - .42 * (y + h / 2) / h);
    return path(`M${-w / 2} ${-h / 2}H${w / 2}L${f(w * .29)} ${h / 2}H${f(-w * .29)}Z`, '#d9c48c', WOOD2, 1) +
      range(rows).map(i => range(4).map(c => {
        const y = -h / 2 + 4 + (i + (c % 2 ? .5 : 0)) * step, l = wide(y) / 4;
        return c % 2 && i === rows - 1 ? '' : rect((1.5 - c) * l - l * .46, y, l * .92, step * .8, c % 3 ? ROSE : '#a5603a', .8, '#4a2315', .5);
      }).join('')).join('');
  };
  // Guitars lie flat, neck towards the player's left.
  const guitar = (w, h, colour, strings) => {
    const b = -w / 2, n = w * .44, r = h / 2;
    return rect(b + n - 8, -3, w - n - 8, 6, '#4a2f1d', 1) + path(`M${f(w / 2 - 18)} -4L${f(w / 2)} -6V5L${f(w / 2 - 18)} 4Z`, '#c9986a', WOOD2, .8) +
      path(`M${f(b)} 0C${f(b)} ${f(-r * 1.2)} ${f(b + n * .4)} ${f(-r * 1.1)} ${f(b + n * .55)} ${f(-r * .68)}C${f(b + n * .7)} ${f(-r * .6)} ${f(b + n * .9)} ${f(-r * .95)} ${f(b + n)} ${f(-r * .85)}L${f(b + n * .84)} -4V4L${f(b + n)} ${f(r * .8)}C${f(b + n * .85)} ${f(r * .9)} ${f(b + n * .7)} ${f(r * .6)} ${f(b + n * .55)} ${f(r * .68)}C${f(b + n * .4)} ${f(r * 1.1)} ${f(b)} ${f(r * 1.2)} ${f(b)} 0Z`, colour, DARK, 1) +
      rect(b + n * .3, -5, 4, 10, STEEL, 1) + rect(b + n * .58, -5, 5, 10, DARK, 1) +
      range(strings).map(i => { const y = (i - (strings - 1) / 2) * 5 / (strings - 1); return line(b + n * .32, y, w / 2 - 6, y, '#d8dde3', .5); }).join('');
  };
  const keys = (w, h, naturals) => rect(-w / 2, -h / 2, w, h, '#2b2a2c', 3, '#77716a', 1) + rect(-w / 2 + 4, -h / 2 + 2, w - 8, h * .48, '#fff', 1) +
    range(naturals - 1).map(i => line(-w / 2 + 4 + (i + 1) * (w - 8) / naturals, -h / 2 + 3, -w / 2 + 4 + (i + 1) * (w - 8) / naturals, h * -.03, '#999', .5)).join('') +
    rect(-15, h * .14, 30, h * .2, '#7fb7a4', 1) + range(4).map(i => circ(w / 2 - 12 - i * 8, h * .24, 2.2, STEEL)).join('');
  // Something hanging in a frame: seen from above, a beam with two feet.
  const frame = (w, h, inner) => rect(-w / 2, -h / 2, 6, h, STAND, 3) + rect(w / 2 - 6, -h / 2, 6, h, STAND, 3) + line(-w / 2 + 3, 0, w / 2 - 3, 0, DARK, 4) + inner;
  const table = (w, h, inner = '') => rect(-w / 2, -h / 2, w, h, '#4d5560', 3, DARK, 1) + rect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, '#66707d', 2) + inner;
  const seat = (w, h) => rect(-w / 2, -h / 2 + 5, w, h - 5, '#6f6a64', 5, DARK, 1) + rect(-w / 2, -h / 2, w, 6, DARK, 3);

  const KINDS = {
    marimba5: { c: 'mallets', n: ['Marimba 5 oct.', 'Marimba 5 oct.'], w: 261, h: 103, d: mallet(36, 'C', ROSEWOOD) },
    marimba43: { c: 'mallets', n: ['Marimba 4⅓ oct.', 'Marimba 4⅓ oct.'], w: 213, h: 90, d: mallet(31, 'A', ROSEWOOD) },
    vibraphone: { c: 'mallets', n: ['Vibraphone', 'Vibrafoon'], w: 143, h: 82, d: (w, h) => rect(-16, -h / 2, 32, 9, STAND, 3, DARK, .8) + bars(w, h - 8, 22, 'F', { ...METAL, y: 4 }) },
    xylophone: { c: 'mallets', n: ['Xylophone', 'Xylofoon'], w: 138, h: 75, d: mallet(26, 'F', { ...ROSEWOOD, bar: '#a5603a', sharp: '#86482a' }) },
    malletkat3: { c: 'mallets', n: ['MalletKAT 3 oct.', 'MalletKAT 3 oct.'], w: 120, h: 28, d: kat(22) },
    malletkat4: { c: 'mallets', n: ['MalletKAT 4 oct.', 'MalletKAT 4 oct.'], w: 156, h: 29, d: kat(29) },
    glockenspiel: { c: 'mallets', n: ['Glockenspiel', 'Klokkenspel'], w: 80, h: 48, d: mallet(18, 'G', { ...METAL, frame: DARK }) },
    chimes: {
      c: 'mallets', n: ['Tubular bells', 'Buisklokken'], w: 81, h: 71, d: (w, h) => frame(w, h, rect(-w / 2 + 6, -13, w - 12, 26, '#5f666f', 3) +
        range(11).map(i => circ(34 - i * 6.8, -6, 2.7, '#e6c565', BRASS2, .7) + (i < 10 && ![2, 6, 9].includes(i) ? circ(30.6 - i * 6.8, 6, 2.7, '#e6c565', BRASS2, .7) : '')).join(''))
    },
    crotales: {
      c: 'mallets', n: ['Crotales', 'Crotales'], w: 84, h: 32, d: (w, h) => rect(-w / 2, -3, w, 6, STAND, 3) +
        range(8).map(i => circ(36 - i * 10.3, -8, 5.4 - i * .2, BRASS, BRASS2, .7) + (i < 7 && i !== 2 && i !== 6 ? circ(30.8 - i * 10.3, 8, 5.2 - i * .2, BRASS, BRASS2, .7) : '')).join('')
    },

    timp32: kettle(32, 81, 95, 101), timp29: kettle(29, 74, 88, 98), timp26: kettle(26, 66, 80, 94), timp23: kettle(23, 58, 73, 83), timp20: kettle(20, 51, 65, 79),

    bassdrum: {
      c: 'drums', n: ['Concert bass drum', 'Grote trom'], w: 62, h: 98, d: (w, h) => rect(-w / 2, -h / 2 + 8, w, 6, STAND, 3) + rect(-w / 2, h / 2 - 14, w, 6, STAND, 3) +
        rect(-23, -h / 2, 46, h, '#7a2e22', 3, DARK, 1) + rect(-26, -h / 2, 6, h, WOOD, 2, WOOD2, .8) + rect(20, -h / 2, 6, h, WOOD, 2, WOOD2, .8) +
        range(7).map(i => line(-19, -42 + i * 14, 19, -42 + i * 14, STEEL, 1.6)).join('')
    },
    snare: { c: 'drums', n: ['Snare drum', 'Kleine trom'], w: 40, h: 40, d: () => tripod(19) + drum(0, 0, 18, STEEL) + line(-3, -13, -3, 13, '#d5cdbc', .7) + line(3, -13, 3, 13, '#d5cdbc', .7) },
    tenor: { c: 'drums', n: ['Tenor / field drum', 'Tenortrom'], w: 46, h: 46, d: () => tripod(22) + drum(0, 0, 20, WOOD) },
    drumkit: {
      c: 'drums', n: ['Drum kit', 'Drumstel'], w: 185, h: 170, d: () => rect(-26, 12, 52, 44, '#274d6b', 4, DARK, 1) + rect(-28, 9, 56, 5, STEEL, 2) + rect(-28, 54, 56, 5, STEEL, 2) +
        rect(-4, -12, 8, 21, STAND, 2) + drum(20, 20, 14, '#274d6b') + drum(-15, 20, 15.5, '#274d6b') + drum(-52, -18, 21, '#274d6b') + drum(34, -18, 18, STEEL) +
        cymbal(65, -12, 18) + cymbal(52, 42, 22) + cymbal(-66, 26, 26) + circ(0, -64, 17, DARK) + circ(0, -64, 13, '#5b5651')
    },
    congas: { c: 'drums', n: ['Congas', "Conga's"], w: 68, h: 36, d: () => drum(16.5, 0, 17, WOOD) + drum(-17, 0, 16, WOOD) },
    bongos: { c: 'drums', n: ['Bongos', "Bongo's"], w: 46, h: 30, d: () => tripod(14) + line(-8, 0, 8, 0, WOOD2, 6) + drum(11, 0, 11.5, WOOD) + drum(-12, 0, 10, WOOD) },
    timbales: { c: 'drums', n: ['Timbales', 'Timbales'], w: 82, h: 42, d: () => line(-15, 0, 15, 0) + drum(20, 0, 19.5, STEEL) + drum(-20, 0, 18, STEEL) + rect(-4, 5, 8, 14, DARK, 2) },
    djembe: { c: 'drums', n: ['Djembe', 'Djembé'], w: 36, h: 36, d: () => drum(0, 0, 18, WOOD2) },
    cajon: { c: 'drums', n: ['Cajón', 'Cajón'], w: 32, h: 32, d: (w, h) => rect(-w / 2, -h / 2, w, h, WOOD, 2, WOOD2, 1.2) + line(-15, 13, 15, 13, WOOD2, 1.5) + circ(0, -8, 4, WOOD2) },

    toms2: { c: 'toms', n: ['2 toms', '2 toms'], w: 72, h: 40, d: () => line(-15, 0, 15, 0) + drum(17, 0, 19, '#7a2e22') + drum(-19, 0, 16.5, '#7a2e22') },
    toms3: { c: 'toms', n: ['3 toms in a row', '3 toms op een rij'], w: 112, h: 46, d: () => line(-36, 2, 34, 2) + drum(34, -2, 20, RED) + drum(-5, 3, 17, RED) + drum(-39, -1, 15, RED) },
    toms4: { c: 'toms', n: ['4 concert toms in a row', '4 concerttoms op een rij'], w: 142, h: 48, d: () => line(-50, 3, 50, 3) + drum(50, -3, 21, '#7a2e22') + drum(11, 3, 18.5, '#7a2e22') + drum(-24, 3, 16.5, '#7a2e22') + drum(-56, -3, 15, '#7a2e22') },
    toms6: { c: 'toms', n: ['6 toms in two rows', '6 toms in twee rijen'], w: 118, h: 84, d: () => line(-36, -21, 36, -21) + line(-28, 20, 28, 20) + drum(36, -20, 20, RED) + drum(-3, -22, 17.5, RED) + drum(-38, -22, 15.5, RED) + drum(31, 21, 15, RED) + drum(1, 20, 13, RED) + drum(-26, 20, 12, RED) },
    tom8: tom(8, 10), tom10: tom(10, 13), tom12: tom(12, 15), tom13: tom(13, 16.5), tom14: tom(14, 18), tom16: tom(16, 20),
    rototoms: { c: 'toms', n: ['Rototoms', 'Rototoms'], w: 84, h: 32, d: w => rect(-w / 2, -2, w, 4, STAND, 2) + [[25, 15], [-4, 12.5], [-29, 10]].map(([x, r]) => circ(x, 0, r, STEEL, DARK, 1) + circ(x, 0, r * .84, SKIN, '#c9c1b0', .8)).join('') },
    octobans: { c: 'toms', n: ['Octobans', 'Octobans'], w: 76, h: 38, d: () => line(-26, 0, 30, 0) + range(8).map(i => drum(28.5 - (i % 4) * 17 - (i > 3 ? 7 : 0), i > 3 ? 9 : -9, 7.5, '#2c2a29')).join('') },

    suspended: { c: 'metal', n: ['Suspended cymbal', 'Hangend bekken'], w: 46, h: 46, d: () => tripod(22) + cymbal(0, 0, 22) },
    crash: { c: 'metal', n: ['Clash cymbals', 'Slagbekkens'], w: 62, h: 46, d: (w, h) => rect(-w / 2, -h / 2, w, h, '#66707d', 3, DARK, 1) + cymbal(8, 0, 22) + cymbal(-8, 0, 22) },
    hihat: { c: 'metal', n: ['Hi-hat', 'Hi-hat'], w: 38, h: 42, d: () => rect(-4, -21, 8, 14, STAND, 2) + tripod(17) + cymbal(0, 2, 18) },
    tamtam: { c: 'metal', n: ['Tam-tam', 'Tamtam'], w: 120, h: 55, d: (w, h) => frame(w, h, rect(-48, -4, 96, 8, '#8a6a2c', 4, '#5c4415', 1)) },
    gong: { c: 'metal', n: ['Gong', 'Gong'], w: 80, h: 45, d: (w, h) => frame(w, h, rect(-29, -5, 58, 10, BRASS2, 5, '#5c4415', 1) + circ(0, -5, 5, BRASS, '#5c4415', .8)) },
    triangle: { c: 'metal', n: ['Triangle', 'Triangel'], w: 32, h: 32, d: () => tripod(15) + path('M-11 8L0 -11L11 8Z', 'none', DARK, 4.4) + path('M-11 8L0 -11L11 8Z', 'none', STEEL, 2.6) },
    marktree: { c: 'metal', n: ['Mark tree', 'Windchimes'], w: 62, h: 30, d: w => tripod(14) + rect(-w / 2, -3, w, 6, WOOD2, 2) + range(18).map(i => circ(w / 2 - 4 - i * 3.2, 4.5, 1.5, BRASS, BRASS2, .4)).join('') },
    cowbells: { c: 'metal', n: ['Cowbells', 'Koebellen'], w: 60, h: 26, d: w => rect(-w / 2, -3, w, 5, STAND, 2) + range(3).map(i => path(`M${20 - i * 19 - 6} -5h12l2 ${15 - i * 2}h-16Z`, DARK, '#77716a', .8)).join('') },
    thunder: { c: 'metal', n: ['Thunder sheet', 'Donderplaat'], w: 90, h: 50, d: (w, h) => frame(w, h, path('M-36 0Q-27 -7 -18 0T0 0T18 0T36 0', 'none', STEEL, 4)) },
    brakedrum: { c: 'metal', n: ['Brake drum', 'Remtrommel'], w: 32, h: 32, d: () => tripod(15) + circ(0, 0, 13, '#6a6f76', DARK, 1) + circ(0, 0, 6, DARK) },

    temple: { c: 'small', n: ['Temple blocks', 'Tempelblokken'], w: 78, h: 30, d: w => rect(-w / 2, -2, w, 5, STAND, 2) + range(5).map(i => { const r = 8.4 - i * .8; return circ(30 - i * 15, 0, r, '#a8452f', '#5e2113', 1) + line(30 - i * 15 - r * .6, -r * .45, 30 - i * 15 + r * .6, -r * .45, '#3c140b', 1.4); }).join('') },
    woodblocks: { c: 'small', n: ['Wood blocks', 'Woodblocks'], w: 54, h: 24, d: w => rect(-w / 2, -2, w, 5, STAND, 2) + rect(3, -9, 22, 18, WOOD, 2, WOOD2, 1) + rect(-23, -7, 19, 14, WOOD, 2, WOOD2, 1) + line(6, -5, 22, -5, WOOD2, 1.5) + line(-20, -4, -7, -4, WOOD2, 1.5) },
    tambourine: { c: 'small', n: ['Tambourine', 'Tamboerijn'], w: 28, h: 28, d: () => circ(0, 0, 13, WOOD, WOOD2, 1) + circ(0, 0, 10, SKIN) + range(6).map(i => circ(Math.cos(i * 1.047) * 12, Math.sin(i * 1.047) * 12, 2.2, STEEL, DARK, .5)).join('') },
    traptable: {
      c: 'small', n: ['Table: small percussion', 'Tafel: klein slagwerk'], w: 90, h: 50, size: true, d: (w, h) => table(w, h, w < 60 || h < 36 ? '' :
        line(w / 2 - 30, -h / 2 + 10, w / 2 - 8, -h / 2 + 15, WOOD, 2) + circ(w / 2 - 29, -h / 2 + 10, 3.5, '#a8452f') + line(w / 2 - 30, -h / 2 + 19, w / 2 - 8, -h / 2 + 23, WOOD, 2) + circ(w / 2 - 29, -h / 2 + 19, 3.5, '#3f6fa0') +
        circ(-w / 2 + 18, h / 2 - 15, 9, WOOD, WOOD2, 1) + circ(-w / 2 + 18, h / 2 - 15, 6.5, SKIN))
    },
    sticktable: { c: 'small', n: ['Stick tray', 'Stokkentafel'], w: 48, h: 34, size: true, d: (w, h) => table(w, h, range(3).map(i => line(-w / 2 + 9, -h / 2 + 10 + i * 7, w / 2 - 9, -h / 2 + 10 + i * 7, WOOD, 2)).join('')) },

    koto: {
      c: 'world', n: ['Koto', 'Koto'], w: 182, h: 27, d: (w, h) => path(`M${-w / 2} ${-h / 2 + 1}Q0 ${-h / 2 - 1} ${w / 2} ${-h / 2 + 2}V${h / 2 - 2}Q0 ${h / 2 + 1} ${-w / 2} ${h / 2 - 1}Z`, '#c08a52', WOOD2, 1.2) +
        rect(-w / 2 + 9, -11, 3, 22, '#efe6d2', 1) + rect(w / 2 - 15, -10, 3, 20, '#efe6d2', 1) + range(13).map(i => line(-w / 2 + 10, -9.6 + i * 1.6, w / 2 - 13, -9 + i * 1.5, '#fbf7ec', .5)).join('') +
        range(13).map(i => rect(-38 + i * 7, 8 - i * 1.5, 2.2, 3.4, '#fffdf5', .5, '#8d8672', .5)).join('')
    },
    fourrow: { c: 'world', n: ['Four-row xylophone', 'Vierrijige xylofoon'], w: 90, h: 70, d: fourRows },
    balafon: {
      c: 'world', n: ['Balafon', 'Balafoon'], w: 115, h: 52, d: (w, h) => range(9).map(i => circ(48 - i * 12, i % 2 ? 9 : -9, 9 - i * .5, '#c98f3f', WOOD2, .8)).join('') + line(-w / 2 + 2, -15, w / 2 - 2, -19, WOOD2, 3) + line(-w / 2 + 2, 15, w / 2 - 2, 19, WOOD2, 3) +
        range(18).map(i => { const l = h - 3 - i * .9; return rect(49.5 - i * 6, -l / 2, 5, l, '#7d4a28', 1, '#4a2315', .5); }).join('')
    },
    cimbalom: {
      c: 'world', n: ['Cimbalom', 'Cimbalom'], w: 142, h: 75, d: (w, h) => path(`M${-w / 2} ${-h / 2}H${w / 2}L48.5 ${h / 2}H-48.5Z`, WOOD2, DARK, 1.5) + path(`M-61 ${-h / 2 + 5}H61L42.5 ${h / 2 - 5}H-42.5Z`, '#d3a86c', WOOD2, .8) +
        range(15).map(i => { const y = -h / 2 + 8 + i * 4.2, x = 59.5 - i * 1.15; return line(-x, y, x, y, '#f0f2f4', .7); }).join('') + line(26, -29, 17, 29, '#3d2a18', 2) + line(-34, -29, -22, 29, '#3d2a18', 2)
    },
    steelpan: { c: 'world', n: ['Steel pan', 'Steelpan'], w: 62, h: 62, d: () => tripod(29) + circ(0, 0, 28.5, STEEL, '#6f7780', 2) + range(12).map(i => circ(Math.cos(i * Math.PI / 6) * 22, Math.sin(i * Math.PI / 6) * 22, 4.9, '#dfe4e9', '#858d96', .8)).join('') + range(8).map(i => circ(Math.cos(i * Math.PI / 4) * 12, Math.sin(i * Math.PI / 4) * 12, 3.5, '#dfe4e9', '#858d96', .8)).join('') },
    handpan: { c: 'world', n: ['Handpan', 'Handpan'], w: 54, h: 54, d: () => circ(0, 0, 26, '#8a7460', '#4f4238', 1.5) + circ(0, 0, 6.5, '#a28b74', '#4f4238', .8) + range(8).map(i => circ(Math.cos(i * Math.PI / 4) * 17.5, Math.sin(i * Math.PI / 4) * 17.5, 5, '#a28b74', '#4f4238', .8)).join('') },
    taiko: { c: 'world', n: ['Taiko', 'Taiko'], w: 64, h: 64, d: () => line(-27, -27, 27, 27, WOOD2, 6) + line(-27, 27, 27, -27, WOOD2, 6) + circ(0, 0, 28, '#5e2113', DARK, 1) + range(28).map(i => circ(Math.cos(i * .2244) * 26, Math.sin(i * .2244) * 26, 1, '#e0c890')).join('') + circ(0, 0, 23.5, SKIN, '#c9c1b0', .8) },
    tabla: { c: 'world', n: ['Tabla', 'Tabla'], w: 52, h: 32, d: () => circ(11.5, 0, 14, STEEL, DARK, 1) + circ(11.5, 0, 11.5, SKIN, '#c9c1b0', .8) + circ(13.5, 2, 4.5, DARK) + circ(-14.5, 0, 10.5, WOOD, DARK, 1) + circ(-14.5, 0, 8, SKIN, '#c9c1b0', .8) + circ(-14.5, 0, 3.6, DARK) },
    waterphone: { c: 'world', n: ['Waterphone', 'Waterphone'], w: 36, h: 36, d: () => range(28).map(i => { const a = i * .2244, r = 13 + (i % 7) * .6; return line(Math.cos(a) * 11, Math.sin(a) * 11, Math.cos(a) * r, Math.sin(a) * r, BRASS2, 1); }).join('') + circ(0, 0, 12, STEEL, '#6f7780', 1) + circ(0, 0, 3.5, '#8d959f', DARK, .8) },
    bowls: { c: 'world', n: ['Singing bowls', 'Klankschalen'], w: 80, h: 40, d: (w, h) => rect(-w / 2, -h / 2, w, h, '#6b3b46', 3, '#45232b', 1) + [[22, 0, 15], [-7, -2, 11.5], [-29, 3, 8.5]].map(([x, y, r]) => circ(x, y, r, BRASS, BRASS2, 1.2) + circ(x, y, r * .8, BRASS2)).join('') },

    bassguitar: { c: 'band', n: ['Bass guitar', 'Basgitaar'], w: 115, h: 34, d: (w, h) => guitar(w, h, '#a8452f', 4) },
    guitar: { c: 'band', n: ['Electric guitar', 'Elektrische gitaar'], w: 100, h: 33, d: (w, h) => guitar(w, h, '#3f6fa0', 6) },
    doublebass: {
      c: 'band', n: ['Double bass', 'Contrabas'], w: 185, h: 68, d: () => rect(10, -3.5, 62, 7, '#2c2a29', 1) + path('M70 -4L92 -5V5L70 4Z', WOOD2, DARK, .8) +
        path('M-88 0C-88 -40 -52 -38 -38 -24C-28 -18 -22 -22 -14 -25C2 -31 16 -18 20 0C16 18 2 31 -14 25C-22 22 -28 18 -38 24C-52 38 -88 40 -88 0Z', '#9a5526', '#4a2315', 1.5) + rect(-4, -3, 30, 6, '#2c2a29', 1) + path('M-80 -3L-58 -4V4L-80 3Z', '#2c2a29') +
        rect(-40, -9, 3, 18, '#e0c08a', 1) + line(-46, -15, -30, -13, '#3c140b', 1.5) + line(-46, 15, -30, 13, '#3c140b', 1.5) + range(4).map(i => line(-60, -2.4 + i * 1.6, 82, -2.4 + i * 1.6, '#d8dde3', .5)).join('')
    },
    keyboard: { c: 'band', n: ['Keyboard / synth', 'Keyboard / synthesizer'], w: 130, h: 36, d: (w, h) => keys(w, h, 52) },
    drumpad: { c: 'band', n: ['Drum pad', 'Drumpad'], w: 38, h: 34, d: (w, h) => rect(-w / 2, -h / 2, w, h, '#2b2a2c', 3, '#77716a', 1) + range(9).map(i => rect(-16 + (i % 3) * 11, -14 + Math.floor(i / 3) * 8, 10, 7, '#6d7178', 1)).join('') + rect(-8, 11, 16, 4, '#7fb7a4', 1) },

    stand: { c: 'stage', n: ['Music stand', 'Lessenaar'], w: 52, h: 34, d: () => tripod(16) + path('M-25 1H25L23 12H-23Z', DARK, '#77716a', .8) + rect(-20, -1, 19, 11, '#fff', 0, '#bbb', .5) + rect(1, -1, 19, 11, '#fff', 0, '#bbb', .5) },
    stool: { c: 'stage', n: ['Stool', 'Kruk'], w: 36, h: 36, noside: true, d: () => circ(0, 0, 17, DARK) + circ(0, 0, 13, '#5b5651') },
    chair: { c: 'stage', n: ['Chair', 'Stoel'], w: 45, h: 48, d: seat },
    player: {
      c: 'stage', n: ['Player', 'Speler'], w: 48, h: 40, noside: true, d: () => path('M-22 2C-22 -12 22 -12 22 2C22 10 15 9 12 5H-12C-15 9 -22 10 -22 2Z', '#3f6fa0', '#27496d', 1) + circ(0, -1, 10, '#e7bd95', '#a87d57', 1) + path('M-3 9L0 13L3 9Z', '#a87d57')
    },
    conductor: { c: 'stage', n: ['Conductor', 'Dirigent'], w: 100, h: 100, inside: true, noside: true, d: (w, h) => rect(-w / 2, -h / 2, w, h, WOOD, 3, WOOD2, 2) + rect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, '#c9986a', 2) + rect(-24, -h / 2 + 10, 48, 12, DARK, 2) },
    riser: { c: 'stage', n: ['Riser', 'Podiumdeel'], w: 200, h: 100, size: true, inside: true, noside: true, d: (w, h) => rect(-w / 2, -h / 2, w, h, '#a39a8d', 1, '#6e675d', 2.5) + rect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, '#b9b1a4', 1) },
    block: { c: 'stage', n: ['Section', 'Sectie'], w: 200, h: 100, size: true, inside: true, noside: true, d: (w, h) => `<rect x="${-w / 2 + 1}" y="${-h / 2 + 1}" width="${w - 2}" height="${h - 2}" rx="12" fill="#7d8fa8" fill-opacity=".22" stroke="#7d8fa8" stroke-width="2" stroke-dasharray="9 6"/>` },
    grand: {
      c: 'stage', n: ['Grand piano', 'Vleugel'], w: 150, h: 210, d: (w, h) => path(`M-75 ${-h / 2 + 14}H75V20C75 ${h / 2 - 40} 62 ${h / 2} 30 ${h / 2}C-6 ${h / 2} -4 55 -36 42C-62 32 -75 20 -75 0Z`, '#2c2a29', '#77716a', 1.5) +
        rect(-68, -h / 2, 136, 17, '#fff', 1, DARK, 1) + range(34).map(i => line(-64 + i * 4, -h / 2 + 1, -64 + i * 4, -h / 2 + 16, '#999', .5)).join('')
    },
    piano: { c: 'stage', n: ['Upright piano', 'Piano'], w: 150, h: 62, d: (w, h) => rect(-w / 2, -h / 2 + 16, w, h - 16, '#3b2a20', 2, '#77716a', 1.2) + rect(-68, -h / 2, 136, 17, '#fff', 1, DARK, 1) + range(34).map(i => line(-64 + i * 4, -h / 2 + 1, -64 + i * 4, -h / 2 + 16, '#999', .5)).join('') },
    celesta: { c: 'stage', n: ['Celesta', 'Celesta'], w: 120, h: 60, d: (w, h) => rect(-w / 2, -h / 2 + 15, w, h - 15, WOOD2, 2, DARK, 1.2) + rect(-50, -h / 2, 100, 16, '#fff', 1, DARK, 1) + range(25).map(i => line(-48 + i * 4, -h / 2 + 1, -48 + i * 4, -h / 2 + 15, '#999', .5)).join('') },
    amp: { c: 'band', n: ['Speaker / amp', 'Box / versterker'], w: 50, h: 36, noside: true, d: (w, h) => rect(-w / 2, -h / 2, w, h, DARK, 2, '#77716a', 1) + rect(-w / 2 + 3, h / 2 - 7, w - 6, 5, '#8b857d', 1) }
  };

  const CATEGORIES = {
    mallets: ['Mallet instruments', 'Melodisch slagwerk'],
    timpani: ['Timpani', 'Pauken'],
    drums: ['Drums', 'Trommels'],
    toms: ['Toms', 'Toms'],
    metal: ['Cymbals and metal', 'Bekkens en metaal'],
    small: ['Small percussion', 'Klein slagwerk'],
    world: ['Special and world instruments', 'Bijzonder en wereldinstrumenten'],
    band: ['Band and electronics', 'Band en elektronica'],
    stage: ['Stage and other', 'Podium en overig']
  };

  // ---------- Timpani sets ----------
  // In an arc around a player standing at 0,-95, pedals towards the player.
  function arc(list) {
    return list.map(([k, x, y]) => ({ k, x, y, r: Math.round(Math.atan2(-x, y + 95) * 180 / Math.PI) }));
  }
  const four = side => arc([['timp32', 130, -25], ['timp29', 47, 25], ['timp26', -43, 25], ['timp23', -121, -20]].map(t => [t[0], t[1] * side, t[2]]));
  // The same for toms, closer to the player. 1: low on the left, -1: on the right.
  const curve = (list, r, side) => list.map(([k, a]) => ({ k, x: side * r * Math.sin(a * Math.PI / 180), y: r * Math.cos(a * Math.PI / 180), r: -side * a }));
  const TOMS4 = [['tom16', 56], ['tom14', 18], ['tom12', -17], ['tom10', -47]];
  const TOMS6 = [['tom16', 72], ['tom14', 41], ['tom13', 13], ['tom12', -13], ['tom10', -37], ['tom8', -58]];
  const SETS = {
    timpL: { c: 'timpani', n: ['Set of 4, low on the left', 'Set van 4, laag links'], items: four(1) },
    timpR: { c: 'timpani', n: ['Set of 4, low on the right', 'Set van 4, laag rechts'], items: four(-1) },
    tomsL: { c: 'toms', n: ['4 loose toms, low on the left', '4 losse toms, laag links'], items: curve(TOMS4, 68, 1) },
    tomsR: { c: 'toms', n: ['4 loose toms, low on the right', '4 losse toms, laag rechts'], items: curve(TOMS4, 68, -1) },
    toms6L: { c: 'toms', n: ['6 loose toms, low on the left', '6 losse toms, laag links'], items: curve(TOMS6, 82, 1) },
    toms6R: { c: 'toms', n: ['6 loose toms, low on the right', '6 losse toms, laag rechts'], items: curve(TOMS6, 82, -1) }
  };

  // ---------- Templates ----------
  // [kind, x, y, rotation, { l: label, p: player, w, h }], or a set.
  const put = (set, cx, cy, p) => SETS[set].items.map(i => [i.k, cx + i.x, cy + i.y, i.r, { p }]);
  const sec = (x, y, w, h, en, nl, r = 0) => ['block', x, y, r, { w, h, l: [en, nl] }];
  const TEMPLATES = {
    empty: { n: ['Empty stage', 'Leeg podium'], w: 1000, h: 600, i: [] },
    group: {
      n: ['Percussion group', 'Slagwerkgroep'], w: 1000, h: 700, i: [
        ...put('timpL', 190, 150, 5), ['bassdrum', 410, 120, 0, { p: 6 }], ['tamtam', 500, 75, 0, { p: 6 }], ['drumkit', 655, 130, 0, { p: 7 }], ['toms4', 850, 100, 0, { p: 8 }], ['snare', 775, 180, 0, { p: 8 }], ['suspended', 930, 175, 0, { p: 8 }],
        ['xylophone', 120, 345, -15, { p: 1 }], ['glockenspiel', 255, 330, 0, { p: 1 }], ['vibraphone', 880, 345, 15, { p: 4 }], ['chimes', 735, 320, 0, { p: 4 }],
        ['marimba5', 330, 500, -8, { p: 2 }], ['marimba43', 680, 500, 8, { p: 3 }],
        ['conductor', 500, 640, 0, {}]
      ]
    },
    // A British-style brass band: 25 brass in the usual seating. Percussion from
    // left to right: mallets behind the cornets, drum kit, snare drum, bass drum,
    // cymbals a2, and the timpani behind the basses and trombones.
    brass: {
      n: ['Brass band', 'Brassband'], w: 1300, h: 920, i: [
        ['vibraphone', 120, 235, -75, { p: 4 }], ['chimes', 215, 95, 0, { p: 4 }], ['xylophone', 340, 95, 0, { p: 4 }], ['glockenspiel', 465, 95, 0, { p: 4 }],
        ['drumkit', 615, 110, 0, { p: 3 }], ['snare', 745, 95, 0, { p: 2 }], ['bassdrum', 810, 110, 0, { p: 2 }], ['crash', 885, 85, 0, { p: 2, l: ['Cymbals a2', 'Bekkens a2'] }],
        ...put('timpL', 1098, 152, 1),
        sec(550, 300, 200, 95, 'B♭ basses (2)', 'Bes-bassen (2)'), sec(780, 300, 200, 95, 'E♭ basses (2)', 'Es-bassen (2)'),
        sec(470, 420, 110, 95, 'Flugelhorn (1)', 'Bugel (1)'), sec(700, 420, 310, 95, 'Tenor horns (3)', 'Althoorns (3)'),
        sec(305, 640, 380, 110, 'Solo cornets (4)', 'Solocornetten (4)', -90), sec(155, 515, 350, 110, '2nd and 3rd cornets (4)', '2e en 3e cornetten (4)', -78),
        sec(165, 755, 120, 95, 'Repiano (1)', 'Repiano (1)'), sec(165, 860, 120, 95, 'Soprano (1)', 'Sopraan (1)'),
        sec(1010, 500, 190, 110, 'Baritones (2)', 'Baritons (2)', 90), sec(1010, 705, 190, 110, 'Euphoniums (2)', 'Euphoniums (2)', 90),
        sec(1160, 465, 130, 95, 'Bass trombone (1)', 'Bastrombone (1)', 75), sec(1170, 670, 220, 110, 'Trombones (2)', 'Trombones (2)', 90),
        ['conductor', 650, 820, 0, {}]
      ]
    },
    fanfare: {
      n: ['Fanfare', 'Fanfare'], w: 1400, h: 1000, i: [
        ...put('timpL', 190, 150, 1), ['bassdrum', 420, 120, 0, { p: 2 }], ['crash', 490, 95, 0, { p: 2 }], ['tamtam', 600, 75, 0, { p: 2 }], ['snare', 720, 70, 0, { p: 3 }], ['suspended', 720, 170, 0, { p: 3 }], ['drumkit', 890, 130, 0, { p: 3 }],
        ['glockenspiel', 1040, 90, 0, { p: 4 }], ['xylophone', 1165, 90, 0, { p: 4 }], ['vibraphone', 1290, 190, 25, { p: 5 }], ['traptable', 1100, 170, 0, { p: 4 }],
        sec(700, 320, 560, 95, 'Basses', 'Bassen'), sec(700, 445, 500, 95, 'Trombones, baritones, euphoniums', 'Trombones, baritons, euphoniums'), sec(700, 570, 500, 95, 'Trumpets and horns', 'Trompetten en hoorns'),
        sec(250, 680, 480, 180, 'Flugelhorns', 'Bugels', -72), sec(1150, 680, 480, 180, 'Saxophones', 'Saxofoons', 72), ['conductor', 700, 890, 0, {}]
      ]
    },
    wind: {
      n: ['Wind band', 'Harmonieorkest'], w: 1400, h: 1000, i: [
        ...put('timpL', 190, 150, 1), ['bassdrum', 420, 120, 0, { p: 2 }], ['crash', 490, 95, 0, { p: 2 }], ['tamtam', 600, 75, 0, { p: 2 }], ['snare', 720, 70, 0, { p: 3 }], ['suspended', 720, 170, 0, { p: 3 }], ['toms4', 865, 100, 0, { p: 3 }],
        ['chimes', 1000, 90, 0, { p: 4 }], ['glockenspiel', 1100, 90, 0, { p: 4 }], ['xylophone', 1225, 90, 0, { p: 4 }], ['vibraphone', 1290, 205, 25, { p: 5 }], ['traptable', 1100, 175, 0, { p: 4 }],
        sec(700, 320, 640, 95, 'Trombones, euphoniums, basses', 'Trombones, euphoniums, bassen'), sec(700, 445, 500, 95, 'Trumpets and horns', 'Trompetten en hoorns'), sec(700, 570, 500, 95, 'Flutes, oboes, bassoons', 'Fluiten, hobo’s, fagotten'),
        sec(250, 680, 480, 180, 'Clarinets', 'Klarinetten', -72), sec(1150, 680, 480, 180, 'Saxophones', 'Saxofoons', 72), ['conductor', 700, 890, 0, {}]
      ]
    },
    symphonic: {
      n: ['Symphony orchestra', 'Symfonieorkest'], w: 1600, h: 1150, i: [
        ...put('timpL', 800, 150, 1), ['bassdrum', 570, 115, 0, { p: 2 }], ['crash', 490, 95, 0, { p: 2 }], ['tamtam', 380, 75, 0, { p: 2 }], ['snare', 1010, 65, 0, { p: 3 }], ['suspended', 1010, 165, 0, { p: 3 }], ['triangle', 1090, 75, 0, { p: 3 }],
        ['glockenspiel', 1200, 90, 0, { p: 4 }], ['xylophone', 1335, 90, 0, { p: 4 }], ['chimes', 1470, 90, 0, { p: 4 }],
        sec(800, 320, 760, 95, 'Horns, trumpets, trombones, tuba', 'Hoorns, trompetten, trombones, tuba'), sec(800, 440, 600, 95, 'Clarinets and bassoons', 'Klarinetten en fagotten'), sec(800, 560, 500, 95, 'Flutes and oboes', 'Fluiten en hobo’s'),
        sec(225, 870, 400, 200, 'First violins', 'Eerste violen', -65), sec(520, 800, 260, 170, 'Second violins', 'Tweede violen', -35), sec(1080, 800, 260, 170, 'Violas', 'Altviolen', 35), sec(1375, 870, 400, 200, 'Cellos', 'Cello’s', 65), sec(1450, 440, 200, 200, 'Double basses', 'Contrabassen'),
        ['conductor', 800, 1020, 0, {}]
      ]
    }
  };

  return { KINDS, CATEGORIES, SETS, TEMPLATES };
})();
