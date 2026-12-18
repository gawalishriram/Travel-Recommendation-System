package com.example.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class AdminDashboardResponse {

    private long totalUsers;
    private long totalTravelers;
    private long totalContributors;

    private long totalDestinations;
    private long totalApprovedDestinations;
    private long pendingDestinations;
    private long rejectedDestinations;

    private long totalPackages;
    private long approvedPackages;
    private long pendingPackages;
    private long pendingApprovals;

    private long totalBookings;
    private long confirmedBookings;
    private long pendingRefunds;

    private long successfulPayments;
    private long pendingPayments;
    private long failedPayments;
    private BigDecimal totalRevenue;

    private long maleCount;
    private long femaleCount;
    private long otherGenderCount;

    private List<UserAdminResponse> loggedInUsers;
    private List<Map<String, Object>> monthlyBookings;
    private List<Map<String, Object>> monthlyRevenue;
    private List<Map<String, Object>> popularDestinations;
    private List<Map<String, Object>> bookingStatusDistribution;

    public long getRejectedDestinations() {
        return rejectedDestinations;
    }

    public void setRejectedDestinations(long rejectedDestinations) {
        this.rejectedDestinations = rejectedDestinations;
    }

    public long getPendingPayments() {
        return pendingPayments;
    }

    public void setPendingPayments(long pendingPayments) {
        this.pendingPayments = pendingPayments;
    }

    public AdminDashboardResponse() {
    }

    public long getTotalUsers() {
        return totalUsers;
    }

    public void setTotalUsers(long totalUsers) {
        this.totalUsers = totalUsers;
    }

    public long getTotalTravelers() {
        return totalTravelers;
    }

    public void setTotalTravelers(long totalTravelers) {
        this.totalTravelers = totalTravelers;
    }

    public long getTotalContributors() {
        return totalContributors;
    }

    public void setTotalContributors(long totalContributors) {
        this.totalContributors = totalContributors;
    }

    public long getTotalDestinations() {
        return totalDestinations;
    }

    public void setTotalDestinations(long totalDestinations) {
        this.totalDestinations = totalDestinations;
    }

    public long getTotalApprovedDestinations() {
        return totalApprovedDestinations;
    }

    public void setTotalApprovedDestinations(long totalApprovedDestinations) {
        this.totalApprovedDestinations = totalApprovedDestinations;
    }

    public long getPendingDestinations() {
        return pendingDestinations;
    }

    public void setPendingDestinations(long pendingDestinations) {
        this.pendingDestinations = pendingDestinations;
    }

    public long getTotalPackages() {
        return totalPackages;
    }

    public void setTotalPackages(long totalPackages) {
        this.totalPackages = totalPackages;
    }

    public long getApprovedPackages() {
        return approvedPackages;
    }

    public void setApprovedPackages(long approvedPackages) {
        this.approvedPackages = approvedPackages;
    }

    public long getPendingPackages() {
        return pendingPackages;
    }

    public void setPendingPackages(long pendingPackages) {
        this.pendingPackages = pendingPackages;
    }

    public long getPendingApprovals() {
        return pendingApprovals;
    }

    public void setPendingApprovals(long pendingApprovals) {
        this.pendingApprovals = pendingApprovals;
    }

    public long getTotalBookings() {
        return totalBookings;
    }

    public void setTotalBookings(long totalBookings) {
        this.totalBookings = totalBookings;
    }

    public long getConfirmedBookings() {
        return confirmedBookings;
    }

    public void setConfirmedBookings(long confirmedBookings) {
        this.confirmedBookings = confirmedBookings;
    }

    public long getPendingRefunds() {
        return pendingRefunds;
    }

    public void setPendingRefunds(long pendingRefunds) {
        this.pendingRefunds = pendingRefunds;
    }

    public long getSuccessfulPayments() {
        return successfulPayments;
    }

    public void setSuccessfulPayments(long successfulPayments) {
        this.successfulPayments = successfulPayments;
    }

    public long getFailedPayments() {
        return failedPayments;
    }

    public void setFailedPayments(long failedPayments) {
        this.failedPayments = failedPayments;
    }

    public BigDecimal getTotalRevenue() {
        return totalRevenue;
    }

    public void setTotalRevenue(BigDecimal totalRevenue) {
        this.totalRevenue = totalRevenue;
    }

    public long getMaleCount() {
        return maleCount;
    }

    public void setMaleCount(long maleCount) {
        this.maleCount = maleCount;
    }

    public long getFemaleCount() {
        return femaleCount;
    }

    public void setFemaleCount(long femaleCount) {
        this.femaleCount = femaleCount;
    }

    public long getOtherGenderCount() {
        return otherGenderCount;
    }

    public void setOtherGenderCount(long otherGenderCount) {
        this.otherGenderCount = otherGenderCount;
    }

    public List<UserAdminResponse> getLoggedInUsers() {
        return loggedInUsers;
    }

    public void setLoggedInUsers(List<UserAdminResponse> loggedInUsers) {
        this.loggedInUsers = loggedInUsers;
    }

    public List<Map<String, Object>> getMonthlyBookings() {
        return monthlyBookings;
    }

    public void setMonthlyBookings(List<Map<String, Object>> monthlyBookings) {
        this.monthlyBookings = monthlyBookings;
    }

    public List<Map<String, Object>> getMonthlyRevenue() {
        return monthlyRevenue;
    }

    public void setMonthlyRevenue(List<Map<String, Object>> monthlyRevenue) {
        this.monthlyRevenue = monthlyRevenue;
    }

    public List<Map<String, Object>> getPopularDestinations() {
        return popularDestinations;
    }

    public void setPopularDestinations(List<Map<String, Object>> popularDestinations) {
        this.popularDestinations = popularDestinations;
    }

    public List<Map<String, Object>> getBookingStatusDistribution() {
        return bookingStatusDistribution;
    }

    public void setBookingStatusDistribution(List<Map<String, Object>> bookingStatusDistribution) {
        this.bookingStatusDistribution = bookingStatusDistribution;
    }
}
