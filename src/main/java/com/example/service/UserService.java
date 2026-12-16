package com.example.service;

import java.util.Map;

import com.example.dto.ForgotPasswordRequest;
import com.example.dto.LoginRequest;
import com.example.dto.LoginResponse;
import com.example.dto.RegisterContributorRequest;
import com.example.dto.RegisterUserRequest;
import com.example.dto.ResetPasswordRequest;
import com.example.dto.UserPageResponse;
import com.example.dto.UserProfileResponse;
import com.example.dto.UserUpdateRequest;
import com.example.enums.Role;

public interface UserService {

    void registerUser(RegisterUserRequest request);

    void registerContributor(RegisterContributorRequest request);

    LoginResponse loginUser(LoginRequest request);

    UserProfileResponse getUserProfile(Integer userId);

    UserProfileResponse updateUser(Integer userId, UserUpdateRequest request);

    UserProfileResponse updateProfileImage(Integer userId, String imageUrl);

    UserPageResponse getAllUsers(int page, int size);

    UserPageResponse getUsersByRole(Role role, int page, int size);

    void toggleUserActive(Integer userId, boolean active);

    void deleteUser(Integer userId);

    Map<String, Object> forgotPassword(ForgotPasswordRequest request);

    void resetPassword(ResetPasswordRequest request);
}
