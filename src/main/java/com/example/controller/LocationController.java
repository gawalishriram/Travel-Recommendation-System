package com.example.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.LocationSuggestionDTO;
import com.example.service.GeocodingService;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping({"/location", "/api/location"})
public class LocationController {

    private final GeocodingService geocodingService;

    public LocationController(GeocodingService geocodingService) {
        this.geocodingService = geocodingService;
    }

    @GetMapping("/search")
    public ResponseEntity<List<LocationSuggestionDTO>> searchPlaces(
            @RequestParam String q,
            HttpServletRequest request) {
        return ResponseEntity.ok(geocodingService.searchPlaces(q, resolveClientIp(request)));
    }

    @GetMapping("/reverse")
    public ResponseEntity<LocationSuggestionDTO> reverseGeocode(
            @RequestParam double lat,
            @RequestParam double lng,
            HttpServletRequest request) {
        return ResponseEntity.ok(geocodingService.reverseGeocode(lat, lng, resolveClientIp(request)));
    }

    private String resolveClientIp(HttpServletRequest request) {
        if (request == null) return "unknown";
        String fwd = request.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
