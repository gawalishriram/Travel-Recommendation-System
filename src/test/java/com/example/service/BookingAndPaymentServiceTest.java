package com.example.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Optional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.dto.BookingDTO;
import com.example.dto.BookingRequest;
import com.example.dto.PaymentVerificationRequest;
import com.example.enums.ApprovalStatus;
import com.example.enums.BookingStatus;
import com.example.enums.PaymentStatus;
import com.example.exception.BadRequestException;
import com.example.exception.ConflictException;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.PackageDeparture;
import com.example.model.Payment;
import com.example.model.TravelPackage;
import com.example.model.User;
import com.example.repository.BookingRepository;
import com.example.repository.BookingTravelerRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.PackageDepartureRepository;
import com.example.repository.PaymentRepository;
import com.example.repository.RefundRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.TravelPackageRepository;
import com.example.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class BookingAndPaymentServiceTest {

    @Mock private BookingRepository bookingRepository;
    @Mock private UserRepository userRepository;
    @Mock private DestinationRepository destinationRepository;
    @Mock private TravelPackageRepository packageRepository;
    @Mock private PackageDepartureRepository departureRepository;
    @Mock private BookingTravelerRepository travelerRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private RefundRepository refundRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private NotificationService notificationService;

    private BookingServiceImpl bookingService;
    private PaymentServiceImpl paymentService;
    private RazorpayGateway razorpayGateway;

    private static final String TEST_SECRET = "test_razorpay_secret_12345";
    private static final String TEST_WEBHOOK_SECRET = "test_webhook_secret_67890";

    private User traveler;
    private Destination destination;
    private TravelPackage travelPackage;
    private PackageDeparture departure;

    @BeforeEach
    void setUp() {
        bookingService = new BookingServiceImpl(
                bookingRepository, userRepository, destinationRepository, packageRepository,
                departureRepository, travelerRepository, paymentRepository, refundRepository,
                reviewRepository, notificationService, 15);

        razorpayGateway = new RazorpayGateway("rzp_test_key123", TEST_SECRET, TEST_WEBHOOK_SECRET);
        paymentService = new PaymentServiceImpl(
                bookingRepository, paymentRepository, refundRepository, destinationRepository,
                bookingService, notificationService, razorpayGateway);

        traveler = new User();
        traveler.setUserId(5);
        traveler.setName("Rahul Traveler");
        traveler.setEmail("rahul@example.com");
        traveler.setMobile("9876543210");

        destination = new Destination();
        destination.setDestinationId(1);
        destination.setName("Manali");
        destination.setApprovalStatus(ApprovalStatus.APPROVED);
        destination.setActive(true);
        destination.setPopularityScore(10);

        travelPackage = new TravelPackage();
        travelPackage.setPackageId(11);
        travelPackage.setName("Manali Adventure");
        travelPackage.setDestination(destination);
        travelPackage.setPricePerPerson(BigDecimal.valueOf(12000));
        travelPackage.setDays(5);
        travelPackage.setNights(4);
        travelPackage.setMaxTravelers(6);
        travelPackage.setApprovalStatus(ApprovalStatus.APPROVED);
        travelPackage.setActive(true);

        departure = new PackageDeparture();
        departure.setDepartureId(100);
        departure.setTravelPackage(travelPackage);
        departure.setDepartureDate(LocalDate.now().plusDays(14));
        departure.setTotalCapacity(10);
        departure.setAvailableSeats(4);
        departure.setActive(true);
    }

    @Test
    void bookingCalculatesTotalAmountOnBackendAndReservesSeats() {
        BookingRequest req = new BookingRequest();
        req.setPackageId(11);
        req.setDepartureId(100);
        req.setNumberOfTravelers(2);

        when(userRepository.findById(5)).thenReturn(Optional.of(traveler));
        when(packageRepository.findById(11)).thenReturn(Optional.of(travelPackage));
        when(departureRepository.findByIdForUpdate(100)).thenReturn(Optional.of(departure));
        when(departureRepository.reserveSeatsAtomically(100, 2)).thenReturn(1);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> {
            Booking b = inv.getArgument(0);
            b.setBookingId(77);
            return b;
        });
        when(bookingRepository.findById(77)).thenAnswer(inv -> {
            Booking b = new Booking();
            b.setBookingId(77);
            b.setBookingReference("TRV-TEST77");
            b.setUser(traveler);
            b.setDestination(destination);
            b.setTravelPackage(travelPackage);
            b.setDeparture(departure);
            b.setTravelDate(departure.getDepartureDate());
            b.setNumberOfTravelers(2);
            b.setPricePerPerson(BigDecimal.valueOf(12000));
            b.setTotalAmount(BigDecimal.valueOf(24000));
            b.setStatus(BookingStatus.PENDING_PAYMENT);
            return Optional.of(b);
        });

        BookingDTO dto = bookingService.createBooking(5, req);

        assertEquals(0, BigDecimal.valueOf(24000).compareTo(dto.getTotalAmount()));
        assertEquals("PENDING_PAYMENT", dto.getStatus());
        verify(departureRepository).reserveSeatsAtomically(100, 2);
    }

    @Test
    void overbookingThrowsConflictExceptionWhenAtomicReserveFails() {
        BookingRequest req = new BookingRequest();
        req.setPackageId(11);
        req.setDepartureId(100);
        req.setNumberOfTravelers(5);

        when(userRepository.findById(5)).thenReturn(Optional.of(traveler));
        when(packageRepository.findById(11)).thenReturn(Optional.of(travelPackage));
        when(departureRepository.findByIdForUpdate(100)).thenReturn(Optional.of(departure));
        when(departureRepository.reserveSeatsAtomically(100, 5)).thenReturn(0);

        assertThrows(ConflictException.class, () -> bookingService.createBooking(5, req));
        verify(bookingRepository, never()).save(any());
    }

    @Test
    void razorpayPaymentVerificationConfirmsValidSignatureAndRejectsInvalid() throws Exception {
        Booking booking = new Booking();
        booking.setBookingId(88);
        booking.setBookingReference("TRV-PAY88");
        booking.setUser(traveler);
        booking.setDestination(destination);
        booking.setTravelPackage(travelPackage);
        booking.setTravelDate(LocalDate.now().plusDays(14));
        booking.setNumberOfTravelers(2);
        booking.setTotalAmount(BigDecimal.valueOf(24000));
        booking.setStatus(BookingStatus.PENDING_PAYMENT);

        Payment payment = new Payment();
        payment.setPaymentId(500);
        payment.setBooking(booking);
        payment.setUser(traveler);
        payment.setAmount(BigDecimal.valueOf(24000));
        payment.setRazorpayOrderId("order_test_88");
        payment.setStatus(PaymentStatus.CREATED);

        when(paymentRepository.findByRazorpayOrderIdForUpdate("order_test_88")).thenReturn(Optional.of(payment));
        when(bookingRepository.findById(88)).thenReturn(Optional.of(booking));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(destinationRepository.save(any(Destination.class))).thenAnswer(inv -> inv.getArgument(0));

        // 1. Invalid signature must fail and NOT confirm booking
        PaymentVerificationRequest badReq = new PaymentVerificationRequest();
        badReq.setBookingId(88);
        badReq.setRazorpayOrderId("order_test_88");
        badReq.setRazorpayPaymentId("pay_test_88");
        badReq.setRazorpaySignature("invalid_signature");

        assertThrows(BadRequestException.class, () -> paymentService.verifyPayment(badReq, 5));
        assertEquals(BookingStatus.PAYMENT_FAILED, booking.getStatus());

        // 2. Valid HMAC-SHA256 signature must confirm booking
        String validSig = hmacSha256("order_test_88|pay_test_88", TEST_SECRET);
        PaymentVerificationRequest goodReq = new PaymentVerificationRequest();
        goodReq.setBookingId(88);
        goodReq.setRazorpayOrderId("order_test_88");
        goodReq.setRazorpayPaymentId("pay_test_88");
        goodReq.setRazorpaySignature(validSig);

        BookingDTO confirmed = paymentService.verifyPayment(goodReq, 5);
        assertEquals("CONFIRMED", confirmed.getStatus());
        assertEquals(PaymentStatus.CAPTURED, payment.getStatus());
    }

    @Test
    void duplicateWebhookEventIsIgnoredIdempotently() throws Exception {
        String payload = "{\"event\":\"payment.captured\",\"created_at\":1700000000,\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_1\",\"order_id\":\"ord_1\"}}}}";
        String sig = hmacSha256(payload, TEST_WEBHOOK_SECRET);

        Payment existing = new Payment();
        existing.setWebhookEventId("evt_duplicate_1");
        when(paymentRepository.findByWebhookEventId("evt_duplicate_1")).thenReturn(Optional.of(existing));

        paymentService.handleWebhook(payload, sig, "evt_duplicate_1");
        verify(paymentRepository, never()).save(any());
    }

    private String hmacSha256(String data, String secret) throws Exception {
        Mac sha256Hmac = Mac.getInstance("HmacSHA256");
        SecretKeySpec secretKey = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        sha256Hmac.init(secretKey);
        byte[] hash = sha256Hmac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : hash) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
