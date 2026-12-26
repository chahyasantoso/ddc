-- Sample stops and photos for a local database. They are not the real ones.

INSERT INTO checkpoints (location_name) VALUES ('Surabaya'), ('Mojokerto'), ('Malang'), ('Purwokerto');

INSERT INTO photos (checkpoint_id, photo_url, caption, "order") VALUES
  (1, '/uploads/seed/sby-1.jpg', 'Gate keberangkatan. Motor udah siap, carrier penuh, GPS nyala.', 0),
  (1, '/uploads/seed/sby-2.jpg', 'Jembatan Suramadu dari kejauhan sebelum aku belok selatan. Pamit dulu sama laut.', 1);

INSERT INTO photos (checkpoint_id, photo_url, caption, "order") VALUES
  (2, '/uploads/seed/mojo-1.jpg', 'Warung pecel Bu Sari. Nasi pecel + tempe goreng = Rp 8.000. Surga harga.', 0),
  (2, '/uploads/seed/mojo-2.jpg', 'Candi Trowulan keliatan dari jalan raya. Sejarah terhampar di pinggir aspal.', 1),
  (2, '/uploads/seed/mojo-3.jpg', 'Motor diparkir di bawah pohon rindang. Bensin full, semangat juga full.', 2);

INSERT INTO photos (checkpoint_id, photo_url, caption, "order") VALUES
  (3, '/uploads/seed/malang-1.jpg', 'Masuk Malang lewat jalur belakang. Kabut turun, suhu turun 10 derajat langsung.', 0),
  (3, '/uploads/seed/malang-2.jpg', 'Kafe kecil di jalan Ijen. Kopi susu Malang beda—ada manis-manis tersendiri.', 1),
  (3, '/uploads/seed/malang-3.jpg', 'View Gunung Semeru dari ketinggian. Ini yang bikin capek perjalanan terbayar lunas.', 2);

INSERT INTO photos (checkpoint_id, photo_url, caption, "order") VALUES
  (4, '/uploads/seed/purwokerto-1.png', 'Gapura selamat datang kota Purwokerto. Perjalanan panjang dari Jatim terbayar sudah.', 0),
  (4, '/uploads/seed/purwokerto-2.png', 'Wajib mampir warung pinggir jalan. Mendoan panas dan kopi hitam, comfort food paling juara.', 1),
  (4, '/uploads/seed/purwokerto-3.png', 'Masuk ke kawasan Baturraden. Hijau, sejuk, dan suara air terjun dimana-mana.', 2),
  (4, '/uploads/seed/purwokerto-4.png', 'Alun-alun Purwokerto waktu sore. Rame orang jalan-jalan, suasana sore yang menyenangkan.', 3),
  (4, '/uploads/seed/purwokerto-5.png', 'Parkir motor di pinggir sawah, di bawah bayang-bayang Gunung Slamet yang megah.', 4);

-- Where RODA shows them. Mojokerto and Malang have no section of their own.
UPDATE photos SET section = 'surabaya' WHERE checkpoint_id = 1;
UPDATE photos SET section = 'purwokerto' WHERE checkpoint_id = 4;
