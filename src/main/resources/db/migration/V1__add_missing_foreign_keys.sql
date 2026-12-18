-- Phase 1 Forward Migration: Add 4 Missing Foreign Keys (Reversible, Non-Destructive)
-- Pre-condition: all 4 columns are nullable INT matching admins.admin_id / users.user_id and contain 0 orphaned rows.

ALTER TABLE destinations
    ADD CONSTRAINT fk_destinations_approved_by_admin
        FOREIGN KEY (approved_by_admin_id) REFERENCES admins(admin_id)
        ON DELETE SET NULL
        ON UPDATE RESTRICT;

ALTER TABLE travel_packages
    ADD CONSTRAINT fk_packages_approved_by_admin
        FOREIGN KEY (approved_by_admin_id) REFERENCES admins(admin_id)
        ON DELETE SET NULL
        ON UPDATE RESTRICT;

ALTER TABLE refunds
    ADD CONSTRAINT fk_refunds_processed_by_admin
        FOREIGN KEY (processed_by_admin_id) REFERENCES admins(admin_id)
        ON DELETE SET NULL
        ON UPDATE RESTRICT;

ALTER TABLE support_inquiries
    ADD CONSTRAINT fk_support_inquiries_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE SET NULL
        ON UPDATE RESTRICT;
