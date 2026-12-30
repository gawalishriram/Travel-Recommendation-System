package com.example.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.service.NearbyPlacesService;
import com.example.util.GeoProxySupport;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping({"/nearby-places", "/api/nearby-places"})
public class NearbyPlacesController {

    private final NearbyPlacesService nearbyPlacesService;

    public NearbyPlacesController(NearbyPlacesService nearbyPlacesService) {
        this.nearbyPlacesService = nearbyPlacesService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getNearbyPlaces(
            @RequestParam double lat,
            @RequestParam double lng,
            @RequestParam(defaultValue = "restaurants") String category,
            @RequestParam(required = false) Integer radiusMeters,
            HttpServletRequest request) {
        String clientIp = GeoProxySupport.resolveClientIp(request);
        return ResponseEntity.ok(nearbyPlacesService.findNearbyPlaces(lat, lng, category, radiusMeters, clientIp));
    }
}
