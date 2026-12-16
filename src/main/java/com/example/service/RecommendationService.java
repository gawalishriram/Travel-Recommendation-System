package com.example.service;

import java.util.List;
import java.util.Map;

import com.example.dto.DestinationDTO;
import com.example.dto.RecommendationRequest;

public interface RecommendationService {

    List<DestinationDTO> getRecommendations(RecommendationRequest request);

    List<DestinationDTO> getRecommendationsForUser(RecommendationRequest request, Integer userId);

    List<DestinationDTO> getPersonalizedFeed(Integer userId);

    Map<String, List<DestinationDTO>> getDiscoverySections(Integer userId);
}
