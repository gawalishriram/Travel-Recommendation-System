-- Phase 6 Forward Migration (MySQL 8.0.44 Compatible & Idempotent): Practical Destination Details & Smart Trip Planner Tables

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'entry_fee') = 0,
    'ALTER TABLE destinations ADD COLUMN entry_fee VARCHAR(200) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'opening_hours') = 0,
    'ALTER TABLE destinations ADD COLUMN opening_hours VARCHAR(200) NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'transportation_info') = 0,
    'ALTER TABLE destinations ADD COLUMN transportation_info TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'parking_info') = 0,
    'ALTER TABLE destinations ADD COLUMN parking_info TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'accessibility_info') = 0,
    'ALTER TABLE destinations ADD COLUMN accessibility_info TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS travel_itineraries (
    itinerary_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    title VARCHAR(160) NOT NULL,
    start_date DATE NULL,
    end_date DATE NULL,
    notes TEXT NULL,
    estimated_budget DECIMAL(12, 2) NULL DEFAULT 0.00,
    estimated_distance_km DOUBLE NULL DEFAULT 0.0,
    share_token VARCHAR(64) NOT NULL,
    is_public BIT(1) NOT NULL DEFAULT b'0',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (itinerary_id),
    UNIQUE KEY uk_itin_share_token (share_token),
    KEY idx_itin_user (user_id, created_at),
    CONSTRAINT fk_itin_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS itinerary_destinations (
    item_id INT NOT NULL AUTO_INCREMENT,
    itinerary_id INT NOT NULL,
    destination_id INT NOT NULL,
    visit_order INT NOT NULL,
    visit_date DATE NULL,
    notes VARCHAR(500) NULL,
    leg_distance_km DOUBLE NULL,
    leg_duration_minutes INT NULL,
    PRIMARY KEY (item_id),
    KEY idx_itin_dest_order (itinerary_id, visit_order),
    CONSTRAINT fk_itin_item_itinerary FOREIGN KEY (itinerary_id) REFERENCES travel_itineraries (itinerary_id) ON DELETE CASCADE,
    CONSTRAINT fk_itin_item_destination FOREIGN KEY (destination_id) REFERENCES destinations (destination_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
