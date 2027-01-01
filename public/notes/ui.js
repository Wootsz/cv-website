// What all tabs share: opening and closing dialogs, and small movements.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** A short movement from `from` to how the element looks now. Only for something the user just did, not for every redraw. */
export function pop(node, from, duration = 140) {
  if (!calm.matches) node?.animate?.([from, {}], { duration, easing: 'cubic-bezier(.2, .8, .3, 1)' });
}
export const arrive = node => pop(node, { opacity: 0, transform: 'translateY(6px)' }, 170);

// ---------- Cards of different heights ----------
/** Tells the stylesheet how tall each card is, so the next ones can fill the space below short cards. */
export function packCards(list) {
  const sizes = new ResizeObserver(entries => {
    for (const { target, borderBoxSize: [box] } of entries) if (box.blockSize) target.style.setProperty('--rows', Math.ceil((box.blockSize + 10) / 2));
  });
  new MutationObserver(() => {
    sizes.disconnect();
    for (const card of list.children) sizes.observe(card);
  }).observe(list, { childList: true });
}

// ---------- Undo ----------
let undoTimer;
export function hideUndo() {
  clearTimeout(undoTimer);
  const bar = document.getElementById('undo');
  bar.classList.remove('on');
  bar.inert = true;
}
/** Says what happened, with a button to take it back. Only the last one: a new one replaces it. */
export function offerUndo(text, undo) {
  const bar = document.getElementById('undo'), button = document.createElement('button');
  const wait = () => { clearTimeout(undoTimer); undoTimer = setTimeout(hideUndo, 7000); };
  button.type = 'button';
  button.textContent = words('undo');
  button.onclick = () => { hideUndo(); undo(); };
  const said = document.createElement('span');
  said.textContent = text;
  bar.replaceChildren(said, button);
  bar.onpointerenter = bar.onfocusin = () => clearTimeout(undoTimer);
  bar.onpointerleave = bar.onfocusout = wait;
  bar.inert = false;
  bar.classList.add('on');
  wait();
}

// ---------- Dialogs ----------
const before = new WeakMap(); // dialog → what was filled in when it opened

// Empty fields don't count, so an extra empty row isn't a change.
const filledIn = dialog => JSON.stringify([...dialog.querySelectorAll('input:not([type="file"]), textarea, select')]
  .map(f => f.type === 'checkbox' || f.type === 'radio' ? f.checked && `${f.name}:${f.value}` : f.value).filter(Boolean));
/** Would closing it throw something away? */
export const isChanged = dialog => dialog.hasAttribute('data-guard') && (dialog.hasAttribute('data-unsaved') || before.get(dialog) !== filledIn(dialog));
// Something in it that's still going on, or that can't be shown again.
const isPending = dialog => !!dialog.querySelector('p[data-pending]:not([hidden]), button[data-pending]:disabled');
/** For changes that aren't in a field. */
export const setUnsaved = dialog => { dialog.setAttribute('data-unsaved', ''); update(dialog); };

/** Opens it, or starts over if it's open already. Call this once the fields are filled in. */
export function openDialog(dialog) {
  dialog.removeAttribute('data-unsaved');
  before.set(dialog, filledIn(dialog));
  update(dialog);
  opened = Date.now();
  if (!dialog.open) dialog.showModal();
}

let opened = 0;
let words; // t from app.js
// Without changes there's nothing to cancel.
function update(dialog) {
  const button = dialog.querySelector('[data-cancel]');
  if (button) button.textContent = words(isChanged(dialog) ? 'cancel' : 'close');
}

export function setupDialogs(t) {
  words = t;
  for (const dialog of document.querySelectorAll('dialog')) {
    const outside = e => {
      if (e.target !== dialog) return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    // Both halves of the click: selecting text may end outside. Whether there are changes is
    // decided at the start, as leaving a field can already do something with what was typed.
    // The second half of a double click that opened it doesn't count.
    let began = false, keep = false;
    dialog.addEventListener('pointerdown', e => { began = outside(e) && Date.now() - opened > 400; keep = isChanged(dialog) || isPending(dialog); });
    dialog.addEventListener('click', e => {
      if (!began || !outside(e)) return;
      began = false;
      if (keep) pop(dialog, { transform: 'scale(1.02)' }, 200); // not without Save or Cancel
      else dialog.close();
    });
    // Escape, and Back on a phone.
    dialog.addEventListener('cancel', e => { if (e.target === dialog && isChanged(dialog) && !confirm(t('discard'))) e.preventDefault(); });
    for (const event of ['input', 'change', 'click']) dialog.addEventListener(event, () => update(dialog));
  }
}
