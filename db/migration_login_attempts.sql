-- Login attempts, to limit password guessing.
-- One row per caller: a signature of the network address, never the address itself.
-- Rows go away after 15 minutes. The site also makes this table itself on the first login.

CREATE TABLE IF NOT EXISTS login_attempts (
  caller TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  since INTEGER NOT NULL
);
