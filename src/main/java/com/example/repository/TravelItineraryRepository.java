package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.TravelItinerary;

@Repository
public interface TravelItineraryRepository extends JpaRepository<TravelItinerary, Integer> {

    @EntityGraph(attributePaths = {"stops", "stops.destination"})
    List<TravelItinerary> findByUser_UserIdOrderByCreatedAtDesc(Integer userId);

    @EntityGraph(attributePaths = {"stops", "stops.destination", "user"})
    Optional<TravelItinerary> findByItineraryId(Integer itineraryId);

    @EntityGraph(attributePaths = {"stops", "stops.destination", "user"})
    Optional<TravelItinerary> findByShareTokenAndIsPublicTrue(String shareToken);
}
