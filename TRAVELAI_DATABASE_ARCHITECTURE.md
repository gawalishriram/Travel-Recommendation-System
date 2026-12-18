# TRAVELAI_DATABASE_ARCHITECTURE.md

## 1. Current Stack & Database Runtime Overview
- **Database Engine**: MySQL `8.0.45` (`travel` schema)
- **Persistence Layer**: Spring Boot `4.0.5` + Spring Data JPA / Hibernate ORM `7.2.7.Final` + HikariCP
- **Schema Management**: `spring.jpa.hibernate.ddl-auto=update` paired with `SchemaAndDataMigrationRunner` (`@Order(1)`, idempotent `ALTER TABLE` / backfill checks via `JdbcTemplate`)
- **Open-In-View**: `spring.jpa.open-in-view=false` (enforces explicit `@Transactional` service boundaries)
- **MySQL Runtime Parameters Observed (`SHOW VARIABLES` / `SHOW STATUS`)**:
  - `transaction_isolation`: `REPEATABLE-READ`
  - `max_connections`: `151` (`Max_used_connections`: `31`, `Threads_connected`: `12`)
  - `innodb_buffer_pool_size`: `134217728` (128 MB)
  - `innodb_lock_wait_timeout`: `50` seconds
  - `wait_timeout`: `28800` seconds
  - `slow_query_log`: `ON`
  - `Innodb_row_lock_waits`: `0`

## 2. Schema Inventory (19 Tables, 26 Enforced Foreign Keys)
Inspected directly from `information_schema.COLUMNS`, `information_schema.KEY_COLUMN_USAGE`, and `information_schema.STATISTICS`:
1. **Identity & Security**: `users`, `admins`, `password_reset_tokens`
2. **Catalog & Media**: `destinations`, `destination_images`, `travel_packages`, `package_images`, `package_itineraries`, `package_departures`
3. **Traveler Engagement**: `favorites`, `recently_viewed_destinations`, `user_search_history`, `reviews`, `notifications`, `support_inquiries`
4. **Transactions & Operations**: `bookings`, `booking_travelers`, `payments`, `refunds`

## 3. HikariCP & Connection Pool Configuration
- `src/main/resources/application.properties` currently does **not** override `spring.datasource.hikari.*` properties, so Spring Boot defaults apply:
  - `maximum-pool-size`: `10`
  - `connection-timeout`: `30000` ms
  - `idle-timeout`: `600000` ms
  - `max-lifetime`: `1800000` ms
- `wait_timeout` in MySQL is `28800`s (8 hours), comfortably longer than Hikari's 30-minute `max-lifetime`.

## 4. Schema-vs-Entity & Migration Alignment Findings
- `User` and `Admin` entities carry legacy `reset_token` / `reset_token_expiry` columns alongside the dedicated `password_reset_tokens` table (SHA-256 hashed `token_hash`, 15-minute expiry, single-use `used` flag).
- `Favorite` and `RecentlyViewedDestination` still declare `@ManyToOne(fetch = FetchType.EAGER)` on `destination`, whereas all other relationships across all 19 entities use `FetchType.LAZY`.
- No database-level `ON DELETE` / `ON UPDATE` cascading rules are configured on any of the 26 foreign keys (all use `NO ACTION`), relying on JPA `CascadeType.ALL` / `orphanRemoval = true` for child collections (`booking_travelers`, `destination_images`, `package_images`, `package_itineraries`, `package_departures`).
