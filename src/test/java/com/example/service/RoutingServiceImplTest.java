package com.example.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.example.dto.RouteResponseDTO;
import com.example.exception.BadRequestException;
import com.example.exception.TooManyRequestsException;
import com.example.exception.UpstreamServiceException;

class RoutingServiceImplTest {

    private MockRestServiceServer mockServer;
    private RoutingServiceImpl routingService;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        routingService = new RoutingServiceImpl(
                "osrm",
                "https://router.project-osrm.org",
                "",
                "TravelAI-Test/1.0",
                900L,
                5,
                builder.build()
        );
    }

    @Test
    void parsesOsrmRoadGeometryAlternativesAndStepsAndCachesResult() {
        String osrmJson = """
                {
                  "code": "Ok",
                  "routes": [
                    {
                      "distance": 120500.0,
                      "duration": 7200.0,
                      "geometry": {
                        "type": "LineString",
                        "coordinates": [[73.8567, 18.5204], [73.7500, 18.2500], [73.6477, 17.9307]]
                      },
                      "legs": [
                        {
                          "summary": "NH 48",
                          "steps": [
                            {
                              "distance": 1200.0,
                              "duration": 120.0,
                              "name": "Jangli Maharaj Road",
                              "maneuver": { "type": "depart", "modifier": "south" }
                            },
                            {
                              "distance": 119300.0,
                              "duration": 7080.0,
                              "name": "NH 48",
                              "maneuver": { "type": "turn", "modifier": "right" }
                            }
                          ]
                        }
                      ]
                    },
                    {
                      "distance": 132000.0,
                      "duration": 8100.0,
                      "geometry": {
                        "type": "LineString",
                        "coordinates": [[73.8567, 18.5204], [73.6477, 17.9307]]
                      },
                      "legs": [{ "summary": "SH 70", "steps": [] }]
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo("https://router.project-osrm.org/route/v1/driving/73.856700,18.520400;73.647700,17.930700?overview=full&geometries=geojson&steps=true&alternatives=true"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(osrmJson, MediaType.APPLICATION_JSON));

        RouteResponseDTO first = routingService.calculateRoute(18.5204, 73.8567, 17.9307, 73.6477, "driving", true, "10.0.0.1");
        assertNotNull(first);
        assertEquals("driving", first.mode());
        assertEquals("osrm", first.provider());
        assertEquals(120.5, first.distanceKm());
        assertEquals(120, first.durationMinutes());
        assertEquals(2, first.routes().size());
        assertEquals("NH 48", first.routes().get(0).summary());
        assertEquals(3, first.routes().get(0).geometry().size());
        // GeoJSON [lng, lat] converted to Leaflet [lat, lng]
        assertEquals(18.5204, first.routes().get(0).geometry().get(0)[0]);
        assertEquals(73.8567, first.routes().get(0).geometry().get(0)[1]);
        assertEquals(2, first.routes().get(0).steps().size());
        assertEquals("Turn right onto NH 48", first.routes().get(0).steps().get(1).instruction());

        // Second identical request should hit cache and NOT trigger a second HTTP call
        RouteResponseDTO cached = routingService.calculateRoute(18.5204, 73.8567, 17.9307, 73.6477, "driving", true, "10.0.0.1");
        assertEquals(first.distanceKm(), cached.distanceKm());
        mockServer.verify();
    }

    @Test
    void noRouteNeverFallsBackToStraightLineDistance() {
        mockServer.expect(requestTo("https://router.project-osrm.org/route/v1/foot/73.856700,18.520400;72.877700,19.076000?overview=full&geometries=geojson&steps=true&alternatives=false"))
                .andRespond(withSuccess("{\"code\":\"NoRoute\",\"routes\":[]}", MediaType.APPLICATION_JSON));

        assertThrows(BadRequestException.class, () ->
                routingService.calculateRoute(18.5204, 73.8567, 19.0760, 72.8777, "walking", false, "10.0.0.2"));
    }

    @Test
    void upstreamErrorThrowsUpstreamServiceException() {
        mockServer.expect(requestTo("https://router.project-osrm.org/route/v1/bike/73.856700,18.520400;73.647700,17.930700?overview=full&geometries=geojson&steps=true&alternatives=false"))
                .andRespond(withServerError());

        assertThrows(UpstreamServiceException.class, () ->
                routingService.calculateRoute(18.5204, 73.8567, 17.9307, 73.6477, "cycling", false, "10.0.0.3"));
    }

    @Test
    void rejectsInvalidCoordinatesAndUnsupportedModesAndEnforcesRateLimit() {
        assertThrows(BadRequestException.class, () ->
                routingService.calculateRoute(95.0, 73.8567, 17.9307, 73.6477, "driving", true, "10.0.0.4"));
        assertThrows(BadRequestException.class, () ->
                routingService.calculateRoute(18.5204, 73.8567, 17.9307, 181.0, "driving", true, "10.0.0.4"));
        assertThrows(BadRequestException.class, () ->
                routingService.calculateRoute(18.5204, 73.8567, 17.9307, 73.6477, "teleport", true, "10.0.0.4"));

        for (int i = 0; i < 5; i++) {
            mockServer.expect(requestTo(String.format("https://router.project-osrm.org/route/v1/driving/73.%d00000,18.520400;73.647700,17.930700?overview=full&geometries=geojson&steps=true&alternatives=false", 1 + i)))
                    .andRespond(withSuccess("{\"code\":\"NoRoute\",\"routes\":[]}", MediaType.APPLICATION_JSON));
        }

        for (int i = 0; i < 5; i++) {
            final int idx = i;
            assertThrows(BadRequestException.class, () ->
                    routingService.calculateRoute(18.5204, Double.parseDouble("73." + (1 + idx)), 17.9307, 73.6477, "driving", false, "rate-client"));
        }

        assertThrows(TooManyRequestsException.class, () ->
                routingService.calculateRoute(18.5204, 73.9, 17.9307, 73.6477, "driving", false, "rate-client"));
    }
}
