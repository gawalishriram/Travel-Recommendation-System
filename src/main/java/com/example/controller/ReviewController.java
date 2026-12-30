package com.example.controller;

import java.io.IOException;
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
import org.springframework.web.multipart.MultipartFile;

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

    @GetMapping("/destinations/{id}/reviews/page")
    public ResponseEntity<Map<String, Object>> getReviewsPage(
            @PathVariable Integer id,
            @RequestParam(required = false, defaultValue = "recent") String sortBy,
            @RequestParam(required = false) Integer rating,
            @RequestParam(required = false) Boolean recommended,
            @RequestParam(required = false) Boolean withPhotos,
            @RequestParam(required = false, defaultValue = "0") int page,
            @RequestParam(required = false, defaultValue = "6") int size,
            Authentication authentication) {
        Integer viewerId = extractOptionalUserId(authentication);
        return ResponseEntity.ok(
                reviewService.getReviewsForDestinationPage(
                        id, sortBy, rating, recommended, withPhotos, viewerId, page, size
                )
        );
    }

    @PostMapping("/reviews/{reviewId}/images")
    public ResponseEntity<?> uploadReviewImages(
            @PathVariable Integer reviewId,
            @RequestParam("files") List<MultipartFile> files,
            Authentication authentication) throws IOException {
        ReviewDTO updated = reviewService.addReviewImages(extractUserId(authentication), reviewId, files);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Review photos uploaded.",
                "review", updated
        ));
    }

    @DeleteMapping("/reviews/{reviewId}/images/{imageId}")
    public ResponseEntity<?> deleteReviewImage(
            @PathVariable Integer reviewId,
            @PathVariable Integer imageId,
            Authentication authentication) {
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        reviewService.deleteReviewImage(reviewId, imageId, extractUserId(authentication), isAdmin);
        return ResponseEntity.ok(Map.of("success", true, "message", "Review photo removed."));
    }

    @DeleteMapping("/admin/reviews/{reviewId}/images/{imageId}")
    public ResponseEntity<?> deleteReviewImageAdmin(
            @PathVariable Integer reviewId,
            @PathVariable Integer imageId,
            Authentication authentication) {
        reviewService.deleteReviewImage(reviewId, imageId, extractUserId(authentication), true);
        return ResponseEntity.ok(Map.of("success", true, "message", "Review photo removed by admin."));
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

    @DeleteMapping("/reviews/{reviewId}/helpful")
    public ResponseEntity<Map<String, Object>> removeHelpful(
            @PathVariable Integer reviewId,
            Authentication authentication) {
        return ResponseEntity.ok(reviewService.removeHelpfulVote(reviewId, extractUserId(authentication)));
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
    public ResponseEntity<?> dismissReviewReport(
            @PathVariable Integer reviewId,
            Authentication authentication) {
        ReviewDTO updated = reviewService.dismissReviewReport(reviewId, extractUserId(authentication));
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

    private Integer extractOptionalUserId(Authentication authentication) {
        if (authentication == null || authentication.getName() == null || "anonymousUser".equals(authentication.getName())) {
            return null;
        }
        try {
            return Integer.parseInt(authentication.getName());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
