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
import com.example.model.Destination;

@Repository
public interface DestinationRepository extends JpaRepository<Destination, Integer> {

    @EntityGraph(attributePaths = {"createdBy"})
    List<Destination> findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus status);

    @EntityGraph(attributePaths = {"createdBy"})
    List<Destination> findByApprovalStatusOrderByCreatedAtDesc(ApprovalStatus status);

    long countByApprovalStatus(ApprovalStatus status);

    long countByApprovalStatusAndActiveTrue(ApprovalStatus status);

    long countByHasPendingUpdateTrueAndApprovalStatusNot(ApprovalStatus status);

    @EntityGraph(attributePaths = {"createdBy"})
    List<Destination> findByCreatedBy_UserIdOrderByCreatedAtDesc(Integer userId);

    @EntityGraph(attributePaths = {"createdBy"})
    List<Destination> findByCreatedBy_UserIdAndApprovalStatusOrderByCreatedAtDesc(
            Integer userId, ApprovalStatus status);

    @EntityGraph(attributePaths = {"createdBy"})
    List<Destination> findByHasPendingUpdateTrueOrderByUpdatedAtDesc();

    @EntityGraph(attributePaths = {"createdBy"})
    @Query("SELECT d FROM Destination d WHERE " +
           "d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED AND " +
           "(d.active IS NULL OR d.active = true) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           "  LOWER(d.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.category) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.season) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.location) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.country) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.state) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.city) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "(:country IS NULL OR :country = '' OR LOWER(d.country) = LOWER(:country)) AND " +
           "(:state IS NULL OR :state = '' OR LOWER(d.state) = LOWER(:state)) AND " +
           "(:category IS NULL OR :category = '' OR " +
           "  LOWER(d.category) LIKE LOWER(CONCAT('%', :category, '%')) OR " +
           "  (:categoryAlt IS NOT NULL AND :categoryAlt <> '' AND LOWER(d.category) LIKE LOWER(CONCAT('%', :categoryAlt, '%'))) OR " +
           "  (:weekendFallback = true AND d.typicalDurationDays IS NOT NULL AND d.typicalDurationDays <= 3)) AND " +
           "(:season IS NULL OR :season = '' OR LOWER(d.season) = LOWER(:season) OR LOWER(d.season) = 'all year') AND " +
           "(:minBudget IS NULL OR d.budget >= :minBudget) AND " +
           "(:maxBudget IS NULL OR d.budget <= :maxBudget) AND " +
           "(:maxDuration IS NULL OR d.typicalDurationDays IS NULL OR d.typicalDurationDays <= :maxDuration) AND " +
           "(:minRating IS NULL OR (d.rating IS NOT NULL AND d.rating >= :minRating))")
    Page<Destination> searchPublicDestinations(
            @Param("keyword") String keyword,
            @Param("country") String country,
            @Param("state") String state,
            @Param("category") String category,
            @Param("categoryAlt") String categoryAlt,
            @Param("weekendFallback") boolean weekendFallback,
            @Param("season") String season,
            @Param("minBudget") BigDecimal minBudget,
            @Param("maxBudget") BigDecimal maxBudget,
            @Param("maxDuration") Integer maxDuration,
            @Param("minRating") Double minRating,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"createdBy"})
    @Query("SELECT d FROM Destination d WHERE " +
           "d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED AND " +
           "(d.active IS NULL OR d.active = true) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           "  LOWER(d.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.category) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.season) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "  LOWER(d.location) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "(:category IS NULL OR :category = '' OR LOWER(d.category) = LOWER(:category)) AND " +
           "(:season IS NULL OR :season = '' OR LOWER(d.season) = LOWER(:season)) AND " +
           "(:minBudget IS NULL OR d.budget >= :minBudget) AND " +
           "(:maxBudget IS NULL OR d.budget <= :maxBudget) " +
           "ORDER BY d.rating DESC NULLS LAST")
    List<Destination> searchWithFilters(
            @Param("keyword") String keyword,
            @Param("category") String category,
            @Param("season") String season,
            @Param("minBudget") BigDecimal minBudget,
            @Param("maxBudget") BigDecimal maxBudget
    );

    @Query("SELECT DISTINCT d.country FROM Destination d WHERE d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED AND (d.active IS NULL OR d.active = true) AND d.country IS NOT NULL AND d.country <> '' ORDER BY d.country")
    List<String> findDistinctApprovedCountries();

    @Query("SELECT DISTINCT d.state FROM Destination d WHERE d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED AND (d.active IS NULL OR d.active = true) AND d.state IS NOT NULL AND d.state <> '' ORDER BY d.state")
    List<String> findDistinctApprovedStates();

    @Query("SELECT DISTINCT d.category FROM Destination d WHERE d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED AND (d.active IS NULL OR d.active = true) AND d.category IS NOT NULL AND d.category <> '' ORDER BY d.category")
    List<String> findDistinctApprovedCategories();

    @Query("SELECT DISTINCT d.season FROM Destination d WHERE d.approvalStatus = com.example.enums.ApprovalStatus.APPROVED AND (d.active IS NULL OR d.active = true) AND d.season IS NOT NULL AND d.season <> '' ORDER BY d.season")
    List<String> findDistinctApprovedSeasons();
}
