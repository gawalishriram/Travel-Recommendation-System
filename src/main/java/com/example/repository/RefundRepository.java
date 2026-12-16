package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.enums.RefundStatus;
import com.example.model.Refund;

@Repository
public interface RefundRepository extends JpaRepository<Refund, Integer> {

    List<Refund> findAllByOrderByRequestedAtDesc();

    List<Refund> findByBooking_BookingIdOrderByRequestedAtDesc(Integer bookingId);

    List<Refund> findByBooking_User_UserIdOrderByRequestedAtDesc(Integer userId);

    Optional<Refund> findFirstByBooking_BookingIdAndStatus(Integer bookingId, RefundStatus status);

    long countByStatus(RefundStatus status);
}
