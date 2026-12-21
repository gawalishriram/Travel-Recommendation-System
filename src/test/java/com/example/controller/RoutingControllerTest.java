package com.example.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.exception.GlobalExceptionHandler;
import com.example.service.RoutingServiceImpl;

class RoutingControllerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        RoutingServiceImpl routingService = new RoutingServiceImpl(
                "osrm",
                "https://router.project-osrm.org",
                "",
                "TravelAI-Test/1.0",
                900L,
                30
        );
        mockMvc = MockMvcBuilders.standaloneSetup(new RoutingController(routingService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void rejectsInvalidCoordinatesAndUnsupportedModes() throws Exception {
        mockMvc.perform(get("/routes")
                        .param("originLat", "99.0")
                        .param("originLng", "73.8567")
                        .param("destLat", "17.9307")
                        .param("destLng", "73.6477"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(get("/api/routes")
                        .param("originLat", "18.5204")
                        .param("originLng", "73.8567")
                        .param("destLat", "17.9307")
                        .param("destLng", "73.6477")
                        .param("mode", "rocket"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }
}
