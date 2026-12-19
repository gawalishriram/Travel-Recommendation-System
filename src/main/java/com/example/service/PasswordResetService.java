package com.example.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.example.exception.BadRequestException;
import com.example.exception.EmailDeliveryException;
import com.example.model.Admin;
import com.example.model.PasswordResetToken;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.PasswordResetTokenRepository;
import com.example.repository.UserRepository;

@Service
public class PasswordResetService {

    public static final int EXPIRY_MINUTES = 5;
    public static final int MAX_OTP_ATTEMPTS = 5;
    private static final int MAX_REQUESTS_PER_WINDOW = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final TransactionTemplate requiresNewTx;

    @Value("${app.mail.require-for-otp:true}")
    private boolean requireMailForOtp;

    @Value("${app.otp.resend-cooldown-seconds:60}")
    private int resendCooldownSeconds;

    public record OtpCheckResult(boolean valid, boolean locked, String message) {
    }

    public PasswordResetService(
            PasswordResetTokenRepository tokenRepository,
            UserRepository userRepository,
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService,
            PlatformTransactionManager transactionManager) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        TransactionTemplate tt = new TransactionTemplate(transactionManager);
        tt.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.requiresNewTx = tt;
    }

    @Transactional
    public void requestPasswordReset(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank() || !rawEmail.trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new BadRequestException("Please enter a valid email address.");
        }
        if (requireMailForOtp && !emailService.isDeliveryConfigured()) {
            throw new EmailDeliveryException(
                    "Password reset email service is not configured on the server. Please configure SMTP credentials (MAIL_USERNAME / MAIL_PASSWORD) or an email provider API key.");
        }

        String email = rawEmail.trim().toLowerCase();
        Instant now = Instant.now();

        Instant windowStart = now.minus(15, ChronoUnit.MINUTES);
        if (tokenRepository.countByEmailAndCreatedAtAfter(email, windowStart) >= MAX_REQUESTS_PER_WINDOW) {
            throw new BadRequestException("Too many password reset requests. Please try again later.");
        }

        if (resendCooldownSeconds > 0) {
            PasswordResetToken latest = tokenRepository.findTopByEmailOrderByCreatedAtDesc(email).orElse(null);
            if (latest != null && latest.getCreatedAt().plusSeconds(resendCooldownSeconds).isAfter(now)) {
                throw new BadRequestException("Please wait " + resendCooldownSeconds + " seconds before requesting another verification code.");
            }
        }

        String accountType = null;
        String recipientName = null;

        Admin admin = adminRepository.findByEmail(email).orElse(null);
        if (admin != null) {
            accountType = "ROLE_ADMIN";
            recipientName = "Administrator";
        } else {
            User user = userRepository.findByEmail(email).orElse(null);
            if (user != null && user.isActive()) {
                accountType = user.getRole() != null ? user.getRole().name() : "ROLE_USER";
                recipientName = user.getName();
            }
        }

        if (accountType == null) {
            // Generic response prevents account enumeration
            return;
        }

        tokenRepository.invalidateActiveTokensByEmail(email);

        String otp = generateSixDigitOtp();
        PasswordResetToken entity = new PasswordResetToken();
        entity.setEmail(email);
        entity.setAccountType(accountType);
        entity.setTokenHash(sha256Hex(email + ":" + otp));
        entity.setExpiresAt(now.plus(EXPIRY_MINUTES, ChronoUnit.MINUTES));
        entity.setUsed(false);
        entity.setFailedAttempts(0);
        entity.setCreatedAt(now);
        tokenRepository.save(entity);

        if (requireMailForOtp || emailService.isDeliveryConfigured()) {
            emailService.sendOtpEmail(email, recipientName, otp);
        }
    }

    @Transactional
    public OtpCheckResult verifyOtpAttempt(String rawEmail, String rawOtp) {
        if (rawEmail == null || rawEmail.isBlank() || rawOtp == null || !rawOtp.trim().matches("^\\d{6}$")) {
            return new OtpCheckResult(false, false, "Please enter a valid 6-digit verification code.");
        }
        String email = rawEmail.trim().toLowerCase();
        String otp = rawOtp.trim();
        Instant now = Instant.now();

        PasswordResetToken active = tokenRepository
                .findTopByEmailAndUsedFalseAndExpiresAtAfterOrderByCreatedAtDesc(email, now)
                .orElse(null);

        if (active == null) {
            return new OtpCheckResult(false, false, "Invalid or expired verification code.");
        }

        String expectedHash = sha256Hex(email + ":" + otp);
        if (!active.getTokenHash().equals(expectedHash)) {
            int nextAttempts = active.getFailedAttempts() + 1;
            active.setFailedAttempts(nextAttempts);
            if (nextAttempts >= MAX_OTP_ATTEMPTS) {
                active.setUsed(true);
                tokenRepository.save(active);
                return new OtpCheckResult(
                        false,
                        true,
                        "Too many incorrect verification attempts. Please request a new verification code.");
            }
            tokenRepository.save(active);
            return new OtpCheckResult(false, false, "Invalid or expired verification code.");
        }

        return new OtpCheckResult(true, false, "Verification code verified.");
    }

    @Transactional(readOnly = true)
    public boolean validateOtp(String rawEmail, String rawOtp) {
        if (rawEmail == null || rawEmail.isBlank() || rawOtp == null || rawOtp.isBlank()) {
            return false;
        }
        String email = rawEmail.trim().toLowerCase();
        String otp = rawOtp.trim();
        return tokenRepository.findByTokenHash(sha256Hex(email + ":" + otp))
                .filter(t -> !t.isUsed() && t.getFailedAttempts() < MAX_OTP_ATTEMPTS && t.getExpiresAt().isAfter(Instant.now()))
                .isPresent();
    }

    @Transactional(readOnly = true)
    public boolean validateResetToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        return tokenRepository.findByTokenHash(sha256Hex(rawToken.trim()))
                .filter(t -> !t.isUsed() && t.getExpiresAt().isAfter(Instant.now()))
                .isPresent();
    }

    @Transactional
    public void resetPasswordWithOtp(String rawEmail, String rawOtp, String newPassword, String confirmPassword) {
        if (rawEmail == null || rawEmail.isBlank() || rawOtp == null || rawOtp.isBlank()) {
            throw new BadRequestException("Invalid or expired verification code.");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new BadRequestException("Password must be at least 6 characters long.");
        }
        if (!newPassword.equals(confirmPassword)) {
            throw new BadRequestException("Password confirmation does not match.");
        }

        String email = rawEmail.trim().toLowerCase();
        String otp = rawOtp.trim();
        String expectedHash = sha256Hex(email + ":" + otp);
        Instant now = Instant.now();

        PasswordResetToken matched = tokenRepository.findByTokenHash(expectedHash).orElse(null);
        if (matched == null || matched.isUsed() || matched.getFailedAttempts() >= MAX_OTP_ATTEMPTS || !matched.getExpiresAt().isAfter(now)) {
            boolean locked = Boolean.TRUE.equals(requiresNewTx.execute(status -> {
                PasswordResetToken active = tokenRepository
                        .findTopByEmailAndUsedFalseAndExpiresAtAfterOrderByCreatedAtDesc(email, Instant.now())
                        .orElse(null);
                if (active != null && !active.getTokenHash().equals(expectedHash)) {
                    int nextAttempts = active.getFailedAttempts() + 1;
                    active.setFailedAttempts(nextAttempts);
                    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
                        active.setUsed(true);
                        tokenRepository.save(active);
                        return true;
                    }
                    tokenRepository.save(active);
                }
                return false;
            }));
            if (locked) {
                throw new BadRequestException("Too many incorrect verification attempts. Please request a new verification code.");
            }
            throw new BadRequestException("Invalid or expired verification code.");
        }

        applyPasswordUpdate(matched, newPassword);
        tokenRepository.invalidateActiveTokensByEmail(matched.getEmail());
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword, String confirmPassword) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new BadRequestException("Invalid or expired verification code.");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new BadRequestException("Password must be at least 6 characters long.");
        }
        if (!newPassword.equals(confirmPassword)) {
            throw new BadRequestException("Password confirmation does not match.");
        }

        PasswordResetToken token = tokenRepository.findByTokenHash(sha256Hex(rawToken.trim()))
                .orElseThrow(() -> new BadRequestException("Invalid or expired verification code."));

        if (token.isUsed() || !token.getExpiresAt().isAfter(Instant.now())) {
            throw new BadRequestException("Invalid or expired verification code.");
        }

        applyPasswordUpdate(token, newPassword);
        tokenRepository.invalidateActiveTokensByEmail(token.getEmail());
    }

    private void applyPasswordUpdate(PasswordResetToken token, String newPassword) {
        String encoded = passwordEncoder.encode(newPassword);
        String accountType = token.getAccountType();

        if ("ADMIN".equals(accountType) || "ROLE_ADMIN".equals(accountType)) {
            Admin admin = adminRepository.findByEmail(token.getEmail())
                    .orElseThrow(() -> new BadRequestException("Account not found."));
            admin.setPassword(encoded);
            admin.setTokenVersion(admin.getTokenVersion() + 1);
            adminRepository.save(admin);
        } else {
            User user = userRepository.findByEmail(token.getEmail())
                    .orElseThrow(() -> new BadRequestException("Account not found."));
            if (!user.isActive()) {
                throw new BadRequestException("Account is inactive.");
            }
            if (user.getRole() != null
                    && ("ROLE_CONTRIBUTOR".equals(accountType) || "ROLE_USER".equals(accountType))
                    && !user.getRole().name().equals(accountType)) {
                throw new BadRequestException("Account role verification failed.");
            }
            user.setPassword(encoded);
            user.setTokenVersion(user.getTokenVersion() + 1);
            userRepository.save(user);
        }

        token.setUsed(true);
        tokenRepository.save(token);
    }

    private String generateSixDigitOtp() {
        int code = 100000 + SECURE_RANDOM.nextInt(900000);
        return String.valueOf(code);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
