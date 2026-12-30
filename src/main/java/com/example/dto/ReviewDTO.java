package com.example.dto;

import java.sql.Timestamp;
import java.util.List;

public class ReviewDTO {

    private Integer reviewId;
    private Integer userId;
    private String userName;
    private String userProfileImageUrl;
    private Integer destinationId;
    private String destinationName;
    private Integer packageId;
    private String packageName;
    private Integer bookingId;
    private Integer rating;
    private String comment;
    private Boolean recommended;
    private String recommendationReason;
    private String aspectNotes;
    private Boolean verifiedVisit;
    private Integer helpfulCount;
    private Boolean votedByCurrentUser;
    private Boolean reported;
    private Integer reportCount;
    private String reportReason;
    private List<ReviewImageDTO> images;
    private Timestamp createdAt;
    private Timestamp updatedAt;

    public ReviewDTO() {
    }

    public ReviewDTO(
            Integer reviewId,
            Integer userId,
            String userName,
            Integer destinationId,
            Integer rating,
            String comment,
            Timestamp createdAt,
            Timestamp updatedAt) {
        this.reviewId = reviewId;
        this.userId = userId;
        this.userName = userName;
        this.destinationId = destinationId;
        this.rating = rating;
        this.comment = comment;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public Integer getReviewId() {
        return reviewId;
    }

    public void setReviewId(Integer reviewId) {
        this.reviewId = reviewId;
    }

    public Integer getUserId() {
        return userId;
    }

    public void setUserId(Integer userId) {
        this.userId = userId;
    }

    public String getUserName() {
        return userName;
    }

    public void setUserName(String userName) {
        this.userName = userName;
    }

    public String getUserProfileImageUrl() {
        return userProfileImageUrl;
    }

    public void setUserProfileImageUrl(String userProfileImageUrl) {
        this.userProfileImageUrl = userProfileImageUrl;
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

    public Integer getPackageId() {
        return packageId;
    }

    public void setPackageId(Integer packageId) {
        this.packageId = packageId;
    }

    public String getPackageName() {
        return packageName;
    }

    public void setPackageName(String packageName) {
        this.packageName = packageName;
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

    public Boolean getVerifiedVisit() {
        return verifiedVisit;
    }

    public void setVerifiedVisit(Boolean verifiedVisit) {
        this.verifiedVisit = verifiedVisit;
    }

    public Integer getHelpfulCount() {
        return helpfulCount;
    }

    public void setHelpfulCount(Integer helpfulCount) {
        this.helpfulCount = helpfulCount;
    }

    public Boolean getVotedByCurrentUser() {
        return votedByCurrentUser;
    }

    public void setVotedByCurrentUser(Boolean votedByCurrentUser) {
        this.votedByCurrentUser = votedByCurrentUser;
    }

    public Boolean getReported() {
        return reported;
    }

    public void setReported(Boolean reported) {
        this.reported = reported;
    }

    public Integer getReportCount() {
        return reportCount;
    }

    public void setReportCount(Integer reportCount) {
        this.reportCount = reportCount;
    }

    public String getReportReason() {
        return reportReason;
    }

    public void setReportReason(String reportReason) {
        this.reportReason = reportReason;
    }

    public List<ReviewImageDTO> getImages() {
        return images;
    }

    public void setImages(List<ReviewImageDTO> images) {
        this.images = images;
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
