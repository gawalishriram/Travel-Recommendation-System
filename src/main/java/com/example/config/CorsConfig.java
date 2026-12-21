package com.example.config;

import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class CorsConfig {

    private final List<String> allowedOrigins;

    public CorsConfig(String origins) {
        this(origins, null);
    }

    @Autowired
    public CorsConfig(
            @Value("${app.cors.allowed-origins:}") String origins,
            Environment environment) {
        this.allowedOrigins = Arrays.stream((origins != null ? origins : "").split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();

        if (this.allowedOrigins.stream().anyMatch(o -> "*".equals(o) || o.contains("*"))) {
            throw new IllegalStateException("Wildcard CORS origins (*) are not permitted with credentialed requests.");
        }

        boolean isProd = environment != null && environment.acceptsProfiles(Profiles.of("prod"));
        if (isProd && this.allowedOrigins.isEmpty()) {
            throw new IllegalStateException("CORS_ALLOWED_ORIGINS must specify at least one explicit origin in production.");
        }
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of(
                "Authorization",
                "Content-Type",
                "Accept",
                "Origin",
                "X-Requested-With",
                "X-Razorpay-Signature"
        ));
        configuration.setExposedHeaders(List.of("Authorization"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
