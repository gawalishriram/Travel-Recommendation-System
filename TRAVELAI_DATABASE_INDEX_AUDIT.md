# TRAVELAI_DATABASE_INDEX_AUDIT.md

## 1. Observed `EXPLAIN` / `EXPLAIN ANALYZE` Plans (Live MySQL `travel`)

| Query Pattern | Observed `type` | Key Used | Notes / Extra |
|---|---|---|---|
| `users WHERE email = ?` | `const` | `UK6dotkott2kjsp8vw4d0m25fb7` | Optimal unique lookup (`actual time=0.0002..0.0003ms`) |
| `users WHERE role = ? AND active = 1` | `ref` | `idx_users_role` | `Using index condition; Using where` (`active` filtered post-lookup) |
| `destinations WHERE approval_status = 'APPROVED' AND active = 1 ORDER BY popularity_score DESC, rating DESC` | `ref` | `idx_dest_status_active` | `Using index condition; Using filesort` (sort not covered by index) |
| `destinations WHERE created_by_user_id = ? ORDER BY created_at DESC` | `ref` | `idx_dest_created_by` | `Using filesort` (`created_at` not in index) |
| `travel_packages WHERE destination_id = ? AND approval_status = 'APPROVED' AND active = 1` | `ref` | `idx_pkg_dest_status` | `Using index condition` (`actual time=0.0218ms`) |
| `package_departures WHERE package_id = ? AND active = 1 AND departure_date >= CURDATE()` | `range` | `uk_pkg_departure_date` | `Using index condition; Using where` |
| `bookings WHERE user_id = ? ORDER BY booking_date DESC` | `ref` | `idx_booking_user_date` | `Backward index scan` (optimal!) |
| `bookings WHERE status = 'PENDING_PAYMENT' AND payment_expires_at < NOW()` | `range` | `idx_booking_status_exp` | `Using index condition` |
| `notifications WHERE user_id = ? AND is_read = 0` | `ref` | `idx_notif_user_read` | Optimal covering prefix |
| `notifications WHERE recipient_role = ? ORDER BY created_at DESC` | `ref` | `idx_notif_role` | `Backward index scan` |
| `support_inquiries WHERE status = 'OPEN' ORDER BY created_at DESC` | **`ALL`** | **`NULL`** | **Full table scan + `Using filesort`** (only PK & `reference_number` UK exist) |

## 2. Recommended Indexes (Pending Approval Before Migration)
1. **`support_inquiries`**: Add composite index `idx_inquiry_status_created (status, created_at)` — eliminates full table scan + filesort when admins filter/sort inquiries by status.
2. **`destinations`**:
   - Add composite index `idx_dest_status_active_pop_rating (approval_status, active, popularity_score, rating)` (and evaluate replacing `idx_dest_status_active` since `(approval_status, active)` is a leading prefix) to eliminate `Using filesort` on public discovery sort.
   - Add `idx_dest_created_by_created (created_by_user_id, created_at)` for contributor submission history sorting.
3. **`users`**: Add `idx_users_role_active_created (role, active, created_at)` for paginated admin traveler/contributor filtering and `idx_users_last_login (last_login_at)` for `findByLastLoginAtIsNotNullOrderByLastLoginAtDesc`.
4. **Full-Text Search Consideration**: `DestinationRepository.searchPublicDestinations` and `TravelPackageRepository.searchPublicPackages` use leading-wildcard `LOWER(...) LIKE CONCAT('%', :keyword, '%')`, which cannot use B-Tree indexes. At larger catalog sizes, introduce a MySQL `FULLTEXT` index on `(name, city, state, country, category)` or dedicated search indexing.
