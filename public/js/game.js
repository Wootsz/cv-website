// Rewrite — a small string-rewriting puzzle.
// Each level: a start word, a target word, and rules [left, right].
// Minimum move counts ("par") were computed by breadth-first search.
(function () {
  var LEVELS = [
    { start: 'aab', target: 'baa', par: 2, rules: [['ab', 'ba']],
      en: 'One rule. Click it to replace an ab with ba.',
      nl: 'Eén regel. Klik erop om een ab door ba te vervangen.' },
    { start: 'aaaa', target: 'a', par: 3, rules: [['aa', 'b'], ['bb', 'a']],
      en: 'Rules can shorten a word. If a rule fits in more than one place, you choose where.',
      nl: 'Regels kunnen een woord korter maken. Past een regel op meer plekken, dan kies jij waar.' },
    { start: 'cab', target: '', par: 2, rules: [['ca', 'b'], ['ab', 'c'], ['bc', 'a'], ['bb', ''], ['aa', '']],
      en: 'Make the word disappear completely. ε means the empty word.',
      nl: 'Laat het woord helemaal verdwijnen. ε is het lege woord.' },
    { start: 'abc', target: 'cba', par: 3, rules: [['ab', 'ba'], ['bc', 'cb'], ['ac', 'ca']],
      en: 'Swapping neighbours is enough to reverse a word.',
      nl: 'Buren omwisselen is genoeg om een woord om te draaien.' },
    { start: 'aabb', target: 'c', par: 3, rules: [['ab', 'c'], ['ac', 'a'], ['cb', 'b'], ['aab', 'c']],
      en: 'Rules can overlap. The shortcut is not always the way through.',
      nl: 'Regels kunnen overlappen. De kortste weg is niet altijd de juiste.' },
    { start: 'aaa', target: 'bbb', par: 3, rules: [['a', 'b'], ['bb', 'a']],
      en: 'Careful: one of these rules can undo your progress.',
      nl: 'Let op: een van deze regels kan je voortgang ongedaan maken.' },
    { start: 'b', target: 'bbbb', par: 5, rules: [['b', 'ab'], ['ab', 'bab'], ['aa', 'b']],
      en: 'Grow the word. Sometimes you have to make a mess first.',
      nl: 'Laat het woord groeien. Soms moet je eerst rommel maken.' }
  ];
  var MAX_LEN = 14;

  var T = {
    en: {
      level: 'Level', of: 'of', word: 'Word', target: 'Target', rules: 'Rules',
      moves: 'Moves', par: 'best', undo: 'Undo', reset: 'Reset', next: 'Next level →',
      nomatch: 'That rule doesn’t fit anywhere in the word.',
      toolong: 'That would make the word too long — try another route.',
      where: 'This rule fits in several places. Where should it apply?',
      cancel: 'Cancel',
      stuckTitle: 'You’ve reached a normal form',
      stuck: 'No rule fits this word any more, so it can’t be rewritten further. It isn’t the target, though. Undo a move and try another route.',
      solved: function (m, p) { return m <= p ? 'Solved in ' + m + ' — that’s optimal!' : 'Solved in ' + m + ' moves. It can be done in ' + p + '.'; },
      allDone: 'You finished every level. Nicely rewritten!',
      history: 'Path'
    },
    nl: {
      level: 'Level', of: 'van', word: 'Woord', target: 'Doel', rules: 'Regels',
      moves: 'Zetten', par: 'best', undo: 'Ongedaan', reset: 'Opnieuw', next: 'Volgend level →',
      nomatch: 'Die regel past nergens in het woord.',
      toolong: 'Dan wordt het woord te lang — probeer een andere route.',
      where: 'Deze regel past op meerdere plekken. Waar wil je hem toepassen?',
      cancel: 'Annuleren',
      stuckTitle: 'Je hebt een normaalvorm bereikt',
      stuck: 'Er past geen regel meer op dit woord, dus verder herschrijven kan niet. Het is alleen niet het doelwoord. Maak een zet ongedaan en probeer een andere route.',
      solved: function (m, p) { return m <= p ? 'Opgelost in ' + m + ' — optimaal!' : 'Opgelost in ' + m + ' zetten. Het kan in ' + p + '.'; },
      allDone: 'Je hebt alle levels gehaald. Mooi herschreven!',
      history: 'Pad'
    }
  };

  var state = { level: 0, word: '', history: [], choosing: null, msg: '', msgKind: '', lastSpan: null };
  var solved = load();

  function load() {
    try { return JSON.parse(localStorage.getItem('rewrite-solved')) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem('rewrite-solved', JSON.stringify(solved)); } catch (e) {}
  }
  function lang() { return document.documentElement.getAttribute('data-lang') === 'nl' ? 'nl' : 'en'; }
  function t(k) { return T[lang()][k]; }

  function matches(word, left) {
    var out = [];
    for (var i = 0; i + left.length <= word.length; i++) {
      if (word.substr(i, left.length) === left) out.push(i);
    }
    return out;
  }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }

  function wordView(w, opts) {
    opts = opts || {};
    var box = el('div', { class: 'word' + (opts.small ? ' small' : '') + (opts.solved ? ' solved' : '') + (opts.stuck ? ' stuck' : '') });
    if (!w.length) { box.appendChild(el('span', { class: 'empty', text: 'ε' })); return box; }
    for (var i = 0; i < w.length; i++) {
      var inHl = opts.hl && i >= opts.hl[0] && i < opts.hl[0] + opts.hl[1];
      var inPop = opts.pop && i >= opts.pop[0] && i < opts.pop[0] + opts.pop[1];
      box.appendChild(el('span', { class: 'tok ' + w[i] + (inHl ? ' hl' : '') + (inPop ? ' pop' : ''), text: w[i] }));
    }
    if (opts.label) box.setAttribute('aria-label', opts.label + ': ' + w);
    return box;
  }

  function startLevel(i) {
    state.level = i;
    state.word = LEVELS[i].start;
    state.history = [];
    state.choosing = null;
    state.msg = ''; state.msgKind = ''; state.lastSpan = null;
    render();
  }

  function apply(ruleIdx, pos) {
    var L = LEVELS[state.level], r = L.rules[ruleIdx];
    var nw = state.word.slice(0, pos) + r[1] + state.word.slice(pos + r[0].length);
    if (nw.length > MAX_LEN) { state.msg = t('toolong'); state.msgKind = ''; state.choosing = null; render(); return; }
    state.history.push(state.word);
    state.word = nw;
    state.choosing = null;
    state.lastSpan = [pos, r[1].length];
    state.msg = ''; state.msgKind = '';
    if (nw === L.target) {
      var m = state.history.length;
      if (!solved[state.level] || m < solved[state.level]) solved[state.level] = m;
      save();
      state.msg = state.level === LEVELS.length - 1 ? t('solved')(m, L.par) + ' ' + t('allDone') : t('solved')(m, L.par);
      state.msgKind = 'win';
    }
    render();
  }

  function clickRule(idx, btn) {
    var L = LEVELS[state.level];
    var ms = matches(state.word, L.rules[idx][0]);
    if (!ms.length) {
      state.msg = t('nomatch'); state.msgKind = ''; state.choosing = null;
      render();
      var b = document.querySelector('[data-rule="' + idx + '"]');
      if (b) { b.classList.add('shake'); setTimeout(function () { b.classList.remove('shake'); }, 300); }
      return;
    }
    if (ms.length === 1) { apply(idx, ms[0]); return; }
    state.choosing = { rule: idx, positions: ms };
    state.msg = '';
    render();
  }

  function maxUnlocked() {
    var m = 0;
    while (m < LEVELS.length - 1 && solved[m]) m++;
    return m;
  }

  function render() {
    var root = document.getElementById('game');
    if (!root) return;
    var L = LEVELS[state.level];
    var won = state.word === L.target;
    // A normal form: no rule applies anywhere in the word
    var stuck = !won && !L.rules.some(function (r) { return matches(state.word, r[0]).length; });
    root.innerHTML = '';

    // Top: level label + level dots
    var dots = el('div', { class: 'dots', role: 'group', 'aria-label': t('level') });
    var unlocked = maxUnlocked();
    LEVELS.forEach(function (_, i) {
      var cls = (i === state.level ? 'current' : '') + (solved[i] ? ' done' : '');
      var d = el('button', { type: 'button', class: cls, 'aria-label': t('level') + ' ' + (i + 1), title: t('level') + ' ' + (i + 1), onclick: function () { startLevel(i); } });
      if (i > unlocked) d.disabled = true;
      dots.appendChild(d);
    });
    root.appendChild(el('div', { class: 'game-top' }, [
      el('span', { class: 'level', text: t('level') + ' ' + (state.level + 1) + ' ' + t('of') + ' ' + LEVELS.length }),
      dots
    ]));
    root.appendChild(el('p', { class: 'intro', text: L[lang()] }));

    // Board
    var hl = state.choosing ? null : null;
    root.appendChild(el('div', { class: 'board' }, [
      el('div', null, [el('div', { class: 'label', text: t('word') }), wordView(state.word, { pop: state.lastSpan, solved: won, stuck: stuck, label: t('word') })]),
      el('div', { class: 'arrow', 'aria-hidden': 'true', text: '→' }),
      el('div', { class: 'target-wrap' }, [el('div', { class: 'label', text: t('target') }), wordView(L.target, { label: t('target') })])
    ]));

    // Rules
    root.appendChild(el('p', { class: 'rules-label', text: t('rules') }));
    var rules = el('div', { class: 'rules' });
    L.rules.forEach(function (r, i) {
      var b = el('button', {
        type: 'button', class: 'rule' + (state.choosing && state.choosing.rule === i ? ' armed' : ''),
        'data-rule': String(i),
        'aria-label': (r[0] || 'ε') + ' → ' + (r[1] || 'ε'),
        onclick: function () { clickRule(i, b); }
      }, [wordView(r[0], { small: true }), el('span', { class: 'to', text: '→' }), wordView(r[1], { small: true })]);
      if (won || stuck) b.disabled = true;
      rules.appendChild(b);
    });
    root.appendChild(rules);

    if (stuck) {
      root.appendChild(el('div', { class: 'stuck-note' }, [
        el('p', { class: 'stuck-title', text: t('stuckTitle') }),
        el('p', { text: t('stuck') })
      ]));
    }

    // Position chooser
    if (state.choosing) {
      var len = L.rules[state.choosing.rule][0].length;
      var opts = el('div', { class: 'opts' });
      state.choosing.positions.forEach(function (p, k) {
        opts.appendChild(el('button', {
          type: 'button', class: 'choice', 'aria-label': (k + 1) + ': ' + state.word.slice(0, p) + '[' + state.word.substr(p, len) + ']' + state.word.slice(p + len),
          onclick: function () { apply(state.choosing.rule, p); }
        }, [wordView(state.word, { small: true, hl: [p, len] })]));
      });
      opts.appendChild(el('button', { type: 'button', class: 'btn', text: t('cancel'), onclick: function () { state.choosing = null; render(); } }));
      root.appendChild(el('div', { class: 'choices' }, [el('p', { text: t('where') }), opts]));
    }

    // Status + controls
    var btns = el('div', { class: 'btns' });
    var undo = el('button', { type: 'button', class: 'btn' + (stuck ? ' primary' : ''), text: t('undo'), onclick: function () {
      if (!state.history.length) return;
      state.word = state.history.pop(); state.choosing = null; state.msg = ''; state.msgKind = ''; state.lastSpan = null; render();
    } });
    if (!state.history.length) undo.disabled = true;
    btns.appendChild(undo);
    btns.appendChild(el('button', { type: 'button', class: 'btn', text: t('reset'), onclick: function () { startLevel(state.level); } }));
    if (won && state.level < LEVELS.length - 1) {
      btns.appendChild(el('button', { type: 'button', class: 'btn primary', text: t('next'), onclick: function () { startLevel(state.level + 1); } }));
    }
    root.appendChild(el('div', { class: 'status' }, [
      el('span', { text: t('moves') + ': ' + state.history.length + '  ·  ' + t('par') + ': ' + L.par }),
      btns
    ]));
    root.appendChild(el('p', { class: 'msg' + (state.msgKind === 'win' ? ' win' : ''), role: 'status', text: state.msg }));

    // Path taken
    if (state.history.length) {
      var trail = el('div', { class: 'trail', 'aria-label': t('history') });
      state.history.concat([state.word]).forEach(function (w, i) {
        if (i) trail.appendChild(el('span', { class: 'sep', text: '→' }));
        trail.appendChild(el('span', { text: w || 'ε' }));
      });
      root.appendChild(trail);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var start = maxUnlocked();
    startLevel(solved[start] ? 0 : start);
  });
  document.addEventListener('langchange', function () {
    if (state.msgKind === 'win') {
      var L = LEVELS[state.level], m = state.history.length;
      state.msg = state.level === LEVELS.length - 1 ? t('solved')(m, L.par) + ' ' + t('allDone') : t('solved')(m, L.par);
    } else if (state.msg) { state.msg = ''; }
    render();
  });
})();
