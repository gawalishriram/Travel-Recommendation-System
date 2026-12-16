package com.example.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.data.domain.Page;

import com.example.dto.ContributorDashboardResponse;
import com.example.dto.TravelPackageDTO;
import com.example.dto.TravelPackageRequest;

public interface TravelPackageService {

    List<TravelPackageDTO> getPublicPackages(Integer destinationId, String keyword, BigDecimal maxPrice, Integer maxDays);

    List<TravelPackageDTO> getPublicPackages(
            Integer destinationId,
            String keyword,
            String category,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Integer minDays,
            Integer maxDays,
            boolean availableOnly,
            String sortBy);

    Page<TravelPackageDTO> getPublicPackagesPaginated(Integer destinationId, String keyword, BigDecimal maxPrice, Integer maxDays, int page, int size);

    Page<TravelPackageDTO> getPublicPackagesPaginated(
            Integer destinationId,
            String keyword,
            String category,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Integer minDays,
            Integer maxDays,
            boolean availableOnly,
            String sortBy,
            int page,
            int size);

    TravelPackageDTO getPackageByIdForViewer(Integer packageId, Integer viewerUserId, boolean isAdmin);

    List<TravelPackageDTO> getContributorPackages(Integer contributorUserId);

    List<TravelPackageDTO> getAllPackagesAdmin();

    List<TravelPackageDTO> getPackagesByStatusAdmin(String status);

    TravelPackageDTO createPackage(TravelPackageRequest request, Integer actorUserId, boolean isAdmin);

    TravelPackageDTO updatePackage(Integer packageId, TravelPackageRequest request, Integer actorUserId, boolean isAdmin);

    void deletePackage(Integer packageId, Integer actorUserId, boolean isAdmin);

    TravelPackageDTO approvePackage(Integer packageId, Integer adminId);

    TravelPackageDTO rejectPackage(Integer packageId, Integer adminId, String reason);

    TravelPackageDTO togglePackageActive(Integer packageId, boolean active);

    ContributorDashboardResponse getContributorDashboard(Integer contributorUserId);
}
