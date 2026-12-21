package com.example.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Date;
import java.util.Set;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

    private static final Set<String> KNOWN_INSECURE_SECRETS = Set.of(
            "TravelAI-Local-Dev-Only-Change-Me-In-Production-2026-Key",
            "SuperSecretProductionKeyThatIsAtLeast32CharsLong123!",
            "replace_with_a_strong_random_jwt_secret_at_least_32_characters"
    );

    private final SecretKey secretKey;
    private final long expirationMs;

    public JwtService(String secret, long expirationMs) {
        this(secret, expirationMs, null);
    }

    @Autowired
    public JwtService(
            @Value("${jwt.secret:}") String secret,
            @Value("${jwt.expiration:86400000}") long expirationMs,
            Environment environment) {

        boolean isProd = environment != null && environment.acceptsProfiles(Profiles.of("prod"));
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT_SECRET (jwt.secret) must be configured.");
        }
        String trimmed = secret.trim();
        byte[] keyBytes = trimmed.getBytes(StandardCharsets.UTF_8);

        if (isProd) {
            if (KNOWN_INSECURE_SECRETS.contains(trimmed)) {
                throw new IllegalStateException("Insecure placeholder JWT_SECRET cannot be used in production.");
            }
            if (keyBytes.length < 32) {
                throw new IllegalStateException("JWT_SECRET must be at least 32 bytes (256 bits) in production.");
            }
        } else if (keyBytes.length < 32) {
            try {
                keyBytes = MessageDigest.getInstance("SHA-256").digest(keyBytes);
            } catch (Exception e) {
                throw new IllegalStateException("Unable to initialize JWT signing key.", e);
            }
        }
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    public String generateToken(Integer userId, String email, String role) {
        return generateToken(userId, email, role, 0);
    }

    public String generateToken(Integer userId, String email, String role, int tokenVersion) {
        String normalizedRole = (role != null && !role.startsWith("ROLE_"))
                ? "ROLE_" + role.toUpperCase()
                : role;

        return Jwts.builder()
                .subject(email)
                .claim("userId", userId)
                .claim("role", normalizedRole)
                .claim("tv", tokenVersion)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + expirationMs))
                .signWith(secretKey)
                .compact();
    }

    public int extractTokenVersion(String token) {
        Integer tv = extractAllClaims(token).get("tv", Integer.class);
        return tv != null ? tv : 0;
    }

    public Integer extractUserId(String token) {
        return extractAllClaims(token).get("userId", Integer.class);
    }

    public String extractEmail(String token) {
        return extractAllClaims(token).getSubject();
    }

    public String extractUsername(String token) {
        return extractEmail(token);
    }

    public String extractRole(String token) {
        return extractAllClaims(token).get("role", String.class);
    }

    public boolean isTokenValid(String token) {
        try {
            Claims claims = extractAllClaims(token);
            Date expiration = claims.getExpiration();
            Integer userId = claims.get("userId", Integer.class);
            String role = claims.get("role", String.class);

            return expiration != null
                    && expiration.after(new Date())
                    && userId != null
                    && role != null
                    && !role.isBlank();
        } catch (Exception ex) {
            return false;
        }
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
