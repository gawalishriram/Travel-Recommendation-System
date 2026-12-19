package com.example.controller;

import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.example.enums.Role;
import com.example.model.Admin;
import com.example.model.PasswordResetToken;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.PasswordResetTokenRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;

@SpringBootTest
@Transactional
class PasswordResetAndAuthFlowIntegrationTest {

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private PasswordResetTokenRepository tokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private MockMvc mockMvc;
    private User traveler;
    private User contributor;
    private Admin admin;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        traveler = new User();
        traveler.setName("Auth Test Traveler");
        traveler.setEmail("pwreset.traveler@gmail.com");
        traveler.setMobile("9711111111");
        traveler.setGender("Male");
        traveler.setAddress("Pune");
        traveler.setPassword(passwordEncoder.encode("OldPass@123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);

        contributor = new User();
        contributor.setName("Auth Test Contributor");
        contributor.setEmail("pwreset.contrib@gmail.com");
        contributor.setMobile("9722222222");
        contributor.setGender("Female");
        contributor.setAddress("Mumbai");
        contributor.setPassword(passwordEncoder.encode("ContribPass@123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);

        admin = new Admin();
        admin.setEmail("pwreset.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("AdminOld@123"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
    }

    @Test
    void validResetTokenWorksOnceThenInvalidatesOldJwtForTravelerAndAdmin() throws Exception {
        String rawToken = "valid-reset-link-token-traveler-1";
        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setEmail(traveler.getEmail());
        resetToken.setAccountType("USER");
        resetToken.setTokenHash(sha256Hex(rawToken));
        resetToken.setExpiresAt(Instant.now().plus(15, ChronoUnit.MINUTES));
        resetToken.setUsed(false);
        resetToken.setCreatedAt(Instant.now());
        tokenRepository.save(resetToken);

        String preResetJwt = jwtService.generateToken(
                traveler.getUserId(), traveler.getEmail(), "ROLE_USER", traveler.getTokenVersion());

        mockMvc.perform(post("/auth/validate-reset-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid", is(true)));

        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\",\"newPassword\":\"NewPass@456\",\"confirmPassword\":\"NewPass@456\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));

        // Token cannot be reused
        mockMvc.perform(post("/auth/validate-reset-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + rawToken + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid", is(false)));

        // Old JWT is rejected after password reset
        mockMvc.perform(get("/auth/me")
                        .header("Authorization", "Bearer " + preResetJwt))
                .andExpect(status().is4xxClientError());

        // Login with new password succeeds
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + traveler.getEmail() + "\",\"password\":\"NewPass@456\",\"role\":\"USER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("ROLE_USER")));

        // Admin reset flow
        String adminRawToken = "valid-reset-link-token-admin-1";
        PasswordResetToken adminTokenEntity = new PasswordResetToken();
        adminTokenEntity.setEmail(admin.getEmail());
        adminTokenEntity.setAccountType("ADMIN");
        adminTokenEntity.setTokenHash(sha256Hex(adminRawToken));
        adminTokenEntity.setExpiresAt(Instant.now().plus(15, ChronoUnit.MINUTES));
        adminTokenEntity.setUsed(false);
        adminTokenEntity.setCreatedAt(Instant.now());
        tokenRepository.save(adminTokenEntity);

        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + adminRawToken + "\",\"newPassword\":\"AdminNew@789\",\"confirmPassword\":\"AdminNew@789\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));

        mockMvc.perform(post("/admin/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + admin.getEmail() + "\",\"password\":\"AdminNew@789\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("ROLE_ADMIN")));
    }

    @Test
    void expiredAndInvalidResetTokensReturnMeaningfulErrorsAndRoleChecksEnforced() throws Exception {
        String expiredRawToken = "expired-reset-token-1";
        PasswordResetToken expired = new PasswordResetToken();
        expired.setEmail(contributor.getEmail());
        expired.setAccountType("USER");
        expired.setTokenHash(sha256Hex(expiredRawToken));
        expired.setExpiresAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        expired.setUsed(false);
        expired.setCreatedAt(Instant.now().minus(20, ChronoUnit.MINUTES));
        tokenRepository.save(expired);

        mockMvc.perform(post("/auth/validate-reset-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + expiredRawToken + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid", is(false)));

        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + expiredRawToken + "\",\"newPassword\":\"TestPass@1\",\"confirmPassword\":\"TestPass@1\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());

        // Contributor blocked from Admin login endpoint
        mockMvc.perform(post("/admin/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + contributor.getEmail() + "\",\"password\":\"ContribPass@123\"}"))
                .andExpect(status().isUnauthorized());
    }

    private String sha256Hex(String value) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(hash);
    }
}
