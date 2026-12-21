package com.example.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class ReviewRequest {

    private Integer bookingId;

    @NotNull(message = "Rating is required")
    @Min(value = 1, message = "Rating must be at least 1")
    @Max(value = 5, message = "Rating must be at most 5")
    private Integer rating;

    @Size(max = 2000, message = "Comment must not exceed 2000 characters")
    private String comment;

    private Boolean recommended = Boolean.TRUE;

    @Size(max = 600, message = "Recommendation explanation must not exceed 600 characters")
    private String recommendationReason;

    @Size(max = 3000, message = "Aspect notes must not exceed 3000 characters")
    private String aspectNotes;

    @Valid
    @Size(max = 5, message = "You can attach up to 5 photos per review")
    private List<ReviewImageRequest> images;

    public ReviewRequest() {
    }

    public ReviewRequest(Integer rating, String comment) {
        this.rating = rating;
        this.comment = comment;
    }

    public Integer getBookingId() {
        return bookingId;
    }

    public void setBookingId(Integer bookingId) {
        this.bookingId = bookingId;
    }

    public Integer getRating() {
        return rating;
    }

    public void setRating(Integer rating) {
        this.rating = rating;
    }

    public String getComment() {
        return comment;
    }

    public void setComment(String comment) {
        this.comment = comment;
    }

    public Boolean getRecommended() {
        return recommended;
    }

    public void setRecommended(Boolean recommended) {
        this.recommended = recommended;
    }

    public String getRecommendationReason() {
        return recommendationReason;
    }

    public void setRecommendationReason(String recommendationReason) {
        this.recommendationReason = recommendationReason;
    }

    public String getAspectNotes() {
        return aspectNotes;
    }

    public void setAspectNotes(String aspectNotes) {
        this.aspectNotes = aspectNotes;
    }

    public List<ReviewImageRequest> getImages() {
        return images;
    }

    public void setImages(List<ReviewImageRequest> images) {
        this.images = images;
    }
}
