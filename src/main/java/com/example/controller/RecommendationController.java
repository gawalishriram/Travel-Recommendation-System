package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.DestinationDTO;
import com.example.dto.RecommendationRequest;
import com.example.service.RecommendationService;

import jakarta.validation.Valid;

@RestController
@RequestMapping({"/recommendations", "/api/recommend"})
public class RecommendationController {

    private final RecommendationService recommendationService;

    public RecommendationController(RecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @PostMapping
    public ResponseEntity<List<DestinationDTO>> getRecommendations(
            @Valid @RequestBody RecommendationRequest request,
            Authentication auth) {
        Integer userId = extractUserId(auth);
        return ResponseEntity.ok(recommendationService.getRecommendationsForUser(request, userId));
    }

    @GetMapping("/personalized")
    public ResponseEntity<List<DestinationDTO>> getPersonalizedFeed(Authentication auth) {
        return ResponseEntity.ok(recommendationService.getPersonalizedFeed(extractUserId(auth)));
    }

    @GetMapping("/sections")
    public ResponseEntity<Map<String, List<DestinationDTO>>> getDiscoverySections(Authentication auth) {
        return ResponseEntity.ok(recommendationService.getDiscoverySections(extractUserId(auth)));
    }

    private Integer extractUserId(Authentication auth) {
        if (auth == null || auth.getName() == null) return null;
        try {
            return Integer.valueOf(auth.getName());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
