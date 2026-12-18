package com.example.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.exception.BadRequestException;
import com.example.model.Admin;
import com.example.model.PasswordResetToken;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.PasswordResetTokenRepository;
import com.example.repository.UserRepository;

@Service
public class PasswordResetService {

    private static final int EXPIRY_MINUTES = 15;
    private static final int MAX_REQUESTS_PER_WINDOW = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    public PasswordResetService(
            PasswordResetTokenRepository tokenRepository,
            UserRepository userRepository,
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    @Transactional
    public void requestPasswordReset(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank() || !rawEmail.trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new BadRequestException("Please enter a valid email address.");
        }
        String email = rawEmail.trim().toLowerCase();

        Instant windowStart = Instant.now().minus(EXPIRY_MINUTES, ChronoUnit.MINUTES);
        if (tokenRepository.countByEmailAndCreatedAtAfter(email, windowStart) >= MAX_REQUESTS_PER_WINDOW) {
            throw new BadRequestException("Too many password reset requests. Please try again later.");
        }

        String accountType = null;
        String recipientName = null;

        Admin admin = adminRepository.findByEmail(email).orElse(null);
        if (admin != null) {
            accountType = "ADMIN";
            recipientName = "Administrator";
        } else {
            User user = userRepository.findByEmail(email).orElse(null);
            if (user != null) {
                accountType = "USER";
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
        entity.setExpiresAt(Instant.now().plus(EXPIRY_MINUTES, ChronoUnit.MINUTES));
        entity.setUsed(false);
        entity.setCreatedAt(Instant.now());
        tokenRepository.save(entity);

        emailService.sendOtpEmail(email, recipientName, otp);
    }

    @Transactional(readOnly = true)
    public boolean validateOtp(String rawEmail, String rawOtp) {
        if (rawEmail == null || rawEmail.isBlank() || rawOtp == null || rawOtp.isBlank()) {
            return false;
        }
        String email = rawEmail.trim().toLowerCase();
        String otp = rawOtp.trim();
        return tokenRepository.findByTokenHash(sha256Hex(email + ":" + otp))
                .filter(t -> !t.isUsed() && t.getExpiresAt().isAfter(Instant.now()))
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
        String email = rawEmail.trim().toLowerCase();
        String otp = rawOtp.trim();
        resetPasswordByHash(sha256Hex(email + ":" + otp), newPassword, confirmPassword);
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword, String confirmPassword) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new BadRequestException("Invalid or expired verification code.");
        }
        resetPasswordByHash(sha256Hex(rawToken.trim()), newPassword, confirmPassword);
    }

    private void resetPasswordByHash(String tokenHash, String newPassword, String confirmPassword) {
        if (newPassword == null || newPassword.length() < 6) {
            throw new BadRequestException("Password must be at least 6 characters long.");
        }
        if (!newPassword.equals(confirmPassword)) {
            throw new BadRequestException("Password confirmation does not match.");
        }

        PasswordResetToken token = tokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadRequestException("Invalid or expired verification code."));

        if (token.isUsed() || !token.getExpiresAt().isAfter(Instant.now())) {
            throw new BadRequestException("Invalid or expired verification code.");
        }

        String encoded = passwordEncoder.encode(newPassword);
        if ("ADMIN".equals(token.getAccountType())) {
            Admin admin = adminRepository.findByEmail(token.getEmail())
                    .orElseThrow(() -> new BadRequestException("Account not found."));
            admin.setPassword(encoded);
            admin.setTokenVersion(admin.getTokenVersion() + 1);
            adminRepository.save(admin);
        } else {
            User user = userRepository.findByEmail(token.getEmail())
                    .orElseThrow(() -> new BadRequestException("Account not found."));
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
