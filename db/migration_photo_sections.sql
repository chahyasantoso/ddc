-- Says in which section of RODA a photo shows: a name from src/roda/sections.ts, or nothing for "only on the last wheel".
-- The site runs this itself, once, when it finds no such column (src/lib/server/photoSections.ts).
-- The photos of the ride get the sections that they had when the sections still stood in the code.

ALTER TABLE photos ADD COLUMN section TEXT;

UPDATE photos SET section = CASE
  WHEN id IN (9, 10) THEN 'surabaya'
  WHEN id IN (11, 12, 13) THEN 'nganjuk'
  WHEN id IN (14, 15, 16) THEN 'wonosobo'
  WHEN id IN (17, 18, 19, 20, 21, 22) THEN 'purwokerto'
  WHEN id IN (24, 25, 26, 27, 31, 32, 33, 34, 35, 36, 37, 38) THEN 'gomblang'
  WHEN id IN (39, 40, 41, 42, 43) THEN 'tasikmalaya'
  WHEN id IN (44, 45, 46, 47, 48, 49, 50, 52, 53, 54, 55, 56, 57) THEN 'bandung'
END;
