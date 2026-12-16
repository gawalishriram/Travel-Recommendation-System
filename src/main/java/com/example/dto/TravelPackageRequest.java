package com.example.dto;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class TravelPackageRequest {

    @NotNull(message = "Destination ID is required")
    private Integer destinationId;

    @NotBlank(message = "Package name is required")
    @Size(max = 160, message = "Package name must not exceed 160 characters")
    private String name;

    @NotBlank(message = "Description is required")
    private String description;

    @NotNull(message = "Price per person is required")
    @DecimalMin(value = "1.0", message = "Price per person must be positive")
    private BigDecimal pricePerPerson;

    @NotNull(message = "Number of days is required")
    @Min(value = 1, message = "Days must be at least 1")
    private Integer days;

    @NotNull(message = "Number of nights is required")
    @Min(value = 0, message = "Nights cannot be negative")
    private Integer nights;

    @NotNull(message = "Maximum travelers is required")
    @Min(value = 1, message = "Maximum travelers must be at least 1")
    private Integer maxTravelers;

    private String accommodationDetails;
    private String includedServices;
    private String excludedServices;
    private String cancellationPolicy;

    private List<String> imageUrls;
    private List<PackageItineraryDTO> itineraries;
    private List<PackageDepartureDTO> departures;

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

    public List<String> getImageUrls() {
        return imageUrls;
    }

    public void setImageUrls(List<String> imageUrls) {
        this.imageUrls = imageUrls;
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
}
