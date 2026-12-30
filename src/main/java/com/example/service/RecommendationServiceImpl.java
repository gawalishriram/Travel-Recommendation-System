package com.example.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.DestinationDTO;
import com.example.dto.DestinationImageDTO;
import com.example.dto.RecommendationRequest;
import com.example.dto.TravelPackageDTO;
import com.example.enums.ApprovalStatus;
import com.example.model.Booking;
import com.example.model.Destination;
import com.example.model.Favorite;
import com.example.model.RecentlyViewedDestination;
import com.example.model.Review;
import com.example.model.User;
import com.example.model.UserSearchHistory;
import com.example.repository.BookingRepository;
import com.example.repository.DestinationImageRepository;
import com.example.repository.DestinationRepository;
import com.example.repository.FavoriteRepository;
import com.example.repository.RecentlyViewedRepository;
import com.example.repository.ReviewRepository;
import com.example.repository.UserRepository;
import com.example.repository.UserSearchHistoryRepository;

@Service
public class RecommendationServiceImpl implements RecommendationService {

    private final DestinationRepository destinationRepository;
    private final DestinationImageRepository destinationImageRepository;
    private final ReviewRepository reviewRepository;
    private final FavoriteRepository favoriteRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final UserSearchHistoryRepository searchHistoryRepository;
    private final RecentlyViewedRepository recentlyViewedRepository;
    private final TravelPackageService packageService;
    private CacheManager cacheManager;

    @Autowired(required = false)
    public void setCacheManager(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    public RecommendationServiceImpl(
            DestinationRepository destinationRepository,
            DestinationImageRepository destinationImageRepository,
            ReviewRepository reviewRepository,
            FavoriteRepository favoriteRepository,
            BookingRepository bookingRepository,
            UserRepository userRepository,
            UserSearchHistoryRepository searchHistoryRepository,
            RecentlyViewedRepository recentlyViewedRepository,
            TravelPackageService packageService) {
        this.destinationRepository = destinationRepository;
        this.destinationImageRepository = destinationImageRepository;
        this.reviewRepository = reviewRepository;
        this.favoriteRepository = favoriteRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.searchHistoryRepository = searchHistoryRepository;
        this.recentlyViewedRepository = recentlyViewedRepository;
        this.packageService = packageService;
    }

    @Override
    public List<DestinationDTO> getRecommendations(RecommendationRequest request) {
        return getRecommendationsForUser(request, null);
    }

    @Override
    @Transactional
    public List<DestinationDTO> getRecommendationsForUser(RecommendationRequest request, Integer userId) {
        RecommendationRequest effective = request != null ? request : new RecommendationRequest();

        User user = null;
        if (userId != null) {
            user = userRepository.findById(userId).orElse(null);
            if (user != null) {
                recordSearchHistory(user, effective);
            }
        }

        return scoreAndRank(effective, user, true);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DestinationDTO> getPersonalizedFeed(Integer userId) {
        User user = userId != null ? userRepository.findById(userId).orElse(null) : null;
        RecommendationRequest derived = new RecommendationRequest();

        if (user != null) {
            derived.setBudget(user.getPreferredBudget());
            derived.setCategory(user.getPreferredCategory());
            derived.setSeason(user.getPreferredSeason());
            derived.setPreferredLocation(user.getPreferredLocation());
            derived.setDurationDays(user.getPreferredDurationDays());

            List<UserSearchHistory> recent = searchHistoryRepository.findTop10ByUser_UserIdOrderByCreatedAtDesc(userId);
            if (!recent.isEmpty()) {
                UserSearchHistory latest = recent.get(0);
                if (derived.getCategory() == null) derived.setCategory(latest.getCategory());
                if (derived.getSeason() == null) derived.setSeason(latest.getSeason());
                if (derived.getBudget() == null) derived.setBudget(latest.getMaxBudget());
                if (derived.getDurationDays() == null) derived.setDurationDays(latest.getDurationDays());
            }
        }

        return scoreAndRank(derived, user, false).stream().limit(12).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, List<DestinationDTO>> getDiscoverySections(Integer userId) {
        if (userId == null && cacheManager != null) {
            Cache cache = cacheManager.getCache("publicDiscoverySections");
            if (cache != null) {
                @SuppressWarnings("unchecked")
                Map<String, List<DestinationDTO>> cached = cache.get("anonymous", Map.class);
                if (cached != null) {
                    return cached;
                }
            }
        }

        // Single query for all approved destinations (reused across all sections)
        List<Destination> approved = destinationRepository
                .findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus.APPROVED);

        List<DestinationDTO> recommended = getPersonalizedFeedFromCandidates(userId, approved).stream().limit(6).toList();

        List<Destination> trendingEntities = approved.stream()
                .sorted(Comparator
                        .comparing((Destination d) -> d.getPopularityScore() != null ? d.getPopularityScore() : 0, Comparator.reverseOrder())
                        .thenComparing(d -> d.getRating() != null ? d.getRating() : 0.0, Comparator.reverseOrder()))
                .limit(6)
                .toList();

        List<Destination> budgetEntities = approved.stream()
                .filter(d -> d.getBudget() != null)
                .sorted(Comparator.comparing(Destination::getBudget))
                .limit(6)
                .toList();

        List<Destination> weekendEntities = approved.stream()
                .filter(d -> (d.getTypicalDurationDays() != null && d.getTypicalDurationDays() <= 3)
                        || (d.getCategory() != null && d.getCategory().toLowerCase().contains("weekend")))
                .sorted(Comparator
                        .comparing((Destination d) -> d.getRating() != null ? d.getRating() : 0.0, Comparator.reverseOrder()))
                .limit(6)
                .toList();

        if (weekendEntities.isEmpty()) {
            weekendEntities = approved.stream()
                    .filter(d -> d.getTypicalDurationDays() == null || d.getTypicalDurationDays() <= 4)
                    .limit(6)
                    .toList();
        }

        List<Destination> latestEntities = approved.stream()
                .sorted(Comparator
                        .comparing((Destination d) -> d.getDestinationId() != null ? d.getDestinationId() : 0, Comparator.reverseOrder()))
                .limit(6)
                .toList();

        List<Destination> topRatedEntities = approved.stream()
                .sorted(Comparator
                        .comparing((Destination d) -> d.getRating() != null ? d.getRating() : 0.0, Comparator.reverseOrder())
                        .thenComparing(d -> d.getPopularityScore() != null ? d.getPopularityScore() : 0, Comparator.reverseOrder()))
                .limit(6)
                .toList();

        List<Destination> allNeeded = new ArrayList<>();
        allNeeded.addAll(trendingEntities);
        allNeeded.addAll(budgetEntities);
        allNeeded.addAll(weekendEntities);
        allNeeded.addAll(latestEntities);
        allNeeded.addAll(topRatedEntities);
        BatchMeta meta = loadBatchMeta(allNeeded);

        List<DestinationDTO> trending = trendingEntities.stream()
                .map(d -> toDTO(d, null, null, 1, false, meta))
                .toList();
        List<DestinationDTO> budgetFriendly = budgetEntities.stream()
                .map(d -> toDTO(d, null, null, 1, false, meta))
                .toList();
        List<DestinationDTO> weekendGetaways = weekendEntities.stream()
                .map(d -> toDTO(d, null, null, 1, false, meta))
                .toList();
        List<DestinationDTO> latest = latestEntities.stream()
                .map(d -> toDTO(d, null, null, 1, false, meta))
                .toList();
        List<DestinationDTO> topRated = topRatedEntities.stream()
                .map(d -> toDTO(d, null, null, 1, false, meta))
                .toList();

        Map<String, List<DestinationDTO>> sections = new LinkedHashMap<>();
        sections.put("recommendedForYou", recommended);
        sections.put("trending", trending);
        sections.put("budgetFriendly", budgetFriendly);
        sections.put("weekendGetaways", weekendGetaways);
        sections.put("latest", latest);
        sections.put("topRated", topRated);

        if (userId == null && cacheManager != null) {
            Cache cache = cacheManager.getCache("publicDiscoverySections");
            if (cache != null) {
                cache.put("anonymous", sections);
            }
        }
        return sections;
    }

    private List<DestinationDTO> getPersonalizedFeedFromCandidates(Integer userId, List<Destination> candidates) {
        User user = userId != null ? userRepository.findById(userId).orElse(null) : null;
        RecommendationRequest derived = new RecommendationRequest();

        if (user != null) {
            derived.setBudget(user.getPreferredBudget());
            derived.setCategory(user.getPreferredCategory());
            derived.setSeason(user.getPreferredSeason());
            derived.setPreferredLocation(user.getPreferredLocation());
            derived.setDurationDays(user.getPreferredDurationDays());

            List<UserSearchHistory> recent = searchHistoryRepository.findTop10ByUser_UserIdOrderByCreatedAtDesc(userId);
            if (!recent.isEmpty()) {
                UserSearchHistory latest = recent.get(0);
                if (derived.getCategory() == null) derived.setCategory(latest.getCategory());
                if (derived.getSeason() == null) derived.setSeason(latest.getSeason());
                if (derived.getBudget() == null) derived.setBudget(latest.getMaxBudget());
                if (derived.getDurationDays() == null) derived.setDurationDays(latest.getDurationDays());
            }
        }

        return scoreAndRank(derived, user, false, candidates).stream().limit(12).toList();
    }

    private List<DestinationDTO> scoreAndRank(RecommendationRequest req, User user, boolean includePackages) {
        List<Destination> candidates = destinationRepository
                .findByApprovalStatusAndActiveTrueOrderByPopularityScoreDescRatingDesc(ApprovalStatus.APPROVED);
        return scoreAndRank(req, user, includePackages, candidates);
    }

    private List<DestinationDTO> scoreAndRank(RecommendationRequest req, User user, boolean includePackages, List<Destination> candidates) {

        Set<String> wishlistCategories = new HashSet<>();
        Set<Integer> bookedDestinationIds = new HashSet<>();
        Set<String> highRatedCategories = new HashSet<>();
        Set<String> viewedCategories = new HashSet<>();
        Set<String> searchHistoryCategories = new HashSet<>();

        if (user != null) {
            for (Favorite fav : favoriteRepository.findByUser_UserIdOrderByCreatedAtDesc(user.getUserId())) {
                if (fav.getDestination() != null && fav.getDestination().getCategory() != null) {
                    wishlistCategories.add(fav.getDestination().getCategory().toLowerCase());
                }
            }
            for (Booking b : bookingRepository.findByUser_UserIdOrderByBookingDateDesc(user.getUserId())) {
                if (b.getDestination() != null) {
                    bookedDestinationIds.add(b.getDestination().getDestinationId());
                }
            }
            for (Review r : reviewRepository.findByUser_UserIdOrderByCreatedAtDesc(user.getUserId())) {
                if (r.getRating() >= 4 && r.getDestination() != null && r.getDestination().getCategory() != null) {
                    highRatedCategories.add(r.getDestination().getCategory().toLowerCase());
                }
            }
            for (RecentlyViewedDestination rv : recentlyViewedRepository.findTop12ByUser_UserIdOrderByViewedAtDesc(user.getUserId())) {
                if (rv.getDestination() != null && rv.getDestination().getCategory() != null) {
                    viewedCategories.add(rv.getDestination().getCategory().toLowerCase());
                }
            }
            for (UserSearchHistory h : searchHistoryRepository.findTop10ByUser_UserIdOrderByCreatedAtDesc(user.getUserId())) {
                if (h.getCategory() != null && !h.getCategory().isBlank() && !"any".equalsIgnoreCase(h.getCategory())) {
                    searchHistoryCategories.add(h.getCategory().trim().toLowerCase());
                }
            }
        }

        int travelers = (req.getNumberOfTravelers() != null && req.getNumberOfTravelers() > 0)
                ? req.getNumberOfTravelers()
                : 1;
        String keyword = normalize(req.getKeyword());
        String prefCategory = normalize(req.getTravelType());
        String prefSeason = normalize(req.getSeason());
        String prefLocation = normalize(req.getPreferredLocation());
        String startingLoc = normalize(req.getStartingLocation());
        BigDecimal maxBudget = req.getBudget();
        Integer prefDuration = req.getDurationDays();

        Set<String> interestSet = new HashSet<>();
        if (req.getInterests() != null) {
            for (String i : req.getInterests()) {
                if (i != null && !i.isBlank()) {
                    interestSet.add(i.trim().toLowerCase());
                }
            }
        }

        CityCoordinatesLookup.Coordinates originCoords = !startingLoc.isEmpty()
                ? CityCoordinatesLookup.findCoordinates(startingLoc)
                : null;

        Map<Integer, List<TravelPackageDTO>> pkgCache = new HashMap<>();
        if (includePackages) {
            for (TravelPackageDTO pkg : packageService.getPublicPackages(null, null, null, null)) {
                pkgCache.computeIfAbsent(pkg.getDestinationId(), k -> new ArrayList<>()).add(pkg);
            }
        }

        String groupType = normalize(req.getGroupType());
        BatchMeta candidateMeta = loadBatchMeta(candidates);

        List<ScoredDestination> scored = new ArrayList<>();
        for (Destination d : candidates) {
            if (!keyword.isEmpty() && !matchesKeyword(d, keyword)) {
                continue;
            }

            double budgetScore = computeBudgetScore(d.getBudget(), maxBudget, travelers);
            double interestScore = computeInterestScore(
                    d, prefCategory, interestSet, wishlistCategories, highRatedCategories, viewedCategories, searchHistoryCategories);
            double seasonScore = computeSeasonScore(d, prefSeason);
            double durationLocScore = computeDurationAndLocationScore(d, prefDuration, prefLocation, originCoords);

            int reviewCount = candidateMeta.reviewCounts().getOrDefault(d.getDestinationId(), 0);
            double ratingBoost = computeRatingQualityBoost(d.getRating(), reviewCount);
            double groupBoost = computeGroupFitBoost(d, groupType);
            double freshnessBoost = computeFreshnessBoost(d);

            double weighted = (0.35 * budgetScore)
                    + (0.30 * interestScore)
                    + (0.20 * seasonScore)
                    + (0.15 * durationLocScore)
                    + ratingBoost
                    + groupBoost
                    + freshnessBoost;

            if (bookedDestinationIds.contains(d.getDestinationId())) {
                weighted = Math.max(0, weighted - 3.0);
            }

            int finalScore = (int) Math.min(100, Math.max(0, Math.round(weighted)));
            Double distanceKm = computeDistance(d, originCoords);
            String explanation = buildExplanation(
                    d, budgetScore, interestScore, seasonScore, durationLocScore,
                    maxBudget, travelers, prefCategory, interestSet, prefSeason, prefLocation,
                    startingLoc, distanceKm, wishlistCategories, viewedCategories, groupType, groupBoost);

            scored.add(new ScoredDestination(d, finalScore, explanation, distanceKm));
        }

        List<ScoredDestination> sorted = scored.stream()
                .sorted(Comparator
                        .comparingInt(ScoredDestination::score).reversed()
                        .thenComparing(sd -> sd.destination().getRating() != null ? sd.destination().getRating() : 0.0,
                                Comparator.reverseOrder()))
                .toList();

        return sorted.stream()
                .map(sd -> {
                    DestinationDTO dto = toDTO(sd.destination(), sd.score(), sd.explanation(), travelers, includePackages, candidateMeta);
                    dto.setDistanceKm(sd.distanceKm());
                    if (includePackages) {
                        dto.setMatchingPackages(pkgCache.getOrDefault(sd.destination().getDestinationId(), List.of()));
                    }
                    return dto;
                })
                .toList();
    }

    private Double computeDistance(Destination d, CityCoordinatesLookup.Coordinates originCoords) {
        if (originCoords == null) return null;
        Double destLat = d.getLatitude();
        Double destLng = d.getLongitude();
        if (destLat == null || destLng == null) {
            CityCoordinatesLookup.Coordinates fallback = CityCoordinatesLookup.findCoordinates(
                    d.getCity() != null ? d.getCity() : (d.getLocation() != null ? d.getLocation() : d.getName()));
            if (fallback != null) {
                destLat = fallback.latitude();
                destLng = fallback.longitude();
            }
        }
        if (destLat == null || destLng == null) return null;
        return CityCoordinatesLookup.haversineKm(originCoords.latitude(), originCoords.longitude(), destLat, destLng);
    }

    private double computeBudgetScore(BigDecimal destBudget, BigDecimal userMaxBudget, int travelers) {
        if (userMaxBudget == null || userMaxBudget.compareTo(BigDecimal.ZERO) <= 0 || destBudget == null) {
            return 75.0;
        }
        double totalTripEst = destBudget.doubleValue() * Math.max(1, travelers);
        double ub = userMaxBudget.doubleValue();
        if (totalTripEst <= ub) {
            double ratio = totalTripEst / ub;
            return 80.0 + (20.0 * Math.min(1.0, ratio));
        }
        double overRatio = (totalTripEst - ub) / ub;
        if (overRatio <= 0.20) return 60.0;
        if (overRatio <= 0.45) return 35.0;
        return 10.0;
    }

    private double computeInterestScore(
            Destination d,
            String prefCategory,
            Set<String> interests,
            Set<String> wishlistCategories,
            Set<String> highRatedCategories,
            Set<String> viewedCategories,
            Set<String> searchHistoryCategories) {
        String dc = d.getCategory() != null ? d.getCategory().trim().toLowerCase() : "";
        boolean hasPref = !prefCategory.isEmpty() && !"any".equalsIgnoreCase(prefCategory);

        if (!interests.isEmpty()) {
            for (String interest : interests) {
                if (categoriesLooselyMatch(dc, interest) || contains(d.getHighlights(), interest) || contains(d.getDescription(), interest)) {
                    return 100.0;
                }
            }
        }
        if (hasPref && categoriesLooselyMatch(dc, prefCategory)) {
            return 100.0;
        }
        if (wishlistCategories.contains(dc) || highRatedCategories.contains(dc)) {
            return hasPref ? 75.0 : 96.0;
        }
        if (viewedCategories.contains(dc) || searchHistoryCategories.contains(dc)) {
            return hasPref ? 70.0 : 88.0;
        }
        if (!hasPref && interests.isEmpty()) {
            return 75.0;
        }
        return 22.0;
    }

    private boolean categoriesLooselyMatch(String catA, String catB) {
        if (catA.isEmpty() || catB.isEmpty()) return false;
        String a = catA.toLowerCase();
        String b = catB.toLowerCase();
        if (a.equals(b) || a.contains(b) || b.contains(a)) return true;
        if ((a.contains("histor") || a.contains("herit")) && (b.contains("histor") || b.contains("herit"))) return true;
        if ((a.contains("mountain") && b.contains("mountain")) || (a.contains("beach") && b.contains("beach"))) return true;
        return false;
    }

    private double computeSeasonScore(Destination d, String prefSeason) {
        if (prefSeason.isEmpty() || "any".equalsIgnoreCase(prefSeason)) {
            return 80.0;
        }
        String ds = d.getSeason() != null ? d.getSeason().trim() : "";
        String bt = d.getBestTimeToVisit() != null ? d.getBestTimeToVisit().trim() : "";
        if (ds.equalsIgnoreCase(prefSeason) || ds.equalsIgnoreCase("All Year") || ds.equalsIgnoreCase("Any")) {
            return 100.0;
        }
        if (bt.toLowerCase().contains(prefSeason.toLowerCase())) {
            return 85.0;
        }
        return 25.0;
    }

    private double computeDurationAndLocationScore(
            Destination d,
            Integer prefDuration,
            String prefLocation,
            CityCoordinatesLookup.Coordinates originCoords) {
        double durScore = 80.0;
        if (prefDuration != null && prefDuration > 0 && d.getTypicalDurationDays() != null) {
            int diff = Math.abs(d.getTypicalDurationDays() - prefDuration);
            if (diff == 0) durScore = 100.0;
            else if (diff <= 2) durScore = 85.0;
            else if (diff <= 4) durScore = 60.0;
            else durScore = 30.0;
        }

        double locScore = 75.0;
        if (!prefLocation.isEmpty()) {
            locScore = matchesLocation(d, prefLocation) ? 100.0 : 40.0;
        } else if (originCoords != null) {
            Double dist = computeDistance(d, originCoords);
            if (dist != null) {
                if (dist <= 300) locScore = 100.0;
                else if (dist <= 800) locScore = 82.0;
                else locScore = 55.0;
            }
        }

        return (!prefLocation.isEmpty() || originCoords != null)
                ? (durScore * 0.6) + (locScore * 0.4)
                : durScore;
    }

    private String buildExplanation(
            Destination d,
            double budgetScore,
            double interestScore,
            double seasonScore,
            double durationScore,
            BigDecimal maxBudget,
            int travelers,
            String prefCategory,
            Set<String> interests,
            String prefSeason,
            String prefLocation,
            String startingLoc,
            Double distanceKm,
            Set<String> wishlistCategories,
            Set<String> viewedCategories,
            String groupType,
            double groupBoost) {
        List<String> reasons = new ArrayList<>();
        if (interestScore >= 85 && d.getCategory() != null) {
            if (!prefCategory.isEmpty() && !"any".equalsIgnoreCase(prefCategory)) {
                reasons.add("matches your " + d.getCategory() + " preference");
            } else if (!interests.isEmpty()) {
                reasons.add("matches your selected interests (" + d.getCategory() + ")");
            } else if (wishlistCategories.contains(d.getCategory().toLowerCase())) {
                reasons.add("aligns with your saved " + d.getCategory() + " wishlist");
            } else if (viewedCategories.contains(d.getCategory().toLowerCase())) {
                reasons.add("builds on destinations you recently explored");
            }
        }
        if (budgetScore >= 80 && maxBudget != null) {
            reasons.add("fits within ₹" + maxBudget.toPlainString() + (travelers > 1 ? " for " + travelers + " travelers" : " budget"));
        }
        if (seasonScore >= 85 && !prefSeason.isEmpty() && !"any".equalsIgnoreCase(prefSeason)) {
            reasons.add("is ideal for " + prefSeason + " travel");
        }
        if (!prefLocation.isEmpty() && matchesLocation(d, prefLocation)) {
            reasons.add("is in your preferred region (" + prefLocation + ")");
        }
        if (!startingLoc.isEmpty() && distanceKm != null) {
            reasons.add("is ~" + Math.round(distanceKm) + " km from " + startingLoc);
        }
        if (durationScore >= 85 && d.getTypicalDurationDays() != null) {
            reasons.add("fits a ~" + d.getTypicalDurationDays() + "-day trip");
        }
        if (groupBoost >= 2.0 && groupType != null && !groupType.isBlank()) {
            reasons.add("suits " + groupType.toLowerCase() + " travelers");
        }
        if (reasons.isEmpty()) {
            return "Recommended based on traveler ratings, popularity, and trip compatibility.";
        }
        return "Recommended because it " + String.join(", ", reasons) + ".";
    }

    private double computeRatingQualityBoost(Double rawRating, long reviewCount) {
        if (rawRating == null || rawRating <= 0.0) {
            return 0.0;
        }
        double clamped = Math.min(5.0, rawRating);
        // Bayesian confidence weighting: prevents a single 5-star review from outranking
        // consistently high-rated destinations with multiple verified reviews.
        double weightedRating = reviewCount > 0
                ? ((clamped * reviewCount) + (3.6 * 2.0)) / (reviewCount + 2.0)
                : clamped * 0.85;
        return Math.min(6.0, weightedRating * 1.2);
    }

    private double computeGroupFitBoost(Destination d, String groupType) {
        if (groupType == null || groupType.isBlank()) {
            return 0.0;
        }
        String g = groupType.toLowerCase();
        String combined = (safeLower(d.getCategory()) + " " + safeLower(d.getHighlights()) + " " + safeLower(d.getActivities()) + " " + safeLower(d.getDescription()));
        if ("family".equals(g)) {
            if (combined.contains("family") || combined.contains("lake") || combined.contains("park") || combined.contains("heritage") || combined.contains("temple") || combined.contains("beach")) {
                return 3.5;
            }
        } else if ("couple".equals(g)) {
            if (combined.contains("couple") || combined.contains("romantic") || combined.contains("sunset") || combined.contains("hill") || combined.contains("resort") || combined.contains("beach")) {
                return 3.5;
            }
        } else if ("solo".equals(g)) {
            if (combined.contains("solo") || combined.contains("trek") || combined.contains("adventure") || combined.contains("backpack") || combined.contains("cafe")) {
                return 3.5;
            }
        } else if ("friends".equals(g)) {
            if (combined.contains("friends") || combined.contains("adventure") || combined.contains("camp") || combined.contains("night") || combined.contains("beach") || combined.contains("trek")) {
                return 3.5;
            }
        }
        return 0.0;
    }

    private double computeFreshnessBoost(Destination d) {
        if (d.getCreatedAt() == null) {
            return 0.0;
        }
        long ageMs = System.currentTimeMillis() - d.getCreatedAt().getTime();
        long thirtyDaysMs = 30L * 24L * 60L * 60L * 1000L;
        return ageMs >= 0 && ageMs <= thirtyDaysMs ? 1.5 : 0.0;
    }

    private String safeLower(String val) {
        return val == null ? "" : val.toLowerCase();
    }

    private void recordSearchHistory(User user, RecommendationRequest req) {
        if ((req.getKeyword() == null || req.getKeyword().isBlank())
                && (req.getCategory() == null || req.getCategory().isBlank())
                && req.getBudget() == null) {
            return;
        }
        UserSearchHistory history = new UserSearchHistory();
        history.setUser(user);
        history.setKeyword(normalize(req.getKeyword()));
        history.setCategory(normalize(req.getCategory()));
        history.setSeason(normalize(req.getSeason()));
        history.setMaxBudget(req.getBudget());
        history.setDurationDays(req.getDurationDays());
        searchHistoryRepository.save(history);
    }

    private boolean matchesKeyword(Destination d, String keyword) {
        String kw = keyword.toLowerCase();
        return contains(d.getName(), kw)
                || contains(d.getCategory(), kw)
                || contains(d.getSeason(), kw)
                || contains(d.getLocation(), kw)
                || contains(d.getCountry(), kw)
                || contains(d.getState(), kw)
                || contains(d.getCity(), kw)
                || contains(d.getHighlights(), kw)
                || contains(d.getDescription(), kw);
    }

    private boolean matchesLocation(Destination d, String loc) {
        String l = loc.toLowerCase();
        return contains(d.getLocation(), l)
                || contains(d.getCountry(), l)
                || contains(d.getState(), l)
                || contains(d.getCity(), l);
    }

    private boolean contains(String field, String keyword) {
        return field != null && field.toLowerCase().contains(keyword);
    }

    private String normalize(String value) {
        return value != null ? value.trim() : "";
    }

    private BatchMeta loadBatchMeta(List<Destination> destinations) {
        if (destinations == null || destinations.isEmpty()) {
            return new BatchMeta(Map.of(), Map.of());
        }
        List<Integer> ids = destinations.stream()
                .map(Destination::getDestinationId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return new BatchMeta(Map.of(), Map.of());
        }
        Map<Integer, List<com.example.model.DestinationImage>> imagesByDest = destinationImageRepository
                .findByDestination_DestinationIdInOrderByDestination_DestinationIdAscDisplayOrderAscImageIdAsc(ids)
                .stream()
                .collect(Collectors.groupingBy(img -> img.getDestination().getDestinationId()));

        Map<Integer, Integer> reviewCounts = new HashMap<>();
        for (Object[] row : reviewRepository.countReviewsByDestinationIds(ids)) {
            if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                reviewCounts.put(((Number) row[0]).intValue(), ((Number) row[1]).intValue());
            }
        }
        return new BatchMeta(imagesByDest, reviewCounts);
    }

    private DestinationDTO toDTO(Destination d, Integer matchScore, String explanation, int travelers, boolean includeTotals, BatchMeta meta) {
        DestinationDTO dto = new DestinationDTO();
        dto.setDestinationId(d.getDestinationId());
        dto.setName(d.getName());
        dto.setShortDescription(d.getShortDescription());
        dto.setDescription(d.getDescription());
        dto.setBudget(d.getBudget());
        if (includeTotals && d.getBudget() != null) {
            dto.setEstimatedTotalCost(d.getBudget().multiply(BigDecimal.valueOf(Math.max(1, travelers))));
        }
        dto.setSeason(d.getSeason());
        dto.setCategory(d.getCategory());
        dto.setRating(d.getRating());
        dto.setImageUrl(d.getImageUrl());
        dto.setLocation(d.getLocation());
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
        dto.setApprovalStatus(d.getApprovalStatus().name());
        dto.setActive(d.isActive());
        dto.setPopularityScore(d.getPopularityScore());
        dto.setMatchScore(matchScore);
        dto.setMatchExplanation(explanation);
        dto.setReviewCount(meta.reviewCounts().getOrDefault(d.getDestinationId(), 0));

        List<DestinationImageDTO> imgs = meta.imagesByDest().getOrDefault(d.getDestinationId(), List.of())
                .stream()
                .map(img -> {
                    DestinationImageDTO i = new DestinationImageDTO();
                    i.setImageId(img.getImageId());
                    i.setImageUrl(img.getImageUrl());
                    i.setIsPrimary(img.getIsPrimary());
                    i.setDisplayOrder(img.getDisplayOrder());
                    return i;
                })
                .toList();
        dto.setImages(imgs);
        dto.setImageUrls(imgs.stream().map(DestinationImageDTO::getImageUrl).toList());
        String primaryUrl = imgs.stream()
                .filter(i -> Boolean.TRUE.equals(i.getIsPrimary()))
                .map(DestinationImageDTO::getImageUrl)
                .findFirst()
                .orElse(dto.getImageUrl());
        if ((primaryUrl == null || primaryUrl.isBlank()) && !imgs.isEmpty()) {
            primaryUrl = imgs.get(0).getImageUrl();
        }
        dto.setImageUrl(primaryUrl);
        dto.setPrimaryImageUrl(primaryUrl);
        return dto;
    }

    private record BatchMeta(
            Map<Integer, List<com.example.model.DestinationImage>> imagesByDest,
            Map<Integer, Integer> reviewCounts) {
    }

    private record ScoredDestination(Destination destination, int score, String explanation, Double distanceKm) {
    }
}
