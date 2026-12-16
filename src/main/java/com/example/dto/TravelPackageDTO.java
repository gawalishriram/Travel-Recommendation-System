package com.example.dto;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.util.List;

public class TravelPackageDTO {

    private Integer packageId;
    private Integer destinationId;
    private String destinationName;
    private String destinationLocation;
    private String destinationCountry;
    private String destinationState;
    private String destinationCategory;
    private String destinationApprovalStatus;

    private Integer createdByUserId;
    private String createdByName;

    private String name;
    private String description;
    private BigDecimal pricePerPerson;
    private Integer days;
    private Integer nights;
    private Integer maxTravelers;
    private String accommodationDetails;
    private String includedServices;
    private String excludedServices;
    private String cancellationPolicy;

    private String approvalStatus;
    private String rejectionReason;
    private Boolean active;
    private Boolean hasPendingUpdate;
    private String primaryImageUrl;

    private List<DestinationImageDTO> images;
    private List<PackageItineraryDTO> itineraries;
    private List<PackageDepartureDTO> departures;

    private Timestamp createdAt;
    private Timestamp updatedAt;

    public Integer getPackageId() {
        return packageId;
    }

    public void setPackageId(Integer packageId) {
        this.packageId = packageId;
    }

    public Integer getDestinationId() {
        return destinationId;
    }

    public void setDestinationId(Integer destinationId) {
        this.destinationId = destinationId;
    }

    public String getDestinationName() {
        return destinationName;
    }

    public void setDestinationName(String destinationName) {
        this.destinationName = destinationName;
    }

    public String getDestinationLocation() {
        return destinationLocation;
    }

    public void setDestinationLocation(String destinationLocation) {
        this.destinationLocation = destinationLocation;
    }

    public String getDestinationCountry() {
        return destinationCountry;
    }

    public void setDestinationCountry(String destinationCountry) {
        this.destinationCountry = destinationCountry;
    }

    public String getDestinationState() {
        return destinationState;
    }

    public void setDestinationState(String destinationState) {
        this.destinationState = destinationState;
    }

    public String getDestinationCategory() {
        return destinationCategory;
    }

    public void setDestinationCategory(String destinationCategory) {
        this.destinationCategory = destinationCategory;
    }

    public String getDestinationApprovalStatus() {
        return destinationApprovalStatus;
    }

    public void setDestinationApprovalStatus(String destinationApprovalStatus) {
        this.destinationApprovalStatus = destinationApprovalStatus;
    }

    public Integer getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(Integer createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public String getCreatedByName() {
        return createdByName;
    }

    public void setCreatedByName(String createdByName) {
        this.createdByName = createdByName;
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

    public void setDescription(String description) {
        this.description = description;
    }

    public BigDecimal getPricePerPerson() {
        return pricePerPerson;
    }

    public void setPricePerPerson(BigDecimal pricePerPerson) {
        this.pricePerPerson = pricePerPerson;
    }

    public Integer getDays() {
        return days;
    }

    public void setDays(Integer days) {
        this.days = days;
    }

    public Integer getNights() {
        return nights;
    }

    public void setNights(Integer nights) {
        this.nights = nights;
    }

    public Integer getMaxTravelers() {
        return maxTravelers;
    }

    public void setMaxTravelers(Integer maxTravelers) {
        this.maxTravelers = maxTravelers;
    }

    public String getAccommodationDetails() {
        return accommodationDetails;
    }

    public void setAccommodationDetails(String accommodationDetails) {
        this.accommodationDetails = accommodationDetails;
    }

    public String getIncludedServices() {
        return includedServices;
    }

    public void setIncludedServices(String includedServices) {
        this.includedServices = includedServices;
    }

    public String getExcludedServices() {
        return excludedServices;
    }

    public void setExcludedServices(String excludedServices) {
        this.excludedServices = excludedServices;
    }

    public String getCancellationPolicy() {
        return cancellationPolicy;
    }

    public void setCancellationPolicy(String cancellationPolicy) {
        this.cancellationPolicy = cancellationPolicy;
    }

    public String getApprovalStatus() {
        return approvalStatus;
    }

    public void setApprovalStatus(String approvalStatus) {
        this.approvalStatus = approvalStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public Boolean getHasPendingUpdate() {
        return hasPendingUpdate;
    }

    public void setHasPendingUpdate(Boolean hasPendingUpdate) {
        this.hasPendingUpdate = hasPendingUpdate;
    }

    public String getPrimaryImageUrl() {
        return primaryImageUrl;
    }

    public void setPrimaryImageUrl(String primaryImageUrl) {
        this.primaryImageUrl = primaryImageUrl;
    }

    public List<DestinationImageDTO> getImages() {
        return images;
    }

    public void setImages(List<DestinationImageDTO> images) {
        this.images = images;
    }

    public List<PackageItineraryDTO> getItineraries() {
        return itineraries;
    }

    public void setItineraries(List<PackageItineraryDTO> itineraries) {
        this.itineraries = itineraries;
    }

    public List<PackageDepartureDTO> getDepartures() {
        return departures;
    }

    public void setDepartures(List<PackageDepartureDTO> departures) {
        this.departures = departures;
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
}
