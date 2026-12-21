package com.example.dto;

import java.util.List;

public record RouteOptionDTO(
        int routeIndex,
        String summary,
        double distanceKm,
        int durationMinutes,
        List<double[]> geometry,
        List<RouteStepDTO> steps
) {
}
