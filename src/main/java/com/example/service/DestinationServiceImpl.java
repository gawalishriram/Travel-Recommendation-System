package com.example.service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.example.dto.DestinationDTO;
import com.example.dto.DestinationImageDTO;
import com.example.dto.DestinationPageResponse;
import com.example.enums.ApprovalStatus;
import com.example.enums.NotificationType;
import com.example.enums.Role;
import com.example.exception.BadRequestException;
import com.example.exception.DestinationNotFoundException;
import com.example.exception.ForbiddenException;
import com.example.exception.UserNotFoundException;
import com.example.model.Destination;
import com.example.model.DestinationImage;
import com.example.model.RecentlyViewedDestination;
import com.example.model.User;
import com.example.repository.DestinationImageRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.RecentlyViewedRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.UserRepository;
import tools.jackson.databind.ObjectMapper;

@Service
public class DestinationServiceImpl implements DestinationService {

    private final DestinationRepository destinationRepository;
    private final DestinationImageRepository destinationImageRepository;
    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;
    private RecentlyViewedRepository recentlyViewedRepository;
    private CacheManager cacheManager;

    public DestinationServiceImpl(
            DestinationRepository destinationRepository,
            DestinationImageRepository destinationImageRepository,
            ReviewRepository reviewRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            ObjectMapper objectMapper) {
        this.destinationRepository = destinationRepository;
        this.destinationImageRepository = destinationImageRepository;
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @Autowired(required = false)
    public void setRecentlyViewedRepository(RecentlyViewedRepository recentlyViewedRepository) {
        this.recentlyViewedRepository = recentlyViewedRepository;
    }

    @Autowired(required = false)
    public void setCacheManager(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    private void evictCatalogCachesAfterCommit() {
        if (cacheManager == null) {
            return;
        }
        Runnable evict = () -> {
            for (String name : List.of("publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard")) {
                Cache cache = cacheManager.getCache(name);
                if (cache != null) {
                    cache.clear();
                }
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evict.run();
                }
            });
        } else {
            evict.run();
        }
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = "publicDestinations", key = "'all'")
    public List<DestinationDTO> getAllDestinations() {
        return convertToDTOs(destinationRepository
                .findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus.APPROVED));
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getAllDestinationsAdmin() {
        return convertToDTOs(destinationRepository.findAll(Sort.by(Sort.Direction.DESC, "destinationId")));
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getDestinationsByStatusAdmin(String status) {
        if ("PENDING_UPDATES".equalsIgnoreCase(status)) {
            return convertToDTOs(destinationRepository.findByHasPendingUpdateTrueOrderByUpdatedAtDesc());
        }
        ApprovalStatus parsed = ApprovalStatus.valueOf(status.trim().toUpperCase());
        return convertToDTOs(destinationRepository.findByApprovalStatusOrderByCreatedAtDesc(parsed));
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getContributorDestinations(Integer contributorUserId) {
        return convertToDTOs(destinationRepository.findByCreatedBy_UserIdOrderByCreatedAtDesc(contributorUserId));
    }

    @Override
    @Transactional(readOnly = true)
    public DestinationDTO getDestinationById(Integer id) {
        return getDestinationByIdForViewer(id, null, false);
    }

    @Override
    @Transactional(readOnly = true)
    public DestinationDTO getDestinationByIdForViewer(Integer id, Integer viewerUserId, boolean isAdmin) {
        Destination dest = destinationRepository.findById(id).orElse(null);
        if (dest == null) {
            return null;
        }
        boolean isOwner = viewerUserId != null
                && dest.getCreatedBy() != null
                && dest.getCreatedBy().getUserId().equals(viewerUserId);
        if (!isAdmin && !isOwner
                && (dest.getApprovalStatus() != ApprovalStatus.APPROVED || !dest.isActive())) {
            throw new DestinationNotFoundException("Destination is not available.");
        }
        DestinationDTO dto = convertToDTO(dest);
        dto.setReviewCount((int) reviewRepository.countByDestination_DestinationId(id));
        return dto;
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO addDestination(DestinationDTO destinationDTO) {
        return createDestination(destinationDTO, null, true);
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO createDestination(DestinationDTO dto, Integer actorUserId, boolean isAdmin) {
        Destination destination = new Destination();
        applyFields(destination, dto);

        if (isAdmin) {
            destination.setApprovalStatus(ApprovalStatus.APPROVED);
            destination.setActive(Boolean.TRUE);
            destination.setApprovedByAdminId(actorUserId);
            destination.setApprovedAt(new Timestamp(System.currentTimeMillis()));
        } else {
            User contributor = userRepository.findById(actorUserId)
                    .orElseThrow(() -> new UserNotFoundException("Contributor account not found"));
            if (contributor.getRole() != Role.ROLE_CONTRIBUTOR) {
                throw new ForbiddenException("Only contributors or admins can submit destinations.");
            }
            destination.setCreatedBy(contributor);
            destination.setApprovalStatus(ApprovalStatus.PENDING);
            destination.setActive(Boolean.TRUE);
            destination.setRejectionReason(null);
        }

        Destination saved = destinationRepository.save(destination);
        syncImages(saved, dto);
        evictCatalogCachesAfterCommit();

        if (!isAdmin && saved.getCreatedBy() != null) {
            notificationService.notifyUser(
                    saved.getCreatedBy(),
                    NotificationType.SUBMISSION_RECEIVED,
                    "Destination Submitted: " + saved.getName(),
                    "Your destination '" + saved.getName() + "' has been submitted for administrator review.",
                    saved.getDestinationId(),
                    "DESTINATION",
                    true
            );
            notificationService.notifyAdmins(
                    NotificationType.SUBMISSION_RECEIVED,
                    "New Destination Pending Review",
                    "Contributor " + saved.getCreatedBy().getName() + " submitted '" + saved.getName() + "'.",
                    saved.getDestinationId(),
                    "DESTINATION"
            );
        }

        return convertToDTO(destinationRepository.findById(saved.getDestinationId()).orElse(saved));
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO updateDestination(Integer id, DestinationDTO destinationDTO) {
        return updateDestinationWithActor(id, destinationDTO, null, true);
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO updateDestinationWithActor(
            Integer id, DestinationDTO dto, Integer actorUserId, boolean isAdmin) {
        Destination existing = destinationRepository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }

        if (!isAdmin) {
            if (existing.getCreatedBy() == null || !existing.getCreatedBy().getUserId().equals(actorUserId)) {
                throw new ForbiddenException("You can only modify your own destination submissions.");
            }
            if (existing.getApprovalStatus() == ApprovalStatus.APPROVED) {
                // Stage changes for admin reapproval without taking down the published destination
                try {
                    existing.setPendingUpdateJson(objectMapper.writeValueAsString(dto));
                    existing.setHasPendingUpdate(Boolean.TRUE);
                    destinationRepository.save(existing);
                    notificationService.notifyAdmins(
                            NotificationType.SUBMISSION_RECEIVED,
                            "Destination Update Pending Approval",
                            "Contributor submitted updates for approved destination '" + existing.getName() + "'.",
                            existing.getDestinationId(),
                            "DESTINATION"
                    );
                    return convertToDTO(existing);
                } catch (Exception e) {
                    throw new BadRequestException("Unable to stage destination update for review.");
                }
            } else {
                // PENDING or REJECTED -> direct edit and reset to PENDING
                applyFields(existing, dto);
                existing.setApprovalStatus(ApprovalStatus.PENDING);
                existing.setRejectionReason(null);
                Destination saved = destinationRepository.save(existing);
                syncImages(saved, dto);
                notificationService.notifyAdmins(
                        NotificationType.SUBMISSION_RECEIVED,
                        "Destination Resubmitted: " + saved.getName(),
                        "Contributor updated and resubmitted '" + saved.getName() + "' for review.",
                        saved.getDestinationId(),
                        "DESTINATION"
                );
                return convertToDTO(destinationRepository.findById(saved.getDestinationId()).orElse(saved));
            }
        }

        applyFields(existing, dto);
        if (dto.getActive() != null) {
            existing.setActive(dto.getActive());
        }
        Destination saved = destinationRepository.save(existing);
        syncImages(saved, dto);
        evictCatalogCachesAfterCommit();
        return convertToDTO(destinationRepository.findById(saved.getDestinationId()).orElse(saved));
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public void deleteDestination(Integer id) {
        destinationRepository.deleteById(id);
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public void deleteDestinationWithActor(Integer id, Integer actorUserId, boolean isAdmin) {
        Destination existing = destinationRepository.findById(id)
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));
        if (!isAdmin) {
            if (existing.getCreatedBy() == null || !existing.getCreatedBy().getUserId().equals(actorUserId)) {
                throw new ForbiddenException("You can only delete your own destination submissions.");
            }
            if (existing.getApprovalStatus() == ApprovalStatus.APPROVED) {
                throw new ForbiddenException("Published destinations cannot be deleted by contributors. Request deactivation from an admin.");
            }
        }
        destinationRepository.delete(existing);
        evictCatalogCachesAfterCommit();
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO approveDestination(Integer id, Integer adminId) {
        Destination dest = destinationRepository.findById(id)
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));

        if (dest.getHasPendingUpdate() && dest.getPendingUpdateJson() != null) {
            try {
                DestinationDTO pending = objectMapper.readValue(dest.getPendingUpdateJson(), DestinationDTO.class);
                applyFields(dest, pending);
                syncImages(dest, pending);
            } catch (Exception e) {
                throw new BadRequestException("Failed to apply pending destination update.");
            }
            dest.setHasPendingUpdate(Boolean.FALSE);
            dest.setPendingUpdateJson(null);
        }

        dest.setApprovalStatus(ApprovalStatus.APPROVED);
        dest.setRejectionReason(null);
        dest.setActive(Boolean.TRUE);
        dest.setApprovedByAdminId(adminId);
        dest.setApprovedAt(new Timestamp(System.currentTimeMillis()));
        Destination saved = destinationRepository.save(dest);
        evictCatalogCachesAfterCommit();

        if (saved.getCreatedBy() != null) {
            notificationService.notifyUser(
                    saved.getCreatedBy(),
                    NotificationType.DESTINATION_APPROVED,
                    "Destination Approved: " + saved.getName(),
                    "Great news! Your destination '" + saved.getName() + "' has been approved and is now live.",
                    saved.getDestinationId(),
                    "DESTINATION",
                    true
            );
        }
        return convertToDTO(saved);
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO rejectDestination(Integer id, Integer adminId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Rejection reason is required.");
        }
        Destination dest = destinationRepository.findById(id)
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));

        if (dest.getHasPendingUpdate()) {
            dest.setHasPendingUpdate(Boolean.FALSE);
            dest.setPendingUpdateJson(null);
            dest.setRejectionReason("Update rejected: " + reason.trim());
        } else {
            dest.setApprovalStatus(ApprovalStatus.REJECTED);
            dest.setRejectionReason(reason.trim());
        }
        Destination saved = destinationRepository.save(dest);
        evictCatalogCachesAfterCommit();

        if (saved.getCreatedBy() != null) {
            notificationService.notifyUser(
                    saved.getCreatedBy(),
                    NotificationType.DESTINATION_REJECTED,
                    "Destination Needs Changes: " + saved.getName(),
                    "Your submission '" + saved.getName() + "' was rejected. Reason: " + reason.trim(),
                    saved.getDestinationId(),
                    "DESTINATION",
                    true
            );
        }
        return convertToDTO(saved);
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "destinationFilters", "publicDiscoverySections", "adminDashboard"}, allEntries = true)
    public DestinationDTO toggleDestinationActive(Integer id, boolean active) {
        Destination dest = destinationRepository.findById(id)
                .orElseThrow(() -> new DestinationNotFoundException("Destination not found"));
        dest.setActive(active);
        DestinationDTO updated = convertToDTO(destinationRepository.save(dest));
        evictCatalogCachesAfterCommit();
        return updated;
    }

    @Override
    @Transactional(readOnly = true)
    public DestinationPageResponse getDestinationsPaginated(int page, int size) {
        return searchPublicDestinationsPaginated(null, null, null, null, null, null, null, null, null, "popularity", page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public DestinationPageResponse searchPublicDestinationsPaginated(
            String keyword,
            String country,
            String state,
            String category,
            String season,
            BigDecimal minBudget,
            BigDecimal maxBudget,
            Integer maxDuration,
            String sortBy,
            int page,
            int size) {
        return searchPublicDestinationsPaginated(
                keyword, country, state, category, season, minBudget, maxBudget, maxDuration, null, sortBy, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public DestinationPageResponse searchPublicDestinationsPaginated(
            String keyword,
            String country,
            String state,
            String category,
            String season,
            BigDecimal minBudget,
            BigDecimal maxBudget,
            Integer maxDuration,
            Double minRating,
            String sortBy,
            int page,
            int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        Sort sort = switch (sortBy != null ? sortBy.toLowerCase() : "popularity") {
            case "price_asc", "budget-asc" -> Sort.by(Sort.Direction.ASC, "budget");
            case "price_desc", "budget-desc" -> Sort.by(Sort.Direction.DESC, "budget");
            case "rating" -> Sort.by(Sort.Direction.DESC, "rating").and(Sort.by(Sort.Direction.DESC, "popularityScore"));
            case "newest" -> Sort.by(Sort.Direction.DESC, "destinationId");
            default -> Sort.by(Sort.Direction.DESC, "popularityScore").and(Sort.by(Sort.Direction.DESC, "rating"));
        };

        String normCat = normalizeCategoryStem(category);
        String altCat = resolveCategoryAlt(category);
        boolean weekendFallback = category != null && category.toLowerCase().contains("weekend");

        Pageable pageable = PageRequest.of(safePage, safeSize, sort);
        Page<Destination> result = destinationRepository.searchPublicDestinations(
                blankToNull(keyword),
                blankToNull(country),
                blankToNull(state),
                normCat,
                altCat,
                weekendFallback,
                blankToNull(season),
                minBudget,
                maxBudget,
                maxDuration,
                minRating,
                pageable
        );

        List<DestinationDTO> dtos = convertToDTOs(result.getContent());
        return new DestinationPageResponse(
                dtos,
                result.getNumber(),
                result.getTotalPages(),
                result.getTotalElements(),
                result.getSize()
        );
    }

    @Override
    public List<Map<String, String>> getSearchSuggestions(String query) {
        String q = query != null ? query.trim().toLowerCase() : "";
        if (q.isEmpty()) {
            return List.of();
        }
        List<Destination> approved = destinationRepository
                .findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus.APPROVED);
        Map<String, Map<String, String>> unique = new LinkedHashMap<>();
        for (Destination d : approved) {
            if (d.getName() != null && d.getName().toLowerCase().contains(q)) {
                unique.putIfAbsent("DEST:" + d.getName().toLowerCase(), Map.of(
                        "label", d.getName(),
                        "type", "Destination",
                        "value", d.getName(),
                        "destinationId", String.valueOf(d.getDestinationId())
                ));
            }
            if (d.getCity() != null && d.getCity().toLowerCase().contains(q)) {
                unique.putIfAbsent("CITY:" + d.getCity().toLowerCase(), Map.of(
                        "label", d.getCity(),
                        "type", "City",
                        "value", d.getCity()
                ));
            }
            if (d.getState() != null && d.getState().toLowerCase().contains(q)) {
                unique.putIfAbsent("STATE:" + d.getState().toLowerCase(), Map.of(
                        "label", d.getState(),
                        "type", "State",
                        "value", d.getState()
                ));
            }
            if (d.getCountry() != null && d.getCountry().toLowerCase().contains(q)) {
                unique.putIfAbsent("COUNTRY:" + d.getCountry().toLowerCase(), Map.of(
                        "label", d.getCountry(),
                        "type", "Country",
                        "value", d.getCountry()
                ));
            }
            if (unique.size() >= 10) {
                break;
            }
        }
        return new ArrayList<>(unique.values()).stream().limit(10).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getNearbyDestinations(Double lat, Double lng, String city, Double radiusKm) {
        Double originLat = lat;
        Double originLng = lng;
        if ((originLat == null || originLng == null) && city != null && !city.isBlank()) {
            CityCoordinatesLookup.Coordinates cityCoords = CityCoordinatesLookup.findCoordinates(city);
            if (cityCoords != null) {
                originLat = cityCoords.latitude();
                originLng = cityCoords.longitude();
            }
        }
        if (originLat == null || originLng == null) {
            return List.of();
        }

        double effectiveRadius = (radiusKm != null && radiusKm > 0) ? radiusKm : 1500.0;
        List<Destination> approved = destinationRepository
                .findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus.APPROVED);

        List<DestinationDTO> nearby = new ArrayList<>();
        for (Destination d : approved) {
            Double destLat = d.getLatitude();
            Double destLng = d.getLongitude();
            if (destLat == null || destLng == null) {
                CityCoordinatesLookup.Coordinates fallback = CityCoordinatesLookup.findCoordinates(
                        d.getCity() != null ? d.getCity() : (d.getLocation() != null ? d.getLocation() : d.getName())
                );
                if (fallback != null) {
                    destLat = fallback.latitude();
                    destLng = fallback.longitude();
                }
            }
            if (destLat == null || destLng == null) {
                continue;
            }
            double dist = CityCoordinatesLookup.haversineKm(originLat, originLng, destLat, destLng);
            if (dist <= effectiveRadius) {
                DestinationDTO dto = convertToDTO(d);
                dto.setLatitude(destLat);
                dto.setLongitude(destLng);
                dto.setDistanceKm(dist);
                nearby.add(dto);
            }
        }

        nearby.sort(Comparator.comparing(DestinationDTO::getDistanceKm));
        return nearby;
    }

    @Override
    @Transactional
    public void recordDestinationView(Integer destinationId, Integer userId) {
        if (userId == null || destinationId == null || recentlyViewedRepository == null) {
            return;
        }
        User user = userRepository.findById(userId).orElse(null);
        Destination dest = destinationRepository.findById(destinationId).orElse(null);
        if (user == null || dest == null
                || dest.getApprovalStatus() != ApprovalStatus.APPROVED
                || !dest.isActive()) {
            return;
        }
        RecentlyViewedDestination record = recentlyViewedRepository
                .findByUser_UserIdAndDestination_DestinationId(userId, destinationId)
                .orElseGet(RecentlyViewedDestination::new);
        record.setUser(user);
        record.setDestination(dest);
        record.setViewedAt(new Timestamp(System.currentTimeMillis()));
        recentlyViewedRepository.save(record);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getRecentlyViewedDestinations(Integer userId) {
        if (userId == null || recentlyViewedRepository == null) {
            return List.of();
        }
        List<RecentlyViewedDestination> rows = recentlyViewedRepository.findTop12ByUser_UserIdOrderByViewedAtDesc(userId);
        List<RecentlyViewedDestination> validRows = rows.stream()
                .filter(rv -> rv.getDestination() != null
                        && rv.getDestination().getApprovalStatus() == ApprovalStatus.APPROVED
                        && rv.getDestination().isActive())
                .limit(6)
                .toList();
        List<DestinationDTO> dtos = convertToDTOs(validRows.stream().map(RecentlyViewedDestination::getDestination).toList());
        for (int i = 0; i < dtos.size(); i++) {
            dtos.get(i).setViewedAt(validRows.get(i).getViewedAt());
        }
        return dtos;
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getSimilarDestinations(Integer destinationId) {
        Destination anchor = destinationRepository.findById(destinationId).orElse(null);
        if (anchor == null) {
            return List.of();
        }
        List<Destination> approved = destinationRepository
                .findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus.APPROVED);

        List<Destination> topSimilar = approved.stream()
                .filter(d -> !d.getDestinationId().equals(destinationId))
                .sorted((a, b) -> Integer.compare(similarityScore(anchor, b), similarityScore(anchor, a)))
                .limit(4)
                .toList();
        return convertToDTOs(topSimilar);
    }

    private int similarityScore(Destination anchor, Destination candidate) {
        int score = 0;
        if (anchor.getCategory() != null && candidate.getCategory() != null
                && anchor.getCategory().equalsIgnoreCase(candidate.getCategory())) {
            score += 40;
        }
        if (anchor.getSeason() != null && candidate.getSeason() != null
                && anchor.getSeason().equalsIgnoreCase(candidate.getSeason())) {
            score += 25;
        }
        if (anchor.getState() != null && candidate.getState() != null
                && anchor.getState().equalsIgnoreCase(candidate.getState())) {
            score += 20;
        }
        if (anchor.getBudget() != null && candidate.getBudget() != null
                && anchor.getBudget().doubleValue() > 0) {
            double diff = Math.abs(anchor.getBudget().doubleValue() - candidate.getBudget().doubleValue());
            if (diff <= anchor.getBudget().doubleValue() * 0.35) {
                score += 15;
            }
        }
        return score;
    }

    private String normalizeCategoryStem(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String lower = raw.trim().toLowerCase();
        if (lower.startsWith("mountain")) return "mountain";
        if (lower.startsWith("beach")) return "beach";
        if (lower.startsWith("histor")) return "histor";
        if (lower.startsWith("weekend")) return "weekend";
        return raw.trim();
    }

    private String resolveCategoryAlt(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String lower = raw.trim().toLowerCase();
        if (lower.contains("histor")) return "heritage";
        if (lower.contains("heritage")) return "histor";
        if (lower.contains("weekend")) return "nature";
        return null;
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = "destinationFilters", key = "'all'")
    public Map<String, List<String>> getAvailableFilterOptions() {
        List<String> countries = destinationRepository.findDistinctApprovedCountries();
        List<String> states = destinationRepository.findDistinctApprovedStates();
        List<String> categories = destinationRepository.findDistinctApprovedCategories();
        List<String> seasons = destinationRepository.findDistinctApprovedSeasons();
        return Map.of(
                "countries", countries != null ? countries : List.of(),
                "states", states != null ? states : List.of(),
                "categories", categories != null ? categories : List.of(),
                "seasons", seasons != null ? seasons : List.of()
        );
    }

    @Override
    @Transactional
    @CacheEvict(value = {"publicDestinations", "publicDiscoverySections"}, allEntries = true)
    public DestinationDTO rateDestination(Integer id, Double rating) {
        if (rating == null || rating < 1.0 || rating > 5.0) {
            throw new IllegalArgumentException("Rating must be between 1.0 and 5.0");
        }
        return destinationRepository.findById(id).map(destination -> {
            Double avg = reviewRepository.findAverageRatingByDestinationId(id);
            if (avg != null) {
                destination.setRating(Math.round(avg * 10.0) / 10.0);
            } else {
                destination.setRating(Math.round(rating * 10.0) / 10.0);
            }
            return convertToDTO(destinationRepository.save(destination));
        }).orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> searchDestinations(
            String keyword,
            String category,
            String season,
            Double minBudget,
            Double maxBudget) {
        return convertToDTOs(destinationRepository
                .searchWithFilters(
                        blankToNull(keyword),
                        blankToNull(category),
                        blankToNull(season),
                        minBudget != null ? BigDecimal.valueOf(minBudget) : null,
                        maxBudget != null ? BigDecimal.valueOf(maxBudget) : null
                ));
    }

    private void applyFields(Destination dest, DestinationDTO dto) {
        dest.setName(dto.getName().trim());
        dest.setShortDescription(trimOrNull(dto.getShortDescription()));
        dest.setDescription(dto.getDescription().trim());
        dest.setBudget(dto.getBudget());
        dest.setSeason(dto.getSeason().trim());
        dest.setCategory(dto.getCategory().trim());

        long reviewCount = dest.getDestinationId() != null
                ? reviewRepository.countByDestination_DestinationId(dest.getDestinationId())
                : 0;
        if (reviewCount == 0 && dto.getRating() != null) {
            dest.setRating(dto.getRating());
        } else if (dest.getRating() == null) {
            dest.setRating(0.0);
        }

        String requestedCover = firstNonBlank(dto.getPrimaryImageUrl(), dto.getImageUrl());
        if (requestedCover != null) {
            dest.setImageUrl(requestedCover);
        } else if (dto.getImageUrls() != null && !dto.getImageUrls().isEmpty()) {
            dest.setImageUrl(dto.getImageUrls().get(0).trim());
        }

        dest.setCountry(trimOrNull(dto.getCountry()));
        dest.setState(trimOrNull(dto.getState()));
        dest.setCity(trimOrNull(dto.getCity()));
        dest.setFullAddress(trimOrNull(dto.getFullAddress()));
        if (dto.getLocation() != null && !dto.getLocation().isBlank()) {
            dest.setLocation(dto.getLocation().trim());
        } else {
            dest.setLocation(buildLocationLabel(dest.getCity(), dest.getState(), dest.getCountry()));
        }
        validateCoordinatesIfProvided(dto.getLatitude(), dto.getLongitude());
        dest.setLatitude(dto.getLatitude());
        dest.setLongitude(dto.getLongitude());
        dest.setTypicalDurationDays(dto.getTypicalDurationDays());
        dest.setHighlights(trimOrNull(dto.getHighlights()));
        dest.setNearbyAttractions(trimOrNull(dto.getNearbyAttractions()));
        dest.setActivities(trimOrNull(dto.getActivities()));
        dest.setAccommodationInfo(trimOrNull(dto.getAccommodationInfo()));
        dest.setTravelTips(trimOrNull(dto.getTravelTips()));
        dest.setSafetyInfo(trimOrNull(dto.getSafetyInfo()));
        dest.setBestTimeToVisit(trimOrNull(dto.getBestTimeToVisit()));
        dest.setEntryFee(trimOrNull(dto.getEntryFee()));
        dest.setOpeningHours(trimOrNull(dto.getOpeningHours()));
        dest.setTransportationInfo(trimOrNull(dto.getTransportationInfo()));
        dest.setParkingInfo(trimOrNull(dto.getParkingInfo()));
        dest.setAccessibilityInfo(trimOrNull(dto.getAccessibilityInfo()));
    }

    private void syncImages(Destination dest, DestinationDTO dto) {
        List<String> urls = new ArrayList<>();
        if (dto.getImageUrls() != null) {
            for (String u : dto.getImageUrls()) {
                if (u != null && !u.isBlank() && !urls.contains(u.trim())) {
                    urls.add(u.trim());
                }
            }
        } else if (dto.getImages() != null) {
            for (DestinationImageDTO imgDto : dto.getImages()) {
                if (imgDto != null && imgDto.getImageUrl() != null && !imgDto.getImageUrl().isBlank()) {
                    String trimmed = imgDto.getImageUrl().trim();
                    if (!urls.contains(trimmed)) {
                        urls.add(trimmed);
                    }
                }
            }
        }

        String requestedCover = firstNonBlank(dto.getPrimaryImageUrl(), dto.getImageUrl());
        if (requestedCover != null && !urls.contains(requestedCover)) {
            urls.add(0, requestedCover);
        }

        if (urls.isEmpty()) {
            if (dto.getImageUrls() != null) {
                destinationImageRepository.deleteByDestination_DestinationId(dest.getDestinationId());
                dest.setImageUrl(null);
                destinationRepository.save(dest);
            }
            return;
        }

        String coverUrl = (requestedCover != null && urls.contains(requestedCover))
                ? requestedCover
                : urls.get(0);

        destinationImageRepository.deleteByDestination_DestinationId(dest.getDestinationId());
        destinationImageRepository.flush();
        for (int i = 0; i < urls.size(); i++) {
            String url = urls.get(i);
            DestinationImage img = new DestinationImage();
            img.setDestination(dest);
            img.setImageUrl(url);
            img.setFileName("image-" + (i + 1));
            img.setIsPrimary(url.equals(coverUrl));
            img.setDisplayOrder(i);
            destinationImageRepository.save(img);
        }
        dest.setImageUrl(coverUrl);
        destinationRepository.save(dest);
    }

    private List<DestinationDTO> convertToDTOs(List<Destination> destinations) {
        if (destinations == null || destinations.isEmpty()) {
            return List.of();
        }
        List<Integer> ids = destinations.stream()
                .map(Destination::getDestinationId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        Map<Integer, List<DestinationImage>> imagesByDest = ids.isEmpty()
                ? Map.of()
                : destinationImageRepository
                        .findByDestination_DestinationIdInOrderByDestination_DestinationIdAscDisplayOrderAscImageIdAsc(ids)
                        .stream()
                        .collect(Collectors.groupingBy(img -> img.getDestination().getDestinationId()));

        Map<Integer, Long> reviewCounts = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] row : reviewRepository.countReviewsByDestinationIds(ids)) {
                if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                    reviewCounts.put(((Number) row[0]).intValue(), ((Number) row[1]).longValue());
                }
            }
        }

        return destinations.stream()
                .map(d -> mapToDTO(
                        d,
                        imagesByDest.getOrDefault(d.getDestinationId(), List.of()),
                        reviewCounts.getOrDefault(d.getDestinationId(), 0L).intValue()
                ))
                .toList();
    }

    private DestinationDTO convertToDTO(Destination d) {
        List<DestinationImage> imgs = destinationImageRepository
                .findByDestination_DestinationIdOrderByDisplayOrderAscImageIdAsc(d.getDestinationId());
        int reviewCount = (int) reviewRepository.countByDestination_DestinationId(d.getDestinationId());
        return mapToDTO(d, imgs, reviewCount);
    }

    private DestinationDTO mapToDTO(Destination d, List<DestinationImage> rawImages, int reviewCount) {
        DestinationDTO dto = new DestinationDTO();
        dto.setDestinationId(d.getDestinationId());
        dto.setName(d.getName());
        dto.setShortDescription(d.getShortDescription());
        dto.setDescription(d.getDescription());
        dto.setBudget(d.getBudget());
        dto.setSeason(d.getSeason());
        dto.setCategory(d.getCategory());
        dto.setRating(d.getRating());
        dto.setImageUrl(d.getImageUrl());
        dto.setLocation(d.getLocation());
        dto.setFullAddress(d.getFullAddress());
        dto.setCountry(d.getCountry());
        dto.setState(d.getState());
        dto.setCity(d.getCity());
        dto.setLatitude(d.getLatitude());
        dto.setLongitude(d.getLongitude());
        dto.setTypicalDurationDays(d.getTypicalDurationDays());
        dto.setHighlights(d.getHighlights());
        dto.setNearbyAttractions(d.getNearbyAttractions());
        dto.setActivities(d.getActivities());
        dto.setAccommodationInfo(d.getAccommodationInfo());
        dto.setTravelTips(d.getTravelTips());
        dto.setSafetyInfo(d.getSafetyInfo());
        dto.setBestTimeToVisit(d.getBestTimeToVisit());
        dto.setEntryFee(d.getEntryFee());
        dto.setOpeningHours(d.getOpeningHours());
        dto.setTransportationInfo(d.getTransportationInfo());
        dto.setParkingInfo(d.getParkingInfo());
        dto.setAccessibilityInfo(d.getAccessibilityInfo());
        dto.setApprovalStatus(d.getApprovalStatus().name());
        dto.setRejectionReason(d.getRejectionReason());
        dto.setActive(d.isActive());
        dto.setPopularityScore(d.getPopularityScore());
        dto.setHasPendingUpdate(d.getHasPendingUpdate());
        dto.setCreatedAt(d.getCreatedAt());
        dto.setUpdatedAt(d.getUpdatedAt());
        if (d.getCreatedBy() != null) {
            dto.setCreatedByUserId(d.getCreatedBy().getUserId());
            dto.setCreatedByName(d.getCreatedBy().getName());
        }

        List<DestinationImageDTO> imgDtos = rawImages
                .stream()
                .map(img -> {
                    DestinationImageDTO i = new DestinationImageDTO();
                    i.setImageId(img.getImageId());
                    i.setImageUrl(img.getImageUrl());
                    i.setFileName(img.getFileName());
                    i.setIsPrimary(img.getIsPrimary());
                    i.setDisplayOrder(img.getDisplayOrder());
                    return i;
                })
                .toList();
        dto.setImages(imgDtos);
        dto.setImageUrls(imgDtos.stream().map(DestinationImageDTO::getImageUrl).toList());
        String primaryUrl = imgDtos.stream()
                .filter(i -> Boolean.TRUE.equals(i.getIsPrimary()))
                .map(DestinationImageDTO::getImageUrl)
                .findFirst()
                .orElse(null);
        if (primaryUrl == null || primaryUrl.isBlank()) {
            primaryUrl = (dto.getImageUrl() != null && !dto.getImageUrl().isBlank())
                    ? dto.getImageUrl()
                    : (!imgDtos.isEmpty() ? imgDtos.get(0).getImageUrl() : null);
        }
        dto.setImageUrl(primaryUrl);
        dto.setPrimaryImageUrl(primaryUrl);
        dto.setReviewCount(reviewCount);
        return dto;
    }

    private void validateCoordinatesIfProvided(Double lat, Double lng) {
        if (lat == null && lng == null) {
            return;
        }
        if (lat == null || lng == null) {
            throw new BadRequestException("Both latitude and longitude must be provided together.");
        }
        if (Double.isNaN(lat) || Double.isInfinite(lat) || lat < -90.0 || lat > 90.0) {
            throw new BadRequestException("Latitude must be between -90 and 90.");
        }
        if (Double.isNaN(lng) || Double.isInfinite(lng) || lng < -180.0 || lng > 180.0) {
            throw new BadRequestException("Longitude must be between -180 and 180.");
        }
    }

    private String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a.trim();
        if (b != null && !b.isBlank()) return b.trim();
        return null;
    }

    private String blankToNull(String val) {
        return (val != null && !val.isBlank()) ? val.trim() : null;
    }

    private String trimOrNull(String val) {
        return (val != null && !val.isBlank()) ? val.trim() : null;
    }

    private String buildLocationLabel(String city, String state, String country) {
        List<String> parts = new ArrayList<>();
        if (city != null && !city.isBlank()) parts.add(city.trim());
        if (state != null && !state.isBlank()) parts.add(state.trim());
        if (country != null && !country.isBlank()) parts.add(country.trim());
        return parts.isEmpty() ? null : String.join(", ", parts);
    }
}
