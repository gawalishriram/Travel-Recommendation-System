# TRAVELAI_PRODUCTION_READINESS_REPORT.md

**Audit Scope**: Read-only production-readiness audit of branch `db-scalability-hardening` (no source files modified).

## 1. Executive Summary
- **Verified Working**: Core RBAC (`SecurityConfig`, `JwtAuthenticationFilter`, `tokenVersion` invalidation), `PasswordResetService` + `PasswordResetIntegrationTest`, N+1 batch DTOs, `PESSIMISTIC_WRITE` booking/payment locking, `INSERT IGNORE` favorites, `V1` FKs + `V2` indexes, `npm run build`, and `32/32` backend tests (`.\mvnw.cmd test`).
- **Not Production-Ready Without Action**: Missing production `JWT_SECRET` enforcement, `spring.jpa.hibernate.ddl-auto=update` in production, missing `spring-boot-starter-actuator` health/metrics endpoints, unconfigured live `MAIL_USERNAME`/`MAIL_PASSWORD`, `ADMIN_INITIAL_PASSWORD`, and Razorpay live/test keys, plus unverified live multi-account Google Sign-In.

## 2. Findings by Severity

### Critical
1. **Default Development `JWT_SECRET` Fallback**
   - **Files**: `src/main/resources/application.properties` (`jwt.secret=${JWT_SECRET:TravelAI-Local-Dev-Only-Change-Me-In-Production-2026-Key}`)
   - **Problem**: If `JWT_SECRET` is omitted in production, the application boots using the hardcoded repository fallback key, allowing anyone with repo access to forge valid `ROLE_ADMIN` JWTs.
   - **Smallest Safe Fix**: Move the dev fallback to `application-dev.properties` and require `${JWT_SECRET}` with no default in `application-prod.properties` (or fail startup when `prod` profile is active).
   - **Missing Tests**: Startup failure test asserting `prod` profile rejects missing/weak `JWT_SECRET`.

2. **Hibernate `ddl-auto=update` Enabled Globally**
   - **Files**: `src/main/resources/application.properties` (`spring.jpa.hibernate.ddl-auto=update`)
   - **Problem**: Automatic schema alteration in production risks unintended DDL locks or drift against versioned SQL migrations (`V1__...`, `V2__...`).
   - **Smallest Safe Fix**: Set `spring.jpa.hibernate.ddl-auto=validate` in `application-prod.properties` and apply versioned SQL migrations (`V1`, `V2`) via Flyway or controlled release scripts.
   - **Missing Tests**: Schema validation test (`ddl-auto=validate`) against a migrated MySQL test database.

### High
3. **External Credentials Unconfigured & Unverified Live (Admin Bootstrap, SMTP, Razorpay)**
   - **Files**: `.env`, `src/main/resources/application.properties`, `src/main/java/com/example/service/EmailServiceImpl.java`, `src/main/java/com/example/service/RazorpayGateway.java`
   - **Problem**: `ADMIN_INITIAL_PASSWORD` (0 rows in `admins`), `MAIL_USERNAME`/`MAIL_PASSWORD` (SMTP skipped with `WARN`), and `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`/`RAZORPAY_WEBHOOK_SECRET` are unset in `.env`.
   - **Smallest Safe Fix**: Provision secrets in the target environment's secret manager / `.env` (never committed) and run smoke tests for `/admin/login`, `/auth/forgot-password` inbox delivery, and Razorpay test checkout + webhook.
   - **Missing Tests**: Live manual smoke tests for SMTP inbox delivery, `/admin/login` with bootstrapped admin, and Razorpay test order/webhook.

4. **Live Multi-Account Google Sign-In Not Verified End-to-End**
   - **Files**: `frontend/src/components/GoogleSignInButton.jsx`, `src/main/java/com/example/security/GoogleTokenVerifierImpl.java`
   - **Problem**: `GoogleAuthServiceTest` (5/5) uses mocked `GoogleTokenVerifier`, and `GET /auth/google-config` is verified live, but real Google OIDC token exchange with 2+ real Google accounts in the browser has not been executed.
   - **Smallest Safe Fix**: Confirm `https://<prod-domain>` and `http://localhost:5173` in Google Cloud Console Authorized JavaScript origins and test 2 real Google accounts.

5. **No Health Check / Monitoring Endpoints (`spring-boot-starter-actuator`)**
   - **Files**: `pom.xml`, `src/main/java/com/example/config/SecurityConfig.java`, `Dockerfile`
   - **Problem**: No `/actuator/health` or `/actuator/metrics` endpoint exists for container orchestrator liveness/readiness probes or HikariCP pool monitoring.
   - **Smallest Safe Fix**: Add `spring-boot-starter-actuator`, expose `health,info,metrics` (permit `/actuator/health` only, protect the rest with `ROLE_ADMIN`), and add a Docker `HEALTHCHECK`.

### Medium
6. **Local Disk File Storage & Permissive `chmod 777` in `Dockerfile`**
   - **Files**: `Dockerfile` (`RUN chmod 777 /app/uploads/destinations`), `src/main/java/com/example/service/FileStorageService.java`
   - **Problem**: Local container disk storage is ephemeral across redeploys/horizontal scaling, and `777` permissions are overly broad.
   - **Smallest Safe Fix**: Run container as a non-root user with `755` on `/app/uploads` for single-node deployments, and mount a persistent volume or migrate to S3/GCS.

7. **Unbounded Admin/Public List Endpoints & Leading-Wildcard `LIKE` Searches**
   - **Files**: `DestinationRepository.java`, `TravelPackageRepository.java`, `SupportInquiryRepository.java`, `AdminDashboardServiceImpl.java`
   - **Problem**: Non-paginated `GET /destinations`, `GET /packages`, and admin list endpoints load full tables; `LIKE '%keyword%'` bypasses B-Tree indexes.
   - **Smallest Safe Fix**: Enforce pagination on admin list endpoints and add MySQL `FULLTEXT` indexes if catalog size exceeds ~10k rows.

8. **No Automated Database Backup / Restore Verification**
   - **Problem**: No scheduled `mysqldump` / point-in-time recovery (PITR) script or restore drill is documented in the repository.
   - **Smallest Safe Fix**: Add a documented `mysqldump --single-transaction --routines --triggers` cron/backup runbook and test restoring to `travel_migration_test`.

### Low
9. **Deprecated API Warning in `GlobalExceptionHandler.java` & Large Frontend Bundle Chunk**
   - **Files**: `src/main/java/com/example/exception/GlobalExceptionHandler.java`, `frontend/vite.config.js`
   - **Problem**: Maven compiler reports a deprecated API usage in `GlobalExceptionHandler.java`; Vite build warns that `index-*.js` (`629.46 kB`) exceeds `500 kB`.
   - **Smallest Safe Fix**: Replace the deprecated API call when upgrading Spring Boot and add `React.lazy()` route code-splitting for Admin/Contributor pages.
