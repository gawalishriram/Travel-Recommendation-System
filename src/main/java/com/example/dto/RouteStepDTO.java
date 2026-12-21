package com.example.dto;

public record RouteStepDTO(
        String instruction,
        String roadName,
        double distanceKm,
        int durationMinutes,
        String maneuverType,
        String maneuverModifier
) {
}
