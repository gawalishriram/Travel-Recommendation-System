package com.example.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.AdminDashboardResponse;
import com.example.dto.UserAdminResponse;
import com.example.enums.ApprovalStatus;
import com.example.enums.BookingStatus;
import com.example.enums.PaymentStatus;
import com.example.enums.RefundStatus;
import com.example.enums.Role;
import com.example.model.User;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.PaymentRepository;
import com.example.repository.RefundRepository;
import com.example.repository.TravelPackageRepository;
import com.example.repository.UserRepository;

@Service
public class AdminDashboardServiceImpl implements AdminDashboardService {

    private final UserRepository userRepository;
    private final DestinationRepository destinationRepository;
    private final TravelPackageRepository packageRepository;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;

    public AdminDashboardServiceImpl(
            UserRepository userRepository,
            DestinationRepository destinationRepository,
            TravelPackageRepository packageRepository,
            BookingRepository bookingRepository,
            PaymentRepository paymentRepository,
            RefundRepository refundRepository) {
        this.userRepository = userRepository;
        this.destinationRepository = destinationRepository;
        this.packageRepository = packageRepository;
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboardSummary() {
        AdminDashboardResponse resp = new AdminDashboardResponse();

        long totalUsers = userRepository.count();
        long totalTravelers = userRepository.countByRole(Role.ROLE_USER);
        long totalContributors = userRepository.countByRole(Role.ROLE_CONTRIBUTOR);

        long totalDestinations = destinationRepository.count();
        long approvedDestinations = destinationRepository.countByApprovalStatusAndActiveTrue(ApprovalStatus.APPROVED);
        long pendingDestinations = destinationRepository.countByApprovalStatus(ApprovalStatus.PENDING)
                + destinationRepository.findByHasPendingUpdateTrueOrderByUpdatedAtDesc().stream()
                        .filter(d -> d.getApprovalStatus() != ApprovalStatus.PENDING)
                        .count();
        long rejectedDestinations = destinationRepository.countByApprovalStatus(ApprovalStatus.REJECTED);

        long totalPackages = packageRepository.count();
        long approvedPackages = packageRepository.countByApprovalStatusAndActiveTrue(ApprovalStatus.APPROVED);
        long pendingPackages = packageRepository.countByApprovalStatus(ApprovalStatus.PENDING)
                + packageRepository.findByHasPendingUpdateTrueOrderByUpdatedAtDesc().stream()
                        .filter(p -> p.getApprovalStatus() != ApprovalStatus.PENDING)
                        .count();

        long totalBookings = bookingRepository.count();
        long confirmedBookings = bookingRepository.countByStatus(BookingStatus.CONFIRMED);
        long pendingRefunds = refundRepository.countByStatus(RefundStatus.REQUESTED);

        long successfulPayments = paymentRepository.countByStatus(PaymentStatus.CAPTURED);
        long pendingPayments = paymentRepository.countByStatus(PaymentStatus.CREATED);
        long failedPayments = paymentRepository.countByStatus(PaymentStatus.FAILED);
        BigDecimal totalRevenue = paymentRepository.sumAmountByStatus(PaymentStatus.CAPTURED);

        long maleCount = userRepository.countByGenderIgnoreCase("Male");
        long femaleCount = userRepository.countByGenderIgnoreCase("Female");
        long otherGenderCount = Math.max(0, totalUsers - maleCount - femaleCount);

        List<UserAdminResponse> loggedInUsers = userRepository
                .findByLastLoginAtIsNotNullOrderByLastLoginAtDesc()
                .stream()
                .limit(10)
                .map(this::toUserAdminResponse)
                .toList();

        List<Map<String, Object>> monthlyBookings = bookingRepository.countMonthlyBookings()
                .stream()
                .map(row -> Map.<String, Object>of(
                        "month", String.valueOf(row[0]),
                        "count", ((Number) row[1]).longValue()
                ))
                .toList();

        List<Map<String, Object>> monthlyRevenue = paymentRepository.sumMonthlyRevenue()
                .stream()
                .map(row -> Map.<String, Object>of(
                        "month", String.valueOf(row[0]),
                        "revenue", row[1] != null ? new BigDecimal(row[1].toString()) : BigDecimal.ZERO
                ))
                .toList();

        List<Map<String, Object>> popularDestinations = bookingRepository
                .findTopBookedDestinations(List.of(BookingStatus.CONFIRMED, BookingStatus.COMPLETED))
                .stream()
                .limit(6)
                .map(row -> Map.<String, Object>of(
                        "destinationId", row[0],
                        "name", String.valueOf(row[1]),
                        "bookingsCount", ((Number) row[2]).longValue()
                ))
                .toList();

        List<Map<String, Object>> statusDistribution = bookingRepository.countBookingsByStatus()
                .stream()
                .map(row -> Map.<String, Object>of(
                        "status", String.valueOf(row[0]),
                        "count", ((Number) row[1]).longValue()
                ))
                .toList();

        resp.setTotalUsers(totalUsers);
        resp.setTotalTravelers(totalTravelers);
        resp.setTotalContributors(totalContributors);
        resp.setTotalDestinations(totalDestinations);
        resp.setTotalApprovedDestinations(approvedDestinations);
        resp.setPendingDestinations(pendingDestinations);
        resp.setRejectedDestinations(rejectedDestinations);
        resp.setTotalPackages(totalPackages);
        resp.setApprovedPackages(approvedPackages);
        resp.setPendingPackages(pendingPackages);
        resp.setPendingApprovals(pendingDestinations + pendingPackages);
        resp.setTotalBookings(totalBookings);
        resp.setConfirmedBookings(confirmedBookings);
        resp.setPendingRefunds(pendingRefunds);
        resp.setSuccessfulPayments(successfulPayments);
        resp.setPendingPayments(pendingPayments);
        resp.setFailedPayments(failedPayments);
        resp.setTotalRevenue(totalRevenue != null ? totalRevenue : BigDecimal.ZERO);
        resp.setMaleCount(maleCount);
        resp.setFemaleCount(femaleCount);
        resp.setOtherGenderCount(otherGenderCount);
        resp.setLoggedInUsers(loggedInUsers);
        resp.setMonthlyBookings(monthlyBookings);
        resp.setMonthlyRevenue(monthlyRevenue);
        resp.setPopularDestinations(popularDestinations);
        resp.setBookingStatusDistribution(statusDistribution);

        return resp;
    }

    private UserAdminResponse toUserAdminResponse(User user) {
        UserAdminResponse dto = new UserAdminResponse(
                user.getUserId(),
                user.getName(),
                user.getEmail(),
                user.getMobile(),
                user.getGender(),
                user.getAddress(),
                user.getCreatedAt()
        );
        dto.setRole(user.getRole().name());
        dto.setActive(user.isActive());
        dto.setOrganizationName(user.getOrganizationName());
        dto.setLastLoginAt(user.getLastLoginAt());
        return dto;
    }
}
