package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.model.Review;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Integer> {

    List<Review> findByDestination_DestinationIdOrderByCreatedAtDesc(Integer destinationId);

    List<Review> findByUser_UserIdOrderByCreatedAtDesc(Integer userId);

    List<Review> findAllByOrderByCreatedAtDesc();

    List<Review> findTop10ByOrderByCreatedAtDesc();

    Optional<Review> findByUser_UserIdAndDestination_DestinationId(Integer userId, Integer destinationId);

    Optional<Review> findByBooking_BookingId(Integer bookingId);

    boolean existsByBooking_BookingId(Integer bookingId);

    @Query("SELECT AVG(r.rating) FROM Review r WHERE r.destination.destinationId = :destinationId")
    Double findAverageRatingByDestinationId(@Param("destinationId") Integer destinationId);

    long countByDestination_DestinationId(Integer destinationId);

    @Query("SELECT r.destination.destinationId, COUNT(r) FROM Review r WHERE r.destination.destinationId IN :destinationIds GROUP BY r.destination.destinationId")
    List<Object[]> countReviewsByDestinationIds(@Param("destinationIds") List<Integer> destinationIds);

    @Query("SELECT r.booking.bookingId FROM Review r WHERE r.booking.bookingId IN :bookingIds")
    List<Integer> findReviewedBookingIds(@Param("bookingIds") List<Integer> bookingIds);
}
