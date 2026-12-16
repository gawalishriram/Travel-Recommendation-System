package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.ReviewDTO;
import com.example.dto.ReviewRequest;
import com.example.service.ReviewService;

import jakarta.validation.Valid;

@RestController
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/destinations/{id}/reviews")
    public ResponseEntity<List<ReviewDTO>> getReviews(@PathVariable Integer id) {
        return ResponseEntity.ok(reviewService.getReviewsForDestination(id));
    }

    @PostMapping("/destinations/{id}/review")
    public ResponseEntity<?> submitReview(
            @PathVariable Integer id,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        Integer userId = extractUserId(authentication);
        ReviewDTO saved = request.getBookingId() != null
                ? reviewService.submitBookingReview(userId, request.getBookingId(), request.getRating(), request.getComment())
                : reviewService.addOrUpdateReview(userId, id, request.getRating(), request.getComment());

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Thank you! Your review has been published.",
                "review", saved
        ));
    }

    @PostMapping("/reviews/booking/{bookingId}")
    public ResponseEntity<?> submitBookingReview(
            @PathVariable Integer bookingId,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        ReviewDTO saved = reviewService.submitBookingReview(
                extractUserId(authentication),
                bookingId,
                request.getRating(),
                request.getComment()
        );
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Review submitted successfully.",
                "review", saved
        ));
    }

    @GetMapping("/reviews/recent")
    public ResponseEntity<List<ReviewDTO>> getRecentReviews() {
        return ResponseEntity.ok(reviewService.getRecentPublicReviews());
    }

    @GetMapping("/reviews/my")
    public ResponseEntity<List<ReviewDTO>> getMyReviews(Authentication authentication) {
        return ResponseEntity.ok(reviewService.getMyReviews(extractUserId(authentication)));
    }

    @GetMapping("/admin/reviews")
    public ResponseEntity<List<ReviewDTO>> getAllReviewsAdmin() {
        return ResponseEntity.ok(reviewService.getAllReviewsAdmin());
    }

    @DeleteMapping("/destinations/{id}/review")
    public ResponseEntity<?> deleteReview(
            @PathVariable Integer id,
            Authentication authentication) {
        reviewService.deleteReview(extractUserId(authentication), id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Your review has been deleted."));
    }

    @DeleteMapping("/reviews/{reviewId}")
    public ResponseEntity<?> deleteReviewById(
            @PathVariable Integer reviewId,
            Authentication authentication) {
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        reviewService.deleteReviewById(reviewId, extractUserId(authentication), isAdmin);
        return ResponseEntity.ok(Map.of("success", true, "message", "Review deleted."));
    }

    @DeleteMapping("/admin/reviews/{reviewId}")
    public ResponseEntity<?> deleteReviewAdmin(@PathVariable Integer reviewId, Authentication authentication) {
        reviewService.deleteReviewById(reviewId, extractUserId(authentication), true);
        return ResponseEntity.ok(Map.of("success", true, "message", "Review deleted by admin."));
    }

    private Integer extractUserId(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            throw new IllegalStateException("User not authenticated.");
        }
        return Integer.parseInt(authentication.getName());
    }
}
