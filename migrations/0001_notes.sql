-- rev is one counter across all notes: a device asks for "everything after rev N".
CREATE TABLE notes (
  id      TEXT PRIMARY KEY,
  body    TEXT NOT NULL,
  pinned  INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0, -- when it was moved to the trash, or 0
  purged  INTEGER NOT NULL DEFAULT 0, -- 1 = gone for good; the empty row tells other devices
  op      TEXT NOT NULL,              -- id of the last write, to recognise a retry
  rev     INTEGER NOT NULL
);
CREATE UNIQUE INDEX notes_rev ON notes (rev);

CREATE TABLE images (
  id           TEXT PRIMARY KEY,
  type         TEXT NOT NULL,
  data         TEXT NOT NULL, -- base64
  created      INTEGER NOT NULL,
  unused_since INTEGER
);

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
