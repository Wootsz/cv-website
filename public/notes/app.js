// The notes app: what's on screen. Storage and syncing are in store.js.
import * as store from './store.js';
import { render, toggleTask } from './markdown.js';
import { titleOf, previewOf, tagsOf, imagesOf, fold } from './text.js';
import { zip } from './zip.js';
import * as wishlist from './wishlist.js';
import * as todo from './todo.js';
import * as films from './films.js';
import { openDialog, setupDialogs, offerUndo, packCards } from './ui.js';

const $ = id => document.getElementById(id);
const root = document.documentElement;

const WORDS = {
  en: {
    notes: 'Notes', note: 'Note', noteText: 'Note text', newNote: 'New note', search: 'Search notes', more: 'More', trash: 'Trash',
    back: '← Notes', restore: 'Restore', forever: 'Delete forever', remove: 'Delete', pin: 'Pin', unpin: 'Unpin', edit: 'Edit', read: 'Done',
    heading: 'Heading', bold: 'Bold', bullets: 'List', task: 'Checkbox', image: 'Image', close: 'Close',
    placeholder: 'Start typing. The first line is the title.\n\n#tags, **bold** and - [ ] checkboxes work.',
    discard: 'Discard your changes?', undo: 'Undo', untitled: 'Untitled', emptyNotes: 'No notes yet.', emptySearch: 'No notes match.', emptyTrash: 'The trash is empty.',
    daysLeft: n => n === 1 ? 'Deleted for good in 1 day' : `Deleted for good in ${n} days`,
    export: 'Export', exportText: 'All notes as Markdown files, with their images, in one zip file.', exportButton: 'Download notes',
    exportMissing: n => `Exported, but ${n} image(s) could not be loaded. Try again when you are online.`, exportDone: 'Exported.',
    widget: 'Phone widget', widgetText: 'Shows your notes on your Android home screen. Install the Notes app for Android first, then connect it here, on your phone. Anyone who can see your home screen can read the titles and first lines.',
    widgetConnect: 'Connect widget', widgetOpen: 'Finish connecting', widgetRemove: 'Disconnect widget',
    widgetPhone: 'Open this page on your Android phone to connect the widget.', widgetGone: 'The widget no longer has access.',
    updateApp: n => `Update the Android app to version ${n}`, updateHow: 'Downloading. Open the file when it’s done and tap Update.', androidGet: 'Download the Android app', androidVersion: n => `Android app: version ${n}.`,
    launcher: 'Launcher', launcherText: 'Shows your to-do lists and latest notes in the launcher on your Android phone. Install the launcher first, then connect it here, on your phone. Anyone who can see your home screen can read them.',
    launcherConnect: 'Connect launcher', launcherRemove: 'Disconnect launcher', launcherGone: 'The launcher no longer has access.',
    signOut: 'Sign out', signOutText: 'Also removes all notes from this device. They stay on the server.', signOutButton: 'Sign out here',
    signOutUnsent: 'Some notes on this device are not synced yet and will be lost. Sign out anyway?',
    foreverSure: 'Delete this note forever? This cannot be undone.',
    cancel: 'Cancel', removeN: n => `Delete (${n})`, foreverN: n => `Delete forever (${n})`, trashed: 'Moved to the trash', foreverSureN: n => `Delete ${n} note(s) forever? This cannot be undone.`,
    signIn: 'Sign in', gate: 'This is my private notes app. Only I can sign in.', gateOffline: 'No connection. Sign in once while online; after that the app also works offline.',
    failed: 'That did not work. Check your connection and try again.', imageFailed: 'This image could not be added.', imageMissing: 'image not available offline',
    saveFailed: 'Not saved! This browser refuses to store the note.', saving: 'Saving…', synced: 'Synced', local: 'Saved on this device',
    offline: 'Offline, saved here', signin: 'Saved here. Sign in to sync', error: 'Saved here, sync failed',
  },
  nl: {
    notes: 'Notities', note: 'Notitie', noteText: 'Tekst van de notitie', newNote: 'Nieuwe notitie', search: 'Zoek in notities', more: 'Meer', trash: 'Prullenbak',
    back: '← Notities', restore: 'Terugzetten', forever: 'Definitief verwijderen', remove: 'Verwijderen', pin: 'Vastzetten', unpin: 'Losmaken', edit: 'Bewerken', read: 'Klaar',
    heading: 'Kop', bold: 'Vet', bullets: 'Lijst', task: 'Aankruisvakje', image: 'Afbeelding', close: 'Sluiten',
    placeholder: 'Begin met typen. De eerste regel is de titel.\n\n#tags, **vet** en - [ ] aankruisvakjes werken.',
    discard: 'Je wijzigingen weggooien?', undo: 'Ongedaan maken', untitled: 'Naamloos', emptyNotes: 'Nog geen notities.', emptySearch: 'Geen notities gevonden.', emptyTrash: 'De prullenbak is leeg.',
    daysLeft: n => n === 1 ? 'Over 1 dag definitief weg' : `Over ${n} dagen definitief weg`,
    export: 'Exporteren', exportText: 'Alle notities als Markdown-bestanden, met hun afbeeldingen, in één zipbestand.', exportButton: 'Notities downloaden',
    exportMissing: n => `Geëxporteerd, maar ${n} afbeelding(en) konden niet worden geladen. Probeer het opnieuw als je online bent.`, exportDone: 'Geëxporteerd.',
    widget: 'Telefoonwidget', widgetText: 'Toont je notities op het startscherm van je Android-telefoon. Installeer eerst de Notities-app voor Android en koppel de widget dan hier, op je telefoon. Wie je startscherm ziet, kan de titels en eerste regels lezen.',
    widgetConnect: 'Widget koppelen', widgetOpen: 'Koppelen afronden', widgetRemove: 'Widget ontkoppelen',
    widgetPhone: 'Open deze pagina op je Android-telefoon om de widget te koppelen.', widgetGone: 'De widget heeft geen toegang meer.',
    updateApp: n => `Android-app bijwerken naar versie ${n}`, updateHow: 'Downloaden… Open het bestand als het klaar is en tik op Bijwerken.', androidGet: 'Android-app downloaden', androidVersion: n => `Android-app: versie ${n}.`,
    launcher: 'Launcher', launcherText: 'Toont je takenlijsten en nieuwste notities in de launcher op je Android-telefoon. Installeer eerst de launcher en koppel die dan hier, op je telefoon. Wie je startscherm ziet, kan ze lezen.',
    launcherConnect: 'Launcher koppelen', launcherRemove: 'Launcher ontkoppelen', launcherGone: 'De launcher heeft geen toegang meer.',
    signOut: 'Uitloggen', signOutText: 'Verwijdert ook alle notities van dit apparaat. Op de server blijven ze staan.', signOutButton: 'Hier uitloggen',
    signOutUnsent: 'Sommige notities op dit apparaat zijn nog niet gesynchroniseerd en gaan verloren. Toch uitloggen?',
    foreverSure: 'Deze notitie definitief verwijderen? Dit kan niet ongedaan worden gemaakt.',
    cancel: 'Annuleren', removeN: n => `Verwijderen (${n})`, foreverN: n => `Definitief weg (${n})`, trashed: 'Naar de prullenbak verplaatst', foreverSureN: n => `${n} notitie(s) definitief verwijderen? Dit kan niet ongedaan worden gemaakt.`,
    signIn: 'Inloggen', gate: 'Dit is mijn privé-notitie-app. Alleen ik kan inloggen.', gateOffline: 'Geen verbinding. Log één keer online in; daarna werkt de app ook offline.',
    failed: 'Dat lukte niet. Controleer je verbinding en probeer het opnieuw.', imageFailed: 'Deze afbeelding kon niet worden toegevoegd.', imageMissing: 'afbeelding offline niet beschikbaar',
    saveFailed: 'Niet opgeslagen! Deze browser weigert de notitie te bewaren.', saving: 'Opslaan…', synced: 'Gesynchroniseerd', local: 'Opgeslagen op dit apparaat',
    offline: 'Offline, hier opgeslagen', signin: 'Hier opgeslagen. Log in om te synchroniseren', error: 'Hier opgeslagen, synchroniseren mislukt',
  },
};
Object.assign(WORDS.en, wishlist.words.en, todo.words.en, films.words.en);
Object.assign(WORDS.nl, wishlist.words.nl, todo.words.nl, films.words.nl);
const lang = () => root.getAttribute('data-lang') === 'nl' ? 'nl' : 'en';
const t = key => WORDS[lang()][key];
const wide = matchMedia('(min-width: 50rem)');

const editor = $('editor');
let filter = { trash: false, tag: '', text: '' };
// The open note. `text` is what is stored (or being stored); the editor may be ahead of it.
const blank = () => ({ id: crypto.randomUUID(), text: '', isNew: true, longest: 0 });
let open = blank();
let editing = true;
let shown = null; // what the reader currently shows
let saves = 0, saveFailed = false, message = '';

// ---------- Saving ----------
let saveTimer, syncTimer, queue = Promise.resolve();

function syncSoon() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(store.sync, 1500);
}

function save(text = editor.value) {
  clearTimeout(saveTimer);
  const note = open, before = note.text;
  if (text === before) return queue;
  note.text = text;
  note.longest = Math.max(note.longest, text.length);
  saves++;
  queue = queue.then(() => store.saveBody(note.id, before, text)).then(() => {
    saveFailed = false;
    if (note.isNew) {
      note.isNew = false;
      if (note === open) history.replaceState(history.state, '', '#n/' + note.id);
    }
    syncSoon();
  }, e => {
    console.error(e);
    saveFailed = true;
    if (note.text === text) note.text = before; // so the next attempt tries again
  }).then(() => { saves--; refresh(); });
  drawStatus();
  return queue;
}

editor.addEventListener('input', () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
  drawStatus();
  drawThumbs();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (editing) save(); } else { store.sync(); update(); wishlist.checkAll(); films.refreshAll(); findAppUpdate(); }
});

// Opened from the home screen there is no refresh button, and the app can stay in
// memory for days. So when it comes back into view, load a newer version if there is one.
let version;
async function update() {
  try {
    const files = ['', 'app.js', 'store.js', 'markdown.js', 'text.js', 'zip.js', 'wishlist.js', 'wish.js', 'todo.js', 'films.js', 'film.js', 'ui.js', 'notes.css'];
    const found = (await Promise.all(files.map(async f => {
      const res = await fetch('/notes/' + f, { method: 'HEAD', cache: 'no-store' });
      if (!res.ok || !res.headers.get('etag')) throw new Error('no version');
      return res.headers.get('etag');
    }))).join();
    version ??= found;
    // Never in the middle of writing, selecting or a dialog; then it's for the next time.
    const busy = selecting || document.querySelector('dialog[open]') || $('search').value || todo.busy()
      || (editing && document.body.dataset.tab === 'notes' && (wide.matches || document.body.dataset.view === 'note'));
    if (found !== version && !busy) location.reload();
  } catch {} // offline: next time
}
addEventListener('pagehide', () => { if (editing) save(); });
addEventListener('online', () => store.sync());
setInterval(() => { if (!document.hidden) { store.sync(); wishlist.checkAll(true); } }, 60000);

// ---------- Opening notes ----------
async function leave() {
  if (editing) await save();
  // A new note that was emptied again was never meant to be kept.
  const { id, text, longest } = open;
  if (longest && longest < 30 && !text.trim()) {
    open = blank(); // first, or its disappearance would look like a deletion elsewhere
    await store.purge(id);
    syncSoon();
  }
}

let routing = 0;
async function route() {
  const turn = ++routing;
  leaving = false;
  await leave();
  if (turn !== routing) return;
  // Couldn't be stored: don't replace the only copy without asking.
  if (saveFailed && editing && editor.value !== open.text && !confirm(`${t('saveFailed')} ${t('discard')}`)) {
    history.replaceState(null, '', open.isNew ? '#new' : '#n/' + open.id);
    return;
  }
  saveFailed = false;
  const id = /^#n\/([0-9a-f-]{36})$/.exec(location.hash)?.[1];
  const note = id && store.notes.get(id);
  // The phone widget can link to a note that hasn't reached this device yet.
  if (id && !note) { waitingFor = id; } else { waitingFor = null; }
  if (note && !note.purged) {
    open = { id, text: note.body, isNew: false, longest: Infinity };
    editing = false;
  } else {
    open = blank();
    editing = true;
  }
  editor.value = open.text;
  shown = null;
  // The wishlist, or something shared from a shop's app: #share=<text>
  const shared = /^#share=(.*)$/s.exec(location.hash)?.[1];
  const wishes = shared !== undefined || location.hash === '#wishes', todos = location.hash === '#todos', watch = location.hash === '#films';
  if (shared !== undefined) history.replaceState(null, '', '#wishes');
  const tab = document.body.dataset.tab = wishes ? 'wishes' : todos ? 'todos' : watch ? 'films' : 'notes';
  document.body.dataset.view = location.hash.length > 1 && tab === 'notes' ? 'note' : 'list';
  for (const a of document.querySelectorAll('.tabs a')) {
    if (a.classList.contains('to-' + tab)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  refresh();
  if (wishes) {
    wishlist.show();
    if (shared) {
      let text = shared;
      try { text = decodeURIComponent(shared); } catch {}
      wishlist.addShared(text.slice(0, 5000));
    }
    return;
  }
  if (watch) films.show();
  if (todos || watch) return;
  if (editing && !waitingFor && (location.hash === '#new' || wide.matches)) editor.focus();
}
let waitingFor = null;
addEventListener('hashchange', route);

function go(hash) {
  if (location.hash === hash || (!hash && !location.hash)) route();
  else location.hash = hash;
}

/** Opens a note, and remembers whether the list is what came before it. */
function openNote(hash) {
  if (location.hash === hash) { route(); return; }
  history.pushState({ fromList: !location.hash }, '', hash);
  route();
}
let leaving = false; // going back takes a moment
/** Back to the list, without leaving the note behind for the phone's Back button. */
function toList() {
  if (leaving) return;
  if (history.state?.fromList) { leaving = true; history.back(); return; }
  history.replaceState(null, '', '/notes/');
  route();
}

$('new').onclick = () => {
  filter = { trash: false, tag: '', text: '' };
  $('search').value = '';
  openNote('#new');
};
const toNotes = e => {
  e.preventDefault();
  history.pushState(null, '', '/notes/');
  route();
};
$('back').onclick = e => { e.preventDefault(); toList(); };
for (const a of document.querySelectorAll('.to-notes')) a.onclick = toNotes;

function setEditing(on) {
  if (on === editing) return;
  if (!on) save();
  editing = on;
  editor.value = open.text;
  shown = null;
  refresh();
  if (on) editor.focus();
}
$('mode').onclick = () => setEditing(!editing);
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key === 'e' && current() && !current().deleted) {
    e.preventDefault();
    setEditing(!editing);
  }
});

const current = () => store.notes.get(open.id);

async function change(fields) {
  if (editing) await save();
  await store.setFields(open.id, fields);
  syncSoon();
}
$('pin').onclick = () => change({ pinned: current()?.pinned ? 0 : 1 });
$('remove').onclick = async () => {
  const { id } = open, pinned = current()?.pinned ? 1 : 0;
  await change({ deleted: Date.now(), pinned: 0 });
  open.longest = Infinity;
  toList();
  offerUndo(t('trashed'), () => putBack([[id, pinned]]));
};
async function putBack(notes) {
  for (const [id, pinned] of notes) await store.setFields(id, { deleted: 0, pinned });
  syncSoon();
}
$('restore').onclick = () => change({ deleted: 0 });
$('forever').onclick = async () => {
  if (!confirm(t('foreverSure'))) return;
  await store.purge(open.id);
  syncSoon();
  toList();
};

// ---------- Writing aids ----------
function insert(text) {
  editor.focus();
  // execCommand keeps Ctrl+Z working; setRangeText is the fallback.
  if (!document.execCommand('insertText', false, text)) {
    editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, 'end');
    editor.dispatchEvent(new Event('input'));
  }
}

const MARKER = /^(\s*)(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)?/;

function prefixLines(prefix) {
  const { value } = editor;
  const start = value.lastIndexOf('\n', editor.selectionStart - 1) + 1;
  let end = value.indexOf('\n', editor.selectionEnd);
  if (end < 0) end = value.length;
  const lines = value.slice(start, end).split('\n');
  const on = lines.every(l => (MARKER.exec(l)[2] || '') === prefix);
  editor.setSelectionRange(start, end);
  insert(lines.map(l => l.replace(MARKER, (_, space) => space + (on ? '' : prefix))).join('\n'));
}

const FORMATS = {
  heading: () => prefixLines('## '),
  list: () => prefixLines('- '),
  task: () => prefixLines('- [ ] '),
  bold() {
    const { selectionStart: a, selectionEnd: b, value } = editor;
    insert(`**${value.slice(a, b)}**`);
    if (a === b) editor.setSelectionRange(a + 2, a + 2);
  },
};
for (const button of document.querySelectorAll('[data-format]')) button.onclick = () => FORMATS[button.dataset.format]();

// Enter continues a list; Enter on an empty item ends it.
editor.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || editor.selectionStart !== editor.selectionEnd) return;
  const at = editor.selectionStart, start = editor.value.lastIndexOf('\n', at - 1) + 1;
  const m = /^(\s*)([-*+]|(\d+)([.)]))(\s+)(\[[ xX]\]\s+)?(.*)$/.exec(editor.value.slice(start, at));
  if (!m) return;
  e.preventDefault();
  if (!m[7].trim()) {
    editor.setSelectionRange(start, at);
    insert('\n');
  } else {
    insert(`\n${m[1]}${m[3] ? Number(m[3]) + 1 + m[4] : m[2]}${m[5]}${m[6] ? '[ ] ' : ''}`);
  }
});

// ---------- Images ----------
const MAX_SIZE = 700_000; // bytes; the server accepts a bit more

async function shrink(file, largest = 1600) {
  if (/^image\/(webp|jpeg|png|gif)$/.test(file.type) && file.size <= (largest < 1600 ? 60_000 : 400_000)) return file;
  const picture = await createImageBitmap(file);
  for (let side = largest, quality = 0.82; side > 300; side *= 0.8, quality -= 0.05) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const make = type => new Promise(resolve => canvas.toBlob(resolve, type, quality));
    let blob = await make('image/webp');
    if (blob?.type !== 'image/webp') blob = await make('image/jpeg'); // Safari can't make WebP
    if (blob && blob.size <= MAX_SIZE) return blob;
  }
  throw new Error('Image stays too large');
}

async function addImages(files) {
  const note = open;
  for (const file of files) {
    try {
      const id = await store.addImage(await shrink(file));
      if (note.id !== open.id || !editing) { // that note was closed while the image was being prepared
        await queue;
        const row = store.notes.get(note.id);
        if (!row || row.deleted || row.purged) return;
        await store.saveBody(row.id, row.body, `${row.body}${row.body.endsWith('\n') ? '' : '\n'}![](image:${id})\n`);
        syncSoon();
        continue;
      }
      const before = editor.value.slice(0, editor.selectionStart);
      insert(`${before && !before.endsWith('\n') ? '\n' : ''}![](image:${id})\n`);
    } catch (e) {
      console.error(e);
      say(t('imageFailed'));
    }
  }
}
const imageFiles = data => [...(data?.files || [])].filter(f => f.type.startsWith('image/'));

$('add-image').onclick = () => $('file').click();
$('file').onchange = e => { addImages([...e.target.files]); e.target.value = ''; };
editor.addEventListener('paste', e => {
  const files = imageFiles(e.clipboardData);
  // Text copied from Word and the like comes with a picture of itself; prefer the text.
  if (files.length && !e.clipboardData.getData('text/plain')) { e.preventDefault(); addImages(files); }
});
editor.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
editor.addEventListener('drop', e => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  addImages(imageFiles(e.dataTransfer));
});

const urls = new Map(); // image id → promise of a blob: URL
function imageUrl(id) {
  if (!urls.has(id)) {
    urls.set(id, store.getImage(id).then(blob => {
      if (blob) return URL.createObjectURL(blob);
      urls.delete(id); // try again next time
      return null;
    }));
  }
  return urls.get(id);
}
function imageElement(id, alt) {
  const img = document.createElement('img');
  img.alt = alt;
  imageUrl(id).catch(() => null).then(url => {
    if (url) img.src = url;
    else img.replaceWith(Object.assign(document.createElement('em'), { textContent: `[${alt || t('imageMissing')}]` }));
  });
  return img;
}

let thumbsFor = '';
function drawThumbs() {
  const ids = editing ? imagesOf(editor.value) : [];
  if (ids.join() === thumbsFor) return;
  thumbsFor = ids.join();
  $('thumbs').replaceChildren(...ids.map(id => imageElement(id, '')));
}

// ---------- Drawing ----------
const facts = new Map(); // id → title, tags etc., worked out once per version
function about(note) {
  let f = facts.get(note.id);
  if (f?.body !== note.body) {
    f = { body: note.body, title: titleOf(note.body), tags: tagsOf(note.body), folded: fold(note.body) };
    facts.set(note.id, f);
  }
  return f;
}

function when(time) {
  const d = new Date(time), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(lang() === 'nl' ? 'nl-NL' : 'en-GB', sameDay ? { timeStyle: 'short' }
    : { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) }).format(d);
}
const daysLeft = note => t('daysLeft')(Math.max(1, Math.ceil(30 - (Date.now() - note.deleted) / 864e5)));

function drawList() {
  const all = [...store.notes.values()].filter(n => !n.purged && !!n.deleted === filter.trash);
  const words = fold(filter.text).split(/\s+/).filter(Boolean);
  const found = all.filter(n => (!filter.tag || about(n).tags.includes(filter.tag)) && words.every(w => about(n).folded.includes(w)))
    .sort((a, b) => filter.trash ? b.deleted - a.deleted : b.pinned - a.pinned || b.updated - a.updated);

  $('list-title').textContent = t(filter.trash ? 'trash' : 'notes');
  $('list-title').classList.toggle('unseen', !filter.trash);
  $('note-tabs').hidden = filter.trash;
  $('trash-view').textContent = t(filter.trash ? 'back' : 'trash');
  $('new').hidden = filter.trash;

  const counts = new Map();
  for (const n of all) for (const tag of about(n).tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  if (filter.tag && !counts.has(filter.tag)) counts.set(filter.tag, 0);
  $('tags').replaceChildren(...[...counts.keys()].sort((a, b) => a.localeCompare(b)).map(tag => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'tag', textContent: '#' + tag });
    button.setAttribute('aria-pressed', tag === filter.tag);
    button.onclick = () => showTag(tag === filter.tag ? '' : tag);
    return button;
  }));

  // On a phone two columns, filled like Google Keep: each next card goes in the shortest.
  const columns = Array.from({ length: wide.matches ? 1 : 2 }, () => ({ height: 0, items: [] }));
  for (const n of found) {
    const column = columns.reduce((a, b) => b.height < a.height ? b : a);
    const { item, height } = card(n, words);
    column.items.push(item);
    column.height += height;
  }
  while ($('list').children.length > columns.length) $('list').lastChild.remove();
  while ($('list').children.length < columns.length) $('list').append(document.createElement('ul'));
  columns.forEach((c, i) => {
    const ul = $('list').children[i];
    // Untouched cards stay in place, so pictures don't flicker and scrolling isn't disturbed.
    if (c.items.length !== ul.children.length || c.items.some((item, k) => item !== ul.children[k])) ul.replaceChildren(...c.items);
  });
  for (const id of cards.keys()) if (!store.notes.has(id)) cards.delete(id);
  // Notes that disappeared from view can't stay selected.
  for (const id of selected) if (!found.some(n => n.id === id)) selected.delete(id);
  $('select-bar').hidden = !selecting;
  $('list-foot').hidden = selecting;
  $('select-restore').hidden = !filter.trash;
  $('select-delete').textContent = t(filter.trash ? 'foreverN' : 'removeN')(selected.size);
  $('select-delete').disabled = $('select-restore').disabled = !selected.size;
  $('empty').hidden = found.length > 0;
  $('empty').textContent = t(all.length ? 'emptySearch' : filter.trash ? 'emptyTrash' : 'emptyNotes');
}

const cards = new Map(); // id → the card as last drawn, and what it was drawn from
function card(n, words) {
  const title = about(n).title || t('untitled');
  const preview = previewOf(n.body, words[0]), image = imagesOf(n.body)[0];
  const date = (n.pinned ? '📌 ' : '') + (n.deleted ? daysLeft(n) : when(n.updated));
  const key = JSON.stringify([title, preview, image, date]);
  let c = cards.get(n.id);
  if (c?.key !== key) {
    const link = document.createElement('a'), item = document.createElement('li');
    link.href = '#n/' + n.id;
    link.draggable = false;
    // Tapping the open note again should still show it on a phone.
    link.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // a new tab or window
      e.preventDefault();
      openNote('#n/' + n.id);
    };
    if (image) {
      const img = Object.assign(document.createElement('img'), { alt: '', hidden: true });
      imageUrl(image).then(url => { if (url) { img.src = url; img.hidden = false; } }, () => {});
      link.append(img);
    }
    link.append(Object.assign(document.createElement('b'), { textContent: title }));
    if (preview) link.append(Object.assign(document.createElement('span'), { textContent: preview }));
    link.append(Object.assign(document.createElement('small'), { textContent: date }));
    item.append(link);
    item.dataset.id = n.id;
    // A rough height in lines, to balance the columns.
    const lines = preview ? preview.split('\n').reduce((sum, l) => sum + Math.ceil(l.length / 20), 0) : 0;
    c = { key, item, link, height: 3 + Math.min(lines, 8) + (image ? 5 : 0) };
    cards.set(n.id, c);
  }
  if (n.id === open.id) c.link.setAttribute('aria-current', 'true');
  else c.link.removeAttribute('aria-current');
  c.item.classList.toggle('selected', selected.has(n.id));
  return c;
}
wide.addEventListener('change', () => { if (member) drawList(); });

// ---------- Hold a card to select it, then tap others to add them ----------
const selected = new Set();
let selecting = false, holdTimer, holdFrom, justHeld = false;
const cardAt = e => e.target.closest('#list li')?.dataset.id;

function hold(id) {
  clearTimeout(holdTimer);
  if (justHeld || !id) return;
  justHeld = true; // lifting the finger must not count as a tap
  navigator.vibrate?.(30);
  if (!selecting) {
    selecting = true;
    history.pushState(null, ''); // so the phone's Back button ends the selection
  }
  selected.add(id);
  drawList();
}
function toggle(id) {
  if (!selected.delete(id)) selected.add(id);
  if (selected.size) drawList();
  else endSelection();
}
function endSelection() {
  return new Promise(resolve => {
    addEventListener('popstate', resolve, { once: true });
    history.back();
  });
}
addEventListener('popstate', () => {
  if (!selecting) return;
  selecting = false;
  selected.clear();
  drawList();
});

$('list').addEventListener('pointerdown', e => {
  justHeld = false;
  clearTimeout(holdTimer);
  const id = cardAt(e);
  if (!id || e.button) return;
  holdFrom = [e.clientX, e.clientY];
  holdTimer = setTimeout(() => hold(id), 450);
});
$('list').addEventListener('pointermove', e => {
  if (holdFrom && Math.hypot(e.clientX - holdFrom[0], e.clientY - holdFrom[1]) > 10) clearTimeout(holdTimer);
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('list').addEventListener(type, () => clearTimeout(holdTimer));
// Holding a link makes the phone show its own menu; select the note instead.
$('list').addEventListener('contextmenu', e => {
  if (e.pointerType === 'mouse') return;
  e.preventDefault();
  hold(cardAt(e));
});
$('list').addEventListener('click', e => {
  if (!selecting && !justHeld) return;
  e.preventDefault();
  e.stopPropagation();
  if (selecting && !justHeld && cardAt(e)) toggle(cardAt(e));
  justHeld = false;
}, true);
$('list').addEventListener('keydown', e => { // the same without touch: Delete on a card
  if (e.key === 'Delete' && cardAt(e)) { justHeld = false; hold(cardAt(e)); justHeld = false; }
});

$('select-cancel').onclick = endSelection;
async function withSelected(action) {
  const ids = [...selected], openToo = selected.has(open.id);
  if (editing) await save();
  await endSelection();
  for (const id of ids) await action(id);
  syncSoon();
  if (openToo) {
    open.longest = Infinity;
    toList();
  }
}
$('select-restore').onclick = () => withSelected(id => store.setFields(id, { deleted: 0 }));
$('select-delete').onclick = async () => {
  if (filter.trash) {
    if (confirm(t('foreverSureN')(selected.size))) await withSelected(store.purge);
  } else {
    const notes = [...selected].map(id => [id, store.notes.get(id)?.pinned ? 1 : 0]);
    await withSelected(id => store.setFields(id, { deleted: Date.now(), pinned: 0 }));
    offerUndo(t('trashed'), () => putBack(notes));
  }
};

function drawNote() {
  const note = current(), deleted = !!note?.deleted;
  if (deleted) editing = false;
  $('when').textContent = !note ? '' : deleted ? daysLeft(note) : when(note.updated);
  $('restore').hidden = $('forever').hidden = !deleted;
  $('pin').hidden = $('remove').hidden = deleted || !note;
  $('pin').textContent = t(note?.pinned ? 'unpin' : 'pin');
  $('mode').hidden = deleted || !note;
  $('mode').textContent = t(editing ? 'read' : 'edit');
  $('format').hidden = editor.hidden = $('thumbs').hidden = !editing;
  $('reader').hidden = editing;
  document.body.dataset.mode = editing ? 'edit' : 'read';
  drawThumbs();
  const wanted = editing ? null : lang() + open.text;
  if (wanted !== null && wanted !== shown) {
    $('reader').replaceChildren(render(open.text, {
      image: imageElement,
      tag: showTag,
      toggle: number => { if (!current()?.deleted) save(toggleTask(open.text, number)); },
    }));
    if (deleted) for (const box of $('reader').querySelectorAll('input')) box.disabled = true;
    shown = wanted;
  }
}

function showTag(tag) {
  filter = { ...filter, trash: filter.trash && !tag, tag };
  if (!wide.matches && document.body.dataset.view === 'note') $('back').click();
  else drawList();
}

function drawStatus() {
  const box = $('status'), typing = editing && editor.value !== open.text;
  let key;
  if (saveFailed) key = 'saveFailed';
  else if (saves || typing) key = 'saving';
  else if (['signin', 'offline', 'error'].includes(store.status)) key = store.status;
  else key = store.hasUnsent() ? 'local' : 'synced';
  box.className = key;
  const text = message || t(key);
  if (key === 'signin' && !message) {
    if (box.firstElementChild?.textContent !== text) box.replaceChildren(Object.assign(document.createElement('a'), { href: '/notes/api/login', textContent: text }));
  } else if (box.textContent !== text || box.firstElementChild) box.textContent = text;
}

let messageTimer;
function say(text) {
  message = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { message = ''; drawStatus(); }, 5000);
  drawStatus();
}

let member = false; // has this device ever been signed in?

function refresh() {
  $('app').hidden = !member;
  drawAppUpdate();
  // Only once it's certain: while the app is still starting, `member` isn't known yet.
  $('gate').hidden = member || !['signin', 'offline', 'error'].includes(store.status);
  if (!member) {
    $('gate-text').textContent = t(store.status === 'offline' ? 'gateOffline' : store.status === 'error' ? 'failed' : 'gate');
    $('status').textContent = '';
    return;
  }
  const note = current();
  if (waitingFor && store.notes.has(waitingFor)) { route(); return; }
  // Take over a change from another device or tab, unless there's typing to save first.
  if (!saves && note && note.body !== open.text && (!editing || editor.value === open.text)) {
    open.text = note.body;
    if (editing) {
      const { selectionStart, selectionEnd } = editor;
      editor.value = note.body;
      editor.setSelectionRange(selectionStart, selectionEnd);
    }
  } else if (!saves && !note && !open.isNew && (!editing || editor.value === open.text)) {
    toList(); // deleted for good elsewhere
    return;
  }
  drawNote();
  drawList();
  wishlist.draw();
  todo.draw();
  films.draw();
  drawStatus();
}

function translate() {
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-t-ph]')) e.placeholder = t(e.dataset.tPh);
  for (const e of document.querySelectorAll('[data-t-label]')) {
    e.setAttribute('aria-label', t(e.dataset.tLabel));
    if (e.tagName === 'BUTTON') e.title = t(e.dataset.tLabel);
  }
  refresh();
}
document.addEventListener('langchange', translate);

$('search').oninput = () => { filter.text = $('search').value; drawList(); };
function showTrash(on) {
  filter = { trash: on, tag: '', text: '' };
  $('search').value = '';
  drawList();
}
// The trash is a step of its own, so the phone's Back button leaves it.
$('trash-view').onclick = () => {
  if (!filter.trash) { history.pushState({ trash: true }, ''); showTrash(true); }
  else if (history.state?.trash) history.back();
  else showTrash(false);
};
addEventListener('popstate', () => { if (!location.hash && !!history.state?.trash !== filter.trash) showTrash(!filter.trash); });
if (history.state?.trash) history.replaceState(null, ''); // after a reload the list starts outside it

// ---------- More: export, widget, sign out ----------
$('open-more').onclick = () => { $('more-message').textContent = ''; $('widget-result').hidden = $('launcher-result').hidden = true; openDialog($('more')); };
const tell = text => { $('more-message').textContent = text; };

$('export').onclick = async () => {
  await save(editing ? editor.value : open.text);
  const files = [], used = new Set(), extensions = new Map();
  let missing = 0;
  const chosen = store.exportable();
  for (const id of new Set(chosen.flatMap(n => imagesOf(n.body)))) {
    const blob = await store.getImage(id).catch(() => null);
    if (!blob) { missing++; continue; }
    extensions.set(id, blob.type.slice(6).replace('jpeg', 'jpg'));
    files.push({ name: `images/${id}.${extensions.get(id)}`, data: new Uint8Array(await blob.arrayBuffer()), time: Date.now() });
  }
  for (const n of chosen) {
    const day = new Date(n.created).toLocaleDateString('sv'); // YYYY-MM-DD
    const base = `${day} ${(titleOf(n.body) || t('untitled')).replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').slice(0, 80).trim()}`.replace(/[. ]+$/, '');
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} (${i})`;
    used.add(name.toLowerCase());
    const body = n.body.replace(/\(image:([0-9a-f-]{36})\)/g, (all, id) => extensions.has(id) ? `(images/${id}.${extensions.get(id)})` : all);
    files.push({ name: `${name}.md`, data: new TextEncoder().encode(body), time: n.updated });
  }
  for (const n of store.todos.values()) {
    if (!n.deleted && !n.purged) files.push({ name: `${t('todos')}/${n.id}.md`, data: new TextEncoder().encode(n.body), time: n.updated });
  }
  if (store.wishes.size) files.push({ name: `${t('wishes')}.csv`, data: new TextEncoder().encode(wishlist.asCsv()), time: Date.now() });
  if (store.films.size) files.push({ name: `${t('films')}.csv`, data: new TextEncoder().encode(films.asCsv()), time: Date.now() });
  const url = URL.createObjectURL(zip(files));
  Object.assign(document.createElement('a'), { href: url, download: `notes-${new Date().toLocaleDateString('sv')}.zip` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  tell(missing ? t('exportMissing')(missing) : t('exportDone'));
};

$('widget-connect').onclick = async () => {
  if (!/Android/i.test(navigator.userAgent)) return tell(t('widgetPhone'));
  try {
    const key = await store.newKey('widget');
    // Naming the package means only the Android app can receive the key.
    $('widget-link').href = `intent://connect?key=${key}#Intent;scheme=wouternotes;package=nl.wouterbrozius.notes;end`;
    $('widget-result').hidden = false;
    tell('');
  } catch { tell(t('failed')); }
};
$('widget-remove').onclick = () => store.removeKey('widget').then(() => tell(t('widgetGone')), () => tell(t('failed')));

$('launcher-connect').onclick = async () => {
  if (!/Android/i.test(navigator.userAgent)) return tell(t('widgetPhone'));
  try {
    const key = await store.newKey('launcher');
    $('launcher-link').href = `intent://connect?key=${key}#Intent;scheme=wouterlauncher;package=nl.wouterbrozius.launcher;end`;
    $('launcher-result').hidden = false;
    tell('');
  } catch { tell(t('failed')); }
};
$('launcher-remove').onclick = () => store.removeKey('launcher').then(() => tell(t('launcherGone')), () => tell(t('failed')));

$('sign-out').onclick = async () => {
  if (editing) await save();
  await store.sync();
  if ((store.hasUnsent() || await store.hasUnsentImages()) && !confirm(t('signOutUnsent'))) return;
  await store.forgetDevice();
  // Locally there is no Access to sign out from.
  location.href = location.hostname === 'localhost' ? '/notes/' : '/cdn-cgi/access/logout';
};

// ---------- Newer version of the Android app ----------
// The app opens /notes/?app=<its version>. Kept, as later visits in it have no such address.
const appVersion = new URLSearchParams(location.search).get('app');
if (/^\d{1,6}$/.test(appVersion || '')) {
  localStorage.setItem('app-version', appVersion);
  history.replaceState(null, '', location.pathname + location.hash);
}
let latestApp = 0;
async function findAppUpdate() {
  try {
    const res = await fetch('/notes/android.json', { cache: 'no-store' });
    if (res.ok) latestApp = Number((await res.json()).version) || 0;
  } catch {} // offline: next time
  drawAppUpdate();
}
function drawAppUpdate() {
  const mine = Number(localStorage.getItem('app-version'));
  $('app-update').hidden = !member || !mine || mine >= latestApp;
  $('app-update').textContent = t('updateApp')(latestApp);
  // The address changes with the version, so an old download can't come from a cache.
  $('app-update').href = $('android-link').href = '/notes/notes.apk?v=' + latestApp;
  $('android-app').hidden = !/Android/i.test(navigator.userAgent);
  $('android-version').textContent = mine ? t('androidVersion')(mine) : '';
}
$('app-update').onclick = () => say(t('updateHow'));
$('android-link').onclick = () => tell(t('updateHow'));

// ---------- Start ----------
async function begin() {
  await wishlist.setup({ t, lang, say, syncSoon, shrink, imageUrl });
  setupDialogs(t);
for (const id of ['wish-list', 'film-list']) packCards($(id));
todo.setup({ t, say, daysLeft, syncSoon });
  await films.setup({ t, lang, say, syncSoon });
  await store.start(refresh, async () => {
    if (!member && store.status === 'ok') {
      member = true;
      navigator.storage?.persist?.(); // ask the browser not to clear the notes
      await route();
    }
    refresh();
  });
  member = !!await store.getMeta('member');
  translate();
  if (member) await route();
  await films.tidy();
  store.sync();
  findAppUpdate();
}
begin();
update(); // remember which version this is
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/notes/sw.js').catch(console.warn);
