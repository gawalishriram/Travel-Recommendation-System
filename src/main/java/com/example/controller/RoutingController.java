package com.example.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.RouteResponseDTO;
import com.example.service.RoutingService;
import com.example.util.GeoProxySupport;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping({"/routes", "/api/routes"})
public class RoutingController {

    private final RoutingService routingService;

    public RoutingController(RoutingService routingService) {
        this.routingService = routingService;
    }

    @GetMapping
    public ResponseEntity<RouteResponseDTO> getDirections(
            @RequestParam double originLat,
            @RequestParam double originLng,
            @RequestParam double destLat,
            @RequestParam double destLng,
            @RequestParam(defaultValue = "driving") String mode,
            @RequestParam(defaultValue = "true") boolean alternatives,
            HttpServletRequest request) {
        return ResponseEntity.ok(
                routingService.calculateRoute(
                        originLat,
                        originLng,
                        destLat,
                        destLng,
                        mode,
                        alternatives,
                        GeoProxySupport.resolveClientIp(request)
                )
        );
    }
}
