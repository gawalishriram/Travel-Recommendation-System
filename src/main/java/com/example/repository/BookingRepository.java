package com.example.repository;

import java.sql.Timestamp;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.enums.BookingStatus;
import com.example.model.Booking;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Integer> {

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "departure"})
    List<Booking> findByUser_UserIdOrderByBookingDateDesc(Integer userId);

    Optional<Booking> findByBookingIdAndUser_UserId(Integer bookingId, Integer userId);

    @EntityGraph(attributePaths = {"user", "destination", "travelPackage", "departure"})
    List<Booking> findAllByOrderByBookingDateDesc();

    List<Booking> findByStatusAndPaymentExpiresAtBefore(BookingStatus status, Timestamp cutoff);

    long countByStatus(BookingStatus status);

    boolean existsByUser_UserIdAndDestination_DestinationIdAndStatusIn(
            Integer userId, Integer destinationId, Collection<BookingStatus> statuses);

    boolean existsByUser_UserIdAndTravelPackage_PackageIdAndStatusIn(
            Integer userId, Integer packageId, Collection<BookingStatus> statuses);

    @Query("SELECT FUNCTION('DATE_FORMAT', b.bookingDate, '%Y-%m') AS monthKey, COUNT(b) " +
           "FROM Booking b GROUP BY FUNCTION('DATE_FORMAT', b.bookingDate, '%Y-%m') ORDER BY monthKey ASC")
    List<Object[]> countMonthlyBookings();

    @Query("SELECT b.status, COUNT(b) FROM Booking b GROUP BY b.status")
    List<Object[]> countBookingsByStatus();

    @Query("SELECT d.destinationId, d.name, COUNT(b) AS cnt FROM Booking b JOIN b.destination d " +
           "WHERE b.status IN :activeStatuses " +
           "GROUP BY d.destinationId, d.name ORDER BY cnt DESC")
    List<Object[]> findTopBookedDestinations(@Param("activeStatuses") Collection<BookingStatus> activeStatuses);
}
