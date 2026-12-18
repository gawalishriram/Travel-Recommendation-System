-- Phase 2 Forward Migration: Add Targeted Performance Indexes & Remove Redundant Prefix Indexes
-- 1. support_inquiries: eliminate full table scan + filesort on status/created_at queries
CREATE INDEX idx_inquiry_status_created ON support_inquiries (status, created_at);

-- 2. destinations: replace (approval_status, active) with covering sort prefix (approval_status, active, popularity_score, rating)
--    and replace (created_by_user_id) with (created_by_user_id, created_at) AFTER creating the new FK-supporting index
CREATE INDEX idx_dest_status_active_pop_rating ON destinations (approval_status, active, popularity_score, rating);
DROP INDEX idx_dest_status_active ON destinations;

CREATE INDEX idx_dest_created_by_created ON destinations (created_by_user_id, created_at);
DROP INDEX idx_dest_created_by ON destinations;

-- 3. users: replace (role) with (role, active, created_at) and add last_login_at index for recent active users query
CREATE INDEX idx_users_role_active_created ON users (role, active, created_at);
DROP INDEX idx_users_role ON users;

CREATE INDEX idx_users_last_login ON users (last_login_at);
