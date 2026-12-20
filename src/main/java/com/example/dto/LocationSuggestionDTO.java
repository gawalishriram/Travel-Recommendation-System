package com.example.dto;

public record LocationSuggestionDTO(
        String displayName,
        String shortLabel,
        String fullAddress,
        String city,
        String state,
        String country,
        Double latitude,
        Double longitude,
        String placeType
) {
}
