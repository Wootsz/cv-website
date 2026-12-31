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

const withoutCode = body => body.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`[^`\n]*`/g, ' ');

export const TAG = /(^|[\s(])#(\p{L}[\p{L}\p{N}_-]*)/gu;
export const tagsOf = body => [...new Set([...withoutCode(body).matchAll(TAG)].map(m => m[2].toLowerCase()))];

export const imagesOf = body => [...new Set([...body.matchAll(/\(image:([0-9a-f-]{36})\)/g)].map(m => m[1]))];

// For searching: no capitals or accents, so "reunie" finds "Reünie".
export const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
