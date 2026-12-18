# TRAVELAI_DATABASE_SYSTEM_DESIGN_REPORT.md

## 1. Executive Summary
- **Branch**: `db-scalability-hardening`
- **Existing Architecture Preserved**: Spring Boot `4.0.5` + Hibernate `7.2.7` + MySQL `8.0.45` (`travel`, 19 tables, `REPEATABLE-READ` isolation, `open-in-view=false`).
- **Existing Data Preserved**: Verified live `travel` records remain intact (`users=1`, `admins=0`, `destinations=0`, `travel_packages=0`, `bookings=0`, `payments=0`, `favorites=0`).

## 2. Phase-by-Phase Implementation & Measurements

### Phase 1 – Missing Foreign Keys (`V1__add_missing_foreign_keys.sql` / `R1__drop_missing_foreign_keys.sql`)
- Verified `0` orphaned records across all 4 nullable columns before migration.
- Added 4 foreign keys with `ON DELETE SET NULL, ON UPDATE RESTRICT` (total enforced FKs: `26` → `30`):
  - `fk_destinations_approved_by_admin`: `destinations.approved_by_admin_id` → `admins.admin_id`
  - `fk_packages_approved_by_admin`: `travel_packages.approved_by_admin_id` → `admins.admin_id`
  - `fk_refunds_processed_by_admin`: `refunds.processed_by_admin_id` → `admins.admin_id`
  - `fk_support_inquiries_user`: `support_inquiries.user_id` → `users.user_id`
- Updated `SupportController.submitInquiry` so admin principals (`ROLE_ADMIN`) do not write `adminId` into `support_inquiries.user_id`.
- **Test DB Verification**: Tested `V1` forward and `R1` rollback on isolated `travel_migration_test` (`30` FKs after `V1`, `ON DELETE SET NULL` verified, `26` FKs after `R1`).

### Phase 2 – Database Indexes (`V2__add_performance_indexes.sql` / `R2__drop_performance_indexes.sql`)
- Added `idx_inquiry_status_created (status, created_at)` on `support_inquiries`.
- Replaced `idx_dest_status_active` with `idx_dest_status_active_pop_rating (approval_status, active, popularity_score, rating)` and `idx_dest_created_by` with `idx_dest_created_by_created (created_by_user_id, created_at)` on `destinations`.
- Replaced `idx_users_role` with `idx_users_role_active_created (role, active, created_at)` and added `idx_users_last_login (last_login_at)` on `users`.
- **Before vs. After `EXPLAIN ANALYZE` (200-row `travel_migration_test` benchmark)**:
  - `support_inquiries WHERE status='OPEN' ORDER BY created_at DESC LIMIT 20`: `Table scan` (`0.638ms`) → `Index lookup using idx_inquiry_status_created (reverse)` (`0.131ms`, **4.87x faster**).
  - `destinations WHERE approval_status='APPROVED' AND active=1 ORDER BY popularity_score DESC, rating DESC LIMIT 20`: `Sort` (`2.57ms`) → `Index lookup using idx_dest_status_active_pop_rating (reverse)` (`0.125ms`, **20.5x faster**).
  - `users WHERE role='ROLE_USER' AND active=1 ORDER BY created_at DESC LIMIT 12`: `Filter + Sort` (`3.97ms`) → `Index lookup using idx_users_role_active_created (reverse)` (`0.477ms`, **8.3x faster**).

### Phase 3 – N+1 Query Optimization
- Added batch `IN` queries and `@EntityGraph` annotations across `DestinationRepository`, `DestinationImageRepository`, `ReviewRepository`, `TravelPackageRepository`, `PackageImageRepository`, `PackageItineraryRepository`, `PackageDepartureRepository`, `BookingRepository`, `BookingTravelerRepository`, and `PaymentRepository`.
- Switched `Favorite.destination` and `RecentlyViewedDestination.destination` from `FetchType.EAGER` to `FetchType.LAZY` with `@EntityGraph(attributePaths = {"destination"})` on list queries.
- **Measured Result (`DatabaseScalabilityAndConcurrencyIntegrationTest`)**: For 8+ destinations/packages, `getAllDestinations()` executed `<= 5` SQL statements and `getPublicPackagesPaginated()` executed `<= 6` SQL statements.

### Phase 4 – Payment & Favorite Concurrency
- Added `@Lock(LockModeType.PESSIMISTIC_WRITE)` on `PaymentRepository.findByRazorpayOrderIdForUpdate` and used it in `PaymentServiceImpl.verifyPayment`, `recordFailure`, and `handleWebhook`, plus idempotent `PaymentStatus.CAPTURED` guard in `markPaymentCaptured`.
- Replaced check-then-insert in `FavoriteServiceImpl.addFavorite` with native `INSERT IGNORE INTO favorites` (`FavoriteRepository.insertFavoriteIfAbsent`).
- **Measured Result (`DatabaseScalabilityAndConcurrencyIntegrationTest`)**:
  - 8 concurrent duplicate `addFavorite` threads → `1` row persisted, `0` errors.
  - 6 concurrent `createBooking` threads (2 seats each, capacity=5) → `2` succeeded, `4` `ConflictException`, `1` seat remaining.
  - 5 concurrent `verifyPayment` threads → `CAPTURED` / `CONFIRMED`, destination `popularity_score` incremented exactly once (`1`).

### Phase 5 – HikariCP Connection Pool
- Configured explicit conservative settings in `src/main/resources/application.properties`:
  - `pool-name=TravelAIHikariPool`, `maximum-pool-size=10`, `minimum-idle=2`, `connection-timeout=10000`, `idle-timeout=300000`, `max-lifetime=1500000`, `leak-detection-threshold=30000`.
- Redis was **not** introduced, as single-node MySQL + batch DTO hydration meets current latency requirements.

## 3. Final Verification Results
- **Backend Test Suite (`.\mvnw.cmd test`)**: **32/32 tests passed** (`0` failures, `0` errors, `0` skipped, `BUILD SUCCESS`).
- **Frontend Production Build (`npm run build`)**: **Passed** (`✓ 108 modules transformed`).

## 4. Remaining Risks & Rollback Plan
- **Rollback**: Execute `src/main/resources/db/rollback/R2__drop_performance_indexes.sql` followed by `R1__drop_missing_foreign_keys.sql` to revert all schema changes without data loss.
- **Remaining Risks**: Leading-wildcard `LIKE '%keyword%'` searches in `DestinationRepository` / `TravelPackageRepository` still perform substring scans; consider MySQL `FULLTEXT` indexes if catalog size grows significantly.
