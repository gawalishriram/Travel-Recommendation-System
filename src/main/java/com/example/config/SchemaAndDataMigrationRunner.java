package com.example.config;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.example.enums.ApprovalStatus;
import com.example.enums.Role;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.DestinationImage;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationImageRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.UserRepository;

/**
 * Idempotent migration runner that preserves all existing MySQL records
 * while safely backfilling defaults for new schema columns.
 */
@Component
@Order(1)
public class SchemaAndDataMigrationRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaAndDataMigrationRunner.class);

    private final JdbcTemplate jdbcTemplate;
    private final UserRepository userRepository;
    private final DestinationRepository destinationRepository;
    private final DestinationImageRepository destinationImageRepository;
    private final BookingRepository bookingRepository;

    public SchemaAndDataMigrationRunner(
            JdbcTemplate jdbcTemplate,
            UserRepository userRepository,
            DestinationRepository destinationRepository,
            DestinationImageRepository destinationImageRepository,
            BookingRepository bookingRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.userRepository = userRepository;
        this.destinationRepository = destinationRepository;
        this.destinationImageRepository = destinationImageRepository;
        this.bookingRepository = bookingRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        ensureLegacyUserColumnsSafeDefaults();
        ensureGoogleAuthAndBookingSchemaCompatibility();
        backfillUsers();
        backfillDestinations();
        backfillReviews();
        backfillBookings();
        dropLegacyReviewCompositeUniqueIndexIfPresent();
    }

    private void ensureGoogleAuthAndBookingSchemaCompatibility() {
        try {
            List<Map<String, Object>> bookingPayCols = jdbcTemplate.queryForList(
                    "SELECT IS_NULLABLE FROM information_schema.COLUMNS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'payment_status'"
            );
            if (!bookingPayCols.isEmpty() && "NO".equalsIgnoreCase(String.valueOf(bookingPayCols.get(0).get("IS_NULLABLE")))) {
                jdbcTemplate.execute(
                        "ALTER TABLE bookings MODIFY COLUMN `payment_status` VARCHAR(50) NULL DEFAULT 'PENDING'"
                );
                log.info("Updated legacy bookings.payment_status column to nullable with default 'PENDING'");
            }
        } catch (Exception e) {
            log.debug("Skipping bookings.payment_status compatibility check: {}", e.getMessage());
        }

        try {
            List<Map<String, Object>> mobileCols = jdbcTemplate.queryForList(
                    "SELECT IS_NULLABLE FROM information_schema.COLUMNS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'mobile'"
            );
            if (!mobileCols.isEmpty() && "NO".equalsIgnoreCase(String.valueOf(mobileCols.get(0).get("IS_NULLABLE")))) {
                jdbcTemplate.execute("ALTER TABLE users MODIFY COLUMN `mobile` VARCHAR(20) NULL");
                log.info("Updated users.mobile column to nullable for OAuth users");
            }
        } catch (Exception e) {
            log.debug("Skipping users.mobile compatibility check: {}", e.getMessage());
        }

        try {
            List<Map<String, Object>> descCols = jdbcTemplate.queryForList(
                    "SELECT DATA_TYPE FROM information_schema.COLUMNS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'destinations' AND COLUMN_NAME = 'description'"
            );
            if (!descCols.isEmpty() && !"text".equalsIgnoreCase(String.valueOf(descCols.get(0).get("DATA_TYPE")))) {
                jdbcTemplate.execute("ALTER TABLE destinations MODIFY COLUMN `description` TEXT NULL");
                log.info("Widened destinations.description column to TEXT");
            }
        } catch (Exception e) {
            log.debug("Skipping destinations.description compatibility check: {}", e.getMessage());
        }
    }

    private void ensureLegacyUserColumnsSafeDefaults() {
        try {
            List<Map<String, Object>> cols = jdbcTemplate.queryForList(
                    "SELECT COLUMN_NAME, COLUMN_TYPE FROM information_schema.COLUMNS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' " +
                    "AND IS_NULLABLE = 'NO' AND COLUMN_DEFAULT IS NULL " +
                    "AND (COLUMN_NAME LIKE 'two_factor%' OR COLUMN_NAME = 'status')"
            );
            for (Map<String, Object> col : cols) {
                String colName = String.valueOf(col.get("COLUMN_NAME")).replace("`", "");
                String colType = String.valueOf(col.get("COLUMN_TYPE"));
                String defaultClause = "status".equalsIgnoreCase(colName) ? "NULL DEFAULT 'ACTIVE'" : "NULL DEFAULT 0";
                jdbcTemplate.execute(
                        "ALTER TABLE users MODIFY COLUMN `" + colName + "` " + colType + " " + defaultClause
                );
                log.info("Added safe nullable/default for legacy column users.{}", colName);
            }
        } catch (Exception e) {
            log.debug("Skipping legacy user column check: {}", e.getMessage());
        }

        try {
            List<Map<String, Object>> bookingLegacyCols = jdbcTemplate.queryForList(
                    "SELECT COLUMN_NAME, COLUMN_TYPE FROM information_schema.COLUMNS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' " +
                    "AND IS_NULLABLE = 'NO' AND COLUMN_DEFAULT IS NULL " +
                    "AND COLUMN_NAME IN ('number_of_people', 'created_at')"
            );
            for (Map<String, Object> col : bookingLegacyCols) {
                String colName = String.valueOf(col.get("COLUMN_NAME")).replace("`", "");
                String colType = String.valueOf(col.get("COLUMN_TYPE"));
                String defaultClause = "number_of_people".equalsIgnoreCase(colName)
                        ? "NULL DEFAULT 1"
                        : "NULL DEFAULT CURRENT_TIMESTAMP(6)";
                jdbcTemplate.execute(
                        "ALTER TABLE bookings MODIFY COLUMN `" + colName + "` " + colType + " " + defaultClause
                );
                log.info("Added safe nullable/default for legacy column bookings.{}", colName);
            }
        } catch (Exception e) {
            log.debug("Skipping legacy booking column check: {}", e.getMessage());
        }
    }

    private void backfillUsers() {
        jdbcTemplate.execute("UPDATE users SET role = 'ROLE_USER' WHERE role IS NULL OR TRIM(role) = '' OR UPPER(TRIM(role)) = 'USER'");
        jdbcTemplate.execute("UPDATE users SET role = 'ROLE_ADMIN' WHERE UPPER(TRIM(role)) = 'ADMIN'");
        jdbcTemplate.execute("UPDATE users SET role = 'ROLE_CONTRIBUTOR' WHERE UPPER(TRIM(role)) = 'CONTRIBUTOR'");
        jdbcTemplate.execute("UPDATE users SET active = 1 WHERE active IS NULL");
        try {
            jdbcTemplate.execute("UPDATE users SET auth_provider = 'LOCAL' WHERE auth_provider IS NULL");
        } catch (Exception e) {
            log.debug("Skipping auth_provider backfill: {}", e.getMessage());
        }
    }

    private void backfillDestinations() {
        jdbcTemplate.execute("UPDATE destinations SET approval_status = 'APPROVED' WHERE approval_status IS NULL");
        jdbcTemplate.execute("UPDATE destinations SET active = 1 WHERE active IS NULL");
        jdbcTemplate.execute("UPDATE destinations SET popularity_score = 0 WHERE popularity_score IS NULL");
        jdbcTemplate.execute("UPDATE destinations SET has_pending_update = 0 WHERE has_pending_update IS NULL");

        List<Destination> destinations = destinationRepository.findAll();
        for (Destination d : destinations) {
            if (d.getImageUrl() != null && !d.getImageUrl().isBlank()
                    && destinationImageRepository.findByDestination_DestinationIdOrderByDisplayOrderAscImageIdAsc(d.getDestinationId()).isEmpty()) {
                DestinationImage img = new DestinationImage();
                img.setDestination(d);
                img.setImageUrl(d.getImageUrl().trim());
                img.setFileName("primary");
                img.setIsPrimary(Boolean.TRUE);
                img.setDisplayOrder(0);
                destinationImageRepository.save(img);
            }
        }
    }

    private void backfillReviews() {
        try {
            jdbcTemplate.execute("UPDATE reviews SET recommended = 1 WHERE recommended IS NULL");
            jdbcTemplate.execute("UPDATE reviews SET verified_visit = 1 WHERE verified_visit IS NULL AND booking_id IS NOT NULL");
            jdbcTemplate.execute("UPDATE reviews SET verified_visit = 0 WHERE verified_visit IS NULL");
            jdbcTemplate.execute("UPDATE reviews SET helpful_count = 0 WHERE helpful_count IS NULL");
            jdbcTemplate.execute("UPDATE reviews SET reported = 0 WHERE reported IS NULL");
            jdbcTemplate.execute("UPDATE reviews SET report_count = 0 WHERE report_count IS NULL");
        } catch (Exception e) {
            log.debug("Skipping reviews backfill: {}", e.getMessage());
        }
    }

    private void backfillBookings() {
        List<Booking> bookings = bookingRepository.findAll();
        for (Booking b : bookings) {
            if (b.getBookingReference() == null || b.getBookingReference().isBlank()) {
                b.setBookingReference("TRV-" + String.format("%06d", b.getBookingId()));
                bookingRepository.save(b);
            }
        }
    }

    private void dropLegacyReviewCompositeUniqueIndexIfPresent() {
        try {
            List<Map<String, Object>> indexes = jdbcTemplate.queryForList(
                    "SELECT INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols " +
                    "FROM information_schema.STATISTICS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reviews' AND NON_UNIQUE = 0 " +
                    "GROUP BY INDEX_NAME"
            );
            for (Map<String, Object> idx : indexes) {
                String name = String.valueOf(idx.get("INDEX_NAME"));
                String cols = String.valueOf(idx.get("cols"));
                if (!"PRIMARY".equalsIgnoreCase(name) && "user_id,destination_id".equalsIgnoreCase(cols)) {
                    jdbcTemplate.execute("ALTER TABLE reviews DROP INDEX `" + name.replace("`", "") + "`");
                    log.info("Dropped legacy composite unique index '{}' on reviews(user_id, destination_id)", name);
                }
            }
        } catch (Exception e) {
            log.debug("Skipping review index check: {}", e.getMessage());
        }
    }
}
