package com.example.service;

import java.util.List;

import com.example.dto.LocationSuggestionDTO;

public interface GeocodingService {

    List<LocationSuggestionDTO> searchPlaces(String query, String clientKey);

    LocationSuggestionDTO reverseGeocode(double latitude, double longitude, String clientKey);
}
