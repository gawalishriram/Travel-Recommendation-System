package com.example.controller;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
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
import com.example.service.EmailService;

@SpringBootTest
@Transactional
@TestPropertySource(properties = "app.otp.resend-cooldown-seconds=0")
class PasswordResetIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        when(emailService.isDeliveryConfigured()).thenReturn(true);
    }

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AdminRepository adminRepository;

    @Autowired
    private PasswordResetTokenRepository tokenRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private EmailService emailService;

    @Test
    void travelerForgotAndResetPasswordWithOtpPreservesRoleAndRejectsReuse() throws Exception {
        User traveler = new User();
        traveler.setName("Test Traveler");
        traveler.setEmail("traveler-reset@example.com");
        traveler.setPassword(passwordEncoder.encode("oldPass123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        userRepository.save(traveler);

        AtomicReference<String> capturedOtp = new AtomicReference<>();
        doAnswer(inv -> {
            capturedOtp.set(inv.getArgument(2));
            return null;
        }).when(emailService).sendOtpEmail(anyString(), anyString(), anyString());

        mockMvc.perform(post("/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        String otp = capturedOtp.get();

        // Incorrect OTP is rejected
        mockMvc.perform(post("/auth/validate-otp")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"otp\":\"000000\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid").value(false));

        // Correct OTP succeeds
        mockMvc.perform(post("/auth/validate-otp")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"otp\":\"" + otp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));

        // Password mismatch is rejected
        mockMvc.perform(post("/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"otp\":\"" + otp + "\",\"newPassword\":\"newPass123\",\"confirmPassword\":\"otherPass\"}"))
                .andExpect(status().isBadRequest());

        // Matching password resets successfully
        mockMvc.perform(post("/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"otp\":\"" + otp + "\",\"newPassword\":\"newPass123\",\"confirmPassword\":\"newPass123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // OTP cannot be reused
        mockMvc.perform(post("/auth/validate-otp")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"otp\":\"" + otp + "\"}"))
                .andExpect(status().isBadRequest());

        // Old password must no longer work
        mockMvc.perform(post("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"password\":\"oldPass123\",\"role\":\"USER\"}"))
                .andExpect(status().isUnauthorized());

        // New password works and preserves ROLE_USER
        mockMvc.perform(post("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"traveler-reset@example.com\",\"password\":\"newPass123\",\"role\":\"USER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_USER"));
    }

    @Test
    void contributorResetWithOtpPreservesRoleAndInvalidatesPriorJwt() throws Exception {
        User contributor = new User();
        contributor.setName("Test Contributor");
        contributor.setEmail("contrib-reset@example.com");
        contributor.setPassword(passwordEncoder.encode("oldPass123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);

        String oldJwt = jwtService.generateToken(
                contributor.getUserId(), contributor.getEmail(), "ROLE_CONTRIBUTOR", contributor.getTokenVersion());

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + oldJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_CONTRIBUTOR"));

        AtomicReference<String> capturedOtp = new AtomicReference<>();
        doAnswer(inv -> {
            capturedOtp.set(inv.getArgument(2));
            return null;
        }).when(emailService).sendOtpEmail(anyString(), anyString(), anyString());

        mockMvc.perform(post("/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"contrib-reset@example.com\"}"))
                .andExpect(status().isOk());

        String otp = capturedOtp.get();

        mockMvc.perform(post("/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"contrib-reset@example.com\",\"otp\":\"" + otp + "\",\"newPassword\":\"newContrib123\",\"confirmPassword\":\"newContrib123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // Prior JWT must be rejected after password reset
        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + oldJwt))
                .andExpect(status().isForbidden());

        // New password works and preserves ROLE_CONTRIBUTOR
        mockMvc.perform(post("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"contrib-reset@example.com\",\"password\":\"newContrib123\",\"role\":\"CONTRIBUTOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_CONTRIBUTOR"));
    }

    @Test
    void adminForgotAndResetPasswordWithOtpWorks() throws Exception {
        Admin admin = adminRepository.findByEmail("gawalishriram8@gmail.com").orElseGet(() -> {
            Admin a = new Admin();
            a.setEmail("gawalishriram8@gmail.com");
            a.setPassword(passwordEncoder.encode("initialAdmin123"));
            a.setRole("ROLE_ADMIN");
            return adminRepository.save(a);
        });

        AtomicReference<String> capturedOtp = new AtomicReference<>();
        doAnswer(inv -> {
            capturedOtp.set(inv.getArgument(2));
            return null;
        }).when(emailService).sendOtpEmail(anyString(), anyString(), anyString());

        mockMvc.perform(post("/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + admin.getEmail() + "\"}"))
                .andExpect(status().isOk());

        String otp = capturedOtp.get();

        mockMvc.perform(post("/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + admin.getEmail() + "\",\"otp\":\"" + otp + "\",\"newPassword\":\"newAdminPass123\",\"confirmPassword\":\"newAdminPass123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // Admin login works with new password via /admin/login
        mockMvc.perform(post("/admin/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + admin.getEmail() + "\",\"password\":\"newAdminPass123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ROLE_ADMIN"));
    }

    @Test
    void expiredOtpIsRejected() throws Exception {
        String rawOtp = "654321";
        String email = "expired-user@example.com";
        byte[] hash = MessageDigest.getInstance("SHA-256").digest((email + ":" + rawOtp).getBytes(StandardCharsets.UTF_8));
        PasswordResetToken expired = new PasswordResetToken();
        expired.setEmail(email);
        expired.setAccountType("USER");
        expired.setTokenHash(HexFormat.of().formatHex(hash));
        expired.setCreatedAt(Instant.now().minus(30, ChronoUnit.MINUTES));
        expired.setExpiresAt(Instant.now().minus(15, ChronoUnit.MINUTES));
        expired.setUsed(false);
        tokenRepository.save(expired);

        mockMvc.perform(post("/auth/validate-otp")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"otp\":\"" + rawOtp + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid").value(false));

        mockMvc.perform(post("/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"otp\":\"" + rawOtp + "\",\"newPassword\":\"Secret123\",\"confirmPassword\":\"Secret123\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void suspendingUserIncrementsTokenVersionAndInvalidatesPriorJwt() throws Exception {
        User traveler = new User();
        traveler.setName("Suspend Target");
        traveler.setEmail("suspend-target@example.com");
        traveler.setPassword(passwordEncoder.encode("Secret123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);

        Admin admin = adminRepository.findByEmail("gawalishriram8@gmail.com").orElseGet(() -> {
            Admin a = new Admin();
            a.setEmail("gawalishriram8@gmail.com");
            a.setPassword(passwordEncoder.encode("initialAdmin123"));
            a.setRole("ROLE_ADMIN");
            return adminRepository.save(a);
        });

        String travelerJwt = jwtService.generateToken(
                traveler.getUserId(), traveler.getEmail(), "ROLE_USER", traveler.getTokenVersion());
        String adminJwt = jwtService.generateToken(
                admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN", admin.getTokenVersion());

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + travelerJwt))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/users/admin/" + traveler.getUserId() + "/status")
                .header("Authorization", "Bearer " + adminJwt)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":false}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + travelerJwt))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/users/admin/" + traveler.getUserId() + "/status")
                .header("Authorization", "Bearer " + adminJwt)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/auth/me").header("Authorization", "Bearer " + travelerJwt))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanTriggerPasswordResetForTravelerAndContributorWhileNonAdminIsForbidden() throws Exception {
        User traveler = new User();
        traveler.setName("Admin Reset Traveler");
        traveler.setEmail("admin-reset-traveler@example.com");
        traveler.setPassword(passwordEncoder.encode("Secret123"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);

        User contributor = new User();
        contributor.setName("Admin Reset Contributor");
        contributor.setEmail("admin-reset-contrib@example.com");
        contributor.setPassword(passwordEncoder.encode("Secret123"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);

        Admin admin = adminRepository.findByEmail("gawalishriram8@gmail.com").orElseGet(() -> {
            Admin a = new Admin();
            a.setEmail("gawalishriram8@gmail.com");
            a.setPassword(passwordEncoder.encode("initialAdmin123"));
            a.setRole("ROLE_ADMIN");
            return adminRepository.save(a);
        });

        String adminJwt = jwtService.generateToken(
                admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN", admin.getTokenVersion());
        String travelerJwt = jwtService.generateToken(
                traveler.getUserId(), traveler.getEmail(), "ROLE_USER", traveler.getTokenVersion());

        mockMvc.perform(post("/users/admin/" + contributor.getUserId() + "/reset-password")
                .header("Authorization", "Bearer " + travelerJwt))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/users/admin/" + traveler.getUserId() + "/reset-password")
                .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(post("/users/admin/" + contributor.getUserId() + "/reset-password")
                .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }
}
