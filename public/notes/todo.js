// The to-do tab. Lists are stored and synced by store.js, like notes.
import * as store from './store.js';
import { pop, arrive, offerUndo, hideUndo } from './ui.js';
import { toggleTask } from './markdown.js';
import { readTodo, addItem, editItem, removeLine, doneLines, putBack, renameTodo } from './text.js';

const $ = id => document.getElementById(id);

export const words = {
  en: { todos: 'To-do', newList: 'New list', noLists: 'No lists yet.', listName: 'Name of the list', addItem: 'Add something', removeItem: 'Remove', clearDone: 'Remove ticked', deleteList: 'Delete list', listDeleted: 'List deleted.', itemsRemoved: (name, n) => name ? `“${name}” removed` : n === 1 ? '1 item removed' : `${n} items removed`, editTodo: 'Change', deletedLists: n => `Deleted lists (${n})`, noName: 'No name' },
  nl: { todos: 'Taken', newList: 'Nieuwe lijst', noLists: 'Nog geen lijsten.', listName: 'Naam van de lijst', addItem: 'Iets toevoegen', removeItem: 'Verwijderen', clearDone: 'Afgevinkte verwijderen', deleteList: 'Lijst verwijderen', listDeleted: 'Lijst verwijderd.', itemsRemoved: (name, n) => name ? `“${name}” verwijderd` : n === 1 ? '1 item verwijderd' : `${n} items verwijderd`, editTodo: 'Wijzigen', deletedLists: n => `Verwijderde lijsten (${n})`, noName: 'Zonder naam' },
};

let app; // { t, say, daysLeft, syncSoon } from app.js
const cards = new Map(); // id → its elements. They stay, so typing isn't disturbed by a sync.
let queue = Promise.resolve();

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

/** Changes the text as it is at that moment, one change after the other. */
function change(id, how) {
  queue = queue.then(async () => {
    const before = store.todos.get(id)?.body;
    if (before === undefined) return;
    const after = how(before);
    if (after !== before) await store.saveBody(id, before, after, 'todo');
    app.syncSoon();
    return true;
  }).catch(e => { console.error(e); app.say(app.t('saveFailed')); return false; });
  return queue;
}

function makeCard(id) {
  const title = el('input', { type: 'text', className: 'todo-title', maxLength: 200, autocomplete: 'off' });
  title.onchange = () => change(id, body => renameTodo(body, title.value));
  title.onkeydown = e => { if (e.key === 'Enter') field.focus(); };
  const list = el('ul'), field = el('input', { type: 'text', maxLength: 500, autocomplete: 'off', enterKeyHint: 'enter' });
  const form = el('form', {}, field);
  form.onsubmit = e => {
    e.preventDefault();
    const text = field.value.trim();
    field.value = '';
    if (text) change(id, body => addItem(body, text)).then(saved => {
      if (!saved) { field.value ||= text; return; }
      draw();
      arrive(list.lastElementChild);
    });
  };
  const clear = el('button', { type: 'button', onclick: () => removeItems(id, doneLines) });
  const remove = el('button', { type: 'button', className: 'danger', onclick: () => removeList(id) });
  const item = el('section', { className: 'todo' }, title, list, form, el('div', { className: 'todo-foot' }, remove, clear));
  return { item, title, list, field, clear, remove, drawn: '' };
}

/** Removes the lines that `which` finds, and offers to put them back. */
async function removeItems(id, which, name) {
  let removed = [];
  const saved = await change(id, body => {
    removed = which(body);
    return removed.reduceRight((b, [line]) => removeLine(b, line), body);
  });
  if (saved && removed.length) offerUndo(app.t('itemsRemoved')(name, removed.length), () => change(id, body => putBack(body, removed)));
}

async function removeList(id) {
  await queue;
  await store.setFields(id, { deleted: Date.now() });
  app.syncSoon();
  offerUndo(app.t('listDeleted'), async () => { await store.setFields(id, { deleted: 0 }); app.syncSoon(); });
}

let ticked = ''; // the item that was just ticked
let pressed = 0; // timer while a tap or click is going on
function holdStill() {
  const release = wait => { clearTimeout(pressed); pressed = setTimeout(() => { pressed = 0; draw(); }, wait); };
  addEventListener('mousedown', () => release(1000), true); // a phone sends these for a tap, too
  addEventListener('mouseup', () => { if (pressed) release(50); }, true); // the click comes right after
}

export function draw() {
  if (document.body.dataset.tab !== 'todos') return;
  const { t } = app;
  const rows = [...store.todos.values()].filter(r => !r.deleted && !r.purged).sort((a, b) => a.created - b.created);
  for (const { id, body } of rows) {
    if (!cards.has(id)) cards.set(id, makeCard(id));
    const c = cards.get(id), { title, items } = readTodo(body);
    if (document.activeElement !== c.title) c.title.value = title;
    c.title.placeholder = t('listName');
    c.title.setAttribute('aria-label', t('listName'));
    c.field.placeholder = t('addItem');
    c.field.setAttribute('aria-label', t('addItem'));
    c.clear.textContent = t('clearDone');
    c.clear.hidden = !items.some(i => i.done);
    c.remove.textContent = t('deleteList');
    const key = JSON.stringify([items, t('removeItem')]);
    // Not while an item is being changed, nor halfway through a tap: that would lose the tap.
    if (c.drawn === key || pressed || c.list.querySelector('input[type="text"]')) continue;
    c.drawn = key;
    c.list.replaceChildren(...items.map(i => {
      const same = b => readTodo(b).items.some(x => x.line === i.line && x.text === i.text && x.done === i.done); // not if it moved in the meantime
      const box = el('input', { type: 'checkbox', checked: i.done, onchange: () => { ticked = id + i.line; change(id, b => same(b) ? toggleTask(b, i.line) : b); } });
      const gone = el('button', { type: 'button', textContent: '×', title: t('removeItem'), onclick: () => removeItems(id, b => same(b) ? [[i.line, b.split('\n')[i.line]]] : [], i.text) });
      gone.setAttribute('aria-label', `${t('removeItem')}: ${i.text}`);
      box.setAttribute('aria-label', i.text);
      const text = el('button', { type: 'button', className: 'todo-text', textContent: i.text, title: t('editTodo'), onclick: () => editText(id, i, text) });
      if (ticked === id + i.line) {
        ticked = '';
        queueMicrotask(() => { pop(box, { transform: 'scale(.7)' }); pop(text, { opacity: .4 }); box.focus({ preventScroll: true }); }); // this box replaces the one that was tapped
      }
      return el('li', { className: i.done ? 'done' : '' }, el('label', {}, box), text, gone);
    }));
  }
  const items = rows.map(r => cards.get(r.id).item), box = $('todo-lists');
  if (items.length !== box.children.length || items.some((x, i) => x !== box.children[i])) box.replaceChildren(...items);
  for (const id of cards.keys()) if (!store.todos.has(id)) cards.delete(id);
  $('todo-empty').hidden = rows.length > 0;
  drawTrash();
}

// Turns an item into a field. Enter or leaving it saves; Escape doesn't.
function editText(id, item, button) {
  const field = el('input', { type: 'text', value: item.text, maxLength: 500, autocomplete: 'off', enterKeyHint: 'done' });
  field.setAttribute('aria-label', app.t('editTodo'));
  let done = false;
  const finish = save => {
    if (done) return;
    done = true;
    const was = item.text, text = field.value.replace(/\s+/g, ' ').trim();
    if (save && text) button.textContent = item.text = text;
    field.replaceWith(button);
    cards.get(id).drawn = ''; // something may have come in while typing
    if (save) change(id, body => editItem(body, item.line, was, text)).then(draw);
    else draw();
  };
  field.onblur = () => finish(true);
  field.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') finish(false);
  };
  button.replaceWith(field);
  field.focus();
}

// Lists deleted in the last 30 days. After that the server removes them for good.
function drawTrash() {
  const { t } = app, box = $('todo-trash');
  const rows = [...store.todos.values()].filter(r => r.deleted && !r.purged).sort((a, b) => b.deleted - a.deleted);
  box.hidden = !rows.length;
  if (!rows.length) box.open = false;
  box.querySelector('summary').textContent = t('deletedLists')(rows.length);
  box.querySelector('ul').replaceChildren(...rows.map(r => {
    const { title, items } = readTodo(r.body);
    return el('li', {}, el('span', {}, title || t('noName'), el('small', { textContent: [items.slice(0, 3).map(i => i.text).join(', '), app.daysLeft(r)].filter(Boolean).join(' · ') })),
      el('button', { type: 'button', textContent: t('restore'), onclick: async () => {
        hideUndo();
        await store.setFields(r.id, { deleted: 0 });
        app.syncSoon();
      } }));
  }));
}

/** Is something being typed here? */
export const busy = () => document.body.dataset.tab === 'todos' && document.activeElement?.matches('.todo input[type="text"]');

export function setup(from) {
  app = from;
  holdStill();
  $('new-todo').onclick = async () => {
    const id = crypto.randomUUID();
    await store.saveBody(id, '', app.t('newList'), 'todo');
    app.syncSoon();
    draw();
    arrive(cards.get(id)?.item);
    cards.get(id)?.title.select();
  };
}
