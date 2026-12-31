-- A wish is a row in notes too, so it syncs, conflicts and goes to the trash the
-- same way. Its body is JSON; see public/notes/wish.js.
ALTER TABLE notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'note';

-- What the last visit to a shop page found, shared by all devices.
CREATE TABLE links (
  url      TEXT PRIMARY KEY,
  checked  INTEGER NOT NULL,
  status   TEXT NOT NULL, -- ok | soldout | gone | unknown (the shop refused, or a hiccup)
  final    TEXT,          -- where a short link leads
  name     TEXT,
  price    REAL,
  currency TEXT,
  image    TEXT
);
