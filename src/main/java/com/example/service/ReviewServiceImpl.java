package com.example.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.ReviewDTO;
import com.example.enums.BookingStatus;
import com.example.exception.BadRequestException;
import com.example.exception.ConflictException;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.Review;
import com.example.model.User;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.UserRepository;

@Service
public class ReviewServiceImpl implements ReviewService {

    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;
    private final DestinationRepository destinationRepository;
    private final BookingRepository bookingRepository;

    public ReviewServiceImpl(
            ReviewRepository reviewRepository,
            UserRepository userRepository,
            DestinationRepository destinationRepository,
            BookingRepository bookingRepository) {
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
        this.destinationRepository = destinationRepository;
        this.bookingRepository = bookingRepository;
    }

    @Override
    @Transactional
    public ReviewDTO addOrUpdateReview(Integer userId, Integer destinationId, Integer rating, String comment) {
        validateRating(rating);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        Destination destination = destinationRepository.findById(destinationId)
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found with id: " + destinationId));

        // Find an unreviewed COMPLETED booking for this user and destination
        List<Booking> userBookings = bookingRepository.findByUser_UserIdOrderByBookingDateDesc(userId);
        Booking eligibleCompleted = userBookings.stream()
                .filter(b -> b.getDestination().getDestinationId().equals(destinationId))
                .filter(b -> b.getStatus() == BookingStatus.COMPLETED)
                .filter(b -> !reviewRepository.existsByBooking_BookingId(b.getBookingId()))
                .findFirst()
                .orElse(null);

        if (eligibleCompleted == null) {
            boolean hasAnyCompleted = userBookings.stream()
                    .anyMatch(b -> b.getDestination().getDestinationId().equals(destinationId)
                            && b.getStatus() == BookingStatus.COMPLETED);
            if (hasAnyCompleted) {
                throw new ConflictException("You have already submitted a review for your completed booking(s) here.");
            }
            throw new ForbiddenException("Only travelers with a completed booking for this destination can submit a review.");
        }

        Review review = new Review();
        review.setUser(user);
        review.setDestination(destination);
        review.setTravelPackage(eligibleCompleted.getTravelPackage());
        review.setBooking(eligibleCompleted);
        review.setRating(rating);
        review.setComment(comment != null ? comment.trim() : null);

        review = reviewRepository.save(review);
        recomputeDestinationRating(destination);
        return toDTO(review);
    }

    @Override
    @Transactional
    public ReviewDTO submitBookingReview(Integer userId, Integer bookingId, Integer rating, String comment) {
        validateRating(rating);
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
        review.setRating(rating);
        review.setComment(comment != null ? comment.trim() : null);

        review = reviewRepository.save(review);
        recomputeDestinationRating(booking.getDestination());
        return toDTO(review);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewDTO> getReviewsForDestination(Integer destinationId) {
        if (!destinationRepository.existsById(destinationId)) {
            throw new DestinationNotFoundException("Destination not found with id: " + destinationId);
        }
        return reviewRepository.findByDestination_DestinationIdOrderByCreatedAtDesc(destinationId)
                .stream()
                .map(this::toDTO)
                .toList();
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
        Review review = reviewRepository.findByUser_UserIdAndDestination_DestinationId(userId, destinationId)
                .orElseThrow(() -> new ResourceNotFoundException("You have not reviewed this destination."));
        Destination destination = review.getDestination();
        reviewRepository.delete(review);
        recomputeDestinationRating(destination);
    }

    @Override
    @Transactional
    public void deleteReviewById(Integer reviewId, Integer actorId, boolean isAdmin) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        if (!isAdmin && !review.getUser().getUserId().equals(actorId)) {
            throw new ForbiddenException("You can only delete your own review.");
        }
        Destination destination = review.getDestination();
        reviewRepository.delete(review);
        recomputeDestinationRating(destination);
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
