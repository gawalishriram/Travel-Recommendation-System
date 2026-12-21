-- Phase 1 Geolocation Forward Migration (MySQL 8.0.44 Compatible & Idempotent): Destination Full Address
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'full_address') = 0,
    'ALTER TABLE destinations ADD COLUMN full_address VARCHAR(500) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
