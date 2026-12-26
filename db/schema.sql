-- The ride: its stops and their photos (Cloudflare D1, which is SQLite).
-- Only for a local database. It drops the stops and photos that are there.

DROP TABLE IF EXISTS photos;
DROP TABLE IF EXISTS checkpoints;

-- In the order of the ride.
CREATE TABLE checkpoints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_name TEXT NOT NULL
);

CREATE TABLE photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  checkpoint_id INTEGER NOT NULL,
  photo_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  "order" INTEGER NOT NULL DEFAULT 0, -- within its stop
  section TEXT, -- where RODA shows it: a name from src/roda/sections.ts, or nothing
  FOREIGN KEY (checkpoint_id) REFERENCES checkpoints(id) ON DELETE CASCADE
);

CREATE INDEX idx_photos_place ON photos(checkpoint_id, "order");
