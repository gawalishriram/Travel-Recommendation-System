package com.example.service;

import java.util.List;
import java.util.Map;

import com.example.dto.ReviewDTO;
import com.example.dto.ReviewRequest;

public interface ReviewService {

    ReviewDTO addOrUpdateReview(Integer userId, Integer destinationId, Integer rating, String comment);

    ReviewDTO submitDestinationReview(Integer userId, Integer destinationId, ReviewRequest request);

    ReviewDTO updateDestinationReview(Integer userId, Integer destinationId, ReviewRequest request);

    ReviewDTO updateReviewById(Integer userId, Integer reviewId, ReviewRequest request);

    ReviewDTO submitBookingReview(Integer userId, Integer bookingId, Integer rating, String comment);

    ReviewDTO submitBookingReview(Integer userId, Integer bookingId, ReviewRequest request);

    List<ReviewDTO> getReviewsForDestination(Integer destinationId);

    List<ReviewDTO> getReviewsForDestination(Integer destinationId, String sortBy);

    Map<String, Object> getReviewSummaryForDestination(Integer destinationId);

    Map<String, Object> toggleHelpfulVote(Integer reviewId, Integer userId);

    ReviewDTO reportReview(Integer reviewId, Integer userId, String reason);

    ReviewDTO dismissReviewReport(Integer reviewId);

    List<ReviewDTO> getRecentPublicReviews();

    List<ReviewDTO> getMyReviews(Integer userId);

    List<ReviewDTO> getAllReviewsAdmin();

    void deleteReview(Integer userId, Integer destinationId);

    void deleteReviewById(Integer reviewId, Integer actorId, boolean isAdmin);
}
