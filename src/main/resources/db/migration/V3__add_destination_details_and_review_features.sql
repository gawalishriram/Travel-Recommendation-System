-- Phase 3 Forward Migration: Add rich destination details & enhanced traveler review columns
ALTER TABLE destinations
    ADD COLUMN IF NOT EXISTS short_description VARCHAR(300) NULL,
    ADD COLUMN IF NOT EXISTS activities TEXT NULL,
    ADD COLUMN IF NOT EXISTS accommodation_info TEXT NULL,
    ADD COLUMN IF NOT EXISTS travel_tips TEXT NULL,
    ADD COLUMN IF NOT EXISTS safety_info TEXT NULL;

ALTER TABLE reviews
    ADD COLUMN IF NOT EXISTS recommended TINYINT(1) NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS recommendation_reason VARCHAR(600) NULL,
    ADD COLUMN IF NOT EXISTS aspect_notes TEXT NULL,
    ADD COLUMN IF NOT EXISTS verified_visit TINYINT(1) NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS helpful_count INT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS reported TINYINT(1) NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS report_count INT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS report_reason VARCHAR(500) NULL;
