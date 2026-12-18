package com.example.service;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.ForgotPasswordRequest;
import com.example.dto.LoginRequest;
import com.example.dto.LoginResponse;
import com.example.dto.RegisterContributorRequest;
import com.example.dto.RegisterUserRequest;
import com.example.dto.ResetPasswordRequest;
import com.example.dto.UserAdminResponse;
import com.example.dto.UserPageResponse;
import com.example.dto.UserProfileResponse;
import com.example.dto.UserUpdateRequest;
import com.example.enums.Role;
import com.example.exception.ForbiddenException;
import com.example.exception.InvalidCredentialsException;
import com.example.exception.UserAlreadyExistsException;
import com.example.exception.UserNotFoundException;
import com.example.model.Admin;
import com.example.model.User;
import com.example.repository.AdminRepository;
import com.example.repository.UserRepository;
import com.example.security.JwtService;

@Service
public class UserServiceImpl implements UserService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private static final java.util.Set<String> DISPOSABLE_DOMAINS = java.util.Set.of(
            "tempmail.com", "10minutemail.com", "guerrillamail.com", "mailinator.com",
            "yopmail.com", "trashmail.com", "fake.com", "test.com", "example.com",
            "dispostable.com", "fakemailgenerator.com", "throwawaymail.com", "sharklasers.com",
            "getairmail.com", "maildrop.cc", "temp-mail.org", "inboxbear.com", "mytemp.email",
            "mytempmail.com", "nada.ltd", "mohmal.com", "crazymailing.com", "abc.com", "xyz.com"
    );

    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;

    public UserServiceImpl(
            UserRepository userRepository,
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService) {
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
    }

    private void validateGenuineEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new InvalidCredentialsException("Email address is required.");
        }
        int atIndex = email.indexOf('@');
        if (atIndex <= 0 || atIndex != email.lastIndexOf('@') || atIndex == email.length() - 1) {
            throw new InvalidCredentialsException("Invalid email address format.");
        }
        String localPart = email.substring(0, atIndex);
        String domain = email.substring(atIndex + 1).toLowerCase();
        if (localPart.length() < 2) {
            throw new InvalidCredentialsException("Email username is too short.");
        }
        if (DISPOSABLE_DOMAINS.contains(domain)) {
            throw new InvalidCredentialsException("Disposable email services are not allowed.");
        }
        if (!domain.contains(".") || domain.startsWith(".") || domain.endsWith(".")) {
            throw new InvalidCredentialsException("Invalid domain structure in email address.");
        }
        String tld = domain.substring(domain.lastIndexOf('.') + 1);
        if (tld.length() < 2 || tld.matches(".*\\d.*")) {
            throw new InvalidCredentialsException("Email domain has an invalid extension.");
        }
    }

    @Override
    @Transactional
    public void registerUser(RegisterUserRequest request) {
        createAccount(
                request.getName(),
                request.getEmail(),
                request.getMobile(),
                request.getGender(),
                request.getPassword(),
                request.getAddress(),
                Role.ROLE_USER,
                null,
                null
        );
    }

    @Override
    @Transactional
    public void registerContributor(RegisterContributorRequest request) {
        createAccount(
                request.getName(),
                request.getEmail(),
                request.getMobile(),
                request.getGender(),
                request.getPassword(),
                request.getAddress(),
                Role.ROLE_CONTRIBUTOR,
                request.getOrganizationName(),
                request.getBio()
        );
    }

    private void createAccount(
            String name,
            String rawEmail,
            String rawMobile,
            String gender,
            String rawPassword,
            String address,
            Role role,
            String organizationName,
            String bio) {

        String email = rawEmail.trim().toLowerCase();
        validateGenuineEmail(email);
        String mobile = rawMobile.trim();

        if (userRepository.existsByEmail(email) || adminRepository.findByEmail(email).isPresent()) {
            throw new UserAlreadyExistsException("Email already registered");
        }
        if (userRepository.existsByMobile(mobile)) {
            throw new UserAlreadyExistsException("Mobile number already registered");
        }

        User user = new User();
        user.setName(name.trim());
        user.setEmail(email);
        user.setMobile(mobile);
        user.setGender(gender.trim());
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setAddress(address.trim());
        user.setRole(role);
        user.setActive(Boolean.TRUE);
        user.setAuthProvider("LOCAL");
        user.setOrganizationName(organizationName);
        user.setBio(bio);
        userRepository.save(user);
    }

    @Override
    @Transactional
    public LoginResponse loginUser(LoginRequest request) {
        String email = request.getEmail().trim().toLowerCase();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new InvalidCredentialsException("This account uses Google Sign-In. Please continue with Google or reset your password.");
        }
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }
        if (!user.isActive()) {
            throw new ForbiddenException("Your account has been deactivated. Please contact support.");
        }

        user.setLastLoginAt(new Timestamp(System.currentTimeMillis()));
        userRepository.save(user);

        String roleName = user.getRole().name();
        String token = jwtService.generateToken(user.getUserId(), user.getEmail(), roleName, user.getTokenVersion());

        LoginResponse response = new LoginResponse(
                true,
                user.getUserId(),
                user.getName(),
                user.getEmail(),
                roleName,
                token,
                "Login Successful"
        );
        response.setProfileImageUrl(user.getProfileImageUrl());
        response.setAuthProvider(user.getAuthProvider());
        return response;
    }

    @Override
    public UserProfileResponse getUserProfile(Integer userId) {
        User loggedInUser = getAuthenticatedUser();
        if (!loggedInUser.getUserId().equals(userId)) {
            throw new ForbiddenException("You can only view your own profile.");
        }
        return convertToProfileResponse(loggedInUser);
    }

    @Override
    @Transactional
    public UserProfileResponse updateUser(Integer userId, UserUpdateRequest request) {
        User user = getAuthenticatedUser();
        if (!user.getUserId().equals(userId)) {
            throw new ForbiddenException("You can only update your own profile.");
        }

        String email = request.getEmail().trim().toLowerCase();
        String mobile = (request.getMobile() != null && !request.getMobile().trim().isEmpty())
                ? request.getMobile().trim()
                : null;

        if (userRepository.existsByEmailAndUserIdNot(email, userId)) {
            throw new UserAlreadyExistsException("Email already registered");
        }
        if (mobile != null && userRepository.existsByMobileAndUserIdNot(mobile, userId)) {
            throw new UserAlreadyExistsException("Mobile number already registered");
        }

        user.setName(request.getName().trim());
        user.setEmail(email);
        if (mobile != null) {
            user.setMobile(mobile);
        }
        if (request.getGender() != null && !request.getGender().isBlank()) {
            user.setGender(request.getGender().trim());
        }
        if (request.getAddress() != null && !request.getAddress().isBlank()) {
            user.setAddress(request.getAddress().trim());
        } else if (request.getAddress() != null && request.getAddress().isBlank() && user.getAddress() == null) {
            user.setAddress("");
        }
        if (request.getProfileImageUrl() != null && !request.getProfileImageUrl().isBlank()) {
            user.setProfileImageUrl(request.getProfileImageUrl().trim());
        }
        if (request.getBio() != null) {
            user.setBio(request.getBio().trim());
        }
        if (request.getOrganizationName() != null) {
            user.setOrganizationName(request.getOrganizationName().trim());
        }
        if (request.getPreferredCategory() != null) {
            user.setPreferredCategory(request.getPreferredCategory().trim());
        }
        if (request.getPreferredSeason() != null) {
            user.setPreferredSeason(request.getPreferredSeason().trim());
        }
        if (request.getPreferredBudget() != null) {
            user.setPreferredBudget(request.getPreferredBudget());
        }
        if (request.getPreferredLocation() != null) {
            user.setPreferredLocation(request.getPreferredLocation().trim());
        }
        if (request.getPreferredDurationDays() != null) {
            user.setPreferredDurationDays(request.getPreferredDurationDays());
        }
        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            if (request.getPassword().trim().length() < 6) {
                throw new InvalidCredentialsException("Password must contain at least 6 characters");
            }
            user.setPassword(passwordEncoder.encode(request.getPassword().trim()));
        }

        return convertToProfileResponse(userRepository.save(user));
    }

    @Override
    @Transactional
    public UserProfileResponse updateProfileImage(Integer userId, String imageUrl) {
        User user = getAuthenticatedUser();
        if (!user.getUserId().equals(userId)) {
            throw new ForbiddenException("You can only update your own profile picture.");
        }
        user.setProfileImageUrl(imageUrl);
        return convertToProfileResponse(userRepository.save(user));
    }

    @Override
    public UserPageResponse getAllUsers(int page, int size) {
        return getUsersByRole(null, page, size);
    }

    @Override
    public UserPageResponse getUsersByRole(Role role, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<User> userPage = role != null
                ? userRepository.findByRole(role, pageable)
                : userRepository.findAll(pageable);

        List<UserAdminResponse> users = userPage.getContent().stream()
                .map(this::convertToAdminResponse)
                .toList();

        return new UserPageResponse(
                users,
                userPage.getNumber(),
                userPage.getTotalPages(),
                userPage.getTotalElements(),
                userPage.getSize()
        );
    }

    @Override
    @Transactional
    public void toggleUserActive(Integer userId, boolean active) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        user.setActive(active);
        if (!active) {
            user.setTokenVersion(user.getTokenVersion() + 1);
        }
        userRepository.save(user);
    }

    @Override
    @Transactional
    public void deleteUser(Integer userId) {
        if (!userRepository.existsById(userId)) {
            throw new UserNotFoundException("User not found");
        }
        userRepository.deleteById(userId);
    }

    private User getAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || authentication.getName() == null) {
            throw new UserNotFoundException("User not authenticated");
        }
        Integer userId;
        try {
            userId = Integer.valueOf(authentication.getName());
        } catch (NumberFormatException ex) {
            throw new UserNotFoundException("Invalid authenticated user");
        }
        return userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
    }

    @Override
    @Transactional
    public Map<String, Object> forgotPassword(ForgotPasswordRequest request) {
        String rawInput = request.getEmail() != null ? request.getEmail().trim() : "";
        String email = rawInput.toLowerCase();
        if (email.isBlank()) {
            throw new InvalidCredentialsException("Please provide a registered email address.");
        }

        String resetToken = String.format("%06d", SECURE_RANDOM.nextInt(900000) + 100000);
        Timestamp expiry = new Timestamp(System.currentTimeMillis() + 15 * 60 * 1000L);

        User user = userRepository.findByEmail(email)
                .or(() -> userRepository.findByEmail(rawInput))
                .orElse(null);

        if (user != null) {
            user.setResetToken(resetToken);
            user.setResetTokenExpiry(expiry);
            userRepository.save(user);
            emailService.sendOtpEmail(user.getEmail(), user.getName(), resetToken);
            return Map.of(
                    "success", true,
                    "message", "A 6-digit verification code has been dispatched to your email address.",
                    "email", user.getEmail()
            );
        }

        Admin admin = adminRepository.findByEmail(email)
                .or(() -> adminRepository.findByEmail(rawInput))
                .orElse(null);

        if (admin != null) {
            admin.setResetToken(resetToken);
            admin.setResetTokenExpiry(expiry);
            adminRepository.save(admin);
            emailService.sendOtpEmail(admin.getEmail(), "Admin", resetToken);
            return Map.of(
                    "success", true,
                    "message", "A 6-digit verification code has been dispatched to your email address.",
                    "email", admin.getEmail()
            );
        }

        throw new UserNotFoundException("No account found with that email address.");
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String token = request.getToken() != null ? request.getToken().trim() : "";
        if (token.isBlank()) {
            throw new InvalidCredentialsException("Verification code is required.");
        }
        String rawEmail = request.getEmail() != null ? request.getEmail().trim() : "";
        String newPassword = request.getNewPassword() != null ? request.getNewPassword().trim() : "";
        if (newPassword.length() < 6) {
            throw new InvalidCredentialsException("Password must be at least 6 characters long.");
        }

        User user = userRepository.findByResetToken(token).orElse(null);
        if (user != null) {
            if (!rawEmail.isBlank() && !user.getEmail().equalsIgnoreCase(rawEmail)) {
                throw new InvalidCredentialsException("Verification code does not match the provided email.");
            }
            if (user.getResetTokenExpiry() == null
                    || user.getResetTokenExpiry().before(new Timestamp(System.currentTimeMillis()))) {
                user.setResetToken(null);
                user.setResetTokenExpiry(null);
                userRepository.save(user);
                throw new InvalidCredentialsException("Verification code has expired. Please request a new code.");
            }
            user.setPassword(passwordEncoder.encode(newPassword));
            user.setResetToken(null);
            user.setResetTokenExpiry(null);
            userRepository.save(user);
            return;
        }

        Admin admin = adminRepository.findByResetToken(token).orElse(null);
        if (admin != null) {
            if (!rawEmail.isBlank() && !admin.getEmail().equalsIgnoreCase(rawEmail)) {
                throw new InvalidCredentialsException("Verification code does not match the provided email.");
            }
            if (admin.getResetTokenExpiry() == null
                    || admin.getResetTokenExpiry().before(new Timestamp(System.currentTimeMillis()))) {
                admin.setResetToken(null);
                admin.setResetTokenExpiry(null);
                adminRepository.save(admin);
                throw new InvalidCredentialsException("Verification code has expired. Please request a new code.");
            }
            admin.setPassword(passwordEncoder.encode(newPassword));
            admin.setResetToken(null);
            admin.setResetTokenExpiry(null);
            adminRepository.save(admin);
            return;
        }

        throw new InvalidCredentialsException("Invalid or expired verification code.");
    }

    private UserAdminResponse convertToAdminResponse(User user) {
        UserAdminResponse dto = new UserAdminResponse(
                user.getUserId(),
                user.getName(),
                user.getEmail(),
                user.getMobile(),
                user.getGender(),
                user.getAddress(),
                user.getCreatedAt()
        );
        dto.setRole(user.getRole().name());
        dto.setActive(user.isActive());
        dto.setOrganizationName(user.getOrganizationName());
        dto.setLastLoginAt(user.getLastLoginAt());
        return dto;
    }

    private UserProfileResponse convertToProfileResponse(User user) {
        UserProfileResponse dto = new UserProfileResponse(
                user.getUserId(),
                user.getName(),
                user.getEmail(),
                user.getMobile(),
                user.getGender(),
                user.getAddress()
        );
        dto.setRole(user.getRole().name());
        dto.setActive(user.isActive());
        dto.setProfileImageUrl(user.getProfileImageUrl());
        dto.setAuthProvider(user.getAuthProvider());
        dto.setBio(user.getBio());
        dto.setOrganizationName(user.getOrganizationName());
        dto.setPreferredCategory(user.getPreferredCategory());
        dto.setPreferredSeason(user.getPreferredSeason());
        dto.setPreferredBudget(user.getPreferredBudget());
        dto.setPreferredLocation(user.getPreferredLocation());
        dto.setPreferredDurationDays(user.getPreferredDurationDays());
        return dto;
    }
}
