package com.example.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.enums.PaymentStatus;
import com.example.model.Payment;

import jakarta.persistence.LockModeType;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Integer> {

    Optional<Payment> findByRazorpayOrderId(String razorpayOrderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.razorpayOrderId = :orderId")
    Optional<Payment> findByRazorpayOrderIdForUpdate(@Param("orderId") String orderId);

    Optional<Payment> findByRazorpayPaymentId(String razorpayPaymentId);

    Optional<Payment> findByWebhookEventId(String webhookEventId);

    List<Payment> findByBooking_BookingIdOrderByCreatedAtDesc(Integer bookingId);

    List<Payment> findByBooking_BookingIdInOrderByCreatedAtDesc(List<Integer> bookingIds);

    Optional<Payment> findFirstByBooking_BookingIdAndStatusOrderByPaidAtDesc(
            Integer bookingId, PaymentStatus status);

    List<Payment> findByUser_UserIdOrderByCreatedAtDesc(Integer userId);

    List<Payment> findAllByOrderByCreatedAtDesc();

    long countByStatus(PaymentStatus status);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.status = :status")
    BigDecimal sumAmountByStatus(@Param("status") PaymentStatus status);

    @Query("SELECT FUNCTION('DATE_FORMAT', p.paidAt, '%Y-%m') AS monthKey, COALESCE(SUM(p.amount), 0) " +
           "FROM Payment p WHERE p.status = com.example.enums.PaymentStatus.CAPTURED AND p.paidAt IS NOT NULL " +
           "GROUP BY FUNCTION('DATE_FORMAT', p.paidAt, '%Y-%m') ORDER BY monthKey ASC")
    List<Object[]> sumMonthlyRevenue();
}
