package com.example.service;

import java.sql.Timestamp;
import java.util.HashMap;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.enums.Role;
import com.example.exception.ConflictException;
import com.example.exception.ForbiddenException;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.UserRepository;
import com.example.security.GoogleTokenVerifier;
import com.example.security.GoogleTokenVerifier.GoogleUserInfo;
import com.example.security.JwtService;

@Service
public class GoogleAuthServiceImpl implements GoogleAuthService {

    private final GoogleTokenVerifier googleTokenVerifier;
    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final JwtService jwtService;

    public GoogleAuthServiceImpl(
            GoogleTokenVerifier googleTokenVerifier,
            UserRepository userRepository,
            AdminRepository adminRepository,
            JwtService jwtService) {
        this.googleTokenVerifier = googleTokenVerifier;
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
        this.jwtService = jwtService;
    }

    @Override
    public Map<String, Object> getGoogleAuthConfig() {
        return Map.of(
                "enabled", googleTokenVerifier.isConfigured(),
                "clientId", googleTokenVerifier.getClientId()
        );
    }

    @Override
    @Transactional
    public Map<String, Object> authenticateWithGoogle(String credential) {
        GoogleUserInfo info = googleTokenVerifier.verify(credential);
        String email = info.email().trim().toLowerCase();
        String googleId = info.googleId().trim();

        // Never grant administrator privileges via Google Sign-In
        if (adminRepository.findByEmail(email).isPresent()) {
            throw new ForbiddenException(
                    "Administrator accounts cannot sign in with Google. Please use Administrator credentials."
            );
        }

        boolean isNewUser = false;
        User user = userRepository.findByGoogleId(googleId).orElse(null);

        if (user == null) {
            user = userRepository.findByEmail(email).orElse(null);
            if (user != null) {
                if (user.getGoogleId() != null
                        && !user.getGoogleId().isBlank()
                        && !user.getGoogleId().equals(googleId)) {
                    throw new ConflictException("This email is already associated with a different Google account.");
                }
                if (user.getRole() == Role.ROLE_ADMIN) {
                    throw new ForbiddenException("Administrator accounts cannot sign in with Google.");
                }
                user.setGoogleId(googleId);
                String provider = user.getAuthProvider();
                if (provider == null || provider.isBlank() || "LOCAL".equalsIgnoreCase(provider)) {
                    user.setAuthProvider(user.getPassword() != null && !user.getPassword().isBlank() ? "LOCAL,GOOGLE" : "GOOGLE");
                }
                if ((user.getProfileImageUrl() == null || user.getProfileImageUrl().isBlank())
                        && info.pictureUrl() != null && !info.pictureUrl().isBlank()) {
                    user.setProfileImageUrl(info.pictureUrl());
                }
            } else {
                isNewUser = true;
                user = new User();
                user.setName(resolveDisplayName(info.name(), email));
                user.setEmail(email);
                user.setGoogleId(googleId);
                user.setAuthProvider("GOOGLE");
                user.setProfileImageUrl(info.pictureUrl());
                user.setRole(Role.ROLE_USER);
                user.setActive(Boolean.TRUE);
                user.setPassword(null);
                user.setMobile(null);
            }
        }

        if (!user.isActive()) {
            throw new ForbiddenException("Your account is currently inactive.");
        }

        if (isNewUser && user.getRole() != Role.ROLE_USER) {
            user.setRole(Role.ROLE_USER);
        }

        user.setLastLoginAt(new Timestamp(System.currentTimeMillis()));
        User saved = userRepository.save(user);

        String role = saved.getRole().name();
        String token = jwtService.generateToken(saved.getUserId(), saved.getEmail(), role, saved.getTokenVersion());

        Map<String, Object> resp = new HashMap<>();
        resp.put("success", true);
        resp.put("role", role);
        resp.put("token", token);
        resp.put("userId", saved.getUserId());
        resp.put("name", saved.getName());
        resp.put("email", saved.getEmail());
        resp.put("profileImageUrl", saved.getProfileImageUrl());
        resp.put("authProvider", saved.getAuthProvider());
        resp.put("isNewUser", isNewUser);
        resp.put("message", isNewUser ? "Account created and signed in with Google." : "Signed in with Google.");
        return resp;
    }

    private String resolveDisplayName(String rawName, String email) {
        if (rawName != null && !rawName.isBlank()) {
            String trimmed = rawName.trim();
            return trimmed.length() > 100 ? trimmed.substring(0, 100) : trimmed;
        }
        String prefix = email.contains("@") ? email.substring(0, email.indexOf('@')) : "Traveler";
        return prefix.length() >= 2 ? prefix : "Traveler";
    }
}
