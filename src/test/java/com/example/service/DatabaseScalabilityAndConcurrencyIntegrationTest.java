package com.example.service;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.sql.DataSource;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.example.dto.BookingRequest;
import com.example.dto.DestinationDTO;
import com.example.dto.PaymentVerificationRequest;
import com.example.dto.TravelPackageDTO;
import com.example.enums.ApprovalStatus;
import com.example.enums.BookingStatus;
import com.example.enums.PaymentStatus;
import com.example.enums.Role;
import com.example.exception.ConflictException;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.DestinationImage;
import com.example.model.PackageDeparture;
import com.example.model.PackageImage;
import com.example.model.PackageItinerary;
import com.example.model.Payment;
import com.example.model.TravelPackage;
import com.example.model.User;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationImageRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.FavoriteRepository;
import com.example.repository.NotificationRepository;
import com.example.repository.PackageDepartureRepository;
import com.example.repository.PackageImageRepository;
import com.example.repository.PackageItineraryRepository;
import com.example.repository.PaymentRepository;
import com.example.repository.TravelPackageRepository;
import com.example.repository.UserRepository;
import com.zaxxer.hikari.HikariDataSource;
import com.zaxxer.hikari.HikariPoolMXBean;

import jakarta.persistence.EntityManagerFactory;

@SpringBootTest(properties = {
        "spring.jpa.properties.hibernate.generate_statistics=true",
        "razorpay.key-id=rzp_test_conc_id",
        "razorpay.key-secret=rzp_test_conc_secret"
})
class DatabaseScalabilityAndConcurrencyIntegrationTest {

    @Autowired private DestinationService destinationService;
    @Autowired private TravelPackageService packageService;
    @Autowired private BookingService bookingService;
    @Autowired private PaymentService paymentService;
    @Autowired private FavoriteService favoriteService;

    @Autowired private UserRepository userRepository;
    @Autowired private DestinationRepository destinationRepository;
    @Autowired private DestinationImageRepository destinationImageRepository;
    @Autowired private TravelPackageRepository packageRepository;
    @Autowired private PackageImageRepository packageImageRepository;
    @Autowired private PackageItineraryRepository packageItineraryRepository;
    @Autowired private PackageDepartureRepository departureRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private FavoriteRepository favoriteRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private EntityManagerFactory entityManagerFactory;
    @Autowired private DataSource dataSource;

    @Value("${razorpay.key-secret:rzp_test_conc_secret}")
    private String razorpaySecret;

    private final List<Integer> createdBookingIds = new ArrayList<>();
    private final List<Integer> createdPackageIds = new ArrayList<>();
    private final List<Integer> createdDestIds = new ArrayList<>();
    private final List<Integer> createdUserIds = new ArrayList<>();

    @AfterEach
    void cleanupTestRows() {
        for (Integer bId : createdBookingIds) {
            paymentRepository.findByBooking_BookingIdOrderByCreatedAtDesc(bId).forEach(paymentRepository::delete);
            bookingRepository.findById(bId).ifPresent(bookingRepository::delete);
        }
        createdBookingIds.clear();

        for (Integer uId : createdUserIds) {
            favoriteRepository.findByUser_UserIdOrderByCreatedAtDesc(uId).forEach(favoriteRepository::delete);
            notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(uId).forEach(notificationRepository::delete);
        }

        for (Integer pId : createdPackageIds) {
            packageRepository.findById(pId).ifPresent(packageRepository::delete);
        }
        createdPackageIds.clear();

        for (Integer dId : createdDestIds) {
            destinationRepository.findById(dId).ifPresent(destinationRepository::delete);
        }
        createdDestIds.clear();

        for (Integer uId : createdUserIds) {
            userRepository.findById(uId).ifPresent(userRepository::delete);
        }
        createdUserIds.clear();
    }

    @Test
    void nPlusOneBatchOptimizationReducesQueryCountToConstant() {
        User contrib = createUser("batch.contrib@scale-test.org", Role.ROLE_CONTRIBUTOR);
        for (int i = 0; i < 8; i++) {
            Destination d = new Destination();
            d.setName("ScaleDest " + i);
            d.setDescription("Scenic spot " + i);
            d.setCategory("Mountains");
            d.setSeason("Winter");
            d.setBudget(BigDecimal.valueOf(10000));
            d.setApprovalStatus(ApprovalStatus.APPROVED);
            d.setActive(true);
            d.setPopularityScore(100 - i);
            d.setCreatedBy(contrib);
            d = destinationRepository.save(d);
            createdDestIds.add(d.getDestinationId());

            DestinationImage img = new DestinationImage();
            img.setDestination(d);
            img.setImageUrl("https://example.com/d" + i + ".jpg");
            img.setIsPrimary(true);
            img.setDisplayOrder(0);
            destinationImageRepository.save(img);

            TravelPackage pkg = new TravelPackage();
            pkg.setDestination(d);
            pkg.setCreatedBy(contrib);
            pkg.setName("ScalePkg " + i);
            pkg.setDescription("Package " + i);
            pkg.setPricePerPerson(BigDecimal.valueOf(12000));
            pkg.setDays(3);
            pkg.setNights(2);
            pkg.setMaxTravelers(10);
            pkg.setApprovalStatus(ApprovalStatus.APPROVED);
            pkg.setActive(true);
            pkg = packageRepository.save(pkg);
            createdPackageIds.add(pkg.getPackageId());

            PackageImage pi = new PackageImage();
            pi.setTravelPackage(pkg);
            pi.setImageUrl("https://example.com/p" + i + ".jpg");
            pi.setIsPrimary(true);
            pi.setDisplayOrder(0);
            packageImageRepository.save(pi);

            PackageItinerary it = new PackageItinerary();
            it.setTravelPackage(pkg);
            it.setDayNumber(1);
            it.setTitle("Arrival");
            it.setDescription("Arrive at destination");
            packageItineraryRepository.save(it);

            PackageDeparture dep = new PackageDeparture();
            dep.setTravelPackage(pkg);
            dep.setDepartureDate(LocalDate.now().plusDays(15));
            dep.setTotalCapacity(20);
            dep.setAvailableSeats(20);
            dep.setActive(true);
            departureRepository.save(dep);
        }

        Statistics stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        stats.setStatisticsEnabled(true);

        stats.clear();
        List<DestinationDTO> dests = destinationService.getAllDestinations();
        long destQueries = stats.getPrepareStatementCount();
        assertTrue(dests.size() >= 8);
        assertTrue(destQueries <= 5, "Expected <=5 queries for 8+ destinations, got " + destQueries);

        stats.clear();
        List<TravelPackageDTO> pkgs = packageService.getPublicPackagesPaginated(
                null, null, null, null, null, null, null, false, "price_asc", 0, 20).getContent();
        long pkgQueries = stats.getPrepareStatementCount();
        assertTrue(pkgs.size() >= 8);
        assertTrue(pkgQueries <= 6, "Expected <=6 queries for 8+ packages, got " + pkgQueries);
    }

    @Test
    void concurrentFavoritesAndBookingsAndPaymentsAreSafeAndIdempotent() throws Exception {
        User traveler = createUser("conc.traveler@scale-test.org", Role.ROLE_USER);
        Destination dest = new Destination();
        dest.setName("ConcDest");
        dest.setDescription("Concurrency test destination");
        dest.setCategory("Beach");
        dest.setSeason("Summer");
        dest.setBudget(BigDecimal.valueOf(8000));
        dest.setApprovalStatus(ApprovalStatus.APPROVED);
        dest.setActive(true);
        dest.setPopularityScore(0);
        dest = destinationRepository.save(dest);
        createdDestIds.add(dest.getDestinationId());

        // 1. Concurrent duplicate favorites (8 threads)
        int favThreads = 8;
        ExecutorService pool = Executors.newFixedThreadPool(favThreads);
        CountDownLatch favLatch = new CountDownLatch(1);
        List<Future<?>> favFutures = new ArrayList<>();
        for (int i = 0; i < favThreads; i++) {
            final int uid = traveler.getUserId();
            final int did = dest.getDestinationId();
            favFutures.add(pool.submit(() -> {
                favLatch.await();
                favoriteService.addFavorite(uid, did);
                return null;
            }));
        }
        favLatch.countDown();
        for (Future<?> f : favFutures) {
            f.get();
        }
        assertEquals(1, favoriteRepository.findByUser_UserIdOrderByCreatedAtDesc(traveler.getUserId()).size());

        // 2. Concurrent booking requests (6 threads x 2 seats against capacity=5 => 2 succeed, 4 ConflictException)
        TravelPackage pkg = new TravelPackage();
        pkg.setDestination(dest);
        pkg.setName("ConcPkg");
        pkg.setDescription("Concurrency test package");
        pkg.setPricePerPerson(BigDecimal.valueOf(5000));
        pkg.setDays(2);
        pkg.setNights(1);
        pkg.setMaxTravelers(4);
        pkg.setApprovalStatus(ApprovalStatus.APPROVED);
        pkg.setActive(true);
        pkg = packageRepository.save(pkg);
        createdPackageIds.add(pkg.getPackageId());

        PackageDeparture dep = new PackageDeparture();
        dep.setTravelPackage(pkg);
        dep.setDepartureDate(LocalDate.now().plusDays(20));
        dep.setTotalCapacity(5);
        dep.setAvailableSeats(5);
        dep.setActive(true);
        dep = departureRepository.save(dep);

        int bookThreads = 6;
        CountDownLatch bookLatch = new CountDownLatch(1);
        AtomicInteger bookSuccess = new AtomicInteger();
        AtomicInteger bookConflict = new AtomicInteger();
        List<Future<?>> bookFutures = new ArrayList<>();
        for (int i = 0; i < bookThreads; i++) {
            final int uid = traveler.getUserId();
            final int pkgId = pkg.getPackageId();
            final int depId = dep.getDepartureId();
            bookFutures.add(pool.submit(() -> {
                bookLatch.await();
                try {
                    BookingRequest req = new BookingRequest();
                    req.setPackageId(pkgId);
                    req.setDepartureId(depId);
                    req.setNumberOfTravelers(2);
                    var created = bookingService.createBooking(uid, req);
                    synchronized (createdBookingIds) {
                        createdBookingIds.add(created.getBookingId());
                    }
                    bookSuccess.incrementAndGet();
                } catch (ConflictException ex) {
                    bookConflict.incrementAndGet();
                }
                return null;
            }));
        }
        bookLatch.countDown();
        for (Future<?> f : bookFutures) {
            f.get();
        }
        assertEquals(2, bookSuccess.get());
        assertEquals(4, bookConflict.get());
        assertEquals(1, departureRepository.findById(dep.getDepartureId()).orElseThrow().getAvailableSeats());

        // 3. Concurrent payment verification callbacks (5 threads => captured & popularity incremented ONCE)
        Booking booking = bookingRepository.findById(createdBookingIds.get(0)).orElseThrow();
        Payment payment = new Payment();
        payment.setBooking(booking);
        payment.setUser(traveler);
        payment.setAmount(booking.getTotalAmount());
        payment.setCurrency("INR");
        payment.setGateway("RAZORPAY");
        payment.setRazorpayOrderId("order_conc_" + booking.getBookingId());
        payment.setStatus(PaymentStatus.CREATED);
        payment = paymentRepository.save(payment);

        String sig = hmacSha256(payment.getRazorpayOrderId() + "|pay_conc_1", razorpaySecret);
        int payThreads = 5;
        CountDownLatch payLatch = new CountDownLatch(1);
        List<Future<?>> payFutures = new ArrayList<>();
        for (int i = 0; i < payThreads; i++) {
            final int uid = traveler.getUserId();
            final int bId = booking.getBookingId();
            final String ordId = payment.getRazorpayOrderId();
            payFutures.add(pool.submit(() -> {
                payLatch.await();
                PaymentVerificationRequest vreq = new PaymentVerificationRequest();
                vreq.setBookingId(bId);
                vreq.setRazorpayOrderId(ordId);
                vreq.setRazorpayPaymentId("pay_conc_1");
                vreq.setRazorpaySignature(sig);
                paymentService.verifyPayment(vreq, uid);
                return null;
            }));
        }
        payLatch.countDown();
        for (Future<?> f : payFutures) {
            f.get();
        }
        pool.shutdown();

        Payment updatedPay = paymentRepository.findById(payment.getPaymentId()).orElseThrow();
        Booking updatedBooking = bookingRepository.findById(booking.getBookingId()).orElseThrow();
        Destination updatedDest = destinationRepository.findById(dest.getDestinationId()).orElseThrow();
        assertEquals(PaymentStatus.CAPTURED, updatedPay.getStatus());
        assertEquals(BookingStatus.CONFIRMED, updatedBooking.getStatus());
        assertEquals(1, updatedDest.getPopularityScore(), "Popularity score must increment exactly once");

        // Verify HikariCP pool configuration & health
        assertTrue(dataSource instanceof HikariDataSource);
        HikariDataSource hikari = (HikariDataSource) dataSource;
        assertEquals("TravelAIHikariPool", hikari.getPoolName());
        assertEquals(10, hikari.getMaximumPoolSize());
        HikariPoolMXBean mxBean = hikari.getHikariPoolMXBean();
        assertNotNull(mxBean);
        assertTrue(mxBean.getTotalConnections() <= 10);
    }

    private User createUser(String email, Role role) {
        User u = new User();
        u.setName("Scale User");
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("Secret123"));
        u.setRole(role);
        u.setActive(true);
        u = userRepository.save(u);
        createdUserIds.add(u.getUserId());
        return u;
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
