-- Some shops refuse the server but not a visit from the owner's own phone.
ALTER TABLE links ADD COLUMN refused INTEGER NOT NULL DEFAULT 0; -- when the server was last refused, or 0
ALTER TABLE links ADD COLUMN phone INTEGER NOT NULL DEFAULT 0;   -- when the phone last tried, or 0
UPDATE links SET refused = checked WHERE status = 'unknown';
