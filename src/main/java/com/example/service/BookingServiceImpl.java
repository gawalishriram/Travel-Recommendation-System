package com.example.service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.BookingDTO;
import com.example.dto.BookingRequest;
import com.example.dto.BookingTravelerDTO;
import com.example.dto.PaymentDTO;
import com.example.enums.ApprovalStatus;
import com.example.enums.BookingStatus;
import com.example.enums.NotificationType;
import com.example.enums.PaymentStatus;
import com.example.enums.RefundStatus;
import com.example.exception.BadRequestException;
import com.example.exception.ConflictException;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.exception.UserNotFoundException;
import com.example.model.Booking;
import com.example.model.BookingTraveler;
import com.example.model.Destination;
import com.example.model.PackageDeparture;
import com.example.model.Payment;
import com.example.model.Refund;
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

@Service
public class BookingServiceImpl implements BookingService {

    private static final Logger log = LoggerFactory.getLogger(BookingServiceImpl.class);

    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final DestinationRepository destinationRepository;
    private final TravelPackageRepository packageRepository;
    private final PackageDepartureRepository departureRepository;
    private final BookingTravelerRepository travelerRepository;
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;
    private final ReviewRepository reviewRepository;
    private final NotificationService notificationService;
    private final int paymentExpiryMinutes;

    public BookingServiceImpl(
            BookingRepository bookingRepository,
            UserRepository userRepository,
            DestinationRepository destinationRepository,
            TravelPackageRepository packageRepository,
            PackageDepartureRepository departureRepository,
            BookingTravelerRepository travelerRepository,
            PaymentRepository paymentRepository,
            RefundRepository refundRepository,
            ReviewRepository reviewRepository,
            NotificationService notificationService,
            @Value("${app.booking.payment-expiry-minutes:15}") int paymentExpiryMinutes) {
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.destinationRepository = destinationRepository;
        this.packageRepository = packageRepository;
        this.departureRepository = departureRepository;
        this.travelerRepository = travelerRepository;
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
        this.reviewRepository = reviewRepository;
        this.notificationService = notificationService;
        this.paymentExpiryMinutes = paymentExpiryMinutes;
    }

    @Override
    @Transactional
    public BookingDTO createBooking(Integer userId, BookingRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));

        int travelersCount = request.getNumberOfTravelers();
        if (travelersCount < 1) {
            throw new BadRequestException("At least 1 traveler is required.");
        }

        Booking booking = new Booking();
        booking.setBookingReference("TRV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        booking.setUser(user);
        booking.setNumberOfTravelers(travelersCount);
        booking.setContactName(nonBlankOrDefault(request.getContactName(), user.getName()));
        booking.setContactEmail(nonBlankOrDefault(request.getContactEmail(), user.getEmail()));
        booking.setContactPhone(nonBlankOrDefault(request.getContactPhone(), user.getMobile()));
        booking.setSpecialRequests(trimOrNull(request.getSpecialRequests()));

        if (request.getPackageId() != null) {
            TravelPackage pkg = packageRepository.findById(request.getPackageId())
                    .orElseThrow(() -> new ResourceNotFoundException("Travel package not found"));
            Destination dest = pkg.getDestination();

            if (pkg.getApprovalStatus() != ApprovalStatus.APPROVED || !pkg.isActive()) {
                throw new BadRequestException("Selected travel package is not available for booking.");
            }
            if (dest.getApprovalStatus() != ApprovalStatus.APPROVED || !dest.isActive()) {
                throw new BadRequestException("Destination for this package is currently unavailable.");
            }
            if (travelersCount > pkg.getMaxTravelers()) {
                throw new BadRequestException("Maximum allowed travelers for this package is " + pkg.getMaxTravelers());
            }
            if (request.getDepartureId() == null) {
                throw new BadRequestException("Departure date selection is required for package bookings.");
            }

            PackageDeparture departure = departureRepository.findByIdForUpdate(request.getDepartureId())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected departure date not found"));

            if (!departure.getTravelPackage().getPackageId().equals(pkg.getPackageId())) {
                throw new BadRequestException("Departure does not belong to the selected package.");
            }
            if (!departure.isActive() || departure.getDepartureDate().isBefore(LocalDate.now())) {
                throw new BadRequestException("Selected departure date is no longer available.");
            }

            int reserved = departureRepository.reserveSeatsAtomically(departure.getDepartureId(), travelersCount);
            if (reserved == 0) {
                throw new ConflictException("Not enough available seats for this departure date.");
            }

            BigDecimal pricePerPerson = departure.getPriceOverride() != null
                    ? departure.getPriceOverride()
                    : pkg.getPricePerPerson();
            BigDecimal totalAmount = pricePerPerson.multiply(BigDecimal.valueOf(travelersCount));

            booking.setDestination(dest);
            booking.setTravelPackage(pkg);
            booking.setDeparture(departure);
            booking.setTravelDate(departure.getDepartureDate());
            booking.setPricePerPerson(pricePerPerson);
            booking.setTotalAmount(totalAmount);
            booking.setStatus(BookingStatus.PENDING_PAYMENT);
            booking.setPaymentExpiresAt(new Timestamp(
                    System.currentTimeMillis() + (long) paymentExpiryMinutes * 60_000L));
        } else {
            if (request.getDestinationId() == null) {
                throw new BadRequestException("Either packageId or destinationId is required.");
            }
            if (request.getTravelDate() == null || request.getTravelDate().isBefore(LocalDate.now())) {
                throw new BadRequestException("Valid future or present travel date is required.");
            }
            Destination dest = destinationRepository.findById(request.getDestinationId())
                    .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));
            if (dest.getApprovalStatus() != ApprovalStatus.APPROVED || !dest.isActive()) {
                throw new BadRequestException("Destination is not available for booking.");
            }
            BigDecimal unitPrice = dest.getBudget() != null ? dest.getBudget() : BigDecimal.ZERO;
            BigDecimal totalAmount = unitPrice.multiply(BigDecimal.valueOf(travelersCount));

            booking.setDestination(dest);
            booking.setTravelDate(request.getTravelDate());
            booking.setPricePerPerson(unitPrice);
            booking.setTotalAmount(totalAmount);
            booking.setStatus(BookingStatus.PENDING_PAYMENT);
            booking.setPaymentExpiresAt(new Timestamp(
                    System.currentTimeMillis() + (long) paymentExpiryMinutes * 60_000L));
        }

        Booking saved = bookingRepository.save(booking);
        saveTravelers(saved, request.getTravelers());

        return convertToDTO(bookingRepository.findById(saved.getBookingId()).orElse(saved));
    }

    @Override
    public BookingDTO getBookingById(Integer bookingId, Integer userId, boolean isAdmin) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        if (!isAdmin && !booking.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("You do not have permission to view this booking.");
        }
        return convertToDTO(booking);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BookingDTO> getUserBookings(Integer userId) {
        return convertToDTOs(bookingRepository.findByUser_UserIdOrderByBookingDateDesc(userId));
    }

    @Override
    @Transactional
    public BookingDTO cancelBooking(Integer userId, Integer bookingId, String reason, boolean isAdmin) {
        Booking booking = isAdmin
                ? bookingRepository.findById(bookingId)
                        .orElseThrow(() -> new ResourceNotFoundException("Booking not found"))
                : bookingRepository.findByBookingIdAndUser_UserId(bookingId, userId)
                        .orElseThrow(() -> new ForbiddenException("Booking not found or not owned by you."));

        if (booking.getStatus() == BookingStatus.CANCELLED
                || booking.getStatus() == BookingStatus.REFUNDED
                || booking.getStatus() == BookingStatus.COMPLETED) {
            throw new BadRequestException("Booking in status " + booking.getStatus() + " cannot be cancelled.");
        }

        if (!isAdmin && booking.getTravelDate() != null && !booking.getTravelDate().isAfter(LocalDate.now())
                && booking.getStatus() == BookingStatus.CONFIRMED) {
            throw new BadRequestException("Confirmed bookings cannot be cancelled on or after the travel date.");
        }

        if (booking.getDeparture() != null) {
            departureRepository.releaseSeatsAtomically(
                    booking.getDeparture().getDepartureId(),
                    booking.getNumberOfTravelers()
            );
        }

        booking.setCancellationReason(trimOrNull(reason) != null ? reason.trim() : "Cancelled by " + (isAdmin ? "administrator" : "traveler"));
        booking.setCancelledAt(new Timestamp(System.currentTimeMillis()));

        Payment capturedPayment = paymentRepository
                .findFirstByBooking_BookingIdAndStatusOrderByPaidAtDesc(booking.getBookingId(), PaymentStatus.CAPTURED)
                .orElse(null);

        if (capturedPayment != null) {
            booking.setStatus(BookingStatus.REFUND_PENDING);
            if (refundRepository.findFirstByBooking_BookingIdAndStatus(booking.getBookingId(), RefundStatus.REQUESTED).isEmpty()) {
                Refund refund = new Refund();
                refund.setBooking(booking);
                refund.setPayment(capturedPayment);
                refund.setAmount(capturedPayment.getAmount());
                refund.setReason(booking.getCancellationReason());
                refund.setStatus(RefundStatus.REQUESTED);
                refundRepository.save(refund);
            }
            notificationService.notifyUser(
                    booking.getUser(),
                    NotificationType.BOOKING_CANCELLED,
                    "Booking Cancelled — Refund Pending",
                    "Booking " + booking.getBookingReference() + " has been cancelled. A refund of ₹"
                            + capturedPayment.getAmount().toPlainString() + " is queued for processing.",
                    booking.getBookingId(),
                    "BOOKING",
                    true
            );
            notificationService.notifyAdmins(
                    NotificationType.BOOKING_CANCELLED,
                    "Refund Request Generated",
                    "Booking " + booking.getBookingReference() + " was cancelled and requires refund processing.",
                    booking.getBookingId(),
                    "REFUND"
            );
        } else {
            booking.setStatus(BookingStatus.CANCELLED);
            notificationService.notifyUser(
                    booking.getUser(),
                    NotificationType.BOOKING_CANCELLED,
                    "Booking Cancelled: " + booking.getBookingReference(),
                    "Your booking " + booking.getBookingReference() + " has been cancelled.",
                    booking.getBookingId(),
                    "BOOKING",
                    false
            );
        }

        return convertToDTO(bookingRepository.save(booking));
    }

    @Override
    @Transactional
    public BookingDTO markBookingCompleted(Integer bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BadRequestException("Only confirmed bookings can be marked as completed.");
        }
        booking.setStatus(BookingStatus.COMPLETED);
        return convertToDTO(bookingRepository.save(booking));
    }

    @Override
    @Transactional(readOnly = true)
    public List<BookingDTO> getAllBookings() {
        return convertToDTOs(bookingRepository.findAllByOrderByBookingDateDesc());
    }

    @Override
    @Scheduled(fixedDelay = 60_000L)
    @Transactional
    public int expireUnpaidReservations() {
        Timestamp now = new Timestamp(System.currentTimeMillis());
        List<Booking> expired = bookingRepository.findByStatusAndPaymentExpiresAtBefore(
                BookingStatus.PENDING_PAYMENT, now);
        int count = 0;
        for (Booking b : expired) {
            b.setStatus(BookingStatus.CANCELLED);
            b.setCancellationReason("Unpaid reservation expired after payment window.");
            b.setCancelledAt(now);
            if (b.getDeparture() != null) {
                departureRepository.releaseSeatsAtomically(
                        b.getDeparture().getDepartureId(),
                        b.getNumberOfTravelers()
                );
            }
            bookingRepository.save(b);
            count++;
        }
        if (count > 0) {
            log.info("Expired {} unpaid pending booking reservations and released seats.", count);
        }
        return count;
    }

    private void saveTravelers(Booking booking, List<BookingTravelerDTO> travelers) {
        if (travelers == null || travelers.isEmpty()) {
            return;
        }
        for (BookingTravelerDTO tDto : travelers) {
            if (tDto.getFullName() == null || tDto.getFullName().isBlank()) continue;
            BookingTraveler bt = new BookingTraveler();
            bt.setBooking(booking);
            bt.setFullName(tDto.getFullName().trim());
            bt.setAge(tDto.getAge());
            bt.setGender(trimOrNull(tDto.getGender()));
            bt.setIdType(trimOrNull(tDto.getIdType()));
            bt.setIdNumberMasked(maskId(tDto.getIdNumber()));
            travelerRepository.save(bt);
        }
    }

    private String maskId(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String clean = raw.trim();
        if (clean.length() <= 4) return "****";
        return "****" + clean.substring(clean.length() - 4);
    }

    private List<BookingDTO> convertToDTOs(List<Booking> bookings) {
        if (bookings == null || bookings.isEmpty()) {
            return List.of();
        }
        List<Integer> ids = bookings.stream()
                .map(Booking::getBookingId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        Set<Integer> reviewedIds = ids.isEmpty()
                ? Set.of()
                : new HashSet<>(reviewRepository.findReviewedBookingIds(ids));

        Map<Integer, List<BookingTraveler>> travelersByBooking = ids.isEmpty()
                ? Map.of()
                : travelerRepository.findByBooking_BookingIdIn(ids)
                        .stream()
                        .collect(Collectors.groupingBy(t -> t.getBooking().getBookingId()));

        Map<Integer, Payment> latestPaymentByBooking = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Payment p : paymentRepository.findByBooking_BookingIdInOrderByCreatedAtDesc(ids)) {
                Integer bId = p.getBooking() != null ? p.getBooking().getBookingId() : null;
                if (bId != null) {
                    latestPaymentByBooking.putIfAbsent(bId, p);
                }
            }
        }

        return bookings.stream()
                .map(b -> mapToDTO(
                        b,
                        reviewedIds.contains(b.getBookingId()),
                        travelersByBooking.getOrDefault(b.getBookingId(), List.of()),
                        latestPaymentByBooking.get(b.getBookingId())
                ))
                .toList();
    }

    private BookingDTO convertToDTO(Booking b) {
        boolean reviewed = reviewRepository.existsByBooking_BookingId(b.getBookingId());
        List<BookingTraveler> travelers = travelerRepository.findByBooking_BookingId(b.getBookingId());
        List<Payment> payments = paymentRepository.findByBooking_BookingIdOrderByCreatedAtDesc(b.getBookingId());
        Payment latest = payments.isEmpty() ? null : payments.get(0);
        return mapToDTO(b, reviewed, travelers, latest);
    }

    private BookingDTO mapToDTO(
            Booking b,
            boolean reviewed,
            List<BookingTraveler> rawTravelers,
            Payment latestPayment) {
        BookingDTO dto = new BookingDTO();
        dto.setBookingId(b.getBookingId());
        dto.setBookingReference(b.getBookingReference());
        dto.setUserId(b.getUser().getUserId());
        dto.setUserName(b.getUser().getName());
        dto.setUserEmail(b.getUser().getEmail());
        dto.setDestinationId(b.getDestination().getDestinationId());
        dto.setDestinationName(b.getDestination().getName());
        dto.setDestinationImage(b.getDestination().getImageUrl());
        if (b.getTravelPackage() != null) {
            dto.setPackageId(b.getTravelPackage().getPackageId());
            dto.setPackageName(b.getTravelPackage().getName());
            dto.setPackageDays(b.getTravelPackage().getDays());
            dto.setPackageNights(b.getTravelPackage().getNights());
            dto.setCancellationPolicy(b.getTravelPackage().getCancellationPolicy());
        }
        if (b.getDeparture() != null) {
            dto.setDepartureId(b.getDeparture().getDepartureId());
            dto.setReturnDate(b.getDeparture().getReturnDate());
        }
        dto.setTravelDate(b.getTravelDate());
        dto.setNumberOfTravelers(b.getNumberOfTravelers());
        dto.setPricePerPerson(b.getPricePerPerson());
        dto.setTotalAmount(b.getTotalAmount());
        dto.setStatus(b.getStatus().name());
        dto.setContactName(b.getContactName());
        dto.setContactEmail(b.getContactEmail());
        dto.setContactPhone(b.getContactPhone());
        dto.setSpecialRequests(b.getSpecialRequests());
        dto.setCancellationReason(b.getCancellationReason());
        dto.setCancelledAt(b.getCancelledAt());
        dto.setPaymentExpiresAt(b.getPaymentExpiresAt());
        dto.setBookingDate(b.getBookingDate());
        dto.setReviewed(reviewed);

        List<BookingTravelerDTO> travelerDtos = rawTravelers
                .stream()
                .map(t -> {
                    BookingTravelerDTO td = new BookingTravelerDTO();
                    td.setTravelerId(t.getTravelerId());
                    td.setFullName(t.getFullName());
                    td.setAge(t.getAge());
                    td.setGender(t.getGender());
                    td.setIdType(t.getIdType());
                    td.setIdNumber(t.getIdNumberMasked());
                    return td;
                })
                .toList();
        dto.setTravelers(travelerDtos);

        if (latestPayment != null) {
            Payment p = latestPayment;
            PaymentDTO pd = new PaymentDTO();
            pd.setPaymentId(p.getPaymentId());
            pd.setBookingId(b.getBookingId());
            pd.setAmount(p.getAmount());
            pd.setCurrency(p.getCurrency());
            pd.setGateway(p.getGateway());
            pd.setRazorpayOrderId(p.getRazorpayOrderId());
            pd.setRazorpayPaymentId(p.getRazorpayPaymentId());
            pd.setStatus(p.getStatus().name());
            pd.setFailureReason(p.getFailureReason());
            pd.setPaidAt(p.getPaidAt());
            pd.setCreatedAt(p.getCreatedAt());
            dto.setLatestPayment(pd);
        }

        return dto;
    }

    private String nonBlankOrDefault(String value, String fallback) {
        return (value != null && !value.isBlank()) ? value.trim() : fallback;
    }

    private String trimOrNull(String value) {
        return (value != null && !value.isBlank()) ? value.trim() : null;
    }
}
