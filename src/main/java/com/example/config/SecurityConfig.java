package com.example.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.example.security.JwtAuthenticationFilter;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> {})
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Public authentication & password recovery
                .requestMatchers(
                    "/auth/register",
                    "/auth/register-contributor",
                    "/auth/login",
                    "/auth/google",
                    "/auth/google-config",
                    "/auth/forgot-password",
                    "/auth/validate-otp",
                    "/auth/validate-reset-token",
                    "/auth/reset-password",
                    "/api/auth/register",
                    "/api/auth/register-contributor",
                    "/api/auth/login",
                    "/api/auth/google",
                    "/api/auth/google-config",
                    "/api/auth/forgot-password",
                    "/api/auth/validate-otp",
                    "/api/auth/validate-reset-token",
                    "/api/auth/reset-password",
                    "/users/register",
                    "/users/login",
                    "/users/forgot-password",
                    "/users/reset-password",
                    "/admin/login",
                    "/payments/config"
                ).permitAll()

                // Razorpay Webhook (authenticated by HMAC signature header)
                .requestMatchers(HttpMethod.POST, "/payments/webhook").permitAll()

                // Public recommendations, contact inquiries & uploaded media
                .requestMatchers(HttpMethod.POST, "/contact", "/api/contact").permitAll()
                .requestMatchers(
                    "/recommendations/**",
                    "/api/recommend/**",
                    "/uploads/**"
                ).permitAll()

                // Public read-only endpoints (service filters to APPROVED & active)
                .requestMatchers(
                    HttpMethod.GET,
                    "/health",
                    "/api/health",
                    "/location/**",
                    "/api/location/**",
                    "/routes/**",
                    "/api/routes/**",
                    "/weather/**",
                    "/api/weather/**",
                    "/nearby-places/**",
                    "/api/nearby-places/**",
                    "/itineraries/share/**",
                    "/api/itineraries/share/**",
                    "/destinations",
                    "/destinations/page",
                    "/destinations/search",
                    "/destinations/filters",
                    "/destinations/suggestions",
                    "/destinations/nearby",
                    "/destinations/recently-viewed",
                    "/destinations/*/similar",
                    "/destinations/*",
                    "/destinations/*/reviews",
                    "/destinations/*/reviews/page",
                    "/destinations/*/reviews/summary",
                    "/destinations/*/videos",
                    "/packages",
                    "/packages/page",
                    "/packages/destination/*",
                    "/packages/*",
                    "/reviews/recent"
                ).permitAll()
                .requestMatchers(HttpMethod.POST, "/destinations/*/view").permitAll()

                // Media upload configuration & signing
                .requestMatchers(HttpMethod.GET, "/media/config", "/api/media/config").permitAll()
                .requestMatchers("/media/**", "/api/media/**").authenticated()

                // Reviews: Traveler only (Contributors blocked from manipulating ratings)
                .requestMatchers(HttpMethod.POST, "/destinations/*/review", "/reviews/booking/**", "/reviews/*/images").hasRole("USER")
                .requestMatchers(HttpMethod.PUT, "/destinations/*/review", "/reviews/*").hasRole("USER")
                .requestMatchers(HttpMethod.DELETE, "/destinations/*/review", "/reviews/*").hasRole("USER")
                .requestMatchers(HttpMethod.DELETE, "/reviews/*/images/*").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.GET, "/reviews/my").hasRole("USER")
                .requestMatchers(HttpMethod.POST, "/reviews/*/helpful", "/reviews/*/report").hasRole("USER")
                .requestMatchers(HttpMethod.DELETE, "/reviews/*/helpful").hasRole("USER")
                .requestMatchers(HttpMethod.POST, "/destinations/*/rate", "/destinations/rate/**").hasAnyRole("USER", "ADMIN")

                // Contributor routes
                .requestMatchers("/contributor/**").hasRole("CONTRIBUTOR")

                // Destination & package authoring/upload (Contributor owns theirs; Admin manages all)
                .requestMatchers(
                    HttpMethod.POST,
                    "/destinations",
                    "/destinations/upload-image",
                    "/destinations/upload-images",
                    "/packages",
                    "/packages/upload-image",
                    "/packages/upload-images"
                ).hasAnyRole("CONTRIBUTOR", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/destinations/**", "/packages/**").hasAnyRole("CONTRIBUTOR", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/destinations/**", "/packages/**").hasAnyRole("CONTRIBUTOR", "ADMIN")

                // Admin routes
                .requestMatchers("/admin/**", "/users/admin/**", "/bookings/admin/**").hasRole("ADMIN")

                // Traveler routes (Favorites / Wishlist, Bookings, Payments, Smart Trip Planner)
                .requestMatchers("/favorites/**", "/api/favorites/**", "/wishlist/**").hasRole("USER")
                .requestMatchers("/itineraries/**", "/api/itineraries/**").hasRole("USER")
                .requestMatchers("/bookings/**", "/api/bookings/**").hasAnyRole("USER", "ADMIN")
                .requestMatchers("/payments/create-order/**", "/payments/verify", "/payments/failure", "/payments/my-payments", "/payments/booking/**").hasRole("USER")
                .requestMatchers("/payments/**").hasAnyRole("USER", "ADMIN")

                // Notifications & Profile (all authenticated roles)
                .requestMatchers("/notifications/**", "/auth/me", "/api/auth/me").authenticated()
                .requestMatchers("/users/userProfile/**", "/users/updateUser/**", "/users/*/profile-image", "/users/*").hasAnyRole("USER", "CONTRIBUTOR", "ADMIN")

                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
