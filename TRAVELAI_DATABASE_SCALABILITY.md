# TRAVELAI_DATABASE_SCALABILITY.md

## 1. Concurrency & Reliability Audit
- **Package Departure Inventory (`BookingServiceImpl.createBooking`)**:
  - **Strong**: Uses pessimistic row lock `PackageDepartureRepository.findByIdForUpdate` (`SELECT ... FOR UPDATE`) combined with atomic conditional update `reserveSeatsAtomically` (`WHERE availableSeats >= :seats`) and `releaseSeatsAtomically` on cancellation/expiry, plus optimistic `@Version` on `PackageDeparture`.
- **Payment Idempotency & Callback Races (`PaymentServiceImpl`)**:
  - **Duplicate Webhook Protection**: Enforced by unique index on `payments.webhook_event_id` and `findByWebhookEventId` pre-check.
  - **Gap Found**: `verifyPayment` and `handleWebhook` read `Payment` via `findByRazorpayOrderId` without `PESSIMISTIC_WRITE`. Under simultaneous client `verifyPayment` + Razorpay webhook delivery, both transactions can observe `status != CAPTURED` before commit and trigger duplicate confirmation notifications or conflicting updates. **Recommendation**: Add `@Lock(LockModeType.PESSIMISTIC_WRITE)` on `PaymentRepository.findByRazorpayOrderIdForUpdate`.
- **Concurrent Favorites (`FavoriteServiceImpl.addFavorite`)**:
  - **Gap Found**: Check-then-insert (`existsByUserAndDestination` -> `save`) can throw `DataIntegrityViolationException` on `favorites` unique constraint `(user_id, destination_id)` under rapid double-clicks. **Recommendation**: Catch `DataIntegrityViolationException` as an idempotent success or use `INSERT IGNORE`.
- **Concurrent Password Resets (`PasswordResetService`)**:
  - **Behavior**: Multiple concurrent reset requests for the same email invalidate prior tokens via `invalidateActiveTokensByEmail` and create a SHA-256 hashed token; under `REPEATABLE-READ`, two near-simultaneous requests could leave two valid tokens active briefly until either is consumed (both valid for 15 min, single-use). Rate limit (`countByEmailAndCreatedAtAfter >= 5`) prevents abuse.

## 2. Caching Evaluation (Redis — Recommended for Future Scale, Not Deployed)
- **High-Value Cache Candidates**:
  - Popular destinations (`GET /destinations`), destination filter metadata (`findDistinctApprovedCountries`, `findDistinctApprovedStates`), and frequently viewed approved package details (`GET /packages/{id}`).
- **Invalidation Rules**:
  - Evict catalog keys on admin approval/rejection, status toggle, destination/package edit, or review rating recalculation.
  - Do **not** cache seat availability (`PackageDeparture.availableSeats`) in Redis unless backed by atomic read-through/write-through; keep booking/seat inventory authoritative in MySQL.

## 3. Connection Pool & Future Scaling Path
1. **Immediate (Single-Node Tuning)**: Configure explicit HikariCP settings (`maximum-pool-size=20`, `minimum-idle=5`, `connection-timeout=10000`, `leak-detection-threshold=30000`) and raise `innodb_buffer_pool_size` appropriately for host RAM when dataset grows beyond 128 MB.
2. **Medium Scale (10k–100k+ MAU)**: Add MySQL Read Replica (`@Transactional(readOnly = true)` routing for public discovery & analytics), offload uploaded destination/package images from local disk (`uploads/destinations`) to S3/GCS + CDN, and run Spring `@Scheduled` / async workers for email/cleanup.
3. **Monitoring**: Enable Spring Boot Actuator + Micrometer HikariCP metrics (`hikaricp.connections.active`, `pending`, `acquire`) and MySQL slow query log alerting before introducing microservices or sharding (not currently warranted).
