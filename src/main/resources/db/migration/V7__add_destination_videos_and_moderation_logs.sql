-- Phase 4 & 5 Forward Migration: Destination Videos & Moderation Audit Logs
CREATE TABLE IF NOT EXISTS destination_videos (
    video_id INT NOT NULL AUTO_INCREMENT,
    destination_id INT NOT NULL,
    contributor_user_id INT NOT NULL,
    title VARCHAR(160) NOT NULL,
    description TEXT NULL,
    video_url VARCHAR(500) NOT NULL,
    storage_key VARCHAR(300) NULL,
    storage_provider VARCHAR(30) NOT NULL DEFAULT 'LOCAL',
    thumbnail_url VARCHAR(500) NULL,
    content_type VARCHAR(100) NULL,
    file_size BIGINT NULL,
    duration_seconds INT NULL,
    approval_status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    rejection_reason VARCHAR(500) NULL,
    approved_by_admin_id INT NULL,
    approved_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (video_id),
    KEY idx_vid_dest_status (destination_id, approval_status),
    KEY idx_vid_contrib (contributor_user_id),
    CONSTRAINT fk_vid_destination FOREIGN KEY (destination_id) REFERENCES destinations (destination_id) ON DELETE CASCADE,
    CONSTRAINT fk_vid_contributor FOREIGN KEY (contributor_user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS moderation_audit_logs (
    log_id INT NOT NULL AUTO_INCREMENT,
    admin_id INT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id INT NOT NULL,
    action VARCHAR(40) NOT NULL,
    reason VARCHAR(500) NULL,
    details TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (log_id),
    KEY idx_mod_audit_entity (entity_type, entity_id, created_at),
    KEY idx_mod_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
