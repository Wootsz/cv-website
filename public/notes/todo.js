// The to-do tab. Lists are stored and synced by store.js, like notes.
import * as store from './store.js';
import { toggleTask } from './markdown.js';
import { readTodo, addItem, removeLine, clearDone, renameTodo } from './text.js';

const $ = id => document.getElementById(id);

export const words = {
  en: { todos: 'To-do', newList: 'New list', noLists: 'No lists yet.', listName: 'Name of the list', addItem: 'Add something', removeItem: 'Remove', clearDone: 'Remove ticked', deleteList: 'Delete list', listDeleted: 'List deleted.', undo: 'Undo' },
  nl: { todos: 'Taken', newList: 'Nieuwe lijst', noLists: 'Nog geen lijsten.', listName: 'Naam van de lijst', addItem: 'Iets toevoegen', removeItem: 'Weghalen', clearDone: 'Afgevinkte weghalen', deleteList: 'Lijst verwijderen', listDeleted: 'Lijst verwijderd.', undo: 'Ongedaan maken' },
};

let app; // { t, syncSoon } from app.js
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
  }).catch(console.error);
  return queue;
}

function makeCard(id) {
  const title = el('input', { type: 'text', className: 'todo-title', maxLength: 200, autocomplete: 'off' });
  title.onchange = () => change(id, body => renameTodo(body, title.value));
  title.onkeydown = e => { if (e.key === 'Enter') title.blur(); };
  const list = el('ul'), field = el('input', { type: 'text', maxLength: 500, autocomplete: 'off', enterKeyHint: 'enter' });
  const form = el('form', {}, field);
  form.onsubmit = e => {
    e.preventDefault();
    const text = field.value.trim();
    field.value = '';
    if (text) change(id, body => addItem(body, text));
  };
  const clear = el('button', { type: 'button', onclick: () => change(id, clearDone) });
  const remove = el('button', { type: 'button', onclick: () => removeList(id) });
  const item = el('section', { className: 'todo' }, title, list, form, el('div', { className: 'todo-foot' }, clear, remove));
  return { item, title, list, field, clear, remove, drawn: '' };
}

async function removeList(id) {
  await queue;
  await store.setFields(id, { deleted: Date.now() });
  app.syncSoon();
  $('todo-undo').replaceChildren(app.t('listDeleted') + ' ', el('button', { type: 'button', textContent: app.t('undo'), onclick: async () => {
    $('todo-undo').hidden = true;
    await store.setFields(id, { deleted: 0 });
    app.syncSoon();
  } }));
  $('todo-undo').hidden = false;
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
    if (c.drawn === key) continue;
    c.drawn = key;
    c.list.replaceChildren(...items.map(i => {
      const same = b => b.split('\n')[i.line] === body.split('\n')[i.line]; // not if it moved in the meantime
      const box = el('input', { type: 'checkbox', checked: i.done, onchange: () => change(id, b => same(b) ? toggleTask(b, i.line) : b) });
      const gone = el('button', { type: 'button', textContent: '×', title: t('removeItem'), onclick: () => change(id, b => same(b) ? removeLine(b, i.line) : b) });
      gone.setAttribute('aria-label', `${t('removeItem')}: ${i.text}`);
      return el('li', { className: i.done ? 'done' : '' }, el('label', {}, box, el('span', { textContent: i.text })), gone);
    }));
  }
  const items = rows.map(r => cards.get(r.id).item), box = $('todo-lists');
  if (items.length !== box.children.length || items.some((x, i) => x !== box.children[i])) box.replaceChildren(...items);
  for (const id of cards.keys()) if (!store.todos.has(id)) cards.delete(id);
  $('todo-empty').hidden = rows.length > 0;
}

/** Is something being typed here? */
export const busy = () => document.body.dataset.tab === 'todos' && document.activeElement?.matches('.todo input[type="text"]');

export function setup(from) {
  app = from;
  $('new-todo').onclick = async () => {
    const id = crypto.randomUUID();
    await store.saveBody(id, '', app.t('newList'), 'todo');
    app.syncSoon();
    draw();
    cards.get(id)?.title.select();
  };
}
