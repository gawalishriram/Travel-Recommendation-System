package com.example.model;

import java.math.BigDecimal;
import java.sql.Timestamp;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import com.example.enums.Role;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(
    name = "users",
    indexes = {
        @Index(name = "idx_users_role_active_created", columnList = "role,active,created_at"),
        @Index(name = "idx_users_active", columnList = "active"),
        @Index(name = "idx_users_last_login", columnList = "last_login_at")
    }
)
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Integer userId;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "email", nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "mobile", nullable = true, unique = true, length = 20)
    private String mobile;

    @Column(name = "gender", length = 20)
    private String gender;

    @Column(name = "password", nullable = true)
    private String password;

    @Column(name = "auth_provider", length = 50)
    private String authProvider = "LOCAL";

    @Column(name = "google_id", unique = true, length = 255)
    private String googleId;

    @Column(name = "profile_image_url", length = 500)
    private String profileImageUrl;

    @Column(name = "address", length = 255)
    private String address;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", length = 30)
    private Role role = Role.ROLE_USER;

    @Column(name = "active")
    private Boolean active = Boolean.TRUE;

    @Column(name = "two_factor_enabled")
    private Boolean twoFactorEnabled = Boolean.FALSE;

    @Column(name = "bio", length = 500)
    private String bio;

    @Column(name = "organization_name", length = 150)
    private String organizationName;

    @Column(name = "preferred_category", length = 100)
    private String preferredCategory;

    @Column(name = "preferred_season", length = 50)
    private String preferredSeason;

    @Column(name = "preferred_budget", precision = 12, scale = 2)
    private BigDecimal preferredBudget;

    @Column(name = "preferred_location", length = 150)
    private String preferredLocation;

    @Column(name = "preferred_duration_days")
    private Integer preferredDurationDays;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Timestamp createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Timestamp updatedAt;

    @Column(name = "last_login_at")
    private Timestamp lastLoginAt;

    @Column(name = "reset_token")
    private String resetToken;

    @Column(name = "reset_token_expiry")
    private Timestamp resetTokenExpiry;

    @Column(name = "token_version")
    private Integer tokenVersion = 0;

    public User() {
    }

    @PrePersist
    public void prePersist() {
        if (role == null) {
            role = Role.ROLE_USER;
        }
        if (active == null) {
            active = Boolean.TRUE;
        }
        if (twoFactorEnabled == null) {
            twoFactorEnabled = Boolean.FALSE;
        }
        if (authProvider == null || authProvider.isBlank()) {
            authProvider = "LOCAL";
        }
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

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public Role getRole() {
        return role != null ? role : Role.ROLE_USER;
    }

    public void setRole(Role role) {
        this.role = role != null ? role : Role.ROLE_USER;
    }

    public Boolean getActive() {
        return active != null ? active : Boolean.TRUE;
    }

    public boolean isActive() {
        return active == null || active;
    }

    public void setActive(Boolean active) {
        this.active = active != null ? active : Boolean.TRUE;
    }

    public Boolean getTwoFactorEnabled() {
        return twoFactorEnabled != null ? twoFactorEnabled : Boolean.FALSE;
    }

    public void setTwoFactorEnabled(Boolean twoFactorEnabled) {
        this.twoFactorEnabled = twoFactorEnabled != null ? twoFactorEnabled : Boolean.FALSE;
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

    public Timestamp getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Timestamp createdAt) {
        this.createdAt = createdAt;
    }

    public Timestamp getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Timestamp updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Timestamp getLastLoginAt() {
        return lastLoginAt;
    }

    public void setLastLoginAt(Timestamp lastLoginAt) {
        this.lastLoginAt = lastLoginAt;
    }

    public String getResetToken() {
        return resetToken;
    }

    public void setResetToken(String resetToken) {
        this.resetToken = resetToken;
    }

    public Timestamp getResetTokenExpiry() {
        return resetTokenExpiry;
    }

    public void setResetTokenExpiry(Timestamp resetTokenExpiry) {
        this.resetTokenExpiry = resetTokenExpiry;
    }

    public String getAuthProvider() {
        return authProvider != null ? authProvider : "LOCAL";
    }

    public void setAuthProvider(String authProvider) {
        this.authProvider = authProvider;
    }

    public String getGoogleId() {
        return googleId;
    }

    public void setGoogleId(String googleId) {
        this.googleId = googleId;
    }

    public String getProfileImageUrl() {
        return profileImageUrl;
    }

    public void setProfileImageUrl(String profileImageUrl) {
        this.profileImageUrl = profileImageUrl;
    }

    public int getTokenVersion() {
        return tokenVersion != null ? tokenVersion : 0;
    }

    public void setTokenVersion(Integer tokenVersion) {
        this.tokenVersion = tokenVersion != null ? tokenVersion : 0;
    }
}
