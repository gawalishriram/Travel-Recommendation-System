package com.example.dto;

import java.math.BigDecimal;

public class UserProfileResponse {

    private Integer userId;
    private String name;
    private String email;
    private String mobile;
    private String gender;
    private String address;
    private String role;
    private Boolean active;
    private String bio;
    private String organizationName;
    private String profileImageUrl;
    private String authProvider;
    private String preferredCategory;
    private String preferredSeason;
    private BigDecimal preferredBudget;
    private String preferredLocation;
    private Integer preferredDurationDays;

    public UserProfileResponse() {
    }

    public UserProfileResponse(
            Integer userId,
            String name,
            String email,
            String mobile,
            String gender,
            String address) {
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.mobile = mobile;
        this.gender = gender;
        this.address = address;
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

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public String getBio() {
        return bio;
    }

    public void setBio(String bio) {
        this.bio = bio;
    }

    public String getOrganizationName() {
        return organizationName;
    }

    public void setOrganizationName(String organizationName) {
        this.organizationName = organizationName;
    }

    public String getPreferredCategory() {
        return preferredCategory;
    }

    public void setPreferredCategory(String preferredCategory) {
        this.preferredCategory = preferredCategory;
    }

    public String getPreferredSeason() {
        return preferredSeason;
    }

    public void setPreferredSeason(String preferredSeason) {
        this.preferredSeason = preferredSeason;
    }

    public BigDecimal getPreferredBudget() {
        return preferredBudget;
    }

    public void setPreferredBudget(BigDecimal preferredBudget) {
        this.preferredBudget = preferredBudget;
    }

    public String getPreferredLocation() {
        return preferredLocation;
    }

    public void setPreferredLocation(String preferredLocation) {
        this.preferredLocation = preferredLocation;
    }

    public Integer getPreferredDurationDays() {
        return preferredDurationDays;
    }

    public void setPreferredDurationDays(Integer preferredDurationDays) {
        this.preferredDurationDays = preferredDurationDays;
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
