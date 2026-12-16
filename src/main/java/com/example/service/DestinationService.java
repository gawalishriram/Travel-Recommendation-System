package com.example.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import com.example.dto.DestinationDTO;
import com.example.dto.DestinationPageResponse;

public interface DestinationService {

    List<DestinationDTO> getAllDestinations();

    List<DestinationDTO> getAllDestinationsAdmin();

    List<DestinationDTO> getDestinationsByStatusAdmin(String status);

    List<DestinationDTO> getContributorDestinations(Integer contributorUserId);

    DestinationDTO getDestinationById(Integer id);

    DestinationDTO getDestinationByIdForViewer(Integer id, Integer viewerUserId, boolean isAdmin);

    DestinationDTO addDestination(DestinationDTO destinationDTO);

    DestinationDTO createDestination(DestinationDTO destinationDTO, Integer actorUserId, boolean isAdmin);

    DestinationDTO updateDestination(Integer id, DestinationDTO destinationDTO);

    DestinationDTO updateDestinationWithActor(Integer id, DestinationDTO destinationDTO, Integer actorUserId, boolean isAdmin);

    void deleteDestination(Integer id);

    void deleteDestinationWithActor(Integer id, Integer actorUserId, boolean isAdmin);

    DestinationDTO approveDestination(Integer id, Integer adminId);

    DestinationDTO rejectDestination(Integer id, Integer adminId, String reason);

    DestinationDTO toggleDestinationActive(Integer id, boolean active);

    DestinationPageResponse getDestinationsPaginated(int page, int size);

    DestinationPageResponse searchPublicDestinationsPaginated(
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
            int size
    );

    DestinationPageResponse searchPublicDestinationsPaginated(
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
            int size
    );

    List<Map<String, String>> getSearchSuggestions(String query);

    List<DestinationDTO> getNearbyDestinations(Double lat, Double lng, String city, Double radiusKm);

    void recordDestinationView(Integer destinationId, Integer userId);

    List<DestinationDTO> getRecentlyViewedDestinations(Integer userId);

    List<DestinationDTO> getSimilarDestinations(Integer destinationId);

    Map<String, List<String>> getAvailableFilterOptions();

    DestinationDTO rateDestination(Integer id, Double rating);

    List<DestinationDTO> searchDestinations(
            String keyword,
            String category,
            String season,
            Double minBudget,
            Double maxBudget
    );
}
