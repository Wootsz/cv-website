// Reads titles, previews and tags from the text of a note.
// Used by the app and by the Worker (for the phone widget).

const plain = line => line
  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/^\s*(#{1,6}\s+|>\s?|([-*+]|\d+[.)])\s+(\[[ xX]\]\s*)?)/, '')
  .replace(/\*\*|~~|`/g, '')
  .trim();

const lines = body => body.split('\n').filter(l => !/^\s*(```|---+\s*$)/.test(l)).map(plain).filter(Boolean);

export const titleOf = body => (lines(body)[0] || '').slice(0, 120);
export const snippetOf = body => lines(body).slice(1).join(' · ').slice(0, 160);

// The first lines below the title, for the cards in the overview. With
// `word` (already folded), it starts at the line where that word is.
export function previewOf(body, word = '') {
  const shown = [];
  for (const line of body.split('\n')) {
    if (/^\s*(```|---+\s*$)/.test(line)) continue;
    const text = plain(line);
    if (!text) continue;
    const task = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]/.exec(line);
    shown.push((task ? (task[1] === ' ' ? '☐ ' : '☑ ') : /^\s*[-*+]\s/.test(line) ? '• ' : '') + text);
  }
  const rest = shown.slice(1);
  const from = word ? rest.findIndex(l => fold(l).includes(word)) : 0;
  return rest.slice(from > 5 ? from : 0).slice(0, 10).join('\n').slice(0, 400);
}

const withoutCode = body => body.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`[^`\n]*`/g, ' ');

export const TAG = /(^|[\s(])#(\p{L}[\p{L}\p{N}_-]*)/gu;
export const tagsOf = body => [...new Set([...withoutCode(body).matchAll(TAG)].map(m => m[2].toLowerCase()))];

export const imagesOf = body => [...new Set([...body.matchAll(/\(image:([0-9a-f-]{36})\)/g)].map(m => m[1]))];

// For searching: no capitals or accents, so "reunie" finds "Reünie".
export const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// ---------- To-do lists ----------
// A list is a note too: a title, then lines like "- [ ] milk". The launcher app
// reads and changes that text the same way (TodoText.java).
const TASK = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+)(.*?)\s*$/;
const isTask = line => TASK.test(line);

/** The title, and the items with the line each one is on. */
export function readTodo(body) {
  const lines = body.split('\n');
  const first = lines.find(l => l.trim()) || '';
  return {
    title: isTask(first) ? '' : first.replace(/^\s*#{1,6}\s+/, '').trim(),
    items: lines.flatMap((l, line) => { const m = TASK.exec(l); return m ? [{ line, done: m[2] !== ' ', text: m[4] }] : []; }),
  };
}

/** Other text for the item that reads `was`, near `line` unless it moved. An item that's gone by now comes back. */
export function editItem(body, line, was, text) {
  const lines = body.split('\n'), to = text.replace(/\s+/g, ' ').trim();
  const reads = l => TASK.exec(l)?.[4] === was;
  const at = reads(lines[line] ?? '') ? line : lines.findIndex(reads);
  if (!to || to === was) return body;
  if (at < 0) return addItem(body, to);
  lines[at] = lines[at].replace(TASK, (_, start, done, end) => start + done + end + to);
  return lines.join('\n');
}

export function addItem(body, text) {
  const lines = body.split('\n');
  let at = lines.findLastIndex(isTask);
  if (at < 0) at = Math.max(0, lines.findLastIndex(l => l.trim()));
  lines.splice(at + 1, 0, '- [ ] ' + text.replace(/\s+/g, ' ').trim());
  return lines.join('\n');
}

export const removeLine = (body, line) => body.split('\n').filter((_, i) => i !== line).join('\n');
const isDone = l => isTask(l) && TASK.exec(l)[2] !== ' ';
export const clearDone = body => body.split('\n').filter(l => !isDone(l)).join('\n');
/** The lines of ticked items, for putBack: [[line, text]]. */
export const doneLines = body => body.split('\n').flatMap((l, i) => isDone(l) ? [[i, l]] : []);
/** Puts removed lines back where they were, or as close as possible if the list has changed since. */
export function putBack(body, removed) {
  const lines = body.split('\n');
  for (const [at, text] of removed) lines.splice(Math.min(at, lines.length), 0, text);
  return lines.join('\n');
}

export function renameTodo(body, title) {
  const lines = body.split('\n'), name = title.replace(/\s+/g, ' ').trim();
  const at = lines.findIndex(l => l.trim());
  if (at < 0) return name;
  if (isTask(lines[at])) lines.splice(at, 0, name);
  else lines[at] = name;
  return lines.join('\n');
}
