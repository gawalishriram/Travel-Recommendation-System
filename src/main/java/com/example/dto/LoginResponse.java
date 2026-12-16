package com.example.dto;

public class LoginResponse {

    private boolean success;
    private Integer userId;
    private String name;
    private String email;
    private String role;
    private String profileImageUrl;
    private String authProvider;
    private String token;
    private String message;

    public LoginResponse() {
    }

    public LoginResponse(
            boolean success,
            Integer userId,
            String name,
            String email,
            String token,
            String message) {
        this(success, userId, name, email, "ROLE_USER", token, message);
    }

    public LoginResponse(
            boolean success,
            Integer userId,
            String name,
            String email,
            String role,
            String token,
            String message) {
        this.success = success;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.role = role;
        this.token = token;
        this.message = message;
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public Integer getUserId() {
        return userId;
    }

    public void setUserId(Integer userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getProfileImageUrl() {
        return profileImageUrl;
    }

    public void setProfileImageUrl(String profileImageUrl) {
        this.profileImageUrl = profileImageUrl;
    }

    public String getAuthProvider() {
        return authProvider;
    }

    public void setAuthProvider(String authProvider) {
        this.authProvider = authProvider;
    }
}
