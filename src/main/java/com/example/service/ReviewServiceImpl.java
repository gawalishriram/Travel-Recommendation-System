package com.example.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.ReviewDTO;
import com.example.dto.ReviewRequest;
import com.example.enums.BookingStatus;
import com.example.enums.NotificationType;
import com.example.enums.Role;
import com.example.exception.BadRequestException;
import com.example.exception.ConflictException;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.Review;
import com.example.model.ReviewHelpfulVote;
import com.example.model.ReviewReport;
import com.example.model.User;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.ReviewHelpfulVoteRepository;
import com.example.repository.ReviewReportRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.UserRepository;

@Service
public class ReviewServiceImpl implements ReviewService {

    private final ReviewRepository reviewRepository;
    private final ReviewHelpfulVoteRepository helpfulVoteRepository;
    private final ReviewReportRepository reviewReportRepository;
    private final UserRepository userRepository;
    private final DestinationRepository destinationRepository;
    private final BookingRepository bookingRepository;
    private final NotificationService notificationService;

    public ReviewServiceImpl(
            ReviewRepository reviewRepository,
            ReviewHelpfulVoteRepository helpfulVoteRepository,
            ReviewReportRepository reviewReportRepository,
            UserRepository userRepository,
            DestinationRepository destinationRepository,
            BookingRepository bookingRepository,
            NotificationService notificationService) {
        this.reviewRepository = reviewRepository;
        this.helpfulVoteRepository = helpfulVoteRepository;
        this.reviewReportRepository = reviewReportRepository;
        this.userRepository = userRepository;
        this.destinationRepository = destinationRepository;
        this.bookingRepository = bookingRepository;
        this.notificationService = notificationService;
    }

    @Override
    @Transactional
    public ReviewDTO addOrUpdateReview(Integer userId, Integer destinationId, Integer rating, String comment) {
        ReviewRequest req = new ReviewRequest(rating, comment);
        return submitDestinationReview(userId, destinationId, req);
    }

    @Override
    @Transactional
    public ReviewDTO submitDestinationReview(Integer userId, Integer destinationId, ReviewRequest request) {
        validateRating(request != null ? request.getRating() : null);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        if (user.getRole() != Role.ROLE_USER) {
            throw new ForbiddenException("Only authenticated travelers can submit destination reviews.");
        }
        Destination destination = destinationRepository.findById(destinationId)
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found with id: " + destinationId));

        List<Review> existing = reviewRepository
                .findAllByUser_UserIdAndDestination_DestinationIdOrderByCreatedAtDesc(userId, destinationId);
        if (!existing.isEmpty()) {
            throw new ConflictException("You have already reviewed this destination. You can edit your existing review.");
        }

        // Link a completed unreviewed booking if one exists (marks verifiedVisit = true without blocking general travelers)
        List<Booking> userBookings = bookingRepository.findByUser_UserIdOrderByBookingDateDesc(userId);
        Booking eligibleCompleted = userBookings.stream()
                .filter(b -> b.getDestination().getDestinationId().equals(destinationId))
                .filter(b -> b.getStatus() == BookingStatus.COMPLETED)
                .filter(b -> !reviewRepository.existsByBooking_BookingId(b.getBookingId()))
                .findFirst()
                .orElse(null);

        Review review = new Review();
        review.setUser(user);
        review.setDestination(destination);
        if (eligibleCompleted != null) {
            review.setTravelPackage(eligibleCompleted.getTravelPackage());
            review.setBooking(eligibleCompleted);
            review.setVerifiedVisit(Boolean.TRUE);
        } else {
            review.setVerifiedVisit(Boolean.FALSE);
        }
        applyReviewFields(review, request);

        review = reviewRepository.save(review);
        recomputeDestinationRating(destination);
        return toDTO(review);
    }

    @Override
    @Transactional
    public ReviewDTO updateDestinationReview(Integer userId, Integer destinationId, ReviewRequest request) {
        validateRating(request != null ? request.getRating() : null);
        List<Review> existing = reviewRepository
                .findAllByUser_UserIdAndDestination_DestinationIdOrderByCreatedAtDesc(userId, destinationId);
        if (existing.isEmpty()) {
            throw new ResourceNotFoundException("You have not submitted a review for this destination yet.");
        }
        Review review = existing.get(0);
        applyReviewFields(review, request);
        review = reviewRepository.save(review);
        recomputeDestinationRating(review.getDestination());
        return toDTO(review);
    }

    @Override
    @Transactional
    public ReviewDTO updateReviewById(Integer userId, Integer reviewId, ReviewRequest request) {
        validateRating(request != null ? request.getRating() : null);
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        if (!review.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You can only edit your own review.");
        }
        applyReviewFields(review, request);
        review = reviewRepository.save(review);
        recomputeDestinationRating(review.getDestination());
        return toDTO(review);
    }

    @Override
    @Transactional
    public ReviewDTO submitBookingReview(Integer userId, Integer bookingId, Integer rating, String comment) {
        return submitBookingReview(userId, bookingId, new ReviewRequest(rating, comment));
    }

    @Override
    @Transactional
    public ReviewDTO submitBookingReview(Integer userId, Integer bookingId, ReviewRequest request) {
        validateRating(request != null ? request.getRating() : null);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        if (!booking.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You can only review your own completed bookings.");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new BadRequestException("Reviews can only be submitted after a booking is completed.");
        }
        if (reviewRepository.existsByBooking_BookingId(bookingId)) {
            throw new ConflictException("A review has already been submitted for this booking.");
        }

        Review review = new Review();
        review.setUser(booking.getUser());
        review.setDestination(booking.getDestination());
        review.setTravelPackage(booking.getTravelPackage());
        review.setBooking(booking);
        review.setVerifiedVisit(Boolean.TRUE);
        applyReviewFields(review, request);

        review = reviewRepository.save(review);
        recomputeDestinationRating(booking.getDestination());
        return toDTO(review);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewDTO> getReviewsForDestination(Integer destinationId) {
        return getReviewsForDestination(destinationId, "recent");
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewDTO> getReviewsForDestination(Integer destinationId, String sortBy) {
        if (!destinationRepository.existsById(destinationId)) {
            throw new DestinationNotFoundException("Destination not found with id: " + destinationId);
        }
        String sort = sortBy != null ? sortBy.trim().toLowerCase() : "recent";
        List<Review> list = switch (sort) {
            case "highest", "rating_desc" -> reviewRepository.findByDestination_DestinationIdOrderByRatingDescCreatedAtDesc(destinationId);
            case "lowest", "rating_asc" -> reviewRepository.findByDestination_DestinationIdOrderByRatingAscCreatedAtDesc(destinationId);
            case "helpful" -> reviewRepository.findByDestination_DestinationIdOrderByHelpfulCountDescCreatedAtDesc(destinationId);
            default -> reviewRepository.findByDestination_DestinationIdOrderByCreatedAtDesc(destinationId);
        };
        return list.stream().map(this::toDTO).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getReviewSummaryForDestination(Integer destinationId) {
        if (!destinationRepository.existsById(destinationId)) {
            throw new DestinationNotFoundException("Destination not found with id: " + destinationId);
        }
        List<Review> reviews = reviewRepository.findByDestination_DestinationIdOrderByCreatedAtDesc(destinationId);
        int total = reviews.size();
        int recommendedCount = 0;
        int notRecommendedCount = 0;
        int verifiedCount = 0;
        int[] counts = new int[6];
        double sum = 0.0;

        for (Review r : reviews) {
            int rating = r.getRating() != null ? Math.max(1, Math.min(5, r.getRating())) : 5;
            counts[rating]++;
            sum += rating;
            if (Boolean.TRUE.equals(r.getRecommended())) {
                recommendedCount++;
            } else {
                notRecommendedCount++;
            }
            if (Boolean.TRUE.equals(r.getVerifiedVisit())) {
                verifiedCount++;
            }
        }

        double avg = total > 0 ? Math.round((sum / total) * 10.0) / 10.0 : 0.0;
        Map<String, Integer> dist = new LinkedHashMap<>();
        for (int star = 5; star >= 1; star--) {
            dist.put(String.valueOf(star), counts[star]);
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("averageRating", avg);
        summary.put("totalReviews", total);
        summary.put("recommendedCount", recommendedCount);
        summary.put("notRecommendedCount", notRecommendedCount);
        summary.put("verifiedCount", verifiedCount);
        summary.put("distribution", dist);
        return summary;
    }

    @Override
    @Transactional
    public Map<String, Object> toggleHelpfulVote(Integer reviewId, Integer userId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));

        Optional<ReviewHelpfulVote> existing = helpfulVoteRepository.findByReview_ReviewIdAndUser_UserId(reviewId, userId);
        boolean voted;
        if (existing.isPresent()) {
            helpfulVoteRepository.delete(existing.get());
            review.setHelpfulCount(Math.max(0, review.getHelpfulCount() - 1));
            voted = false;
        } else {
            ReviewHelpfulVote vote = new ReviewHelpfulVote();
            vote.setReview(review);
            vote.setUser(user);
            helpfulVoteRepository.save(vote);
            review.setHelpfulCount(review.getHelpfulCount() + 1);
            voted = true;
        }
        reviewRepository.save(review);
        return Map.of(
                "success", true,
                "reviewId", reviewId,
                "helpfulCount", review.getHelpfulCount(),
                "voted", voted
        );
    }

    @Override
    @Transactional
    public ReviewDTO reportReview(Integer reviewId, Integer userId, String reason) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));

        if (reviewReportRepository.existsByReview_ReviewIdAndUser_UserId(reviewId, userId)) {
            throw new ConflictException("You have already reported this review.");
        }

        String cleanedReason = (reason != null && !reason.isBlank()) ? reason.trim() : "Inappropriate content";
        ReviewReport report = new ReviewReport();
        report.setReview(review);
        report.setUser(user);
        report.setReason(cleanedReason);
        reviewReportRepository.save(report);

        review.setReported(Boolean.TRUE);
        review.setReportCount(review.getReportCount() + 1);
        review.setReportReason(cleanedReason);
        review = reviewRepository.save(review);

        notificationService.notifyAdmins(
                NotificationType.SYSTEM,
                "Review Reported for Moderation",
                "A review for '" + review.getDestination().getName() + "' was reported: " + cleanedReason,
                review.getReviewId(),
                "REVIEW"
        );
        return toDTO(review);
    }

    @Override
    @Transactional
    public ReviewDTO dismissReviewReport(Integer reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        reviewReportRepository.deleteByReview_ReviewId(reviewId);
        review.setReported(Boolean.FALSE);
        review.setReportCount(0);
        review.setReportReason(null);
        return toDTO(reviewRepository.save(review));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewDTO> getRecentPublicReviews() {
        return reviewRepository.findTop10ByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewDTO> getMyReviews(Integer userId) {
        return reviewRepository.findByUser_UserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewDTO> getAllReviewsAdmin() {
        return reviewRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional
    public void deleteReview(Integer userId, Integer destinationId) {
        List<Review> existing = reviewRepository
                .findAllByUser_UserIdAndDestination_DestinationIdOrderByCreatedAtDesc(userId, destinationId);
        if (existing.isEmpty()) {
            throw new ResourceNotFoundException("You have not reviewed this destination.");
        }
        Review review = existing.get(0);
        deleteReviewInternal(review);
    }

    @Override
    @Transactional
    public void deleteReviewById(Integer reviewId, Integer actorId, boolean isAdmin) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        if (!isAdmin && !review.getUser().getUserId().equals(actorId)) {
            throw new ForbiddenException("You can only delete your own review.");
        }
        deleteReviewInternal(review);
    }

    private void deleteReviewInternal(Review review) {
        Destination destination = review.getDestination();
        helpfulVoteRepository.deleteByReview_ReviewId(review.getReviewId());
        reviewReportRepository.deleteByReview_ReviewId(review.getReviewId());
        reviewRepository.delete(review);
        reviewRepository.flush();
        recomputeDestinationRating(destination);
    }

    private void applyReviewFields(Review review, ReviewRequest req) {
        review.setRating(req.getRating());
        review.setComment(req.getComment() != null ? req.getComment().trim() : null);
        review.setRecommended(req.getRecommended() != null ? req.getRecommended() : Boolean.TRUE);
        review.setRecommendationReason(
                req.getRecommendationReason() != null && !req.getRecommendationReason().isBlank()
                        ? req.getRecommendationReason().trim()
                        : null
        );
        review.setAspectNotes(
                req.getAspectNotes() != null && !req.getAspectNotes().isBlank()
                        ? req.getAspectNotes().trim()
                        : null
        );
    }

    private void validateRating(Integer rating) {
        if (rating == null || rating < 1 || rating > 5) {
            throw new IllegalArgumentException("Rating must be between 1 and 5.");
        }
    }

    private void recomputeDestinationRating(Destination destination) {
        Double avg = reviewRepository.findAverageRatingByDestinationId(destination.getDestinationId());
        destination.setRating(avg != null ? Math.round(avg * 10.0) / 10.0 : 0.0);
        destinationRepository.save(destination);
    }

    private ReviewDTO toDTO(Review review) {
        ReviewDTO dto = new ReviewDTO(
                review.getReviewId(),
                review.getUser().getUserId(),
                review.getUser().getName(),
                review.getDestination().getDestinationId(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt(),
                review.getUpdatedAt()
        );
        dto.setDestinationName(review.getDestination().getName());
        dto.setRecommended(review.getRecommended());
        dto.setRecommendationReason(review.getRecommendationReason());
        dto.setAspectNotes(review.getAspectNotes());
        dto.setVerifiedVisit(review.getVerifiedVisit());
        dto.setHelpfulCount(review.getHelpfulCount());
        dto.setReported(review.getReported());
        dto.setReportCount(review.getReportCount());
        dto.setReportReason(review.getReportReason());
        if (review.getTravelPackage() != null) {
            dto.setPackageId(review.getTravelPackage().getPackageId());
            dto.setPackageName(review.getTravelPackage().getName());
        }
        if (review.getBooking() != null) {
            dto.setBookingId(review.getBooking().getBookingId());
        }
        return dto;
    }
}
