package com.example.security;

import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.Key;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.json.JSONArray;
import org.json.JSONObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.example.exception.BadRequestException;
import com.example.exception.InvalidCredentialsException;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwsHeader;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.LocatorAdapter;

/**
 * Verifies Google OIDC ID Tokens cryptographically using Google's official JWKS endpoint.
 */
@Component
public class GoogleTokenVerifierImpl implements GoogleTokenVerifier {

    private static final Logger log = LoggerFactory.getLogger(GoogleTokenVerifierImpl.class);
    private static final String GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
    private static final Set<String> VALID_ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");

    private final String clientId;
    private final HttpClient httpClient;
    private final Map<String, PublicKey> keyCache = new ConcurrentHashMap<>();
    private volatile long lastFetchedMillis = 0L;

    public GoogleTokenVerifierImpl(@Value("${google.client-id:}") String clientId) {
        this.clientId = clientId != null ? clientId.trim() : "";
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Override
    public boolean isConfigured() {
        return !clientId.isEmpty();
    }

    @Override
    public String getClientId() {
        return clientId;
    }

    @Override
    public GoogleUserInfo verify(String idToken) {
        if (!isConfigured()) {
            throw new BadRequestException("Google OAuth is not configured on the server (GOOGLE_CLIENT_ID missing).");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new InvalidCredentialsException("Google ID token is required.");
        }

        try {
            Claims claims = Jwts.parser()
                    .clockSkewSeconds(120)
                    .keyLocator(new LocatorAdapter<Key>() {
                        @Override
                        protected Key locate(JwsHeader header) {
                            return resolvePublicKey(header.getKeyId());
                        }
                    })
                    .build()
                    .parseSignedClaims(idToken.trim())
                    .getPayload();

            String issuer = claims.getIssuer();
            if (issuer == null || !VALID_ISSUERS.contains(issuer)) {
                throw new InvalidCredentialsException("Invalid Google token issuer.");
            }

            Set<String> audiences = claims.getAudience();
            if (audiences == null || !audiences.contains(clientId)) {
                throw new InvalidCredentialsException("Google token audience does not match this application.");
            }

            Boolean emailVerified = claims.get("email_verified", Boolean.class);
            if (!Boolean.TRUE.equals(emailVerified)) {
                throw new InvalidCredentialsException("Google account email is not verified.");
            }

            String sub = claims.getSubject();
            String email = claims.get("email", String.class);
            if (sub == null || sub.isBlank() || email == null || email.isBlank()) {
                throw new InvalidCredentialsException("Google token did not contain required identity claims.");
            }

            String name = claims.get("name", String.class);
            String picture = claims.get("picture", String.class);

            return new GoogleUserInfo(
                    sub.trim(),
                    email.trim().toLowerCase(),
                    true,
                    name != null ? name.trim() : null,
                    picture != null ? picture.trim() : null
            );
        } catch (InvalidCredentialsException | BadRequestException ex) {
            log.warn("Google token verification rejected: {}", ex.getMessage());
            throw ex;
        } catch (io.jsonwebtoken.ExpiredJwtException ex) {
            log.warn("Google token expired: {}", ex.getMessage());
            throw new InvalidCredentialsException("Google sign-in token has expired. Please try again.");
        } catch (io.jsonwebtoken.security.SignatureException ex) {
            log.warn("Google token signature invalid: {}", ex.getMessage());
            throw new InvalidCredentialsException("Invalid Google sign-in token signature.");
        } catch (Exception ex) {
            log.warn("Google token verification failed ({}): {}", ex.getClass().getSimpleName(), ex.getMessage());
            throw new InvalidCredentialsException("Invalid or expired Google sign-in token.");
        }
    }

    private synchronized PublicKey resolvePublicKey(String kid) {
        if (kid == null || kid.isBlank()) {
            throw new InvalidCredentialsException("Google token missing key identifier.");
        }
        long now = System.currentTimeMillis();
        if (!keyCache.containsKey(kid) || (now - lastFetchedMillis) > 3_600_000L) {
            refreshJwks();
        }
        PublicKey key = keyCache.get(kid);
        if (key == null) {
            refreshJwks();
            key = keyCache.get(kid);
        }
        if (key == null) {
            throw new InvalidCredentialsException("Unable to match Google signing key.");
        }
        return key;
    }

    private void refreshJwks() {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(GOOGLE_JWKS_URL))
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new IllegalStateException("Failed to fetch Google JWKS: HTTP " + response.statusCode());
            }
            JSONObject root = new JSONObject(response.body());
            JSONArray keysNode = root.optJSONArray("keys");
            if (keysNode != null) {
                KeyFactory keyFactory = KeyFactory.getInstance("RSA");
                for (int i = 0; i < keysNode.length(); i++) {
                    JSONObject jwk = keysNode.optJSONObject(i);
                    if (jwk == null || !"RSA".equalsIgnoreCase(jwk.optString("kty", ""))) {
                        continue;
                    }
                    String kid = jwk.optString("kid", "");
                    String nStr = jwk.optString("n", "");
                    String eStr = jwk.optString("e", "");
                    if (kid.isBlank() || nStr.isBlank() || eStr.isBlank()) {
                        continue;
                    }
                    BigInteger modulus = new BigInteger(1, Base64.getUrlDecoder().decode(nStr));
                    BigInteger exponent = new BigInteger(1, Base64.getUrlDecoder().decode(eStr));
                    PublicKey pub = keyFactory.generatePublic(new RSAPublicKeySpec(modulus, exponent));
                    keyCache.put(kid, pub);
                }
                lastFetchedMillis = System.currentTimeMillis();
            }
        } catch (Exception e) {
            throw new InvalidCredentialsException("Unable to verify Google public keys right now.");
        }
    }
}
