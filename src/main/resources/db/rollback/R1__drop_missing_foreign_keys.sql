-- Phase 1 Rollback Migration: Drop the 4 Added Foreign Keys (Preserves All Column Values)

ALTER TABLE destinations
    DROP FOREIGN KEY fk_destinations_approved_by_admin;

ALTER TABLE travel_packages
    DROP FOREIGN KEY fk_packages_approved_by_admin;

ALTER TABLE refunds
    DROP FOREIGN KEY fk_refunds_processed_by_admin;

ALTER TABLE support_inquiries
    DROP FOREIGN KEY fk_support_inquiries_user;
