-- Phase 3 Forward Migration: Review Photo Evidence Table
CREATE TABLE IF NOT EXISTS review_images (
    image_id INT NOT NULL AUTO_INCREMENT,
    review_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    storage_key VARCHAR(300) NULL,
    storage_provider VARCHAR(30) NULL DEFAULT 'LOCAL',
    file_name VARCHAR(255) NULL,
    content_type VARCHAR(100) NULL,
    file_size BIGINT NULL,
    display_order INT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (image_id),
    KEY idx_rev_img_review (review_id, display_order),
    CONSTRAINT fk_rev_img_review FOREIGN KEY (review_id) REFERENCES reviews (review_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
