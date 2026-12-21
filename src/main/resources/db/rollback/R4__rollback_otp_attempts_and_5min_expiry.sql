-- Rollback for V4 (MySQL 8.0.44 Compatible & Idempotent)
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'password_reset_tokens' AND COLUMN_NAME = 'failed_attempts') > 0,
    'ALTER TABLE password_reset_tokens DROP COLUMN failed_attempts', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
