package com.example.model;

import java.sql.Timestamp;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(
    name = "reviews",
    indexes = {
        @Index(name = "idx_rev_dest", columnList = "destination_id"),
        @Index(name = "idx_rev_dest_created", columnList = "destination_id,created_at"),
        @Index(name = "idx_rev_reported", columnList = "reported"),
        @Index(name = "idx_rev_pkg", columnList = "package_id"),
        @Index(name = "idx_rev_booking", columnList = "booking_id", unique = true)
    }
)
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "review_id")
    private Integer reviewId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "destination_id", nullable = false)
    private Destination destination;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "package_id")
    private TravelPackage travelPackage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", unique = true)
    private Booking booking;

    @Column(name = "rating", nullable = false)
    private Integer rating;

    @Column(name = "comment", columnDefinition = "TEXT")
    private String comment;

    @Column(name = "recommended")
    private Boolean recommended = Boolean.TRUE;

    @Column(name = "recommendation_reason", length = 600)
    private String recommendationReason;

    @Column(name = "aspect_notes", columnDefinition = "TEXT")
    private String aspectNotes;

    @Column(name = "verified_visit")
    private Boolean verifiedVisit = Boolean.FALSE;

    @Column(name = "helpful_count")
    private Integer helpfulCount = 0;

    @Column(name = "reported")
    private Boolean reported = Boolean.FALSE;

    @Column(name = "report_count")
    private Integer reportCount = 0;

    @Column(name = "report_reason", length = 500)
    private String reportReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Timestamp createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Timestamp updatedAt;

    public Review() {
    }

    public Review(User user, Destination destination, Integer rating, String comment) {
        this.user = user;
        this.destination = destination;
        this.rating = rating;
        this.comment = comment;
    }

    public Integer getReviewId() {
        return reviewId;
    }

    public void setReviewId(Integer reviewId) {
        this.reviewId = reviewId;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Destination getDestination() {
        return destination;
    }

    public void setDestination(Destination destination) {
        this.destination = destination;
    }

    public TravelPackage getTravelPackage() {
        return travelPackage;
    }

    public void setTravelPackage(TravelPackage travelPackage) {
        this.travelPackage = travelPackage;
    }

    public Booking getBooking() {
        return booking;
    }

    public void setBooking(Booking booking) {
        this.booking = booking;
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
        return recommended == null || Boolean.TRUE.equals(recommended);
    }

    public void setRecommended(Boolean recommended) {
        this.recommended = recommended != null ? recommended : Boolean.TRUE;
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
        return Boolean.TRUE.equals(verifiedVisit);
    }

    public void setVerifiedVisit(Boolean verifiedVisit) {
        this.verifiedVisit = Boolean.TRUE.equals(verifiedVisit);
    }

    public Integer getHelpfulCount() {
        return helpfulCount != null ? helpfulCount : 0;
    }

    public void setHelpfulCount(Integer helpfulCount) {
        this.helpfulCount = helpfulCount != null ? helpfulCount : 0;
    }

    public Boolean getReported() {
        return Boolean.TRUE.equals(reported);
    }

    public void setReported(Boolean reported) {
        this.reported = Boolean.TRUE.equals(reported);
    }

    public Integer getReportCount() {
        return reportCount != null ? reportCount : 0;
    }

    public void setReportCount(Integer reportCount) {
        this.reportCount = reportCount != null ? reportCount : 0;
    }

    public String getReportReason() {
        return reportReason;
    }

    public void setReportReason(String reportReason) {
        this.reportReason = reportReason;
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
