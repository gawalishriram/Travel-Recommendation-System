package com.example.service;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import org.springframework.web.multipart.MultipartFile;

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

    Map<String, Object> getReviewsForDestinationPage(Integer destinationId, String sortBy, int page, int size);

    Map<String, Object> getReviewsForDestinationPage(
            Integer destinationId,
            String sortBy,
            Integer rating,
            Boolean recommended,
            Boolean withPhotos,
            Integer viewerUserId,
            int page,
            int size);

    Map<String, Object> getReviewSummaryForDestination(Integer destinationId);

    ReviewDTO addReviewImages(Integer userId, Integer reviewId, List<MultipartFile> files) throws IOException;

    void deleteReviewImage(Integer reviewId, Integer imageId, Integer actorId, boolean isAdmin);

    Map<String, Object> toggleHelpfulVote(Integer reviewId, Integer userId);

    Map<String, Object> removeHelpfulVote(Integer reviewId, Integer userId);

    ReviewDTO reportReview(Integer reviewId, Integer userId, String reason);

    ReviewDTO dismissReviewReport(Integer reviewId);

    ReviewDTO dismissReviewReport(Integer reviewId, Integer adminId);

    List<ReviewDTO> getRecentPublicReviews();

    List<ReviewDTO> getMyReviews(Integer userId);

    List<ReviewDTO> getRecentReviewsForContributor(Integer contributorUserId);

    List<ReviewDTO> getAllReviewsAdmin();

    void deleteReview(Integer userId, Integer destinationId);

    void deleteReviewById(Integer reviewId, Integer actorId, boolean isAdmin);
}
