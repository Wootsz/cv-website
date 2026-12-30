// Theme picker, plus the drawn scenery behind the sunny, nature and ocean
// themes. Colours and motion live in css/themes.css. The initial theme is set
// by a tiny inline script in each page's <head>, so pages never flash.
(function () {
  var root = document.documentElement;
  var LABELS = {
    en: { theme: 'Theme', normal: 'Normal', sunny: 'Sunny', nature: 'Nature', ocean: 'Ocean', dark: 'Dark' },
    nl: { theme: 'Thema', normal: 'Normaal', sunny: 'Zonnig', nature: 'Natuur', ocean: 'Oceaan', dark: 'Donker' }
  };

  // ---------- Drawing helpers ----------
  var seed;
  function rnd(min, max) { // seeded, so the scenery is the same on every visit
    seed = (seed * 16807) % 2147483647;
    return Math.round((min + (seed / 2147483647) * (max - min)) * 10) / 10;
  }
  function pick(list) { return list[Math.floor(rnd(0, list.length - 0.1))]; }
  function times(n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i); return s; }
  function at(x, y, rot, inner) {
    return '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + rot.toFixed(1) + ')">' + inner + '</g>';
  }
  function box(cls, style, inner) { return '<div class="' + cls + '" style="' + style + '">' + (inner || '') + '</div>'; }
  function svg(viewBox, inner, extra) { return '<svg viewBox="' + viewBox + '" ' + (extra || '') + '>' + inner + '</svg>'; }
  function path(d, fill) { return '<path d="' + d + '" fill="' + fill + '"/>'; }
  function line(d, color, width) {
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round"/>';
  }
  function circle(x, y, r, fill) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>'; }
  function ground(viewBox, height, inner) {
    return '<div class="ground" style="height:' + height + '">' +
      svg(viewBox, inner, 'width="100%" height="100%" preserveAspectRatio="xMidYMax slice"') + '</div>';
  }

  // ---------- Sunny ----------
  function sun() {
    var rays = times(16, function (i) {
      return at(0, 0, i * 22.5, path(i % 2 ? 'M-5 -54L0 -76L5 -54Z' : 'M-7 -54L0 -94L7 -54Z', i % 2 ? '#ffd34d' : '#ffb81f'));
    });
    return '<g class="rays">' + rays + '</g>' + circle(0, 0, 47, '#ffb81f') + circle(0, 0, 43, '#ffd23f') +
      circle(-8, -9, 29, '#ffe27a') + circle(-15, -17, 11, '#fff3bd');
  }

  function sunflower(x, h, size) {
    var petals = times(14, function (i) {
      return at(0, 0, i * 360 / 14, path('M0 -9C8 -18 6 -30 0 -36C-6 -30 -8 -18 0 -9Z', i % 2 ? '#ffc629' : '#ffb000'));
    });
    return '<g transform="translate(' + x + ' 300)">' +
      line('M0 0Q' + (h / 14) + ' ' + (-h / 2) + ' 0 ' + -h, '#5c8f35', 6) +
      at(3, -h * 0.35, 60, leaf(44, 15, '#6fa544')) + at(3, -h * 0.5, -62, leaf(40, 14, '#5c8f35')) +
      '<g transform="translate(0 ' + -h + ') scale(' + size + ')">' + petals + circle(0, 0, 14, '#6b3f16') + circle(0, 0, 9, '#8a5522') + '</g></g>';
  }

  function sunny() {
    seed = 11;
    var out = '<div class="beams"><i></i></div>' + box('big-sun', '', svg('-100 -100 200 200', sun()));
    // Small suns, mostly in the margins beside the text
    [[4, 12, 84], [15, 40, 54], [6, 63, 70], [88, 56, 76], [80, 40, 48], [42, 1, 40]].forEach(function (s, i) {
      out += box('small-sun', 'left:' + s[0] + '%;top:' + s[1] + '%;width:' + s[2] + 'px;--d:-' + i * 1.7 + 's', svg('-100 -100 200 200', sun()));
    });
    [[1, 27, 210, 50], [72, 26, 170, 65], [22, 4, 150, 80]].forEach(function (c) {
      out += box('cloud', 'left:' + c[0] + '%;top:' + c[1] + '%;width:' + c[2] + 'px;--t:' + c[3] + 's',
        svg('0 0 200 90', '<g fill="#fff" opacity=".92"><ellipse cx="100" cy="66" rx="92" ry="22"/><circle cx="70" cy="48" r="30"/><circle cx="112" cy="38" r="36"/><circle cx="148" cy="54" r="24"/></g>'));
    });
    out += times(26, function () {
      var size = rnd(14, 38);
      return box('sparkle', 'left:' + rnd(1, 97) + '%;top:' + rnd(2, 85) + '%;width:' + size + 'px;--t:' + rnd(2.5, 5) + 's;--d:-' + rnd(0, 5) + 's',
        svg('-10 -10 20 20', path('M0 -10Q1 -1 10 0Q1 1 0 10Q-1 1 -10 0Q-1 -1 0 -10Z', '#fffbe0')));
    });
    var flowers = [[60, 175, 1.1], [135, 125, 0.85], [215, 165, 1], [300, 105, 0.75], [400, 90, 0.6], [820, 80, 0.6], [1180, 90, 0.6],
      [1290, 115, 0.8], [1375, 170, 1], [1460, 130, 0.9], [1540, 180, 1.1]];
    return out + ground('0 0 1600 300', 'clamp(170px, 32vh, 300px)',
      path('M0 190Q300 90 700 180T1600 130V300H0Z', '#f7cf62') +
      path('M0 240Q420 160 860 230T1600 200V300H0Z', '#a9c65a') +
      flowers.map(function (f) { return sunflower(f[0], f[1], f[2]); }).join('') +
      path('M0 285Q400 255 800 280T1600 272V300H0Z', '#84ad45'));
  }

  // ---------- Nature ----------
  function leaf(len, w, color) { // grows upwards from 0,0
    return path('M0 0C' + w + ' ' + -len * 0.3 + ' ' + w * 0.8 + ' ' + -len * 0.7 + ' 0 ' + -len +
      'C' + -w * 0.8 + ' ' + -len * 0.7 + ' ' + -w + ' ' + -len * 0.3 + ' 0 0Z', color);
  }
  function veinedLeaf(len, w, color) {
    return leaf(len, w, color) + line('M0 0V' + -len * 0.9, 'rgb(255 255 255 / .35)', 2) + times(4, function (i) {
      var y = -len * (0.2 + i * 0.16), dx = w * 0.5;
      return line('M' + -dx + ' ' + (y - 12) + 'L0 ' + y + 'L' + dx + ' ' + (y - 12), 'rgb(255 255 255 / .22)', 1.5);
    });
  }
  function frond(len, bend, color) {
    var n = 15, s = line('M0 0Q0 ' + -len / 2 + ' ' + bend + ' ' + -len, color, 3);
    for (var i = 2; i <= n; i++) {
      var t = i / n, x = bend * t * t, y = -len * t, size = len * 0.3 * (1.08 - t * 0.85);
      var tilt = Math.atan2(2 * bend * t, len) * 57.3;
      s += at(x, y, tilt + 62, leaf(size, size * 0.16, color)) + at(x, y, tilt - 62, leaf(size, size * 0.16, color));
    }
    return s;
  }
  function swaying(angle, seconds, x, y, inner) {
    return '<g transform="translate(' + x + ' ' + y + ')"><g class="sway" style="--a:' + angle + 'deg;--t:' + seconds + 's;transform-origin:0 0">' + inner + '</g></g>';
  }
  function fern(x, y, size, colors) {
    return times(7, function (i) {
      var a = (i - 3) * 21;
      return swaying(1.6, 4 + i * 0.5, x, y, at(0, 0, a, frond(size * (1 - Math.abs(i - 3) * 0.07), a * 0.9, colors[i % colors.length])));
    });
  }
  function bigLeafPlant(x, y, size, colors) {
    return times(6, function (i) {
      var a = (i - 2.5) * 27, stem = size * 0.45;
      return swaying(2, 5 + i * 0.4, x, y, at(0, 0, a, line('M0 0V' + -stem, '#2f6b2f', 5) +
        '<g transform="translate(0 ' + -stem + ')">' + veinedLeaf(size * 0.62, size * 0.23, colors[i % colors.length]) + '</g>'));
    });
  }
  function vine(len) {
    var s = line('M40 0Q55 ' + len / 3 + ' 40 ' + len / 2 + 'T40 ' + len, '#4a7d3a', 3);
    for (var y = 14, i = 0; y < len; y += 19, i++) {
      s += at(40 + Math.sin(y / len * 6.28) * 7, y, i % 2 ? 118 : -118, leaf(rnd(24, 34), 11, pick(['#3f8a3c', '#5aa84c', '#2f7434', '#79bd5f'])));
    }
    return s;
  }
  function daisy(x, y, color) {
    return line('M' + x + ' 300V' + y, '#3f8a3c', 3) + at(x, y, 0, times(8, function (i) {
      return at(0, 0, i * 45, leaf(14, 5, color));
    }) + circle(0, 0, 4.5, '#ffcf3f'));
  }

  function nature() {
    seed = 23;
    var greens = ['#2f7d38', '#469a45', '#25692f', '#5fb054'], out = '';
    // Soft bushes in the distance
    out += ground('0 0 1600 400', '55vh', times(26, function (i) {
      return circle(i * 66, 330 + rnd(-45, 40), rnd(70, 125), pick(['#8cc67c', '#7dbb70', '#9bd18a']));
    }) + times(24, function (i) {
      return circle(i * 72, 400 + rnd(-30, 20), rnd(60, 100), pick(['#61a95a', '#6db265', '#579f53']));
    }));
    // Vines hanging from the top
    out += times(20, function (i) {
      var side = i % 2, x = side ? 100 - rnd(0, 25) : rnd(-2, 22), len = Math.round(rnd(130, 400) * (1 - Math.min(x, 100 - x) / 45));
      return box('sway hang', 'top:-6px;left:' + x.toFixed(1) + '%;width:80px;--a:' + rnd(1, 3) + 'deg;--t:' + rnd(4, 8) + 's', svg('0 0 80 ' + len, vine(len)));
    });
    // Big plants on both sides
    var plants = fern(130, 600, 390, greens) + bigLeafPlant(300, 610, 270, ['#3c9148', '#2c7a3b', '#54a852']) + fern(20, 610, 270, ['#79bd5f', '#5aa84c']);
    out += box('', 'left:-60px;bottom:-10px;width:clamp(210px,32vw,520px)', svg('0 0 420 600', plants));
    out += box('', 'right:-60px;bottom:-10px;width:clamp(210px,32vw,520px);transform:scaleX(-1)', svg('0 0 420 600',
      bigLeafPlant(110, 600, 400, ['#2c7a3b', '#469a45', '#25692f']) + fern(290, 610, 290, ['#5fb054', '#469a45', '#79bd5f'])));
    // Grass and flowers in front
    out += ground('0 0 1600 300', '190px', times(230, function (i) {
      var x = i * 7 + rnd(-4, 4), h = rnd(35, 95), lean = rnd(-22, 22);
      return path('M' + (x - 4) + ' 300Q' + x + ' ' + (300 - h / 2) + ' ' + (x + lean) + ' ' + (300 - h) + 'Q' + (x + 5) + ' ' + (300 - h / 2) + ' ' + (x + 5) + ' 300Z', pick(greens));
    }) + times(24, function (i) { return daisy(30 + i * 67 + rnd(-20, 20), 300 - rnd(55, 110), pick(['#fff', '#fff', '#ffd9ec', '#f7b7d5'])); }));
    out += times(14, function (i) {
      return box('falling', 'left:' + rnd(1, 97) + '%;width:18px;--t:' + rnd(13, 24) + 's;--d:-' + rnd(0, 24) + 's;--y:' + (8 + i * 6) + 'vh',
        svg('-12 -30 24 30', leaf(30, 11, pick(['#5fb054', '#8ccf6c', '#c9d65a', '#469a45']))));
    });
    [['5', 55, '#ff9f45'], ['78', 48, '#7f8cf0'], ['84', 30, '#f58ab8']].forEach(function (b, i) {
      var wing = path('M0 0C10 -26 34 -26 30 -6C28 4 10 6 0 0ZM0 0C16 0 24 10 18 19C12 24 2 14 0 0Z', b[2]);
      out += box('butterfly', 'left:' + b[0] + '%;top:' + b[1] + '%;width:44px;--d:-' + i * 7 + 's',
        svg('-34 -30 68 60', '<g class="wing">' + wing + '</g><g transform="scale(-1 1)"><g class="wing">' + wing + '</g></g>' + line('M0 -9V13', '#3a2c20', 4)));
    });
    return out;
  }

  // ---------- Ocean ----------
  function eye(x, y, r) { return circle(x, y, r, '#fff') + circle(x + r * 0.25, y, r * 0.55, '#13202b'); }
  var FISH = {
    // All fish face right
    striped: function (c) {
      return path('M-32 0L-62 -21Q-53 0 -62 21Z', c[1]) +
        path('M-14 -17Q2 -38 22 -17Z', c[1]) + path('M-8 17Q2 32 14 18Z', c[1]) +
        path('M-40 0C-20 -29 25 -27 46 0C25 27 -20 29 -40 0Z', c[0]) +
        line('M17 -16Q23 0 17 16', '#fff', 6) + line('M-9 -17Q-3 0 -9 17', '#fff', 6) +
        path('M-2 4Q-14 0 -15 11Q-6 14 -2 4Z', c[1]) + eye(31, -5, 4.5);
    },
    angel: function (c) {
      return path('M-24 0L-50 -17Q-43 0 -50 17Z', c[1]) +
        path('M12 -24Q-14 -62 -40 -58Q-22 -40 -20 -10Z', c[1]) + path('M12 24Q-14 62 -40 58Q-22 40 -20 10Z', c[1]) +
        path('M-30 0Q0 -42 38 0Q0 42 -30 0Z', c[0]) +
        line('M10 -17Q14 0 10 17', c[2], 5) + line('M-8 -15Q-4 0 -8 15', c[2], 5) + eye(24, -4, 4);
    },
    slim: function (c) {
      return path('M-34 0L-54 -13L-48 0L-54 13Z', c[1]) +
        path('M-6 -9Q4 -20 16 -9Z', c[1]) + path('M-42 0C-15 -15 25 -14 44 0C25 14 -15 15 -42 0Z', c[0]) +
        line('M-28 1Q-3 1 22 1', c[2], 4) + eye(32, -2, 3.2);
    }
  };
  // The fish are moved by script: each one bends along a wave that runs from
  // head to tail, and steers along a gently winding route.
  var swimmers = [];
  function fish(kind, colors, top, width, seconds, left, i, lag, dy) {
    swimmers.push({ top: top, width: width, speed: 1500 / seconds, dir: left ? -1 : 1, i: i, lag: lag || 0, dy: dy || 0 });
    return box('fish', 'width:' + width + 'px', svg('-64 -62 112 124', FISH[kind](colors)));
  }
  function school(top, seconds, left, i) { // followers swim the leader's route, a little later
    return [[0, 0], [42, -17], [40, 18], [85, -3], [88, -31], [82, 29], [128, 12]].map(function (p) {
      return fish('slim', ['#ffe071', '#f5b52e', '#fff6cf'], top, 56, seconds, left, i, p[0], p[1]);
    }).join('');
  }

  var frame = 0;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  function bend(x, y, phase) {
    var u = Math.max(0, (34 - x) / 90), wave = phase + x * 0.055, high = Math.abs(y) - 24;
    var bx = x, by = y + (0.6 + 6 * u * u) * Math.sin(wave);
    if (x < -20) bx -= (x + 20) * 0.14 * (1 + Math.cos(wave));       // tail turning towards and away from you
    if (high > 0) bx += high * 0.2 * Math.sin(phase * 0.5 - high * 0.05); // long fins trail behind
    return [bx, by];
  }

  function swim(scene) {
    var fishes = swimmers.map(function (f, n) {
      var el = scene.querySelectorAll('.fish')[n];
      f.el = el;
      f.paths = Array.prototype.map.call(el.querySelectorAll('path'), function (p) {
        var d = p.getAttribute('d');
        return { el: p, letters: d.split(/-?[\d.]+(?: ?-?[\d.]+)?/), points: (d.match(/-?[\d.]+/g) || []).map(Number) };
      });
      f.eyes = Array.prototype.map.call(el.querySelectorAll('circle'), function (c) {
        return { el: c, x: +c.getAttribute('cx'), y: +c.getAttribute('cy') };
      });
      return f;
    });

    var t = Date.now() / 1000 % 86400, last = 0; // clock time, so fish swim on from page to page
    function draw(now) {
      t += Math.min(0.05, (now - last) / 1000); // after a stall or a hidden tab, carry on instead of leaping
      last = now;
      var w = scene.clientWidth, h = scene.clientHeight, span = w + 460;
      fishes.forEach(function (f, n) {
        // Glide: surge a little, never stop. Followers use the leader's time minus their lag.
        var s = t - f.lag / f.speed, a = 0.5 + (f.i % 4) * 0.09, b = f.i * 2.1;
        var x = ((f.i * 0.37 % 1) * span + f.speed * (s + 0.55 * Math.sin(a * s + b) / a)) % span;
        if (x < 0) x += span;
        var vx = f.speed * (1 + 0.55 * Math.cos(a * s + b));
        var rise = Math.min(46, h * 0.05), c = 0.21 + (f.i % 3) * 0.05;
        var y = f.top / 100 * h + rise * (Math.sin(c * s + b) + 0.35 * Math.sin(2.3 * c * s + b * 2)) + f.dy + (f.lag ? 4 * Math.sin(0.9 * t + n) : 0);
        var vy = rise * c * (Math.cos(c * s + b) + 0.8 * Math.cos(2.3 * c * s + b * 2));
        var pitch = Math.atan2(vy, vx) * 57.3 * 0.8;
        var left = f.dir > 0 ? x - 230 : w + 230 - x - f.width;
        f.el.style.transform = 'translate3d(' + left.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scaleX(' + f.dir + ') rotate(' + pitch.toFixed(2) + 'deg)';
        if (left > w || left < -f.width) return; // out of view

        // Tail beats quicken as the fish surges
        var rate = 1.5 + 330 / f.width, phase = rate * (t + 0.3 * Math.sin(a * s + b) / a) + n * 1.7;
        f.paths.forEach(function (p) {
          var d = p.letters[0];
          for (var k = 0; k < p.points.length; k += 2) {
            var q = bend(p.points[k], p.points[k + 1], phase);
            d += q[0].toFixed(1) + ' ' + q[1].toFixed(1) + (p.letters[k / 2 + 1] || ' ');
          }
          p.el.setAttribute('d', d);
        });
        f.eyes.forEach(function (e) { e.el.setAttribute('cy', bend(e.x, e.y, phase)[1].toFixed(1)); });
      });
      if (!calm.matches) frame = requestAnimationFrame(draw);
    }
    draw(performance.now());
  }
  function kelp(x, h, color) {
    var d = 'M0 0', leaves = '', side = 1;
    for (var y = 0; y < h; y += 30) {
      d += 'q' + side * 11 + ' -15 0 -30';
      leaves += at(side * 4, -y - 15, side * 48, leaf(38, 8, color));
      side = -side;
    }
    return swaying(4, rnd(4, 7), x, 420, line(d, color, 5) + leaves);
  }
  function coral(x, y, len, angle, width, color, depth) {
    var a = angle * Math.PI / 180, x2 = x + Math.sin(a) * len, y2 = y - Math.cos(a) * len;
    var s = line('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1), color, width);
    if (depth) [-26, 24].forEach(function (turn) { s += coral(x2, y2, len * 0.76, angle + turn + rnd(-7, 7), width * 0.76, color, depth - 1); });
    return s;
  }

  function ocean() {
    seed = 37;
    swimmers = [];
    var out = times(7, function (i) {
      return box('ray', 'left:' + (i * 15 + rnd(-4, 4)).toFixed(1) + '%;width:' + rnd(3, 8) + 'vw;--k:' + (-22 + i * 5) + 'deg;--t:' + rnd(5, 10) + 's;--d:-' + rnd(0, 8) + 's');
    });
    var orange = ['#ff8a3d', '#e8641b'], blue = ['#4f8dff', '#ffd23f'], pink = ['#ff7fa8', '#d9507e'];
    var yellow = ['#ffd84d', '#f0a818', '#2b3f57'], silver = ['#d9ecf5', '#a9cbdc', '#6fa3bd'], purple = ['#b79bff', '#8a68e0', '#efe6ff'];
    [['striped', orange, 13, 104, 44, 0], ['angel', yellow, 27, 110, 58, 1], ['slim', silver, 6, 84, 30, 1], ['striped', blue, 50, 124, 52, 0],
      ['angel', purple, 62, 96, 64, 0], ['striped', pink, 38, 82, 38, 1], ['slim', silver, 72, 92, 34, 0], ['striped', orange, 78, 74, 46, 1],
      ['angel', yellow, 2, 74, 50, 0]].forEach(function (f, i) { out += fish(f[0], f[1], f[2], f[3], f[4], f[5], i); });
    out += school(20, 48, 0, 4) + school(56, 60, 1, 7);
    out += times(26, function (i) {
      var size = rnd(6, 26);
      return box('bubble', 'left:' + rnd(1, 98) + '%;width:' + size + 'px;height:' + size + 'px;--t:' + rnd(9, 20) + 's;--d:-' + rnd(0, 20) + 's;--y:-' + (i * 4) + 'vh');
    });
    var weeds = '';
    [30, 75, 115, 190, 330, 480, 1130, 1290, 1420, 1485, 1530, 1575].forEach(function (x) {
      var edge = Math.min(x, 1600 - x);
      weeds += kelp(x, Math.max(90, rnd(250, 360) - edge * 0.45), pick(['#1f8a62', '#2fa36b', '#16735a', '#5cb85c']));
    });
    return out + ground('0 0 1600 420', 'clamp(260px, 48vh, 460px)',
      path('M0 370Q350 310 800 360T1600 340V420H0Z', '#a58f63') + weeds +
      coral(255, 400, 48, -4, 15, '#ff7f6b', 4) + coral(410, 408, 30, 5, 10, '#ffb15c', 4) + coral(780, 412, 24, 0, 9, '#ff8fb8', 3) +
      coral(1205, 408, 32, 3, 11, '#ff8fb8', 4) + coral(1350, 400, 50, -3, 15, '#c58bff', 4) +
      path('M0 402Q300 372 760 398T1600 384V420H0Z', '#dcc48d') +
      at(620, 404, 12, times(5, function (i) { return at(0, 0, i * 72, leaf(17, 7, '#ff8a4c')); })) +
      at(1040, 402, -10, times(5, function (i) { return at(0, 0, i * 72, leaf(14, 6, '#ff6f7d')); })));
  }

  // ---------- Applying a theme ----------
  var SCENES = { sunny: sunny, nature: nature, ocean: ocean };

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    cancelAnimationFrame(frame);
    var old = document.querySelector('.scene');
    if (old) old.remove();
    if (SCENES[theme]) {
      var scene = document.createElement('div');
      scene.className = 'scene';
      scene.setAttribute('aria-hidden', 'true');
      scene.innerHTML = SCENES[theme]();
      document.body.appendChild(scene);
      if (theme === 'ocean') swim(scene);
    }
  }

  // Scenic themes add space above the page; keep the text being read in place.
  function switchTheme(theme) {
    var main = document.querySelector('main'), before = main.getBoundingClientRect().top;
    var scrolled = window.scrollY > 0;
    applyTheme(theme);
    if (scrolled) window.scrollBy(0, main.getBoundingClientRect().top - before);
  }

  function label(select) {
    var words = LABELS[root.getAttribute('data-lang') === 'nl' ? 'nl' : 'en'];
    select.setAttribute('aria-label', words.theme);
    Array.prototype.forEach.call(select.options, function (o) { o.textContent = words[o.value]; });
  }

  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  function chosenTheme() { // the stored choice, else what the system prefers
    var t;
    try { t = localStorage.getItem('theme'); } catch (e) {}
    return LABELS.en.hasOwnProperty(t) && t !== 'theme' ? t : systemDark.matches ? 'dark' : 'normal';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var select = document.querySelector('.theme-select');
    applyTheme(root.getAttribute('data-theme') || 'normal');
    if (!select) return;
    select.value = root.getAttribute('data-theme');
    label(select);
    select.addEventListener('change', function () {
      try { localStorage.setItem('theme', select.value); } catch (e) {}
      switchTheme(select.value);
    });
    document.addEventListener('langchange', function () { label(select); });

    // Follow a choice made on another page (Back button), in another tab, or in the system.
    function sync() {
      var theme = chosenTheme();
      if (theme !== root.getAttribute('data-theme')) switchTheme(theme);
      select.value = theme;
    }
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    systemDark.addEventListener('change', sync);
    calm.addEventListener('change', function () { applyTheme(root.getAttribute('data-theme')); });
  });
})();
