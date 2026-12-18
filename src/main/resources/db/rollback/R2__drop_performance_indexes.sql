-- Phase 2 Rollback Migration: Restore Original Indexes and Drop Added Indexes

DROP INDEX idx_inquiry_status_created ON support_inquiries;

CREATE INDEX idx_dest_status_active ON destinations (approval_status, active);
DROP INDEX idx_dest_status_active_pop_rating ON destinations;

CREATE INDEX idx_dest_created_by ON destinations (created_by_user_id);
DROP INDEX idx_dest_created_by_created ON destinations;

CREATE INDEX idx_users_role ON users (role);
DROP INDEX idx_users_role_active_created ON users;

DROP INDEX idx_users_last_login ON users;
