package com.example.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.ItineraryDestination;

@Repository
public interface ItineraryDestinationRepository extends JpaRepository<ItineraryDestination, Integer> {

    void deleteByItinerary_ItineraryId(Integer itineraryId);
}
