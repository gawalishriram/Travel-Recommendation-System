package com.example.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class UserUpdateRequest {

    @NotBlank(message = "Name is required")
    private String name;

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email")
    private String email;

    @Pattern(regexp = "^$|^[6-9][0-9]{9}$", message = "Invalid mobile number")
    private String mobile;

    private String gender;

    private String address;

    private String password;

    @Size(max = 500)
    private String profileImageUrl;

    @Size(max = 500)
    private String bio;

    @Size(max = 150)
    private String organizationName;

    @Size(max = 100)
    private String preferredCategory;

    @Size(max = 50)
    private String preferredSeason;

    @DecimalMin(value = "0.0")
    private BigDecimal preferredBudget;

    @Size(max = 150)
    private String preferredLocation;

    @Min(1)
    private Integer preferredDurationDays;

    public UserUpdateRequest() {
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name == null ? null : name.trim();
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email == null ? null : email.trim().toLowerCase();
    }

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile == null ? null : mobile.trim();
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender == null ? null : gender.trim();
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address == null ? null : address.trim();
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getBio() {
        return bio;
    }

    public void setBio(String bio) {
        this.bio = bio == null ? null : bio.trim();
    }

    public String getOrganizationName() {
        return organizationName;
    }

    public void setOrganizationName(String organizationName) {
        this.organizationName = organizationName == null ? null : organizationName.trim();
    }

    public String getPreferredCategory() {
        return preferredCategory;
    }

    public void setPreferredCategory(String preferredCategory) {
        this.preferredCategory = preferredCategory == null ? null : preferredCategory.trim();
    }

    public String getPreferredSeason() {
        return preferredSeason;
    }

    public void setPreferredSeason(String preferredSeason) {
        this.preferredSeason = preferredSeason == null ? null : preferredSeason.trim();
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
        this.preferredLocation = preferredLocation == null ? null : preferredLocation.trim();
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
        this.profileImageUrl = profileImageUrl == null ? null : profileImageUrl.trim();
    }
}
