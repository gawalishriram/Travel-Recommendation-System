package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.model.Review;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Integer> {

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findByDestination_DestinationIdOrderByCreatedAtDesc(Integer destinationId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    Page<Review> findByDestination_DestinationIdOrderByCreatedAtDesc(Integer destinationId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findByDestination_DestinationIdOrderByRatingDescCreatedAtDesc(Integer destinationId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    Page<Review> findByDestination_DestinationIdOrderByRatingDescCreatedAtDesc(Integer destinationId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findByDestination_DestinationIdOrderByRatingAscCreatedAtDesc(Integer destinationId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    Page<Review> findByDestination_DestinationIdOrderByRatingAscCreatedAtDesc(Integer destinationId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findByDestination_DestinationIdOrderByHelpfulCountDescCreatedAtDesc(Integer destinationId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    Page<Review> findByDestination_DestinationIdOrderByHelpfulCountDescCreatedAtDesc(Integer destinationId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findTop10ByDestination_CreatedBy_UserIdOrderByCreatedAtDesc(Integer contributorUserId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findByUser_UserIdOrderByCreatedAtDesc(Integer userId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    List<Review> findTop10ByOrderByCreatedAtDesc();

    Optional<Review> findByUser_UserIdAndDestination_DestinationId(Integer userId, Integer destinationId);

    List<Review> findAllByUser_UserIdAndDestination_DestinationIdOrderByCreatedAtDesc(Integer userId, Integer destinationId);

    Optional<Review> findByBooking_BookingId(Integer bookingId);

    boolean existsByBooking_BookingId(Integer bookingId);

    @Query("SELECT AVG(r.rating) FROM Review r WHERE r.destination.destinationId = :destinationId")
    Double findAverageRatingByDestinationId(@Param("destinationId") Integer destinationId);

    long countByDestination_DestinationId(Integer destinationId);

    @Query("SELECT r.destination.destinationId, COUNT(r) FROM Review r WHERE r.destination.destinationId IN :destinationIds GROUP BY r.destination.destinationId")
    List<Object[]> countReviewsByDestinationIds(@Param("destinationIds") List<Integer> destinationIds);

    @Query("SELECT r.booking.bookingId FROM Review r WHERE r.booking.bookingId IN :bookingIds")
    List<Integer> findReviewedBookingIds(@Param("bookingIds") List<Integer> bookingIds);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "booking"})
    @Query("SELECT r FROM Review r WHERE r.destination.destinationId = :destinationId " +
           "AND (:rating IS NULL OR r.rating = :rating) " +
           "AND (:recommended IS NULL OR " +
           "     (:recommended = true AND (r.recommended IS NULL OR r.recommended = true)) OR " +
           "     (:recommended = false AND r.recommended = false)) " +
           "AND (:withPhotos = false OR EXISTS (SELECT 1 FROM ReviewImage ri WHERE ri.review.reviewId = r.reviewId))")
    Page<Review> findFilteredByDestination(
            @Param("destinationId") Integer destinationId,
            @Param("rating") Integer rating,
            @Param("recommended") Boolean recommended,
            @Param("withPhotos") boolean withPhotos,
            Pageable pageable);

    @Query("SELECT COUNT(DISTINCT r.reviewId) FROM Review r WHERE r.destination.destinationId = :destinationId " +
           "AND EXISTS (SELECT 1 FROM ReviewImage ri WHERE ri.review.reviewId = r.reviewId)")
    long countWithPhotosByDestinationId(@Param("destinationId") Integer destinationId);
}
