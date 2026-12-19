package com.example.controller;

import java.sql.Timestamp;
import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.ApiResponse;
import com.example.dto.GoogleLoginRequest;
import com.example.dto.LoginRequest;
import com.example.dto.RegisterContributorRequest;
import com.example.dto.RegisterUserRequest;
import com.example.enums.Role;
import com.example.model.Admin;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;
import com.example.service.GoogleAuthService;
import com.example.service.PasswordResetService;
import com.example.service.UserService;

import jakarta.validation.Valid;

@RestController
@RequestMapping({"/auth", "/api/auth"})
public class AuthController {

    private final AdminRepository adminRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final GoogleAuthService googleAuthService;
    private final PasswordResetService passwordResetService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(
            AdminRepository adminRepository,
            UserRepository userRepository,
            UserService userService,
            GoogleAuthService googleAuthService,
            PasswordResetService passwordResetService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.adminRepository = adminRepository;
        this.userRepository = userRepository;
        this.userService = userService;
        this.googleAuthService = googleAuthService;
        this.passwordResetService = passwordResetService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @GetMapping("/google-config")
    public ResponseEntity<Map<String, Object>> getGoogleConfig() {
        return ResponseEntity.ok(googleAuthService.getGoogleAuthConfig());
    }

    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@Valid @RequestBody GoogleLoginRequest request) {
        return ResponseEntity.ok(googleAuthService.authenticateWithGoogle(request.getCredential()));
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse> registerTraveler(@Valid @RequestBody RegisterUserRequest request) {
        userService.registerUser(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new ApiResponse(true, "Traveler account registered successfully."));
    }

    @PostMapping("/register-contributor")
    public ResponseEntity<ApiResponse> registerContributor(@Valid @RequestBody RegisterContributorRequest request) {
        userService.registerContributor(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new ApiResponse(true, "Contributor account registered successfully."));
    }

    @PostMapping("/login")
    public ResponseEntity<?> unifiedLogin(@Valid @RequestBody LoginRequest request) {
        String rawInput = request.getEmail().trim();
        String rawPassword = request.getPassword().trim();
        String expectedRole = normalizeExpectedRole(request.getRole());

        // 1. Check Admin account if no specific non-admin role was requested, or ADMIN was selected
        if (expectedRole == null || "ROLE_ADMIN".equals(expectedRole)) {
            Admin admin = findAdminByInput(rawInput);
            if (admin != null
                    && admin.getPassword() != null
                    && passwordEncoder.matches(rawPassword, admin.getPassword())) {
                String token = jwtService.generateToken(admin.getAdminId(), admin.getEmail(), "ROLE_ADMIN", admin.getTokenVersion());
                Map<String, Object> resp = new HashMap<>();
                resp.put("success", true);
                resp.put("role", "ROLE_ADMIN");
                resp.put("token", token);
                resp.put("adminId", admin.getAdminId());
                resp.put("email", admin.getEmail());
                resp.put("message", "Admin Login Successful");
                return ResponseEntity.ok(resp);
            }
            if ("ROLE_ADMIN".equals(expectedRole)) {
                User nonAdminUser = findUserByInput(rawInput);
                if (nonAdminUser != null
                        && nonAdminUser.getPassword() != null
                        && passwordEncoder.matches(rawPassword, nonAdminUser.getPassword())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body(Map.of("success", false, "message", "This account does not have administrator privileges."));
                }
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("success", false, "message", "Invalid email or password."));
            }
        }

        // 2. Check Traveler / Contributor account
        User user = findUserByInput(rawInput);
        if (user != null && (user.getPassword() == null || user.getPassword().isBlank())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "success", false,
                            "message", "This account uses Google Sign-In. Please click Continue with Google or use Forgot Password to set a password."
                    ));
        }
        if (user != null
                && user.getPassword() != null
                && passwordEncoder.matches(rawPassword, user.getPassword())) {

            if (!user.isActive()) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("success", false, "message", "Your account is currently inactive."));
            }

            Role actualRole = user.getRole();
            if (expectedRole != null && !actualRole.name().equals(expectedRole)) {
                String friendlyTarget = actualRole == Role.ROLE_CONTRIBUTOR ? "Contributor" : "Traveler";
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of(
                                "success", false,
                                "message", "This account is registered as a " + friendlyTarget + ". Please select the " + friendlyTarget + " tab to sign in."
                        ));
            }

            user.setLastLoginAt(new Timestamp(System.currentTimeMillis()));
            userRepository.save(user);

            String role = actualRole.name();
            String token = jwtService.generateToken(user.getUserId(), user.getEmail(), role, user.getTokenVersion());

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("role", role);
            resp.put("token", token);
            resp.put("userId", user.getUserId());
            resp.put("name", user.getName());
            resp.put("email", user.getEmail());
            resp.put("profileImageUrl", user.getProfileImageUrl());
            resp.put("authProvider", user.getAuthProvider());
            resp.put("message", "Login Successful");
            return ResponseEntity.ok(resp);
        }

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("success", false, "message", "Invalid email or password."));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        passwordResetService.requestPasswordReset(body != null ? body.get("email") : null);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "If an account exists with this email address, you will receive a verification code."
        ));
    }

    @PostMapping("/validate-otp")
    public ResponseEntity<?> validateOtp(@RequestBody Map<String, String> body) {
        String email = body != null ? body.get("email") : null;
        String otp = body != null ? body.get("otp") : null;
        PasswordResetService.OtpCheckResult result = passwordResetService.verifyOtpAttempt(email, otp);
        if (!result.valid()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of(
                            "success", false,
                            "valid", false,
                            "locked", result.locked(),
                            "message", result.message()
                    ));
        }
        return ResponseEntity.ok(Map.of("success", true, "valid", true));
    }

    @PostMapping("/validate-reset-token")
    public ResponseEntity<?> validateResetToken(@RequestBody Map<String, String> body) {
        boolean valid = passwordResetService.validateResetToken(body != null ? body.get("token") : null);
        if (!valid) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("success", false, "valid", false, "message", "Invalid or expired password reset link."));
        }
        return ResponseEntity.ok(Map.of("success", true, "valid", true));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String email = body != null ? body.get("email") : null;
        String otp = body != null ? body.get("otp") : null;
        String token = body != null ? body.get("token") : null;
        String newPassword = body != null ? body.get("newPassword") : null;
        String confirmPassword = body != null ? body.get("confirmPassword") : null;
        if (otp != null && !otp.isBlank()) {
            passwordResetService.resetPasswordWithOtp(email, otp, newPassword, confirmPassword);
        } else {
            passwordResetService.resetPassword(token, newPassword, confirmPassword);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Your password has been reset successfully. You can now sign in with your new password."
        ));
    }

    @GetMapping("/me")
    public ResponseEntity<?> currentSession(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Not authenticated"));
        }

        Integer id = Integer.valueOf(authentication.getName());
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));

        if (isAdmin) {
            Admin admin = adminRepository.findById(id).orElse(null);
            if (admin != null) {
                return ResponseEntity.ok(Map.of(
                        "success", true,
                        "adminId", admin.getAdminId(),
                        "email", admin.getEmail(),
                        "role", "ROLE_ADMIN"
                ));
            }
        }

        User user = userRepository.findById(id).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Account not found"));
        }

        Map<String, Object> meResp = new HashMap<>();
        meResp.put("success", true);
        meResp.put("userId", user.getUserId());
        meResp.put("name", user.getName());
        meResp.put("email", user.getEmail());
        meResp.put("role", user.getRole().name());
        meResp.put("active", user.isActive());
        meResp.put("profileImageUrl", user.getProfileImageUrl());
        meResp.put("authProvider", user.getAuthProvider());
        return ResponseEntity.ok(meResp);
    }

    private Admin findAdminByInput(String rawInput) {
        Admin admin = adminRepository.findByEmail(rawInput)
                .or(() -> adminRepository.findByEmail(rawInput.toLowerCase()))
                .orElse(null);
        if (admin == null && !rawInput.contains("@")) {
            admin = adminRepository.findByEmail(rawInput + "@travelai.com")
                    .or(() -> adminRepository.findByEmail(rawInput + "@gmail.com"))
                    .orElse(null);
        }
        return admin;
    }

    private User findUserByInput(String rawInput) {
        return userRepository.findByEmail(rawInput.toLowerCase())
                .or(() -> userRepository.findByEmail(rawInput))
                .orElse(null);
    }

    private String normalizeExpectedRole(String role) {
        if (role == null || role.isBlank()) {
            return null;
        }
        String r = role.trim().toUpperCase();
        if (!r.startsWith("ROLE_")) {
            r = "ROLE_" + r;
        }
        return switch (r) {
            case "ROLE_USER", "ROLE_CONTRIBUTOR", "ROLE_ADMIN" -> r;
            default -> null;
        };
    }
}
