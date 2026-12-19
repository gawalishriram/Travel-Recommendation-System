package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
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
    public ResponseEntity<List<ReviewDTO>> getReviews(
            @PathVariable Integer id,
            @RequestParam(required = false, defaultValue = "recent") String sortBy) {
        return ResponseEntity.ok(reviewService.getReviewsForDestination(id, sortBy));
    }

    @GetMapping("/destinations/{id}/reviews/summary")
    public ResponseEntity<Map<String, Object>> getReviewSummary(@PathVariable Integer id) {
        return ResponseEntity.ok(reviewService.getReviewSummaryForDestination(id));
    }

    @PostMapping("/destinations/{id}/review")
    public ResponseEntity<?> submitReview(
            @PathVariable Integer id,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        Integer userId = extractUserId(authentication);
        ReviewDTO saved = request.getBookingId() != null
                ? reviewService.submitBookingReview(userId, request.getBookingId(), request)
                : reviewService.submitDestinationReview(userId, id, request);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Thank you! Your review has been published.",
                "review", saved
        ));
    }

    @PutMapping("/destinations/{id}/review")
    public ResponseEntity<?> updateDestinationReview(
            @PathVariable Integer id,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        ReviewDTO updated = reviewService.updateDestinationReview(extractUserId(authentication), id, request);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Your review has been updated.",
                "review", updated
        ));
    }

    @PutMapping("/reviews/{reviewId}")
    public ResponseEntity<?> updateReviewById(
            @PathVariable Integer reviewId,
            @Valid @RequestBody ReviewRequest request,
            Authentication authentication) {
        ReviewDTO updated = reviewService.updateReviewById(extractUserId(authentication), reviewId, request);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Your review has been updated.",
                "review", updated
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
                request
        );
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Review submitted successfully.",
                "review", saved
        ));
    }

    @PostMapping("/reviews/{reviewId}/helpful")
    public ResponseEntity<Map<String, Object>> toggleHelpful(
            @PathVariable Integer reviewId,
            Authentication authentication) {
        return ResponseEntity.ok(reviewService.toggleHelpfulVote(reviewId, extractUserId(authentication)));
    }

    @PostMapping("/reviews/{reviewId}/report")
    public ResponseEntity<?> reportReview(
            @PathVariable Integer reviewId,
            @RequestBody(required = false) Map<String, String> body,
            Authentication authentication) {
        String reason = body != null ? body.get("reason") : null;
        ReviewDTO updated = reviewService.reportReview(reviewId, extractUserId(authentication), reason);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Review reported for administrator moderation.",
                "review", updated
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

    @PutMapping("/admin/reviews/{reviewId}/dismiss-report")
    public ResponseEntity<?> dismissReviewReport(@PathVariable Integer reviewId) {
        ReviewDTO updated = reviewService.dismissReviewReport(reviewId);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Report dismissed.",
                "review", updated
        ));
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
