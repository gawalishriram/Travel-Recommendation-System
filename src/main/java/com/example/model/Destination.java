package com.example.model;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import com.example.enums.ApprovalStatus;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(
    name = "destinations",
    indexes = {
        @Index(name = "idx_dest_status_active_pop_rating", columnList = "approval_status,active,popularity_score,rating"),
        @Index(name = "idx_dest_category", columnList = "category"),
        @Index(name = "idx_dest_country_state", columnList = "country,state"),
        @Index(name = "idx_dest_created_by_created", columnList = "created_by_user_id,created_at")
    }
)
public class Destination {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer destinationId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "short_description", length = 300)
    private String shortDescription;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(precision = 12, scale = 2)
    private BigDecimal budget;

    @Column(length = 60)
    private String season;

    @Column(length = 80)
    private String category;

    private Double rating;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(name = "location", length = 200)
    private String location;

    @Column(name = "full_address", length = 500)
    private String fullAddress;

    @Column(name = "country", length = 100)
    private String country;

    @Column(name = "state", length = 100)
    private String state;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    @Column(name = "typical_duration_days")
    private Integer typicalDurationDays;

    @Column(name = "highlights", columnDefinition = "TEXT")
    private String highlights;

    @Column(name = "nearby_attractions", columnDefinition = "TEXT")
    private String nearbyAttractions;

    @Column(name = "activities", columnDefinition = "TEXT")
    private String activities;

    @Column(name = "accommodation_info", columnDefinition = "TEXT")
    private String accommodationInfo;

    @Column(name = "travel_tips", columnDefinition = "TEXT")
    private String travelTips;

    @Column(name = "safety_info", columnDefinition = "TEXT")
    private String safetyInfo;

    @Column(name = "best_time_to_visit", length = 120)
    private String bestTimeToVisit;

    @Column(name = "entry_fee", length = 200)
    private String entryFee;

    @Column(name = "opening_hours", length = 200)
    private String openingHours;

    @Column(name = "transportation_info", columnDefinition = "TEXT")
    private String transportationInfo;

    @Column(name = "parking_info", columnDefinition = "TEXT")
    private String parkingInfo;

    @Column(name = "accessibility_info", columnDefinition = "TEXT")
    private String accessibilityInfo;

    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", length = 20)
    private ApprovalStatus approvalStatus = ApprovalStatus.APPROVED;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "active")
    private Boolean active = Boolean.TRUE;

    @Column(name = "popularity_score")
    private Integer popularityScore = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_user_id")
    private User createdBy;

    @Column(name = "approved_by_admin_id")
    private Integer approvedByAdminId;

    @Column(name = "approved_at")
    private Timestamp approvedAt;

    @Column(name = "has_pending_update")
    private Boolean hasPendingUpdate = Boolean.FALSE;

    @Column(name = "pending_update_json", columnDefinition = "TEXT")
    private String pendingUpdateJson;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Timestamp createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Timestamp updatedAt;

    @OneToMany(mappedBy = "destination", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC, imageId ASC")
    private List<DestinationImage> images = new ArrayList<>();

    public Destination() {
    }

    @PrePersist
    public void prePersist() {
        if (approvalStatus == null) {
            approvalStatus = ApprovalStatus.APPROVED;
        }
        if (active == null) {
            active = Boolean.TRUE;
        }
        if (popularityScore == null) {
            popularityScore = 0;
        }
        if (rating == null) {
            rating = 0.0;
        }
        if (hasPendingUpdate == null) {
            hasPendingUpdate = Boolean.FALSE;
        }
    }

    public Integer getDestinationId() {
        return destinationId;
    }

    public void setDestinationId(Integer destinationId) {
        this.destinationId = destinationId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public String getShortDescription() {
        return shortDescription;
    }

    public void setShortDescription(String shortDescription) {
        this.shortDescription = shortDescription;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public BigDecimal getBudget() {
        return budget;
    }

    public void setBudget(BigDecimal budget) {
        this.budget = budget;
    }

    public String getSeason() {
        return season;
    }

    public void setSeason(String season) {
        this.season = season;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public Double getRating() {
        return rating;
    }

    public void setRating(Double rating) {
        this.rating = rating;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getFullAddress() {
        return fullAddress;
    }

    public void setFullAddress(String fullAddress) {
        this.fullAddress = fullAddress;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public Integer getTypicalDurationDays() {
        return typicalDurationDays;
    }

    public void setTypicalDurationDays(Integer typicalDurationDays) {
        this.typicalDurationDays = typicalDurationDays;
    }

    public String getHighlights() {
        return highlights;
    }

    public void setHighlights(String highlights) {
        this.highlights = highlights;
    }

    public String getNearbyAttractions() {
        return nearbyAttractions;
    }

    public void setNearbyAttractions(String nearbyAttractions) {
        this.nearbyAttractions = nearbyAttractions;
    }

    public String getActivities() {
        return activities;
    }

    public void setActivities(String activities) {
        this.activities = activities;
    }

    public String getAccommodationInfo() {
        return accommodationInfo;
    }

    public void setAccommodationInfo(String accommodationInfo) {
        this.accommodationInfo = accommodationInfo;
    }

    public String getTravelTips() {
        return travelTips;
    }

    public void setTravelTips(String travelTips) {
        this.travelTips = travelTips;
    }

    public String getSafetyInfo() {
        return safetyInfo;
    }

    public void setSafetyInfo(String safetyInfo) {
        this.safetyInfo = safetyInfo;
    }

    public String getBestTimeToVisit() {
        return bestTimeToVisit;
    }

    public void setBestTimeToVisit(String bestTimeToVisit) {
        this.bestTimeToVisit = bestTimeToVisit;
    }

    public ApprovalStatus getApprovalStatus() {
        return approvalStatus != null ? approvalStatus : ApprovalStatus.APPROVED;
    }

    public void setApprovalStatus(ApprovalStatus approvalStatus) {
        this.approvalStatus = approvalStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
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

    public Integer getPopularityScore() {
        return popularityScore != null ? popularityScore : 0;
    }

    public void setPopularityScore(Integer popularityScore) {
        this.popularityScore = popularityScore;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(User createdBy) {
        this.createdBy = createdBy;
    }

    public Integer getApprovedByAdminId() {
        return approvedByAdminId;
    }

    public void setApprovedByAdminId(Integer approvedByAdminId) {
        this.approvedByAdminId = approvedByAdminId;
    }

    public Timestamp getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(Timestamp approvedAt) {
        this.approvedAt = approvedAt;
    }

    public Boolean getHasPendingUpdate() {
        return Boolean.TRUE.equals(hasPendingUpdate);
    }

    public void setHasPendingUpdate(Boolean hasPendingUpdate) {
        this.hasPendingUpdate = hasPendingUpdate != null ? hasPendingUpdate : Boolean.FALSE;
    }

    public String getPendingUpdateJson() {
        return pendingUpdateJson;
    }

    public void setPendingUpdateJson(String pendingUpdateJson) {
        this.pendingUpdateJson = pendingUpdateJson;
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

    public List<DestinationImage> getImages() {
        return images;
    }

    public void setImages(List<DestinationImage> images) {
        this.images = images;
    }

    public String getEntryFee() {
        return entryFee;
    }

    public void setEntryFee(String entryFee) {
        this.entryFee = entryFee;
    }

    public String getOpeningHours() {
        return openingHours;
    }

    public void setOpeningHours(String openingHours) {
        this.openingHours = openingHours;
    }

    public String getTransportationInfo() {
        return transportationInfo;
    }

    public void setTransportationInfo(String transportationInfo) {
        this.transportationInfo = transportationInfo;
    }

    public String getParkingInfo() {
        return parkingInfo;
    }

    public void setParkingInfo(String parkingInfo) {
        this.parkingInfo = parkingInfo;
    }

    public String getAccessibilityInfo() {
        return accessibilityInfo;
    }

    public void setAccessibilityInfo(String accessibilityInfo) {
        this.accessibilityInfo = accessibilityInfo;
    }
}
