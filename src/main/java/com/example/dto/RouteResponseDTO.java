package com.example.dto;

import java.util.List;

public record RouteResponseDTO(
        String mode,
        String provider,
        double distanceKm,
        int durationMinutes,
        List<RouteOptionDTO> routes,
        String message
) {
}
