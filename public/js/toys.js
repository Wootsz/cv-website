// Drag in the empty space beside the page and something happens, depending on
// the theme. So far only nature has one: a bow and arrow. Arrows stick in the
// page, leave a crack, and can be pulled out and thrown.
// All positions are in page coordinates, so what is stuck scrolls along.
(function () {
  var root = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)');

  var LEN = 122;            // arrow length
  var MAX_PULL = 100;       // px of drag for a full draw
  var GRAVITY = 900;        // px/s²
  var STEP = 1 / 240;       // fixed time step, so the dotted line is exact
  var MIN_STICK = 260;      // slower than this and the arrow bounces off
  var MAX_ARROWS = 15, MAX_CRACKS = 40;

  var layer = null, panel = null;
  var arrows = [], cracks = [];
  var aim = null, grab = null;
  var frame = 0, last = 0;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function rnd(lo, hi) { return lo + Math.random() * (hi - lo); }
  function n1(v) { return Math.round(v * 10) / 10; }
  function turn(from, to) { return Math.atan2(Math.sin(to - from), Math.cos(to - from)); }

  // ---------- The page panel (body::after in themes.css) ----------
  function measure() {
    var cs = getComputedStyle(document.body, '::after');
    var w = parseFloat(cs.width), h = parseFloat(cs.height), top = parseFloat(cs.top);
    var box = document.body.getBoundingClientRect();
    panel = { cx: box.left + scrollX + box.width / 2, cy: box.top + scrollY + top + h / 2, hw: w / 2, hh: h / 2, r: parseFloat(cs.borderTopLeftRadius) || 0 };
  }
  // Distance to the edge of the panel; negative inside
  function gap(x, y) {
    var qx = Math.abs(x - panel.cx) - panel.hw + panel.r, qy = Math.abs(y - panel.cy) - panel.hh + panel.r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - panel.r;
  }
  function normal(x, y) {
    var nx = gap(x + 1, y) - gap(x - 1, y), ny = gap(x, y + 1) - gap(x, y - 1), l = Math.hypot(nx, ny) || 1;
    return { x: nx / l, y: ny / l };
  }

  // ---------- Drawing ----------
  function svg(cls, w, h, body) {
    var holder = document.createElement('div');
    holder.innerHTML = '<svg class="' + cls + '" width="' + w + '" height="' + h + '">' + body + '</svg>';
    return layer.appendChild(holder.firstChild);
  }

  // Arrow pointing right, 122 × 28, with a flint head, twine and worn feathers
  var ARROW =
    '<rect width="122" height="28" fill="transparent"/>' +
    '<path d="M4 14.6Q30 12.6 60 14.4T108 14" fill="none" stroke="#3f2a17" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M4 14Q30 12 60 13.8T108 13.4" fill="none" stroke="#8a6239" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M38 13.4h7M66 14.2h9M86 13.6h4" stroke="#5b3d20" stroke-width="1"/>' +
    '<path d="M6 13L1 4 12 5.5 15 4 25 6 31 13Z" fill="#cfc3a2" stroke="#6d5f42" stroke-width=".8"/>' +
    '<path d="M6 15L1 24 11 22.8 14 24.6 25 22 31 15Z" fill="#b3a57f" stroke="#6d5f42" stroke-width=".8"/>' +
    '<path d="M9 12L6 6M16 12L13 6M23 12L20 7M9 16L6 22M16 16L13 22M23 16L20 21" stroke="#7d6e4d" stroke-width=".8"/>' +
    '<path d="M33 11.5v5M35.5 11.5v5" stroke="#d9c58f" stroke-width="1.4"/>' +
    '<path d="M44 14C50 6 55 21 62 13S72 9 76 14" fill="none" stroke="#4d7a2c" stroke-width="1.5"/>' +
    '<path d="M53 11Q54 4 61 5 60 11 53 11ZM67 13.5Q70 21 76 19 74 13 67 13.5Z" fill="#6da33c" stroke="#3c6323" stroke-width=".6"/>' +
    '<path d="M100 14L103 7.5 109 8.4 115 11 122 14 116 17.4 108 20 103 20.4Z" fill="#7f8580" stroke="#3d423e" stroke-width="1"/>' +
    '<path d="M103 8L110 13 122 14M110 13L107 20" fill="none" stroke="#b7bdb6" stroke-width=".9"/>' +
    '<path d="M98 10.5l3 7M101 10l3 8M104 10.5l2 7" stroke="#d9c58f" stroke-width="1.5"/>';

  // Bow with its grip at 0,0, aiming right. Rough edges come from a fixed list,
  // so the wood does not flicker while you draw.
  var ROUGH = [0.4, -0.7, 0.9, -0.2, 0.7, -0.9, 0.3, 1, -0.6, 0.5, -0.3, 0.8, -0.8, 0.2, 0.6, -0.5, 0.9];
  function limb(side, pull) {
    var p = [[0, 0], [9, -28], [-6, -58], [-30 - pull * 0.2, -86 + pull * 0.13]];
    var up = [], down = [], mid = [], i, k = ROUGH.length;
    for (i = 0; i < k; i++) {
      var t = i / (k - 1), u = 1 - t;
      var b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      var d = [-3 * u * u, 3 * u * u - 6 * u * t, 6 * u * t - 3 * t * t, 3 * t * t];
      var x = 0, y = 0, dx = 0, dy = 0;
      for (var j = 0; j < 4; j++) { x += b[j] * p[j][0]; y += b[j] * p[j][1]; dx += d[j] * p[j][0]; dy += d[j] * p[j][1]; }
      var l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = 6 - 3.8 * t;
      var a = w + ROUGH[i] * 0.9, c = w + ROUGH[(i * 5 + 3) % k] * 0.9;
      mid.push([x, y * side, nx, ny * side]);
      up.push(n1(x + nx * a) + ' ' + n1((y + ny * a) * side));
      down.unshift(n1(x - nx * c) + ' ' + n1((y - ny * c) * side));
    }
    function along(off) { return 'M' + mid.map(function (m, n) { var o = off(n); return n1(m[0] + m[2] * o) + ' ' + n1(m[1] + m[3] * o); }).join('L'); }
    var out = '<path d="M' + up.concat(down).join('L') + 'Z" fill="#6b4726" stroke="#2f1d0e" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="' + along(function (n) { return 1.6 - n * 0.07; }) + '" fill="none" stroke="#a47a4a" stroke-width="1.5" stroke-dasharray="13 4 7 3"/>' +
      '<path d="' + along(function (n) { return -2 + n * 0.08; }) + '" fill="none" stroke="#3d2611" stroke-width="1" stroke-dasharray="9 5 4 6"/>' +
      '<ellipse cx="' + n1(mid[6][0]) + '" cy="' + n1(mid[6][1]) + '" rx="2.6" ry="3.4" fill="#3d2611" stroke="#8a6239"/>' +
      '<path d="' + along(function (n) { return Math.sin(n * 1.25 + side) * (8.5 - n * 0.28); }) + '" fill="none" stroke="#4d7a2c" stroke-width="2" stroke-linejoin="round"/>';
    [2, 4, 7, 9, 12, 14].forEach(function (n, q) {
      var m = mid[n], s = q % 2 ? 1 : -1, ang = Math.atan2(m[3] * s, m[2] * s) * 180 / Math.PI + 25 * s * side;
      out += '<path transform="translate(' + n1(m[0] + m[2] * s * 5) + ' ' + n1(m[1] + m[3] * s * 5) + ') rotate(' + n1(ang) + ') scale(' + (1.15 - q * 0.08) + ')" ' +
        'd="M0 0Q4 -7 14 -1 7 6 0 0ZM0 0L10 -.6" fill="' + (q % 3 ? '#6da33c' : '#8dbb4a') + '" stroke="#3c6323" stroke-width=".7"/>';
    });
    return { html: out, tip: mid[k - 1] };
  }
  function bow(pull, twang, withArrow) {
    var a = limb(1, pull), b = limb(-1, pull);
    var nock = -30 - pull * 0.9 + twang;
    return '<path d="M' + n1(a.tip[0]) + ' ' + n1(a.tip[1]) + 'L' + n1(nock) + ' 0L' + n1(b.tip[0]) + ' ' + n1(b.tip[1]) + '" fill="none" stroke="#4a3a22" stroke-width="2.6"/>' +
      '<path d="M' + n1(a.tip[0]) + ' ' + n1(a.tip[1]) + 'L' + n1(nock) + ' 0L' + n1(b.tip[0]) + ' ' + n1(b.tip[1]) + '" fill="none" stroke="#e3d5ab" stroke-width="1.3"/>' +
      a.html + b.html +
      '<path d="M-7 -11L8 -8M-7 -6L8 -3M-7 -1L8 2M-7 4L8 7M-7 9L8 11" stroke="#d1b87c" stroke-width="3.4" stroke-linecap="round"/>' +
      (withArrow ? '<g transform="translate(' + n1(nock) + ' -14)">' + ARROW + '</g>' : '');
  }

  // ---------- Flight ----------
  // An arrow is its centre x,y, its angle a and its speed vx,vy
  function tipOf(s) { return { x: s.x + Math.cos(s.a) * LEN / 2, y: s.y + Math.sin(s.a) * LEN / 2 }; }

  // One time step. Returns true when the tip goes into the panel from outside.
  function step(s) {
    s.vy += GRAVITY * STEP;
    s.x += s.vx * STEP;
    s.y += s.vy * STEP;
    if (s.spin) { s.a += s.spin * STEP; return false; }
    s.a += clamp(turn(s.a, Math.atan2(s.vy, s.vx)), -12 * STEP, 12 * STEP);
    var t = tipOf(s), g = gap(t.x, t.y);
    if (g > 2) s.armed = true;
    return s.armed && g <= 0;
  }
  // Where the tip went through the edge: back along its path until it is out
  function entry(s) {
    var t = tipOf(s), v = Math.hypot(s.vx, s.vy);
    for (var i = 0; i < 200 && gap(t.x, t.y) < 0; i++) { t.x -= s.vx / v; t.y -= s.vy / v; }
    return t;
  }
  function offScreen(s) {
    return s.x < scrollX - 150 || s.x > scrollX + innerWidth + 150 || s.y > scrollY + innerHeight + 150;
  }
  // The arrow as it leaves the bow
  function launch() {
    var c = Math.cos(aim.a), s = Math.sin(aim.a), speed = 420 + 1480 * aim.pull / MAX_PULL;
    var mid = -30 - aim.pull * 0.9 + LEN / 2;
    // Close to the page the tip can already be over it: start further back
    while (mid + LEN / 2 > 0 && gap(aim.x + c * (mid + LEN / 2), aim.y + s * (mid + LEN / 2)) < 3) mid -= 2;
    return { x: aim.x + c * mid, y: aim.y + s * mid, a: aim.a, vx: c * speed, vy: s * speed, armed: true };
  }

  function dots() {
    var s = launch(), out = '', run = 0, hit = false, i;
    var p = tipOf(s);
    for (i = 0; i < 1400 && !hit && !offScreen(s); i++) {
      hit = step(s);
      var t = tipOf(s);
      run += Math.hypot(t.x - p.x, t.y - p.y);
      p = t;
      if (run >= 15) { run = 0; out += '<circle cx="' + n1(t.x) + '" cy="' + n1(t.y) + '" r="2.6"/>'; }
    }
    if (hit) p = entry(s);
    if (hit) out += '<circle cx="' + n1(p.x) + '" cy="' + n1(p.y) + '" r="7" fill="none" stroke="#24380f" stroke-width="4.5"/><circle cx="' + n1(p.x) + '" cy="' + n1(p.y) + '" r="7" fill="none" stroke="#fffbe0" stroke-width="2"/>';
    return '<g fill="#fffbe0" stroke="#24380f" stroke-width="1.2">' + out + '</g>';
  }

  function drawAim(twang) {
    aim.el.innerHTML = (aim.shot ? '' : dots()) +
      '<g transform="translate(' + n1(aim.x) + ' ' + n1(aim.y) + ') rotate(' + n1(aim.a * 180 / Math.PI) + ')">' + bow(aim.pull, twang || 0, !aim.shot) + '</g>';
  }

  function place(s) {
    if (s.stuck) {
      var a = s.a + (s.bend || 0), back = s.depth - (s.out || 0) - LEN / 2;
      s.x = s.ex + Math.cos(a) * back;
      s.y = s.ey + Math.sin(a) * back;
      // The part of the arrow inside the page is not visible
      s.el.style.clipPath = 'inset(-20px ' + n1(s.depth - (s.out || 0)) + 'px -20px -20px)';
      s.el.style.transform = 'translate(' + n1(s.x - LEN / 2) + 'px,' + n1(s.y - 14) + 'px) rotate(' + a.toFixed(4) + 'rad)';
      return;
    }
    s.el.style.transform = 'translate(' + n1(s.x - LEN / 2) + 'px,' + n1(s.y - 14) + 'px) rotate(' + s.a.toFixed(4) + 'rad)';
  }

  function remove(list, item, fade) {
    var i = list.indexOf(item);
    if (i >= 0) list.splice(i, 1);
    if (!fade) { item.el.remove(); return; }
    item.el.classList.add('fading');
    setTimeout(function () { item.el.remove(); }, 700);
  }

  // ---------- Hitting the page ----------
  // Remember a spot by its nearest edges, so it stays put when the page resizes
  function anchor(item) {
    var left = item.ex < panel.cx, low = item.ey > panel.cy + panel.hh - 30;
    item.side = left ? -1 : 1;
    item.low = low;
    item.dx = item.ex - (panel.cx + item.side * panel.hw);
    item.dy = item.ey - (panel.cy + (low ? 1 : -1) * panel.hh);
  }
  function reanchor(list) {
    list.slice().forEach(function (it) {
      if (it.ex === undefined) return;
      it.ex = panel.cx + it.side * panel.hw + it.dx;
      it.ey = panel.cy + (it.low ? 1 : -1) * panel.hh + it.dy;
      if (Math.abs(gap(it.ex, it.ey)) > 8) remove(list, it);
      else if (it.stuck) place(it);
      else placeCrack(it);
    });
  }

  function placeCrack(c) {
    c.el.style.transform = 'translate(' + n1(c.ex) + 'px,' + n1(c.ey) + 'px) rotate(' + c.a.toFixed(3) + 'rad)';
  }
  function crack(x, y, n, force) {
    var out = '', size = 11 + 15 * force, i, count = 4 + Math.round(force * 3);
    function branch(px, py, ang, len, width) {
      var d = 'M' + n1(px) + ' ' + n1(py), steps = 4, side = null;
      for (var j = 0; j < steps; j++) {
        var a = ang + rnd(-0.55, 0.55);
        px = Math.max(0.5, px + Math.cos(a) * len / steps);
        py += Math.sin(a) * len / steps;
        d += 'L' + n1(px) + ' ' + n1(py);
        if (j === 1) side = [px, py];
      }
      out += '<path pathLength="1" d="' + d + '" transform="translate(.8 .9)" stroke="#fff" stroke-opacity=".75" stroke-width="' + width + '"/>' +
        '<path pathLength="1" d="' + d + '" stroke="#3b3020" stroke-opacity=".8" stroke-width="' + width + '"/>';
      if (width > 1 && Math.random() < 0.7) branch(side[0], side[1], ang + (Math.random() < 0.5 ? -0.8 : 0.8), len * 0.45, 0.8);
    }
    for (i = 0; i < count; i++) branch(0, 0, -1.25 + 2.5 * (i + rnd(0.2, 0.8)) / count, size * rnd(0.6, 1.1), 1.3);
    var el = svg('crack', 1, 1, '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' + out + '</g>' +
      '<path d="M-1 -' + n1(4 + 3 * force) + 'L3 -3 ' + n1(5 + 3 * force) + ' -1 4 2 2 4.5-1 ' + n1(5 + 3 * force) + 'Z" fill="#33281a"/>');
    layer.insertBefore(el, layer.firstChild);   // below the arrows
    var c = { el: el, ex: x, ey: y, a: Math.atan2(-n.y, -n.x) };
    anchor(c);
    placeCrack(c);
    cracks.push(c);
    if (cracks.length > MAX_CRACKS) remove(cracks, cracks[0], true);
  }

  function splinters(x, y, n, count) {
    if (still.matches) return;
    for (var i = 0; i < count; i++) {
      var el = svg('chip', 8, 5, '<path d="M0 2L5 0 8 3 3 5Z" fill="' + ['#8a6239', '#f4f1df', '#6da33c'][i % 3] + '" stroke="#3b3020" stroke-width=".6"/>');
      var a = Math.atan2(n.y, n.x) + rnd(-1.1, 1.1), d = rnd(25, 75), ex = x + Math.cos(a) * d, ey = y + Math.sin(a) * d;
      el.animate([
        { transform: 'translate(' + x + 'px,' + y + 'px) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + ex + 'px,' + ey + 'px) rotate(' + rnd(90, 300) + 'deg)', opacity: 1, offset: 0.45, easing: 'ease-in' },
        { transform: 'translate(' + (x + (ex - x) * 1.4) + 'px,' + (ey + rnd(50, 110)) + 'px) rotate(' + rnd(300, 600) + 'deg)', opacity: 0 }
      ], { duration: rnd(500, 850), easing: 'ease-out' }).onfinish = (function (e) { return function () { e.remove(); }; })(el);
    }
  }

  // The tip is in the page: stick, or bounce off if it was too slow or flat
  function hit(s, canBounce) {
    var speed = Math.hypot(s.vx, s.vy), t = entry(s), ux = s.vx / speed, uy = s.vy / speed;
    var n = normal(t.x, t.y), inward = -(s.vx * n.x + s.vy * n.y);
    var straight = Math.cos(s.a) * ux + Math.sin(s.a) * uy;
    if (inward < MIN_STICK || straight < 0.5) {
      if (!canBounce) return false;
      s.vx += 1.35 * inward * n.x;
      s.vy += 1.35 * inward * n.y;
      s.spin = rnd(5, 9) * (Math.random() < 0.5 ? -1 : 1);
      return false;
    }
    var force = clamp((speed - MIN_STICK) / 1600, 0, 1);
    s.stuck = true;
    s.ex = t.x; s.ey = t.y;
    s.depth = 10 + 32 * force;     // how far it goes in
    s.hold = 30 + 100 * force;     // how hard you must pull to get it out
    s.out = 0; s.bend = 0;
    s.wobble = still.matches ? 0 : 0.07 + 0.1 * force;
    s.since = 0;
    anchor(s);
    crack(t.x, t.y, n, force);
    splinters(t.x, t.y, n, 4 + Math.round(8 * force));
    s.el.classList.add('stuck');
    place(s);
    var stuck = arrows.filter(function (o) { return o.stuck; });
    if (stuck.length > MAX_ARROWS) remove(arrows, stuck[0], true);
    return true;
  }

  // ---------- Animation ----------
  function wake() {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function tick(now) {
    var dt = Math.min((now - last) / 1000, 0.05), busy = false;
    last = now;
    frame = 0;

    if (aim && aim.shot) {
      aim.t += dt;
      if (aim.t > 0.6) { aim.el.remove(); aim = null; }
      else {
        aim.pull = 0;
        drawAim(still.matches ? 0 : Math.sin(aim.t * 75) * 9 * Math.exp(-aim.t * 9));
        busy = true;
      }
    }

    if (grab && grab.free) { carry(dt); busy = true; }

    arrows.slice().forEach(function (s) {
      if (grab && grab.s === s) return;
      if (s.stuck) {
        if (!s.wobble) return;
        s.since += dt;
        var w = s.wobble * Math.exp(-s.since * 6);
        if (w < 0.002) { s.wobble = 0; s.bend = 0; } else { s.bend = Math.sin(s.since * 48) * w; busy = true; }
        s.out *= Math.exp(-dt * 25);
        if (!s.wobble) s.out = 0;
        place(s);
        return;
      }
      s.time = (s.time || 0) + dt;
      while (s.time >= STEP && !s.stuck) {
        s.time -= STEP;
        if (step(s)) hit(s, true);
      }
      if (!s.stuck && offScreen(s)) { remove(arrows, s); return; }
      if (!s.stuck) place(s);
      busy = true;
    });
    if (busy) frame = requestAnimationFrame(tick);
  }

  // ---------- Pulling an arrow out ----------
  // How far the pointer can pull this arrow back before it reaches the window edge
  function room(s, e) {
    var c = -Math.cos(s.a), n = -Math.sin(s.a);
    return Math.min(c ? (c < 0 ? -e.clientX : innerWidth - e.clientX) / c : 1e4, n ? (n < 0 ? -e.clientY : innerHeight - e.clientY) / n : 1e4);
  }
  function tug() {
    var s = grab.s, c = Math.cos(s.a), n = Math.sin(s.a);
    var dx = grab.px - grab.sx, dy = grab.py - grab.sy;
    var back = -(dx * c + dy * n), across = -dx * n + dy * c;
    var k = (Math.max(0, back) + 0.35 * Math.abs(across)) / s.hold;
    if (k >= 1) {
      // Out it comes
      splinters(s.ex, s.ey, normal(s.ex, s.ey), 5);
      s.stuck = false;
      s.bend = s.out = s.wobble = 0;
      s.ex = undefined;
      s.armed = false;
      s.el.classList.remove('stuck');
      s.el.style.clipPath = '';
      grab.free = true;
      wake();
      return;
    }
    // Still stuck: it gives a little, bends towards you and trembles
    s.out = s.depth * 0.55 * k * k;
    s.bend = -clamp(across / 500, -0.16, 0.16) + (k > 0.4 && !still.matches ? rnd(-0.02, 0.02) * k : 0);
    place(s);
  }

  // A loose arrow in the hand. Pointed at the page fast enough, it goes in.
  function carry(dt) {
    var s = grab.s, ox = s.x, oy = s.y, follow = 1 - Math.exp(-dt * 28);
    var v = handSpeed(), speed = Math.hypot(v.x, v.y);
    if (speed > 200) {
      var to = Math.atan2(v.y, v.x);
      // Pulled backwards it keeps pointing the same way, unless you really swing it
      if (speed < 1100 && Math.cos(turn(s.a, to)) < 0) to += Math.PI;
      s.a += clamp(turn(s.a, to), -13 * dt, 13 * dt);
    }
    s.x += (grab.px - Math.cos(s.a) * grab.at - s.x) * follow;
    s.y += (grab.py - Math.sin(s.a) * grab.at - s.y) * follow;
    var t = tipOf(s), g = gap(t.x, t.y);
    if (g > 12) s.armed = true;
    if (g <= 0 && s.armed) {
      s.armed = false;
      if (dt > 0) {
        s.vx = (s.x - ox) / dt; s.vy = (s.y - oy) / dt;
        if (Math.hypot(s.vx, s.vy) > 500 && hit(s, false)) { release(); return; }
      }
    }
    place(s);
  }
  // Speed of the pointer over the last moments
  function handSpeed() {
    var now = performance.now(), t = grab.trail;
    while (t.length > 1 && now - t[0].t > 90) t.shift();
    var a = t[0], b = t[t.length - 1], d = (now - a.t) / 1000;
    if (now - b.t > 90 || d < 0.008) return { x: 0, y: 0 };
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  }

  function release() { grab = null; root.classList.remove('toy-busy'); }

  // ---------- Pointer ----------
  function active() { return root.getAttribute('data-theme') === 'nature'; }

  addEventListener('pointerdown', function (e) {
    // Touch is left alone: there, a drag scrolls the page
    if (!layer || e.button !== 0 || e.pointerType === 'touch' || grab || (aim && !aim.shot)) return;
    measure();
    var x = e.clientX + scrollX, y = e.clientY + scrollY;
    var el = e.target.closest && e.target.closest('.arrow-toy.stuck');
    if (el) {
      var s = arrows.filter(function (o) { return o.el === el; })[0];
      if (!s) return;
      s.wobble = 0; s.bend = 0; s.out = 0;
      s.hold = Math.min(s.hold, Math.max(20, room(s, e) * 0.85));   // always possible to get out
      grab = { s: s, id: e.pointerId, sx: x, sy: y, px: x, py: y, trail: [{ x: x, y: y, t: performance.now() }],
        at: (x - s.x) * Math.cos(s.a) + (y - s.y) * Math.sin(s.a) };
    } else {
      if (e.target !== root && e.target !== document.body) return;
      if (e.clientX >= root.clientWidth || gap(x, y) < 4) return;   // scrollbar, or on the page
      if (aim) aim.el.remove();
      aim = { x: x, y: y, id: e.pointerId, pull: 0, a: 0, el: null };
    }
    root.classList.add('toy-busy');
    try { root.setPointerCapture(e.pointerId); } catch (err) {}
  });

  addEventListener('pointermove', function (e) {
    var x = e.clientX + scrollX, y = e.clientY + scrollY;
    if (grab && grab.id === e.pointerId) {
      grab.px = x; grab.py = y;
      grab.trail.push({ x: x, y: y, t: performance.now() });
      if (!grab.free) tug();
    } else if (aim && !aim.shot && aim.id === e.pointerId) {
      var dx = aim.x - x, dy = aim.y - y, d = Math.hypot(dx, dy);
      if (!aim.el) {
        if (d < 4) return;
        aim.el = svg('aim', 1, 1, '');
      }
      if (d > 0) aim.a = Math.atan2(dy, dx);
      aim.pull = Math.min(d, MAX_PULL);
      drawAim();
    }
  });

  addEventListener('pointerup', function (e) {
    if (grab && grab.id === e.pointerId) {
      var s = grab.s;
      if (grab.free) {
        var v = handSpeed(), f = Math.min(1, 2600 / (Math.hypot(v.x, v.y) || 1));
        s.vx = v.x * f; s.vy = v.y * f; s.time = 0;
        if (Math.hypot(s.vx, s.vy) < 120) s.spin = rnd(0.8, 1.8) * (Math.cos(s.a) < 0 ? -1 : 1);   // just dropped
      } else {
        // Not out yet, but looser than before
        s.hold *= 0.85;
        s.wobble = still.matches ? 0.001 : 0.03 + Math.abs(s.bend);
        s.since = 0;
      }
      release();
      wake();
    } else if (aim && !aim.shot && aim.id === e.pointerId) {
      if (!aim.el || aim.pull < 12) { cancelAim(); return; }
      var a = launch();
      a.el = svg('arrow-toy', LEN, 28, ARROW);
      arrows.push(a);
      place(a);
      aim.shot = true;
      aim.t = 0;
      aim.el.classList.add('gone');
      root.classList.remove('toy-busy');
      wake();
    }
  });

  function cancelAim() {
    if (aim && aim.el) aim.el.remove();
    aim = null;
    root.classList.remove('toy-busy');
  }
  function cancel() {
    if (aim && !aim.shot) cancelAim();
    if (grab) {
      if (grab.free) { grab.s.vx = grab.s.vy = 0; grab.s.spin = 1; grab.s.time = 0; } else grab.s.wobble = 0.03, grab.s.since = 0;
      release();
      wake();
    }
  }
  addEventListener('pointercancel', cancel);
  addEventListener('blur', cancel);
  addEventListener('keydown', function (e) { if (e.key === 'Escape') cancel(); });

  // ---------- Theme ----------
  function sync() {
    var on = active();
    if (on === !!layer) return;
    root.classList.toggle('toy-ready', on);
    if (on) {
      layer = document.createElement('div');
      layer.className = 'toys';
      layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
      measure();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      aim = grab = null;
      arrows = [];
      cracks = [];
      root.classList.remove('toy-busy');
      layer.remove();
      layer = null;
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    sync();
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    new ResizeObserver(function () {
      if (!layer) return;
      measure();
      reanchor(cracks);
      reanchor(arrows);
    }).observe(document.body);
  });
})();
