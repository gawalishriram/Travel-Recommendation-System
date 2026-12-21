package com.example.service;

import java.util.List;

import com.example.dto.ItineraryDTO;
import com.example.dto.ItineraryRequest;

public interface ItineraryService {

    List<ItineraryDTO> getMyItineraries(Integer userId);

    ItineraryDTO getMyItinerary(Integer userId, Integer itineraryId);

    ItineraryDTO createItinerary(Integer userId, ItineraryRequest request);

    ItineraryDTO updateItinerary(Integer userId, Integer itineraryId, ItineraryRequest request);

    void deleteItinerary(Integer userId, Integer itineraryId);

    ItineraryDTO getPublicSharedItinerary(String shareToken);
}
