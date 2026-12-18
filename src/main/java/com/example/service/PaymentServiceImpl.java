package com.example.service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.util.List;

import org.json.JSONObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.BookingDTO;
import com.example.dto.PaymentDTO;
import com.example.dto.PaymentOrderResponse;
import com.example.dto.PaymentVerificationRequest;
import com.example.dto.RefundDTO;
import com.example.enums.BookingStatus;
import com.example.enums.NotificationType;
import com.example.enums.PaymentStatus;
import com.example.enums.RefundStatus;
import com.example.exception.BadRequestException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.Payment;
import com.example.model.Refund;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.PaymentRepository;
import com.example.repository.RefundRepository;

@Service
public class PaymentServiceImpl implements PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentServiceImpl.class);

    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;
    private final DestinationRepository destinationRepository;
    private final BookingService bookingService;
    private final NotificationService notificationService;
    private final RazorpayGateway razorpayGateway;

    public PaymentServiceImpl(
            BookingRepository bookingRepository,
            PaymentRepository paymentRepository,
            RefundRepository refundRepository,
            DestinationRepository destinationRepository,
            BookingService bookingService,
            NotificationService notificationService,
            RazorpayGateway razorpayGateway) {
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
        this.destinationRepository = destinationRepository;
        this.bookingService = bookingService;
        this.notificationService = notificationService;
        this.razorpayGateway = razorpayGateway;
    }

    @Override
    @Transactional
    public PaymentOrderResponse createOrder(Integer bookingId, Integer userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (!booking.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You can only pay for your own bookings.");
        }
        if (booking.getStatus() == BookingStatus.CONFIRMED || booking.getStatus() == BookingStatus.COMPLETED) {
            throw new BadRequestException("This booking is already paid and confirmed.");
        }
        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.REFUNDED) {
            throw new BadRequestException("Cancelled bookings cannot be paid.");
        }
        if (booking.getPaymentExpiresAt() != null
                && booking.getPaymentExpiresAt().before(new Timestamp(System.currentTimeMillis()))) {
            throw new BadRequestException("Reservation payment window has expired. Please create a new booking.");
        }

        BigDecimal amount = booking.getTotalAmount();
        long amountInPaise = amount.multiply(BigDecimal.valueOf(100)).longValueExact();
        String receipt = booking.getBookingReference() != null
                ? booking.getBookingReference()
                : "TRV-" + booking.getBookingId();

        String razorpayOrderId = razorpayGateway.createOrder(amountInPaise, "INR", receipt);

        Payment payment = new Payment();
        payment.setBooking(booking);
        payment.setUser(booking.getUser());
        payment.setAmount(amount);
        payment.setCurrency("INR");
        payment.setGateway("RAZORPAY");
        payment.setRazorpayOrderId(razorpayOrderId);
        payment.setStatus(PaymentStatus.CREATED);
        Payment saved = paymentRepository.save(payment);

        PaymentOrderResponse resp = new PaymentOrderResponse();
        resp.setPaymentId(saved.getPaymentId());
        resp.setBookingId(booking.getBookingId());
        resp.setBookingReference(receipt);
        resp.setRazorpayOrderId(razorpayOrderId);
        resp.setRazorpayKeyId(razorpayGateway.getKeyId());
        resp.setAmount(amount);
        resp.setAmountInPaise(amountInPaise);
        resp.setCurrency("INR");
        resp.setCustomerName(booking.getContactName() != null ? booking.getContactName() : booking.getUser().getName());
        resp.setCustomerEmail(booking.getContactEmail() != null ? booking.getContactEmail() : booking.getUser().getEmail());
        resp.setCustomerPhone(booking.getContactPhone() != null ? booking.getContactPhone() : booking.getUser().getMobile());
        resp.setDescription(booking.getTravelPackage() != null
                ? booking.getTravelPackage().getName()
                : booking.getDestination().getName());
        return resp;
    }

    @Override
    @Transactional
    public BookingDTO verifyPayment(PaymentVerificationRequest request, Integer userId) {
        Payment payment = paymentRepository.findByRazorpayOrderIdForUpdate(request.getRazorpayOrderId().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Payment order not found"));

        if (!payment.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You do not own this payment order.");
        }
        if (!payment.getBooking().getBookingId().equals(request.getBookingId())) {
            throw new BadRequestException("Order does not match the specified booking.");
        }

        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            return bookingService.getBookingById(payment.getBooking().getBookingId(), userId, false);
        }

        boolean signatureValid = razorpayGateway.verifyPaymentSignature(
                request.getRazorpayOrderId().trim(),
                request.getRazorpayPaymentId().trim(),
                request.getRazorpaySignature().trim()
        );

        if (!signatureValid) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setRazorpayPaymentId(request.getRazorpayPaymentId().trim());
            payment.setFailureReason("Razorpay signature verification failed.");
            paymentRepository.save(payment);

            Booking booking = payment.getBooking();
            booking.setStatus(BookingStatus.PAYMENT_FAILED);
            bookingRepository.save(booking);

            notificationService.notifyUser(
                    booking.getUser(),
                    NotificationType.PAYMENT_FAILED,
                    "Payment Verification Failed",
                    "Payment verification failed for booking " + booking.getBookingReference() + ".",
                    booking.getBookingId(),
                    "BOOKING",
                    true
            );
            throw new BadRequestException("Payment signature verification failed.");
        }

        markPaymentCaptured(payment, request.getRazorpayPaymentId().trim(), request.getRazorpaySignature().trim(), request.getPaymentMethod());
        return bookingService.getBookingById(payment.getBooking().getBookingId(), userId, false);
    }

    @Override
    @Transactional
    public PaymentDTO recordFailure(Integer bookingId, String razorpayOrderId, String reason, Integer userId) {
        Payment payment = paymentRepository.findByRazorpayOrderIdForUpdate(razorpayOrderId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment order not found"));
        if (!payment.getUser().getUserId().equals(userId) || !payment.getBooking().getBookingId().equals(bookingId)) {
            throw new ForbiddenException("Cannot modify this payment record.");
        }
        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            return toDTO(payment);
        }
        payment.setStatus(PaymentStatus.FAILED);
        payment.setFailureReason(reason != null && !reason.isBlank() ? reason.trim() : "Payment failed at gateway.");
        Payment saved = paymentRepository.save(payment);

        Booking booking = payment.getBooking();
        booking.setStatus(BookingStatus.PAYMENT_FAILED);
        bookingRepository.save(booking);

        notificationService.notifyUser(
                booking.getUser(),
                NotificationType.PAYMENT_FAILED,
                "Payment Failed: " + booking.getBookingReference(),
                "Your payment for " + booking.getBookingReference() + " failed. Reason: " + saved.getFailureReason(),
                booking.getBookingId(),
                "BOOKING",
                true
        );

        return toDTO(saved);
    }

    @Override
    @Transactional
    public void handleWebhook(String rawPayload, String signatureHeader, String eventIdHeader) {
        if (!razorpayGateway.verifyWebhookSignature(rawPayload, signatureHeader)) {
            throw new ForbiddenException("Invalid Razorpay webhook signature.");
        }

        JSONObject root = new JSONObject(rawPayload);
        String eventType = root.optString("event", "");
        String eventId = (eventIdHeader != null && !eventIdHeader.isBlank())
                ? eventIdHeader.trim()
                : eventType + ":" + root.optLong("created_at", 0L);

        // Duplicate webhook protection
        if (paymentRepository.findByWebhookEventId(eventId).isPresent()) {
            log.info("Ignoring duplicate Razorpay webhook eventId={}", eventId);
            return;
        }

        JSONObject payload = root.optJSONObject("payload");
        if (payload == null) return;

        JSONObject paymentWrapper = payload.optJSONObject("payment");
        JSONObject paymentEntity = paymentWrapper != null ? paymentWrapper.optJSONObject("entity") : null;
        if (paymentEntity == null) return;

        String orderId = paymentEntity.optString("order_id", "");
        String paymentId = paymentEntity.optString("id", "");
        String method = paymentEntity.optString("method", null);

        if (orderId.isBlank()) return;
        Payment payment = paymentRepository.findByRazorpayOrderIdForUpdate(orderId).orElse(null);
        if (payment == null) return;

        payment.setWebhookEventId(eventId);
        try {
            if ("payment.captured".equalsIgnoreCase(eventType) || "order.paid".equalsIgnoreCase(eventType)) {
                if (payment.getStatus() != PaymentStatus.CAPTURED) {
                    markPaymentCaptured(payment, paymentId, signatureHeader, method);
                } else {
                    paymentRepository.save(payment);
                }
            } else if ("payment.failed".equalsIgnoreCase(eventType)) {
                if (payment.getStatus() != PaymentStatus.CAPTURED) {
                    payment.setStatus(PaymentStatus.FAILED);
                    payment.setRazorpayPaymentId(paymentId);
                    payment.setFailureReason(paymentEntity.optString("error_description", "Payment failed via webhook."));
                    paymentRepository.save(payment);

                    Booking booking = payment.getBooking();
                    booking.setStatus(BookingStatus.PAYMENT_FAILED);
                    bookingRepository.save(booking);
                }
            }
        } catch (DataIntegrityViolationException dup) {
            log.info("Ignoring concurrent duplicate Razorpay webhook eventId={}", eventId);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentDTO> getMyPayments(Integer userId) {
        return paymentRepository.findByUser_UserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentDTO> getAllPaymentsAdmin() {
        return paymentRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<RefundDTO> getMyRefunds(Integer userId) {
        return refundRepository.findByBooking_User_UserIdOrderByRequestedAtDesc(userId)
                .stream()
                .map(this::toRefundDTO)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<RefundDTO> getAllRefundsAdmin() {
        return refundRepository.findAllByOrderByRequestedAtDesc()
                .stream()
                .map(this::toRefundDTO)
                .toList();
    }

    @Override
    @Transactional
    public RefundDTO processRefund(Integer refundId, Integer adminId, String adminNotes) {
        Refund refund = refundRepository.findById(refundId)
                .orElseThrow(() -> new ResourceNotFoundException("Refund record not found"));

        if (refund.getStatus() != RefundStatus.REQUESTED) {
            throw new BadRequestException("Refund is already in status: " + refund.getStatus());
        }

        Payment payment = refund.getPayment();
        if (payment.getStatus() != PaymentStatus.CAPTURED) {
            throw new BadRequestException("Only captured payments can be refunded.");
        }
        if (payment.getRazorpayPaymentId() == null || payment.getRazorpayPaymentId().isBlank()) {
            throw new BadRequestException("Missing gateway payment reference for refund.");
        }

        String razorpayRefundId = razorpayGateway.createRefund(
                payment.getRazorpayPaymentId(),
                refund.getAmount(),
                adminNotes != null ? adminNotes : refund.getReason()
        );

        refund.setRazorpayRefundId(razorpayRefundId);
        refund.setStatus(RefundStatus.PROCESSED);
        refund.setProcessedByAdminId(adminId);
        refund.setAdminNotes(adminNotes != null ? adminNotes.trim() : "Processed by admin");
        refund.setProcessedAt(new Timestamp(System.currentTimeMillis()));
        Refund savedRefund = refundRepository.save(refund);

        payment.setStatus(PaymentStatus.REFUNDED);
        paymentRepository.save(payment);

        Booking booking = refund.getBooking();
        booking.setStatus(BookingStatus.REFUNDED);
        bookingRepository.save(booking);

        notificationService.notifyUser(
                booking.getUser(),
                NotificationType.REFUND_PROCESSED,
                "Refund Processed: " + booking.getBookingReference(),
                "Your refund of ₹" + refund.getAmount().toPlainString() + " for booking "
                        + booking.getBookingReference() + " has been processed (Ref: " + razorpayRefundId + ").",
                booking.getBookingId(),
                "REFUND",
                true
        );

        return toRefundDTO(savedRefund);
    }

    @Override
    @Transactional
    public RefundDTO rejectRefund(Integer refundId, Integer adminId, String adminNotes) {
        if (adminNotes == null || adminNotes.isBlank()) {
            throw new BadRequestException("Rejection note is required.");
        }
        Refund refund = refundRepository.findById(refundId)
                .orElseThrow(() -> new ResourceNotFoundException("Refund record not found"));
        if (refund.getStatus() != RefundStatus.REQUESTED) {
            throw new BadRequestException("Refund has already been handled.");
        }

        refund.setStatus(RefundStatus.REJECTED);
        refund.setProcessedByAdminId(adminId);
        refund.setAdminNotes(adminNotes.trim());
        refund.setProcessedAt(new Timestamp(System.currentTimeMillis()));
        Refund saved = refundRepository.save(refund);

        Booking booking = refund.getBooking();
        booking.setStatus(BookingStatus.CANCELLED);
        bookingRepository.save(booking);

        notificationService.notifyUser(
                booking.getUser(),
                NotificationType.REFUND_PROCESSED,
                "Refund Request Update: " + booking.getBookingReference(),
                "Your refund request for booking " + booking.getBookingReference() + " was declined. Note: " + adminNotes.trim(),
                booking.getBookingId(),
                "REFUND",
                true
        );

        return toRefundDTO(saved);
    }

    private void markPaymentCaptured(Payment payment, String razorpayPaymentId, String signature, String method) {
        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            return;
        }
        payment.setRazorpayPaymentId(razorpayPaymentId);
        payment.setRazorpaySignature(signature);
        payment.setPaymentMethod(method);
        payment.setStatus(PaymentStatus.CAPTURED);
        payment.setFailureReason(null);
        payment.setPaidAt(new Timestamp(System.currentTimeMillis()));
        paymentRepository.save(payment);

        Booking booking = payment.getBooking();
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setPaymentExpiresAt(null);
        bookingRepository.save(booking);

        Destination dest = booking.getDestination();
        dest.setPopularityScore(dest.getPopularityScore() + 1);
        destinationRepository.save(dest);

        notificationService.notifyUser(
                booking.getUser(),
                NotificationType.BOOKING_CONFIRMED,
                "Booking Confirmed: " + booking.getBookingReference(),
                "Your booking " + booking.getBookingReference() + " for "
                        + (booking.getTravelPackage() != null ? booking.getTravelPackage().getName() : dest.getName())
                        + " is confirmed! Paid ₹" + payment.getAmount().toPlainString() + ".",
                booking.getBookingId(),
                "BOOKING",
                true
        );
    }

    private PaymentDTO toDTO(Payment p) {
        PaymentDTO dto = new PaymentDTO();
        dto.setPaymentId(p.getPaymentId());
        dto.setBookingId(p.getBooking().getBookingId());
        dto.setBookingReference(p.getBooking().getBookingReference());
        dto.setUserId(p.getUser().getUserId());
        dto.setUserName(p.getUser().getName());
        dto.setUserEmail(p.getUser().getEmail());
        dto.setDestinationName(p.getBooking().getDestination().getName());
        if (p.getBooking().getTravelPackage() != null) {
            dto.setPackageName(p.getBooking().getTravelPackage().getName());
        }
        dto.setAmount(p.getAmount());
        dto.setCurrency(p.getCurrency());
        dto.setGateway(p.getGateway());
        dto.setRazorpayOrderId(p.getRazorpayOrderId());
        dto.setRazorpayPaymentId(p.getRazorpayPaymentId());
        dto.setStatus(p.getStatus().name());
        dto.setPaymentMethod(p.getPaymentMethod());
        dto.setFailureReason(p.getFailureReason());
        dto.setPaidAt(p.getPaidAt());
        dto.setCreatedAt(p.getCreatedAt());
        return dto;
    }

    private RefundDTO toRefundDTO(Refund r) {
        RefundDTO dto = new RefundDTO();
        dto.setRefundId(r.getRefundId());
        dto.setBookingId(r.getBooking().getBookingId());
        dto.setBookingReference(r.getBooking().getBookingReference());
        dto.setPaymentId(r.getPayment().getPaymentId());
        dto.setRazorpayPaymentId(r.getPayment().getRazorpayPaymentId());
        dto.setUserName(r.getBooking().getUser().getName());
        dto.setUserEmail(r.getBooking().getUser().getEmail());
        dto.setPackageName(r.getBooking().getTravelPackage() != null
                ? r.getBooking().getTravelPackage().getName()
                : r.getBooking().getDestination().getName());
        dto.setAmount(r.getAmount());
        dto.setReason(r.getReason());
        dto.setRazorpayRefundId(r.getRazorpayRefundId());
        dto.setStatus(r.getStatus().name());
        dto.setAdminNotes(r.getAdminNotes());
        dto.setRequestedAt(r.getRequestedAt());
        dto.setProcessedAt(r.getProcessedAt());
        return dto;
    }
}
