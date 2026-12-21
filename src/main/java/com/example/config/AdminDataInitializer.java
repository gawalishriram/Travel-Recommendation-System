package com.example.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.example.model.Admin;
import com.example.repository.AdminRepository;

/**
 * Bootstraps an administrator account ONLY when explicitly configured via
 * environment variables (APP_ADMIN_EMAIL / APP_ADMIN_PASSWORD).
 * Never stores or logs hardcoded credentials.
 */
@Configuration
public class AdminDataInitializer {

    private static final Logger log = LoggerFactory.getLogger(AdminDataInitializer.class);

    @Bean
    CommandLineRunner bootstrapConfiguredAdmin(
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.bootstrap-email:}") String adminEmail,
            @Value("${app.admin.bootstrap-password:}") String adminPassword,
            @Value("${ADMIN_INITIAL_PASSWORD:}") String initialAdminPassword) {

        return args -> {
            String targetEmail = (adminEmail != null && !adminEmail.isBlank())
                    ? adminEmail.trim().toLowerCase()
                    : "";
            String targetPassword = (adminPassword != null && !adminPassword.isBlank())
                    ? adminPassword.trim()
                    : (initialAdminPassword != null ? initialAdminPassword.trim() : "");

            if (targetEmail.isBlank() || targetPassword.isBlank()) {
                return;
            }

            if (adminRepository.findByEmail(targetEmail).isEmpty()) {
                Admin admin = new Admin();
                admin.setEmail(targetEmail);
                admin.setPassword(passwordEncoder.encode(targetPassword));
                admin.setRole("ROLE_ADMIN");
                adminRepository.save(admin);
                log.info("Bootstrapped configured administrator account: {}", targetEmail);
            }
        };
    }
}
