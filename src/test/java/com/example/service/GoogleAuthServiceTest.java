package com.example.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.enums.Role;
import com.example.exception.ConflictException;
import com.example.exception.ForbiddenException;
import com.example.model.Admin;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.UserRepository;
import com.example.security.GoogleTokenVerifier;
import com.example.security.GoogleTokenVerifier.GoogleUserInfo;
import com.example.security.JwtService;

@ExtendWith(MockitoExtension.class)
class GoogleAuthServiceTest {

    @Mock private GoogleTokenVerifier googleTokenVerifier;
    @Mock private UserRepository userRepository;
    @Mock private AdminRepository adminRepository;

    private JwtService jwtService;
    private GoogleAuthServiceImpl googleAuthService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService("test-jwt-secret-key-for-google-auth-service-tests-32b", 3600000L);
        googleAuthService = new GoogleAuthServiceImpl(
                googleTokenVerifier,
                userRepository,
                adminRepository,
                jwtService
        );
    }

    @Test
    void firstTimeGoogleSignInCreatesTravelerAccountAndIssuesJwt() {
        GoogleUserInfo info = new GoogleUserInfo(
                "google-sub-1001",
                "First.Traveler@gmail.com",
                true,
                "First Traveler",
                "https://lh3.googleusercontent.com/avatar.png"
        );

        when(googleTokenVerifier.verify("valid-token")).thenReturn(info);
        when(adminRepository.findByEmail("first.traveler@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.findByGoogleId("google-sub-1001")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("first.traveler@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setUserId(401);
            return u;
        });

        Map<String, Object> result = googleAuthService.authenticateWithGoogle("valid-token");

        assertEquals(true, result.get("success"));
        assertEquals(true, result.get("isNewUser"));
        assertEquals("ROLE_USER", result.get("role"));
        assertEquals(401, result.get("userId"));
        assertEquals("first.traveler@gmail.com", result.get("email"));
        assertEquals("GOOGLE", result.get("authProvider"));
        String jwt = (String) result.get("token");
        assertNotNull(jwt);
        assertEquals(401, jwtService.extractUserId(jwt));
        assertEquals("first.traveler@gmail.com", jwtService.extractEmail(jwt));
        assertEquals("ROLE_USER", jwtService.extractRole(jwt));

        verify(userRepository).save(argThat(u ->
                u.getRole() == Role.ROLE_USER
                        && "google-sub-1001".equals(u.getGoogleId())
                        && u.getPassword() == null
                        && u.getMobile() == null
                        && u.isActive()
        ));
    }

    @Test
    void existingLocalTravelerLinksGoogleAccountWithoutCreatingDuplicate() {
        User existing = new User();
        existing.setUserId(55);
        existing.setName("Existing Traveler");
        existing.setEmail("existing.traveler@gmail.com");
        existing.setPassword("hashed-pass");
        existing.setAuthProvider("LOCAL");
        existing.setRole(Role.ROLE_USER);
        existing.setActive(true);

        GoogleUserInfo info = new GoogleUserInfo(
                "google-sub-55",
                "existing.traveler@gmail.com",
                true,
                "Existing Traveler",
                "https://lh3.googleusercontent.com/p55.png"
        );

        when(googleTokenVerifier.verify("tok-55")).thenReturn(info);
        when(adminRepository.findByEmail("existing.traveler@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.findByGoogleId("google-sub-55")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("existing.traveler@gmail.com")).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> result = googleAuthService.authenticateWithGoogle("tok-55");

        assertEquals(false, result.get("isNewUser"));
        assertEquals(55, result.get("userId"));
        assertEquals("ROLE_USER", result.get("role"));
        assertEquals("LOCAL,GOOGLE", existing.getAuthProvider());
        assertEquals("google-sub-55", existing.getGoogleId());
    }

    @Test
    void existingContributorPreservesContributorRoleOnGoogleSignIn() {
        User contributor = new User();
        contributor.setUserId(77);
        contributor.setName("Curator");
        contributor.setEmail("curator@gmail.com");
        contributor.setPassword("hashed");
        contributor.setRole(Role.ROLE_CONTRIBUTOR);
        contributor.setActive(true);

        GoogleUserInfo info = new GoogleUserInfo("g-77", "curator@gmail.com", true, "Curator", null);

        when(googleTokenVerifier.verify("tok-77")).thenReturn(info);
        when(adminRepository.findByEmail("curator@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.findByGoogleId("g-77")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("curator@gmail.com")).thenReturn(Optional.of(contributor));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> result = googleAuthService.authenticateWithGoogle("tok-77");

        assertEquals("ROLE_CONTRIBUTOR", result.get("role"));
        assertEquals(Role.ROLE_CONTRIBUTOR, contributor.getRole());
    }

    @Test
    void adminEmailIsRejectedFromGoogleSignIn() {
        Admin admin = new Admin();
        admin.setAdminId(1);
        admin.setEmail("admin@travelai.com");

        GoogleUserInfo info = new GoogleUserInfo("g-admin", "admin@travelai.com", true, "Admin", null);
        when(googleTokenVerifier.verify("tok-admin")).thenReturn(info);
        when(adminRepository.findByEmail("admin@travelai.com")).thenReturn(Optional.of(admin));

        assertThrows(ForbiddenException.class, () -> googleAuthService.authenticateWithGoogle("tok-admin"));
        verify(userRepository, never()).save(any());
    }

    @Test
    void conflictingGoogleIdThrowsConflictException() {
        User existing = new User();
        existing.setUserId(88);
        existing.setEmail("same@gmail.com");
        existing.setGoogleId("original-sub");
        existing.setRole(Role.ROLE_USER);
        existing.setActive(true);

        GoogleUserInfo info = new GoogleUserInfo("different-sub", "same@gmail.com", true, "Same", null);
        when(googleTokenVerifier.verify("tok-conflict")).thenReturn(info);
        when(adminRepository.findByEmail("same@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.findByGoogleId("different-sub")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("same@gmail.com")).thenReturn(Optional.of(existing));

        assertThrows(ConflictException.class, () -> googleAuthService.authenticateWithGoogle("tok-conflict"));
    }
}
