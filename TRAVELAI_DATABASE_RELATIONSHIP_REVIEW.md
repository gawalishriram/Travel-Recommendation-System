# TRAVELAI_DATABASE_RELATIONSHIP_REVIEW.md

## 1. Enforced Foreign Keys (26 Total)
All 26 existing foreign keys in `travel` use `DELETE_RULE = NO ACTION` and `UPDATE_RULE = NO ACTION`.

## 2. Missing Foreign Keys Analysis (Live Orphan Check Performed)

| Logical Relationship | Live Non-Null Rows | Live Orphaned Rows | Nullable? | Recommendation |
|---|---:|---:|---|---|
| `destinations.approved_by_admin_id` → `admins.admin_id` | 0 | 0 | YES | Add FK with `ON DELETE SET NULL`, `ON UPDATE RESTRICT` so deleting/deprovisioning an admin preserves approved destinations. |
| `travel_packages.approved_by_admin_id` → `admins.admin_id` | 0 | 0 | YES | Add FK with `ON DELETE SET NULL`, `ON UPDATE RESTRICT` so approved packages keep their catalog records. |
| `refunds.processed_by_admin_id` → `admins.admin_id` | 0 | 0 | YES | Add FK with `ON DELETE SET NULL`, `ON UPDATE RESTRICT` so financial refund audit history is preserved. |
| `support_inquiries.user_id` → `users.user_id` | 0 | 0 | YES | Add FK with `ON DELETE SET NULL`, `ON UPDATE RESTRICT` (since guests can also submit inquiries with `user_id = NULL`, and deleting a user should not delete ticket history). |

## 3. Polymorphic Reference Review: `password_reset_tokens`
- Columns: `email` (`varchar(180)`, indexed `idx_prt_email`), `account_type` (`varchar(20)`, `'USER'` or `'ADMIN'`), `token_hash` (`varchar(64)`, unique `idx_prt_token_hash`).
- **Assessment**: Sufficiently safe without redesigning authentication:
  - Tokens are 32-byte `SecureRandom` values stored strictly as SHA-256 hashes.
  - `account_type` disambiguates `users` vs `admins` during reset without mixing tables.
  - Recommendation: add a scheduled cleanup job (`DELETE FROM password_reset_tokens WHERE expires_at < NOW() - INTERVAL 7 DAY`) and optional composite index `(email, used, expires_at)` if token history grows large.
