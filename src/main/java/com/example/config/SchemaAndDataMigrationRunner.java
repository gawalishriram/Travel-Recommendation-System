package com.example.config;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Idempotent migration runner that preserves all existing MySQL records
 * while safely backfilling defaults for new schema columns in single-pass SQL.
 */
@Component
@Order(1)
public class SchemaAndDataMigrationRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaAndDataMigrationRunner.class);

    private final JdbcTemplate jdbcTemplate;
    private final String ddlAuto;

    public SchemaAndDataMigrationRunner(
            JdbcTemplate jdbcTemplate,
            @Value("${spring.jpa.hibernate.ddl-auto:update}") String ddlAuto) {
        this.jdbcTemplate = jdbcTemplate;
        this.ddlAuto = ddlAuto != null ? ddlAuto.trim().toLowerCase() : "update";
    }

    @Override
    @Transactional
    public void run(String... args) {
        long startMs = System.currentTimeMillis();
        if (!"validate".equals(ddlAuto) && !"none".equals(ddlAuto)) {
            ensureLegacyColumnsSafeDefaults();
            dropLegacyReviewCompositeUniqueIndexIfPresent();
        }
        backfillUsers();
        backfillDestinations();
        backfillReviews();
        backfillBookings();
        log.debug("SchemaAndDataMigrationRunner completed in {} ms", System.currentTimeMillis() - startMs);
    }

    private void ensureLegacyColumnsSafeDefaults() {
        try {
            List<Map<String, Object>> cols = jdbcTemplate.queryForList(
                    "SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, DATA_TYPE " +
                    "FROM information_schema.COLUMNS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('users', 'bookings', 'destinations') " +
                    "AND (" +
                    "  (TABLE_NAME = 'bookings' AND COLUMN_NAME = 'payment_status' AND IS_NULLABLE = 'NO') OR " +
                    "  (TABLE_NAME = 'users' AND COLUMN_NAME = 'mobile' AND IS_NULLABLE = 'NO') OR " +
                    "  (TABLE_NAME = 'destinations' AND COLUMN_NAME = 'description' AND DATA_TYPE <> 'text') OR " +
                    "  (TABLE_NAME = 'users' AND IS_NULLABLE = 'NO' AND COLUMN_DEFAULT IS NULL AND (COLUMN_NAME LIKE 'two_factor%' OR COLUMN_NAME = 'status')) OR " +
                    "  (TABLE_NAME = 'bookings' AND IS_NULLABLE = 'NO' AND COLUMN_DEFAULT IS NULL AND COLUMN_NAME IN ('number_of_people', 'created_at'))" +
                    ")"
            );
            for (Map<String, Object> col : cols) {
                String table = String.valueOf(col.get("TABLE_NAME"));
                String colName = String.valueOf(col.get("COLUMN_NAME")).replace("`", "");
                String colType = String.valueOf(col.get("COLUMN_TYPE"));
                if ("bookings".equalsIgnoreCase(table) && "payment_status".equalsIgnoreCase(colName)) {
                    jdbcTemplate.execute("ALTER TABLE bookings MODIFY COLUMN `payment_status` VARCHAR(50) NULL DEFAULT 'PENDING'");
                } else if ("users".equalsIgnoreCase(table) && "mobile".equalsIgnoreCase(colName)) {
                    jdbcTemplate.execute("ALTER TABLE users MODIFY COLUMN `mobile` VARCHAR(20) NULL");
                } else if ("destinations".equalsIgnoreCase(table) && "description".equalsIgnoreCase(colName)) {
                    jdbcTemplate.execute("ALTER TABLE destinations MODIFY COLUMN `description` TEXT NULL");
                } else if ("users".equalsIgnoreCase(table)) {
                    String defaultClause = "status".equalsIgnoreCase(colName) ? "NULL DEFAULT 'ACTIVE'" : "NULL DEFAULT 0";
                    jdbcTemplate.execute("ALTER TABLE users MODIFY COLUMN `" + colName + "` " + colType + " " + defaultClause);
                } else if ("bookings".equalsIgnoreCase(table)) {
                    String defaultClause = "number_of_people".equalsIgnoreCase(colName)
                            ? "NULL DEFAULT 1"
                            : "NULL DEFAULT CURRENT_TIMESTAMP(6)";
                    jdbcTemplate.execute("ALTER TABLE bookings MODIFY COLUMN `" + colName + "` " + colType + " " + defaultClause);
                }
            }
        } catch (Exception e) {
            log.debug("Skipping schema compatibility check: {}", e.getMessage());
        }
    }

    private void backfillUsers() {
        jdbcTemplate.execute(
                "UPDATE users SET " +
                "role = CASE " +
                "  WHEN role IS NULL OR TRIM(role) = '' OR UPPER(TRIM(role)) = 'USER' THEN 'ROLE_USER' " +
                "  WHEN UPPER(TRIM(role)) = 'ADMIN' THEN 'ROLE_ADMIN' " +
                "  WHEN UPPER(TRIM(role)) = 'CONTRIBUTOR' THEN 'ROLE_CONTRIBUTOR' " +
                "  ELSE role END, " +
                "active = COALESCE(active, 1), " +
                "auth_provider = COALESCE(auth_provider, 'LOCAL') " +
                "WHERE role IS NULL OR TRIM(role) = '' OR UPPER(TRIM(role)) IN ('USER', 'ADMIN', 'CONTRIBUTOR') " +
                "OR active IS NULL OR auth_provider IS NULL"
        );
    }

    private void backfillDestinations() {
        jdbcTemplate.execute(
                "UPDATE destinations SET " +
                "approval_status = COALESCE(approval_status, 'APPROVED'), " +
                "active = COALESCE(active, 1), " +
                "popularity_score = COALESCE(popularity_score, 0), " +
                "has_pending_update = COALESCE(has_pending_update, 0) " +
                "WHERE approval_status IS NULL OR active IS NULL OR popularity_score IS NULL OR has_pending_update IS NULL"
        );

        jdbcTemplate.execute(
                "INSERT INTO destination_images (destination_id, image_url, file_name, is_primary, display_order) " +
                "SELECT d.destination_id, TRIM(d.image_url), 'primary', 1, 0 " +
                "FROM destinations d " +
                "WHERE d.image_url IS NOT NULL AND TRIM(d.image_url) <> '' " +
                "AND NOT EXISTS (SELECT 1 FROM destination_images di WHERE di.destination_id = d.destination_id)"
        );
    }

    private void backfillReviews() {
        try {
            jdbcTemplate.execute(
                    "UPDATE reviews SET " +
                    "recommended = COALESCE(recommended, 1), " +
                    "verified_visit = COALESCE(verified_visit, CASE WHEN booking_id IS NOT NULL THEN 1 ELSE 0 END), " +
                    "helpful_count = COALESCE(helpful_count, 0), " +
                    "reported = COALESCE(reported, 0), " +
                    "report_count = COALESCE(report_count, 0) " +
                    "WHERE recommended IS NULL OR verified_visit IS NULL OR helpful_count IS NULL OR reported IS NULL OR report_count IS NULL"
            );
        } catch (Exception e) {
            log.debug("Skipping reviews backfill: {}", e.getMessage());
        }
    }

    private void backfillBookings() {
        jdbcTemplate.execute(
                "UPDATE bookings SET booking_reference = CONCAT('TRV-', LPAD(booking_id, 6, '0')) " +
                "WHERE booking_reference IS NULL OR TRIM(booking_reference) = ''"
        );
    }

    private void dropLegacyReviewCompositeUniqueIndexIfPresent() {
        try {
            List<Map<String, Object>> indexes = jdbcTemplate.queryForList(
                    "SELECT s.INDEX_NAME, GROUP_CONCAT(s.COLUMN_NAME ORDER BY s.SEQ_IN_INDEX) AS cols " +
                    "FROM information_schema.STATISTICS s " +
                    "WHERE s.TABLE_SCHEMA = DATABASE() AND s.TABLE_NAME = 'reviews' AND s.NON_UNIQUE = 0 " +
                    "AND EXISTS (" +
                    "  SELECT 1 FROM information_schema.STATISTICS fkIdx " +
                    "  WHERE fkIdx.TABLE_SCHEMA = s.TABLE_SCHEMA AND fkIdx.TABLE_NAME = s.TABLE_NAME " +
                    "  AND fkIdx.COLUMN_NAME = 'user_id' AND fkIdx.SEQ_IN_INDEX = 1 AND fkIdx.INDEX_NAME <> s.INDEX_NAME" +
                    ") " +
                    "GROUP BY s.INDEX_NAME"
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
