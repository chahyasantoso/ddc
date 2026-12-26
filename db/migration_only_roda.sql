-- Takes out what only the first version of the site used: where the stops were on its map, their notes and pictures, the photos that filled
-- the page behind a stop, and when a row was made. RODA reads none of it.
-- The live site runs this itself, once, after its release (src/lib/server/tidy.ts). A database from db/schema.sql is already like this.

-- Bandung is in the list twice, one after the other. The photos of the second one go behind those of the first.
UPDATE photos
SET "order" = "order" + 1 + (SELECT MAX("order") FROM photos WHERE checkpoint_id = 9), checkpoint_id = 9
WHERE checkpoint_id = 10 AND (SELECT COUNT(*) FROM checkpoints WHERE id IN (9, 10) AND location_name = 'Bandung') = 2;
DELETE FROM checkpoints
WHERE id = 10 AND location_name = 'Bandung' AND NOT EXISTS (SELECT 1 FROM photos WHERE checkpoint_id = 10);

DROP INDEX IF EXISTS idx_checkpoints_created;
DROP INDEX IF EXISTS idx_photos_checkpoint;
ALTER TABLE checkpoints DROP COLUMN lat;
ALTER TABLE checkpoints DROP COLUMN lng;
ALTER TABLE checkpoints DROP COLUMN description;
ALTER TABLE checkpoints DROP COLUMN scene_image;
ALTER TABLE checkpoints DROP COLUMN created_at;
ALTER TABLE photos DROP COLUMN is_backdrop;
ALTER TABLE photos DROP COLUMN created_at;
CREATE INDEX idx_photos_place ON photos(checkpoint_id, "order");
