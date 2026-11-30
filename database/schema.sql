-- OMAH SARE HOTEL — TiDB Cloud schema
-- Jalankan seluruh file ini pada database yang sudah dipilih di TiDB SQL Editor.
-- Seed harga adalah contoh/demo dan wajib disesuaikan dengan tarif resmi hotel.

CREATE DATABASE IF NOT EXISTS omah_sare;
USE omah_sare;

CREATE TABLE IF NOT EXISTS hotel_rooms (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  room_number VARCHAR(12) NOT NULL,
  room_type VARCHAR(40) NOT NULL,
  name VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  nightly_price DECIMAL(12,2) NOT NULL,
  capacity TINYINT UNSIGNED NOT NULL DEFAULT 2,
  bed_label VARCHAR(60) NOT NULL,
  size_sqm SMALLINT UNSIGNED NOT NULL DEFAULT 24,
  image_url VARCHAR(600) NOT NULL,
  amenities JSON NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rooms_number (room_number),
  KEY idx_rooms_type_active (room_type, is_active)
);

CREATE TABLE IF NOT EXISTS hotel_reservations (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reservation_code VARCHAR(40) NOT NULL,
  room_id INT NOT NULL,
  guest_name VARCHAR(100) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  guests TINYINT UNSIGNED NOT NULL,
  checkin_date DATE NOT NULL,
  checkout_date DATE NOT NULL,
  nights SMALLINT UNSIGNED NOT NULL,
  total_price DECIMAL(12,2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING_PAYMENT',
  payment_method VARCHAR(24) NOT NULL DEFAULT 'BANK_TRANSFER',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reservation_code (reservation_code),
  KEY idx_reservation_room_dates (room_id, status, checkin_date, checkout_date),
  KEY idx_reservation_email_created (email, created_at),
  CONSTRAINT fk_reservations_room FOREIGN KEY (room_id) REFERENCES hotel_rooms(id)
);

CREATE TABLE IF NOT EXISTS hotel_users (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  password_hash VARCHAR(180) NOT NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  verification_code_hash CHAR(64) NULL,
  verification_expires_at DATETIME NULL,
  reset_code_hash CHAR(64) NULL,
  reset_expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hotel_users_email (email)
);

CREATE TABLE IF NOT EXISTS hotel_sessions (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'GUEST',
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hotel_session_token (token_hash),
  KEY idx_hotel_session_user_expiry (user_id, expires_at),
  CONSTRAINT fk_hotel_session_user FOREIGN KEY (user_id) REFERENCES hotel_users(id) ON DELETE CASCADE
);

-- 6 unit maksimum untuk setiap tipe kecuali Royal Suite yang memiliki 2 unit.
-- Setiap unit memiliki tarif tersendiri. Harga di bawah adalah harga simulasi.
INSERT INTO hotel_rooms
(room_number, room_type, name, description, nightly_price, capacity, bed_label, size_sqm, image_url, amenities)
VALUES
('101','standard','Standard Room','Kamar nyaman dan fungsional untuk istirahat berkualitas.',450000,2,'2 Twin Beds',22,'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('2 Twin beds','Wi-Fi gratis','AC','Smart TV','Shower air hangat')),
('102','standard','Standard Room','Kamar nyaman dan fungsional untuk istirahat berkualitas.',465000,2,'2 Twin Beds',22,'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('2 Twin beds','Wi-Fi gratis','AC','Smart TV','Shower air hangat')),
('103','standard','Standard Room','Kamar nyaman dan fungsional untuk istirahat berkualitas.',480000,2,'2 Twin Beds',22,'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('2 Twin beds','Wi-Fi gratis','AC','Smart TV','Shower air hangat')),
('104','standard','Standard Room','Kamar nyaman dan fungsional untuk istirahat berkualitas.',495000,2,'2 Twin Beds',22,'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('2 Twin beds','Wi-Fi gratis','AC','Smart TV','Shower air hangat')),
('105','standard','Standard Room','Kamar nyaman dan fungsional untuk istirahat berkualitas.',510000,2,'2 Twin Beds',22,'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('2 Twin beds','Wi-Fi gratis','AC','Smart TV','Shower air hangat')),
('106','standard','Standard Room','Kamar nyaman dan fungsional untuk istirahat berkualitas.',525000,2,'2 Twin Beds',22,'https://images.unsplash.com/photo-1776500587913-6e55907a738e?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('2 Twin beds','Wi-Fi gratis','AC','Smart TV','Shower air hangat')),
('201','deluxe','Deluxe Room','Ruang lebih lapang dengan detail interior hangat.',650000,2,'1 King Bed',29,'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Coffee & tea','Rain shower')),
('202','deluxe','Deluxe Room','Ruang lebih lapang dengan detail interior hangat.',675000,2,'1 King Bed',29,'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Coffee & tea','Rain shower')),
('203','deluxe','Deluxe Room','Ruang lebih lapang dengan detail interior hangat.',700000,2,'1 King Bed',29,'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Coffee & tea','Rain shower')),
('204','deluxe','Deluxe Room','Ruang lebih lapang dengan detail interior hangat.',725000,2,'1 King Bed',29,'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Coffee & tea','Rain shower')),
('205','deluxe','Deluxe Room','Ruang lebih lapang dengan detail interior hangat.',750000,2,'1 King Bed',29,'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Coffee & tea','Rain shower')),
('206','deluxe','Deluxe Room','Ruang lebih lapang dengan detail interior hangat.',775000,2,'1 King Bed',29,'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Coffee & tea','Rain shower')),
('301','superior','Superior Room','Kenyamanan ekstra dengan area duduk dan fasilitas pilihan.',800000,2,'1 King Bed',34,'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Lounge chair','Mini refrigerator')),
('302','superior','Superior Room','Kenyamanan ekstra dengan area duduk dan fasilitas pilihan.',825000,2,'1 King Bed',34,'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Lounge chair','Mini refrigerator')),
('303','superior','Superior Room','Kenyamanan ekstra dengan area duduk dan fasilitas pilihan.',850000,2,'1 King Bed',34,'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Lounge chair','Mini refrigerator')),
('304','superior','Superior Room','Kenyamanan ekstra dengan area duduk dan fasilitas pilihan.',875000,2,'1 King Bed',34,'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Lounge chair','Mini refrigerator')),
('305','superior','Superior Room','Kenyamanan ekstra dengan area duduk dan fasilitas pilihan.',900000,2,'1 King Bed',34,'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Lounge chair','Mini refrigerator')),
('306','superior','Superior Room','Kenyamanan ekstra dengan area duduk dan fasilitas pilihan.',925000,2,'1 King Bed',34,'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Wi-Fi gratis','AC','Smart TV','Lounge chair','Mini refrigerator')),
('401','suite','Suite Room','Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.',1150000,3,'1 King Bed + Sofa Bed',45,'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Living area','Wi-Fi gratis','Smart TV','Bathtub','Mini bar')),
('402','suite','Suite Room','Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.',1175000,3,'1 King Bed + Sofa Bed',45,'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Living area','Wi-Fi gratis','Smart TV','Bathtub','Mini bar')),
('403','suite','Suite Room','Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.',1200000,3,'1 King Bed + Sofa Bed',45,'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Living area','Wi-Fi gratis','Smart TV','Bathtub','Mini bar')),
('404','suite','Suite Room','Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.',1250000,3,'1 King Bed + Sofa Bed',45,'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Living area','Wi-Fi gratis','Smart TV','Bathtub','Mini bar')),
('405','suite','Suite Room','Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.',1300000,3,'1 King Bed + Sofa Bed',45,'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Living area','Wi-Fi gratis','Smart TV','Bathtub','Mini bar')),
('406','suite','Suite Room','Area tidur dan ruang santai terpisah untuk pengalaman lebih personal.',1350000,3,'1 King Bed + Sofa Bed',45,'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Living area','Wi-Fi gratis','Smart TV','Bathtub','Mini bar')),
('501','junior-suite','Junior Suite','Suite dengan sentuhan elegan, ruang terbuka, dan kenyamanan premium.',1450000,3,'1 King Bed',52,'https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Separate lounge','Wi-Fi gratis','Smart TV','Bathtub','Espresso machine')),
('502','junior-suite','Junior Suite','Suite dengan sentuhan elegan, ruang terbuka, dan kenyamanan premium.',1500000,3,'1 King Bed',52,'https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Separate lounge','Wi-Fi gratis','Smart TV','Bathtub','Espresso machine')),
('503','junior-suite','Junior Suite','Suite dengan sentuhan elegan, ruang terbuka, dan kenyamanan premium.',1550000,3,'1 King Bed',52,'https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Separate lounge','Wi-Fi gratis','Smart TV','Bathtub','Espresso machine')),
('504','junior-suite','Junior Suite','Suite dengan sentuhan elegan, ruang terbuka, dan kenyamanan premium.',1600000,3,'1 King Bed',52,'https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Separate lounge','Wi-Fi gratis','Smart TV','Bathtub','Espresso machine')),
('505','junior-suite','Junior Suite','Suite dengan sentuhan elegan, ruang terbuka, dan kenyamanan premium.',1650000,3,'1 King Bed',52,'https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Separate lounge','Wi-Fi gratis','Smart TV','Bathtub','Espresso machine')),
('506','junior-suite','Junior Suite','Suite dengan sentuhan elegan, ruang terbuka, dan kenyamanan premium.',1700000,3,'1 King Bed',52,'https://images.unsplash.com/photo-1776763018972-588e27bf6511?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Separate lounge','Wi-Fi gratis','Smart TV','Bathtub','Espresso machine')),
('601','royal-suite','Royal Suite','Pilihan eksklusif dengan ruang luas dan fasilitas premium.',2200000,4,'1 King Bed + Living Room',78,'https://images.unsplash.com/photo-1601918774946-25832a4be0d6?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Private living room','Dining area','Wi-Fi gratis','Smart TV','Luxury bathtub','Premium minibar')),
('602','royal-suite','Royal Suite','Pilihan eksklusif dengan ruang luas dan fasilitas premium.',2500000,4,'1 King Bed + Living Room',78,'https://images.unsplash.com/photo-1601918774946-25832a4be0d6?auto=format&fit=crop&w=1200&q=85',JSON_ARRAY('King bed','Private living room','Dining area','Wi-Fi gratis','Smart TV','Luxury bathtub','Premium minibar'))
ON DUPLICATE KEY UPDATE
  room_type = VALUES(room_type), name = VALUES(name), description = VALUES(description),
  nightly_price = VALUES(nightly_price), capacity = VALUES(capacity), bed_label = VALUES(bed_label),
  size_sqm = VALUES(size_sqm), image_url = VALUES(image_url), amenities = VALUES(amenities), is_active = 1;

-- Pemeriksaan data setelah schema dan seed dijalankan:
-- SELECT room_type, COUNT(*) AS units, MIN(nightly_price) AS min_price, MAX(nightly_price) AS max_price
-- FROM hotel_rooms WHERE is_active = 1 GROUP BY room_type ORDER BY room_type;
