package com.example.config;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import com.example.exception.BadRequestException;
import com.example.security.JwtService;
import com.example.service.RazorpayGateway;

class ProductionConfigValidationTest {

    @Test
    void jwtServiceEnforcesStrongSecretInProdProfile() {
        MockEnvironment prodEnv = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        prodEnv.setActiveProfiles("prod");

        assertThrows(IllegalStateException.class, () -> new JwtService("", 86400000L, prodEnv));
        assertThrows(IllegalStateException.class, () -> new JwtService("short-secret", 86400000L, prodEnv));
        assertThrows(IllegalStateException.class, () ->
                new JwtService("TravelAI-Local-Dev-Only-Change-Me-In-Production-2026-Key", 86400000L, prodEnv));

        assertDoesNotThrow(() ->
                new JwtService("ProdRandomSecretKey-9f3a8b7c-4d2e-41f0-a1b2-c3d4e5f60708", 86400000L, prodEnv));
    }

    @Test
    void corsConfigRejectsWildcardsAndEmptyProdOrigins() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");

        assertThrows(IllegalStateException.class, () -> new CorsConfig("*", prodEnv));
        assertThrows(IllegalStateException.class, () -> new CorsConfig("https://*.vercel.app", prodEnv));
        assertThrows(IllegalStateException.class, () -> new CorsConfig("", prodEnv));

        assertDoesNotThrow(() -> new CorsConfig("https://travelai-app.vercel.app", prodEnv));
    }

    @Test
    void razorpayGatewayFailsSafelyWhenUnconfigured() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");

        RazorpayGateway gateway = new RazorpayGateway("", "", "", prodEnv);
        assertFalse(gateway.isConfigured());
        assertThrows(BadRequestException.class, () -> gateway.createOrder(10000L, "INR", "TRV-001"));
        assertThrows(BadRequestException.class, () -> gateway.verifyPaymentSignature("ord_1", "pay_1", "sig_1"));
        assertThrows(BadRequestException.class, () -> gateway.verifyWebhookSignature("{}", "sig"));

        RazorpayGateway configured = new RazorpayGateway("rzp_test_123", "secret_123", "whsec_123", prodEnv);
        assertTrue(configured.isConfigured());
        assertFalse(configured.verifyPaymentSignature("ord_1", "pay_1", ""));
    }
}
