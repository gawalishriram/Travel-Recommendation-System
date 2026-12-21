package com.example.dto;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.List;

public record ItineraryDTO(
        Integer itineraryId,
        Integer userId,
        String ownerName,
        String title,
        LocalDate startDate,
        LocalDate endDate,
        String notes,
        BigDecimal estimatedBudget,
        Double estimatedDistanceKm,
        String shareToken,
        Boolean isPublic,
        List<ItineraryStopDTO> stops,
        Timestamp createdAt,
        Timestamp updatedAt
) {
}
