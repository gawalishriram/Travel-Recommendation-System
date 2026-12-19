-- Rollback for V3
ALTER TABLE reviews
    DROP COLUMN IF EXISTS report_reason,
    DROP COLUMN IF EXISTS report_count,
    DROP COLUMN IF EXISTS reported,
    DROP COLUMN IF EXISTS helpful_count,
    DROP COLUMN IF EXISTS verified_visit,
    DROP COLUMN IF EXISTS aspect_notes,
    DROP COLUMN IF EXISTS recommendation_reason,
    DROP COLUMN IF EXISTS recommended;

ALTER TABLE destinations
    DROP COLUMN IF EXISTS safety_info,
    DROP COLUMN IF EXISTS travel_tips,
    DROP COLUMN IF EXISTS accommodation_info,
    DROP COLUMN IF EXISTS activities,
    DROP COLUMN IF EXISTS short_description;
