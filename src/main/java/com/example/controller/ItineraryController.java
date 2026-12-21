package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.ItineraryDTO;
import com.example.dto.ItineraryRequest;
import com.example.service.ItineraryService;

import jakarta.validation.Valid;

@RestController
@RequestMapping({"/itineraries", "/api/itineraries"})
public class ItineraryController {

    private final ItineraryService itineraryService;

    public ItineraryController(ItineraryService itineraryService) {
        this.itineraryService = itineraryService;
    }

    @GetMapping
    public ResponseEntity<List<ItineraryDTO>> getMyItineraries(Authentication auth) {
        return ResponseEntity.ok(itineraryService.getMyItineraries(Integer.valueOf(auth.getName())));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ItineraryDTO> getMyItinerary(@PathVariable Integer id, Authentication auth) {
        return ResponseEntity.ok(itineraryService.getMyItinerary(Integer.valueOf(auth.getName()), id));
    }

    @PostMapping
    public ResponseEntity<ItineraryDTO> createItinerary(
            @Valid @RequestBody ItineraryRequest request,
            Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(itineraryService.createItinerary(Integer.valueOf(auth.getName()), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ItineraryDTO> updateItinerary(
            @PathVariable Integer id,
            @Valid @RequestBody ItineraryRequest request,
            Authentication auth) {
        return ResponseEntity.ok(itineraryService.updateItinerary(Integer.valueOf(auth.getName()), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteItinerary(@PathVariable Integer id, Authentication auth) {
        itineraryService.deleteItinerary(Integer.valueOf(auth.getName()), id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Trip itinerary deleted."));
    }

    @GetMapping("/share/{shareToken}")
    public ResponseEntity<ItineraryDTO> getSharedItinerary(@PathVariable String shareToken) {
        return ResponseEntity.ok(itineraryService.getPublicSharedItinerary(shareToken));
    }
}
