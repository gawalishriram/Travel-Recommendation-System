package com.example.controller;

import java.io.IOException;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.dto.ApiResponse;
import com.example.dto.ForgotPasswordRequest;
import com.example.dto.LoginRequest;
import com.example.dto.LoginResponse;
import com.example.dto.RegisterUserRequest;
import com.example.dto.ResetPasswordRequest;
import com.example.dto.UserPageResponse;
import com.example.dto.UserProfileResponse;
import com.example.dto.UserUpdateRequest;
import com.example.enums.Role;
import com.example.exception.ForbiddenException;
import com.example.exception.UserNotFoundException;
import com.example.model.User;
import com.example.repository.UserRepository;
import com.example.service.FileStorageService;
import com.example.service.PasswordResetService;
import com.example.service.UserService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/users")
public class UserController {

    private static final Logger log = LoggerFactory.getLogger(UserController.class);

    private final UserService userService;
    private final FileStorageService fileStorageService;
    private final PasswordResetService passwordResetService;
    private final UserRepository userRepository;

    public UserController(
            UserService userService,
            FileStorageService fileStorageService,
            PasswordResetService passwordResetService,
            UserRepository userRepository) {
        this.userService = userService;
        this.fileStorageService = fileStorageService;
        this.passwordResetService = passwordResetService;
        this.userRepository = userRepository;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse> registerUser(@Valid @RequestBody RegisterUserRequest request) {
        userService.registerUser(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new ApiResponse(true, "User Registered Successfully"));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> loginUser(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(userService.loginUser(request));
    }

    @GetMapping({"/userProfile/{userId}", "/{userId}", "/admin/{userId}"})
    public ResponseEntity<UserProfileResponse> getUserProfile(
            @PathVariable Integer userId,
            Authentication auth) {
        ensureSelfOrAdmin(userId, auth);
        return ResponseEntity.ok(userService.getUserProfile(userId));
    }

    @PutMapping({"/updateUser/{userId}", "/{userId}", "/admin/{userId}", "/admin/update/{userId}"})
    public ResponseEntity<UserProfileResponse> updateUser(
            @PathVariable Integer userId,
            @Valid @RequestBody UserUpdateRequest request,
            Authentication auth) {
        ensureSelfOrAdmin(userId, auth);
        return ResponseEntity.ok(userService.updateUser(userId, request));
    }

    @PostMapping("/{userId}/profile-image")
    public ResponseEntity<?> uploadProfileImage(
            @PathVariable Integer userId,
            @RequestParam("file") MultipartFile file,
            Authentication auth) {
        ensureSelfOrAdmin(userId, auth);
        try {
            String imageUrl = fileStorageService.storeProfileImage(file);
            UserProfileResponse updated = userService.updateProfileImage(userId, imageUrl);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "imageUrl", imageUrl,
                    "profile", updated
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "message", "Failed to upload profile image."));
        }
    }

    private void ensureSelfOrAdmin(Integer targetUserId, Authentication auth) {
        if (auth == null) return;
        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (isAdmin) return;
        if (!String.valueOf(targetUserId).equals(auth.getName())) {
            throw new ForbiddenException("You are not authorized to access or modify another account's profile.");
        }
    }

    @GetMapping("/admin/all")
    public ResponseEntity<UserPageResponse> getAllUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String role) {
        if (role != null && !role.isBlank()) {
            return ResponseEntity.ok(userService.getUsersByRole(Role.fromString(role), page, size));
        }
        return ResponseEntity.ok(userService.getAllUsers(page, size));
    }

    @PatchMapping("/admin/{userId}/status")
    public ResponseEntity<ApiResponse> toggleUserStatus(
            @PathVariable Integer userId,
            @RequestBody Map<String, Boolean> body) {
        boolean active = Boolean.TRUE.equals(body.get("active"));
        userService.toggleUserActive(userId, active);
        return ResponseEntity.ok(new ApiResponse(true, active ? "Account activated." : "Account deactivated."));
    }

    @DeleteMapping("/admin/{userId}")
    public ResponseEntity<ApiResponse> deleteUser(@PathVariable Integer userId) {
        userService.deleteUser(userId);
        return ResponseEntity.ok(new ApiResponse(true, "User deleted successfully"));
    }

    @PostMapping("/admin/{userId}/reset-password")
    public ResponseEntity<ApiResponse> triggerUserPasswordReset(
            @PathVariable Integer userId,
            Authentication auth) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        passwordResetService.requestPasswordReset(target.getEmail());
        String adminActor = auth != null ? auth.getName() : "unknown";
        log.info("ADMIN_AUDIT action=TRIGGER_PASSWORD_RESET adminId={} targetUserId={} targetRole={}",
                adminActor, target.getUserId(), target.getRole());
        return ResponseEntity.ok(new ApiResponse(
                true,
                "Password reset link has been dispatched to " + target.getEmail() + "."
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        passwordResetService.requestPasswordReset(request.getEmail());
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "If an account exists with this email address, you will receive a verification code."
        ));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        if (request.getEmail() != null && !request.getEmail().isBlank()) {
            passwordResetService.resetPasswordWithOtp(
                    request.getEmail(),
                    request.getToken(),
                    request.getNewPassword(),
                    request.getNewPassword()
            );
        } else {
            passwordResetService.resetPassword(
                    request.getToken(),
                    request.getNewPassword(),
                    request.getNewPassword()
            );
        }
        return ResponseEntity.ok(new ApiResponse(
                true,
                "Password has been reset successfully. You can now login with your new password."
        ));
    }
}
