package com.example.service;

import java.util.List;

import com.example.dto.ReviewDTO;

public interface ReviewService {

    ReviewDTO addOrUpdateReview(Integer userId, Integer destinationId, Integer rating, String comment);

    ReviewDTO submitBookingReview(Integer userId, Integer bookingId, Integer rating, String comment);

    List<ReviewDTO> getReviewsForDestination(Integer destinationId);

    List<ReviewDTO> getRecentPublicReviews();

    List<ReviewDTO> getMyReviews(Integer userId);

    List<ReviewDTO> getAllReviewsAdmin();

    void deleteReview(Integer userId, Integer destinationId);

    void deleteReviewById(Integer reviewId, Integer actorId, boolean isAdmin);
}
