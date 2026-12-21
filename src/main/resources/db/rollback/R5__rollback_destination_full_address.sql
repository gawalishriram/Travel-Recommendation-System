-- Rollback for V5 (MySQL 8.0.44 Compatible & Idempotent)
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'full_address') > 0,
    'ALTER TABLE destinations DROP COLUMN full_address', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
