package com.example.repository;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.enums.ApprovalStatus;
import com.example.model.TravelPackage;

@Repository
public interface TravelPackageRepository extends JpaRepository<TravelPackage, Integer> {

    @EntityGraph(attributePaths = {"destination", "createdBy"})
    List<TravelPackage> findByDestination_DestinationIdAndApprovalStatusAndActiveTrueOrderByPricePerPersonAsc(
            Integer destinationId, ApprovalStatus status);

    @EntityGraph(attributePaths = {"destination", "createdBy"})
    List<TravelPackage> findByCreatedBy_UserIdOrderByCreatedAtDesc(Integer userId);

    @EntityGraph(attributePaths = {"destination", "createdBy"})
    List<TravelPackage> findByApprovalStatusOrderByCreatedAtDesc(ApprovalStatus status);

    long countByApprovalStatus(ApprovalStatus status);

    long countByApprovalStatusAndActiveTrue(ApprovalStatus status);

    long countByHasPendingUpdateTrueAndApprovalStatusNot(ApprovalStatus status);

    @EntityGraph(attributePaths = {"destination", "createdBy"})
    List<TravelPackage> findByHasPendingUpdateTrueOrderByUpdatedAtDesc();

    @EntityGraph(attributePaths = {"destination", "createdBy"})
    @Query("SELECT p FROM TravelPackage p " +
           "JOIN p.destination d " +
           "WHERE p.approvalStatus = com.example.enums.ApprovalStatus.APPROVED " +
           "AND p.active = true " +
           "AND d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED " +
           "AND (d.active IS NULL OR d.active = true) " +
           "AND (:destinationId IS NULL OR d.destinationId = :destinationId) " +
           "AND (:keyword IS NULL OR :keyword = '' OR " +
           "     LOWER(p.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "     LOWER(d.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "     LOWER(d.city) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "     LOWER(d.state) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "     LOWER(d.category) LIKE LOWER(CONCAT('%', :keyword, '%'))) " +
           "AND (:category IS NULL OR :category = '' OR LOWER(d.category) LIKE LOWER(CONCAT('%', :category, '%'))) " +
           "AND (:minPrice IS NULL OR p.pricePerPerson >= :minPrice) " +
           "AND (:maxPrice IS NULL OR p.pricePerPerson <= :maxPrice) " +
           "AND (:minDays IS NULL OR p.days >= :minDays) " +
           "AND (:maxDays IS NULL OR p.days <= :maxDays) " +
           "AND (:availableOnly = false OR EXISTS (" +
           "     SELECT dep FROM PackageDeparture dep WHERE dep.travelPackage = p " +
           "     AND dep.active = true AND dep.availableSeats > 0 AND dep.departureDate >= CURRENT_DATE))")
    Page<TravelPackage> searchPublicPackages(
            @Param("destinationId") Integer destinationId,
            @Param("keyword") String keyword,
            @Param("category") String category,
            @Param("minPrice") BigDecimal minPrice,
            @Param("maxPrice") BigDecimal maxPrice,
            @Param("minDays") Integer minDays,
            @Param("maxDays") Integer maxDays,
            @Param("availableOnly") boolean availableOnly,
            Pageable pageable
    );
}
