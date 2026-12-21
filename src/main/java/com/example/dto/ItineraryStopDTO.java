package com.example.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ItineraryStopDTO(
        Integer itemId,
        Integer destinationId,
        String destinationName,
        String location,
        String imageUrl,
        BigDecimal destinationBudget,
        Double latitude,
        Double longitude,
        Integer visitOrder,
        LocalDate visitDate,
        String notes,
        Double legDistanceKm,
        Integer legDurationMinutes
) {
}
