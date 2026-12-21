package com.example.service;

import com.example.dto.RouteResponseDTO;

public interface RoutingService {

    RouteResponseDTO calculateRoute(
            double originLat,
            double originLng,
            double destLat,
            double destLng,
            String mode,
            boolean alternatives,
            String clientKey
    );
}
