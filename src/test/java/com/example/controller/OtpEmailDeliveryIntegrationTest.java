package com.example.controller;

import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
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

@SpringBootTest
@Transactional
class OtpEmailDeliveryIntegrationTest {

    private static ServerSocket smtpServer;
    private static ExecutorService smtpExecutor;
    private static final List<CapturedEmail> capturedEmails = new CopyOnWriteArrayList<>();

    record CapturedEmail(String to, String rawMime) {
        String decodedBody() {
            StringBuilder out = new StringBuilder();
            String[] lines = rawMime.replace("\r\n", "\n").split("\n");
            boolean inBase64 = false;
            StringBuilder b64 = new StringBuilder();
            for (String line : lines) {
                if (line.toLowerCase().contains("content-transfer-encoding: base64")) {
                    inBase64 = true;
                    continue;
                }
                if (line.startsWith("--")) {
                    if (inBase64 && !b64.isEmpty()) {
                        out.append(new String(Base64.getDecoder().decode(b64.toString()), StandardCharsets.UTF_8));
                        b64.setLength(0);
                    }
                    inBase64 = false;
                    continue;
                }
                if (inBase64 && !line.isBlank() && !line.contains(":")) {
                    b64.append(line.trim());
                } else {
                    out.append(line).append("\n");
                }
            }
            if (inBase64 && !b64.isEmpty()) {
                out.append(new String(Base64.getDecoder().decode(b64.toString()), StandardCharsets.UTF_8));
            }
            return out.toString();
        }
    }

    @DynamicPropertySource
    static void startSmtpAndRegisterProps(DynamicPropertyRegistry registry) throws Exception {
        if (smtpServer == null) {
            smtpServer = new ServerSocket(0);
            smtpExecutor = Executors.newCachedThreadPool();
            smtpExecutor.submit(() -> {
                while (!smtpServer.isClosed()) {
                    try {
                        Socket client = smtpServer.accept();
                        smtpExecutor.submit(() -> handleSmtpSession(client));
                    } catch (Exception ignored) {
                        if (smtpServer.isClosed()) break;
                    }
                }
            });
        }
        registry.add("spring.mail.host", () -> "127.0.0.1");
        registry.add("spring.mail.port", () -> String.valueOf(smtpServer.getLocalPort()));
        registry.add("spring.mail.username", () -> "smtp-sender@travelai.com");
        registry.add("spring.mail.password", () -> "test-smtp-app-pass");
        registry.add("spring.mail.properties.mail.smtp.auth", () -> "false");
        registry.add("spring.mail.properties.mail.smtp.starttls.enable", () -> "false");
        registry.add("spring.mail.properties.mail.smtp.starttls.required", () -> "false");
        registry.add("app.otp.resend-cooldown-seconds", () -> "0");
    }

    private static void handleSmtpSession(Socket socket) {
        try (socket;
             BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
             BufferedWriter out = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8))) {
            out.write("220 localhost SMTP Ready\r\n");
            out.flush();
            String rcpt = "";
            String line;
            while ((line = in.readLine()) != null) {
                String upper = line.toUpperCase();
                if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
                    out.write("250-localhost\r\n250 OK\r\n");
                } else if (upper.startsWith("MAIL FROM")) {
                    out.write("250 OK\r\n");
                } else if (upper.startsWith("RCPT TO")) {
                    rcpt = line.replaceAll(".*<([^>]+)>.*", "$1");
                    out.write("250 OK\r\n");
                } else if (upper.equals("DATA")) {
                    out.write("354 Start mail input\r\n");
                    out.flush();
                    StringBuilder data = new StringBuilder();
                    String dataLine;
                    while ((dataLine = in.readLine()) != null && !dataLine.equals(".")) {
                        data.append(dataLine).append("\n");
                    }
                    capturedEmails.add(new CapturedEmail(rcpt, data.toString()));
                    out.write("250 Queued\r\n");
                } else if (upper.equals("QUIT")) {
                    out.write("221 Bye\r\n");
                    out.flush();
                    break;
                } else {
                    out.write("250 OK\r\n");
                }
                out.flush();
            }
        } catch (Exception ignored) {
        }
    }

    @AfterAll
    static void stopSmtp() throws Exception {
        if (smtpServer != null && !smtpServer.isClosed()) {
            smtpServer.close();
        }
        if (smtpExecutor != null) {
            smtpExecutor.shutdownNow();
        }
    }

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private AdminRepository adminRepository;
    @Autowired private PasswordResetTokenRepository tokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private MockMvc mockMvc;
    private User traveler;
    private User contributor;
    private Admin admin;

    @BeforeEach
    void setUp() {
        capturedEmails.clear();
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        traveler = new User();
        traveler.setName("OTP Traveler");
        traveler.setEmail("otp.traveler@gmail.com");
        traveler.setMobile("9611111111");
        traveler.setGender("Male");
        traveler.setAddress("Pune");
        traveler.setPassword(passwordEncoder.encode("OldPass@1"));
        traveler.setRole(Role.ROLE_USER);
        traveler.setActive(true);
        traveler = userRepository.save(traveler);

        contributor = new User();
        contributor.setName("OTP Contributor");
        contributor.setEmail("otp.contrib@gmail.com");
        contributor.setMobile("9622222222");
        contributor.setGender("Female");
        contributor.setAddress("Mumbai");
        contributor.setPassword(passwordEncoder.encode("OldPass@2"));
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);
        contributor = userRepository.save(contributor);

        admin = new Admin();
        admin.setEmail("otp.admin@travelai.com");
        admin.setPassword(passwordEncoder.encode("OldAdmin@3"));
        admin.setRole("ROLE_ADMIN");
        admin = adminRepository.save(admin);
    }

    @Test
    void travelerContributorAndAdminReceiveRealOtpEmailsVerifyResetAndLogin() throws Exception {
        verifyFullOtpFlowForAccount(traveler.getEmail(), "ROLE_USER", "NewTrav@999", "/auth/login");
        verifyFullOtpFlowForAccount(contributor.getEmail(), "ROLE_CONTRIBUTOR", "NewContrib@999", "/auth/login");
        verifyFullOtpFlowForAccount(admin.getEmail(), "ROLE_ADMIN", "NewAdmin@999", "/admin/login");
    }

    private void verifyFullOtpFlowForAccount(String email, String expectedRole, String newPass, String loginUrl) throws Exception {
        int before = capturedEmails.size();

        mockMvc.perform(post("/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));

        assertEquals(before + 1, capturedEmails.size());
        CapturedEmail mail = capturedEmails.get(capturedEmails.size() - 1);
        assertEquals(email, mail.to());

        String decoded = mail.decodedBody();
        assertTrue(decoded.contains("This code expires after 5 minutes."), "Missing 5-minute expiry copy");
        String otp = extractOtp(decoded);
        assertNotNull(otp, "6-digit OTP missing from SMTP payload");

        // Verify token metadata in MySQL (5 min expiry & matching role)
        PasswordResetToken saved = tokenRepository.findTopByEmailOrderByCreatedAtDesc(email).orElseThrow();
        assertEquals(expectedRole, saved.getAccountType());
        assertFalse(saved.isUsed());
        assertTrue(saved.getExpiresAt().isBefore(Instant.now().plus(6, ChronoUnit.MINUTES)));

        // Re-sending OTP invalidates previous OTP
        mockMvc.perform(post("/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk());

        String newOtp = extractOtp(capturedEmails.get(capturedEmails.size() - 1).decodedBody());
        assertNotNull(newOtp);

        // Old OTP fails validation
        mockMvc.perform(post("/auth/validate-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"otp\":\"" + otp + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid", is(false)));

        // New OTP passes validation
        mockMvc.perform(post("/auth/validate-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"otp\":\"" + newOtp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid", is(true)));

        // Complete password reset with new OTP
        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"otp\":\"" + newOtp + "\",\"newPassword\":\"" + newPass + "\",\"confirmPassword\":\"" + newPass + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));

        // Reusing OTP fails
        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"otp\":\"" + newOtp + "\",\"newPassword\":\"Another@1\",\"confirmPassword\":\"Another@1\"}"))
                .andExpect(status().isBadRequest());

        // Login with new password succeeds
        String loginBody = "ROLE_ADMIN".equals(expectedRole)
                ? "{\"email\":\"" + email + "\",\"password\":\"" + newPass + "\"}"
                : "{\"email\":\"" + email + "\",\"password\":\"" + newPass + "\",\"role\":\"" + ("ROLE_CONTRIBUTOR".equals(expectedRole) ? "CONTRIBUTOR" : "USER") + "\"}";

        mockMvc.perform(post(loginUrl)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is(expectedRole)));
    }

    @Test
    void locksOtpAfterFiveWrongAttemptsAndSkipsUnregisteredEmailWithoutLeaking() throws Exception {
        // Unregistered email returns 200 and sends zero emails
        mockMvc.perform(post("/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody.exists@gmail.com\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)));
        assertEquals(0, capturedEmails.size());

        // Request valid OTP for traveler
        mockMvc.perform(post("/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + traveler.getEmail() + "\"}"))
                .andExpect(status().isOk());
        String realOtp = extractOtp(capturedEmails.get(0).decodedBody());
        assertNotNull(realOtp);
        String wrongOtp = realOtp.equals("111111") ? "222222" : "111111";

        for (int i = 1; i <= 4; i++) {
            mockMvc.perform(post("/auth/validate-otp")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + traveler.getEmail() + "\",\"otp\":\"" + wrongOtp + "\"}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.locked", is(false)));
        }

        // 5th wrong attempt locks OTP
        mockMvc.perform(post("/auth/validate-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + traveler.getEmail() + "\",\"otp\":\"" + wrongOtp + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.locked", is(true)));

        // Now even the real OTP is rejected because it was invalidated
        mockMvc.perform(post("/auth/validate-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + traveler.getEmail() + "\",\"otp\":\"" + realOtp + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid", is(false)));
    }

    private String extractOtp(String body) {
        Matcher m = Pattern.compile("(?<!\\d)(\\d{6})(?!\\d)").matcher(body);
        return m.find() ? m.group(1) : null;
    }
}
