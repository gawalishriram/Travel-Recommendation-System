package com.example.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.exception.GlobalExceptionHandler;
import com.example.service.NearbyPlacesService;

class NearbyPlacesControllerTest {

    @Test
    void disabledNearbyServiceReturnsHonestUnavailableResponse() throws Exception {
        NearbyPlacesService service = new NearbyPlacesService(
                false,
                "https://overpass-api.de/api/interpreter",
                "TravelAI-Test/1.0",
                1800,
                30
        );
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new NearbyPlacesController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        mockMvc.perform(get("/nearby-places")
                        .param("lat", "18.5204")
                        .param("lng", "73.8567")
                        .param("category", "restaurants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false))
                .andExpect(jsonPath("$.places").isArray())
                .andExpect(jsonPath("$.places").isEmpty());
    }

    @Test
    void invalidCategoryOrCoordinatesReturnBadRequest() throws Exception {
        NearbyPlacesService service = new NearbyPlacesService(
                false,
                "https://overpass-api.de/api/interpreter",
                "TravelAI-Test/1.0",
                1800,
                30
        );
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new NearbyPlacesController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        mockMvc.perform(get("/api/nearby-places")
                        .param("lat", "18.5204")
                        .param("lng", "73.8567")
                        .param("category", "invalid_cat"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/nearby-places")
                        .param("lat", "95.0")
                        .param("lng", "73.8567")
                        .param("category", "hotels"))
                .andExpect(status().isBadRequest());
    }
}
