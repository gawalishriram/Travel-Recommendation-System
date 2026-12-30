package com.example.dto;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;

public class RecommendationRequest {

    @DecimalMin(value = "0.0", message = "Budget must be positive")
    private BigDecimal budget;

    private String season;
    private String travelType;
    private String category;
    private String preferredLocation;
    private String startingLocation;

    @Min(value = 1, message = "Duration must be at least 1 day")
    private Integer durationDays;

    @Min(value = 1, message = "At least 1 traveler is required")
    private Integer numberOfTravelers;

    private List<String> interests;
    private String keyword;
    private String groupType;

    public RecommendationRequest() {
    }

    public String getGroupType() {
        return groupType;
    }

    public void setGroupType(String groupType) {
        this.groupType = groupType;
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

    public String getTravelType() {
        return travelType != null ? travelType : category;
    }

    public void setTravelType(String travelType) {
        this.travelType = travelType;
        this.category = travelType;
    }

    public String getCategory() {
        return category != null ? category : travelType;
    }

    public void setCategory(String category) {
        this.category = category;
        this.travelType = category;
    }

    public String getPreferredLocation() {
        return preferredLocation;
    }

    public void setPreferredLocation(String preferredLocation) {
        this.preferredLocation = preferredLocation;
    }

    public Integer getDurationDays() {
        return durationDays;
    }

    public void setDurationDays(Integer durationDays) {
        this.durationDays = durationDays;
    }

    public String getKeyword() {
        return keyword;
    }

    public void setKeyword(String keyword) {
        this.keyword = keyword;
    }

    public String getStartingLocation() {
        return startingLocation;
    }

    public void setStartingLocation(String startingLocation) {
        this.startingLocation = startingLocation;
    }

    public Integer getNumberOfTravelers() {
        return numberOfTravelers;
    }

    public void setNumberOfTravelers(Integer numberOfTravelers) {
        this.numberOfTravelers = numberOfTravelers;
    }

    public List<String> getInterests() {
        return interests;
    }

    public void setInterests(List<String> interests) {
        this.interests = interests;
    }
}
