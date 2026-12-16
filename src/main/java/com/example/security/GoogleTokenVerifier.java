package com.example.security;

public interface GoogleTokenVerifier {

    boolean isConfigured();

    String getClientId();

    GoogleUserInfo verify(String idToken);

    record GoogleUserInfo(
            String googleId,
            String email,
            boolean emailVerified,
            String name,
            String pictureUrl
    ) {
    }
}
