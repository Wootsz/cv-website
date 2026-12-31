// Turns a note's Markdown into page elements. It only ever creates elements
// and text, never HTML from a string, so a pasted note can't run code.
import { TAG } from './text.js';

const LIST = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TASK = /^\[([ xX])\]\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*$/;
const FENCE = /^\s*(```+|~~~+)/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;

function el(name, props, ...children) {
  const node = Object.assign(document.createElement(name), props);
  node.append(...children);
  return node;
}

// Each rule: pattern, and what to make of a match. Earliest match wins.
const INLINE = [
  [/`([^`\n]+)`/, m => el('code', {}, m[1])],
  [/!\[([^\]\n]*)\]\(image:([0-9a-f-]{36})\)/, (m, o) => o.image(m[2], m[1])],
  [/!?\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/, (m, o) => link(m[2], inline(m[1], o))],
  [/https?:\/\/[^\s<>]*[^\s<>.,;:!?'")\]]/, m => link(m[0], [m[0]])],
  [/\*\*(?=\S)(.+?\S|\S)\*\*/, (m, o) => el('strong', {}, ...inline(m[1], o))],
  [/~~(?=\S)(.+?\S|\S)~~/, (m, o) => el('del', {}, ...inline(m[1], o))],
  [/\*(?=[^\s*])([^*]*[^\s*])\*/, (m, o) => el('em', {}, ...inline(m[1], o))],
  [/(?<![\p{L}\p{N}_])_(?=[^\s_])([^_]*[^\s_])_(?![\p{L}\p{N}_])/u, (m, o) => el('em', {}, ...inline(m[1], o))],
];
const TAG_ONE = new RegExp(TAG.source, 'u');

function link(href, children) {
  return el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, ...children);
}

function tagged(text, options) {
  const m = TAG_ONE.exec(text);
  if (!m) return text ? [text] : [];
  const start = m.index + m[1].length;
  const button = el('button', { type: 'button', className: 'tag', onclick: () => options.tag(m[2].toLowerCase()) }, '#' + m[2]);
  return [text.slice(0, start), button, ...tagged(text.slice(m.index + m[0].length), options)];
}

function inline(text, options) {
  const out = [];
  while (text) {
    let best, make;
    for (const [pattern, fn] of INLINE) {
      const m = pattern.exec(text);
      if (m && (!best || m.index < best.index)) { best = m; make = fn; }
    }
    if (!best) break;
    out.push(...tagged(text.slice(0, best.index), options), make(best, options));
    text = text.slice(best.index + best[0].length);
  }
  return [...out, ...tagged(text, options)];
}

const indentOf = s => s.replace(/\t/g, '    ').length;

// options: image(id, alt) → element, tag(name), toggle(line number) or null
export function render(body, options) {
  const lines = body.split('\n');
  const root = document.createDocumentFragment();
  let i = 0;

  function list(parent, indent) {
    const ordered = /\d/.test(LIST.exec(lines[i])[2]);
    const node = el(ordered ? 'ol' : 'ul', {});
    if (ordered) node.start = parseInt(LIST.exec(lines[i])[2], 10);
    parent.append(node);
    let item;
    while (i < lines.length) {
      const m = LIST.exec(lines[i]);
      if (!m) {
        // An indented line belongs to the item above it.
        if (!item || !lines[i].trim() || !/^\s{2,}/.test(lines[i])) return;
        item.append(el('br', {}), ...inline(lines[i].trim(), options));
        i++;
        continue;
      }
      const depth = indentOf(m[1]);
      if (depth < indent) return;
      if (depth > indent + 1 && item) { list(item, depth); continue; }
      if (/\d/.test(m[2]) !== ordered) return;
      const task = TASK.exec(m[3]), number = i;
      if (task) {
        const box = el('input', { type: 'checkbox', checked: task[1] !== ' ', onchange: () => options.toggle?.(number), disabled: !options.toggle });
        item = el('li', { className: 'task' + (box.checked ? ' done' : '') });
        const label = el('span', {}, ...inline(task[2], options));
        box.setAttribute('aria-label', label.textContent);
        item.append(box, label);
      } else {
        item = el('li', {}, ...inline(m[3], options));
      }
      node.append(item);
      i++;
    }
  }

  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) {
      i++;
    } else if ((m = FENCE.exec(line))) {
      const code = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith(m[1]); i++) code.push(lines[i]);
      i++;
      root.append(el('pre', {}, el('code', {}, code.join('\n'))));
    } else if ((m = HEADING.exec(line))) {
      root.append(el('h' + Math.min(m[1].length + 1, 6), { className: 'h' + m[1].length }, ...inline(m[2], options)));
      i++;
    } else if (RULE.test(line)) {
      root.append(el('hr', {}));
      i++;
    } else if ((m = LIST.exec(line))) {
      list(root, indentOf(m[1]));
    } else if (/^\s*>/.test(line)) {
      const quote = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]); i++) quote.push(lines[i].replace(/^\s*>\s?/, ''));
      // Ticking a box inside a quote is not supported, so those are disabled.
      root.append(el('blockquote', {}, render(quote.join('\n'), { ...options, toggle: null })));
    } else {
      const p = el('p', {}, ...inline(line, options));
      for (i++; i < lines.length && lines[i].trim() && ![FENCE, HEADING, RULE, LIST, /^\s*>/].some(r => r.test(lines[i])); i++) {
        p.append(el('br', {}), ...inline(lines[i], options));
      }
      root.append(p);
    }
  }
  return root;
}

// Ticks or unticks the checkbox on a line.
export function toggleTask(body, number) {
  const lines = body.split('\n');
  lines[number] = lines[number].replace(/^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/, (_, a, x, b) => a + (x === ' ' ? 'x' : ' ') + b);
  return lines.join('\n');
}
