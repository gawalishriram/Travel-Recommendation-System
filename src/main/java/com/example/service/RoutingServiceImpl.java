package com.example.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import com.example.dto.RouteOptionDTO;
import com.example.dto.RouteResponseDTO;
import com.example.dto.RouteStepDTO;
import com.example.exception.BadRequestException;
import com.example.exception.UpstreamServiceException;
import com.example.util.GeoProxySupport;

@Service
public class RoutingServiceImpl implements RoutingService {

    private static final Logger log = LoggerFactory.getLogger(RoutingServiceImpl.class);
    private static final int MAX_CACHE_ENTRIES = 500;
    private static final Set<String> SUPPORTED_MODES = Set.of("driving", "walking", "cycling");

    private final String provider;
    private final String baseUrl;
    private final String apiKey;
    private final String userAgent;
    private final long cacheTtlSeconds;
    private final int rateLimitPerMinute;
    private final RestClient restClient;

    private final ConcurrentHashMap<String, GeoProxySupport.CacheEntry<RouteResponseDTO>> routeCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, GeoProxySupport.RateWindow> rateWindows = new ConcurrentHashMap<>();

    @Autowired
    public RoutingServiceImpl(
            @Value("${app.routing.provider:osrm}") String provider,
            @Value("${app.routing.base-url:https://router.project-osrm.org}") String baseUrl,
            @Value("${app.routing.api-key:}") String apiKey,
            @Value("${app.routing.user-agent:TravelAI-Platform/1.0}") String userAgent,
            @Value("${app.routing.cache-ttl-seconds:900}") long cacheTtlSeconds,
            @Value("${app.routing.rate-limit-per-minute:30}") int rateLimitPerMinute) {
        this(provider, baseUrl, apiKey, userAgent, cacheTtlSeconds, rateLimitPerMinute, createDefaultRestClient());
    }

    RoutingServiceImpl(
            String provider,
            String baseUrl,
            String apiKey,
            String userAgent,
            long cacheTtlSeconds,
            int rateLimitPerMinute,
            RestClient restClient) {
        this.provider = provider != null ? provider.trim().toLowerCase(Locale.ROOT) : "osrm";
        this.baseUrl = (baseUrl != null ? baseUrl.trim() : "https://router.project-osrm.org").replaceAll("/+$", "");
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.userAgent = (userAgent != null && !userAgent.isBlank()) ? userAgent.trim() : "TravelAI-Platform/1.0";
        this.cacheTtlSeconds = Math.max(60L, cacheTtlSeconds);
        this.rateLimitPerMinute = Math.max(5, rateLimitPerMinute);
        this.restClient = restClient;
    }

    private static RestClient createDefaultRestClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(6000);
        factory.setReadTimeout(10000);
        return RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public RouteResponseDTO calculateRoute(
            double originLat,
            double originLng,
            double destLat,
            double destLng,
            String rawMode,
            boolean alternatives,
            String clientKey) {

        GeoProxySupport.validateCoordinates(originLat, originLng, "Origin");
        GeoProxySupport.validateCoordinates(destLat, destLng, "Destination");

        String mode = normalizeMode(rawMode);
        if (Math.abs(originLat - destLat) < 0.00005 && Math.abs(originLng - destLng) < 0.00005) {
            throw new BadRequestException("Start location and destination are at the same coordinates.");
        }

        String cacheKey = String.format(
                Locale.ROOT,
                "%s:%.4f,%.4f->%.4f,%.4f:%s",
                mode, originLat, originLng, destLat, destLng, alternatives
        );
        GeoProxySupport.CacheEntry<RouteResponseDTO> cached = routeCache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.value();
        }

        GeoProxySupport.enforceClientRateLimit(
                rateWindows,
                clientKey,
                rateLimitPerMinute,
                "Too many direction requests. Please wait a moment before trying again."
        );

        RouteResponseDTO result;
        if ("ors".equals(provider) && !apiKey.isBlank()) {
            result = fetchFromOpenRouteService(originLat, originLng, destLat, destLng, mode, alternatives);
        } else {
            result = fetchFromOsrm(originLat, originLng, destLat, destLng, mode, alternatives);
        }

        GeoProxySupport.putBounded(routeCache, cacheKey, result, cacheTtlSeconds, MAX_CACHE_ENTRIES);
        return result;
    }

    private RouteResponseDTO fetchFromOsrm(
            double originLat,
            double originLng,
            double destLat,
            double destLng,
            String mode,
            boolean alternatives) {
        String profile = mapOsrmProfile(mode);
        String url = String.format(
                Locale.ROOT,
                "%s/route/v1/%s/%.6f,%.6f;%.6f,%.6f?overview=full&geometries=geojson&steps=true&alternatives=%s",
                baseUrl, profile, originLng, originLat, destLng, destLat, alternatives
        );

        Map<String, Object> body;
        try {
            body = restClient.get()
                    .uri(url)
                    .header("User-Agent", userAgent)
                    .header("Accept", "application/json")
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 400) {
                throw new BadRequestException("No drivable or walkable road route could be found between these locations.");
            }
            log.warn("Routing upstream HTTP {} from {}", ex.getStatusCode().value(), provider);
            throw new UpstreamServiceException("Road routing service is temporarily unavailable. Please try again.");
        } catch (Exception ex) {
            log.warn("Routing upstream error from {}: {}", provider, ex.getMessage());
            throw new UpstreamServiceException("Unable to reach the road routing service right now. Please try again.");
        }

        return parseOsrmBody(body, mode);
    }

    private RouteResponseDTO parseOsrmBody(Map<String, Object> body, String mode) {
        if (body == null) {
            throw new UpstreamServiceException("Routing service returned an empty response.");
        }
        String code = str(body.get("code"));
        if (!"Ok".equalsIgnoreCase(code)) {
            if ("NoRoute".equalsIgnoreCase(code) || "NoSegment".equalsIgnoreCase(code)) {
                throw new BadRequestException("No road route was found between the selected start point and destination.");
            }
            throw new UpstreamServiceException("Routing engine could not compute a route (" + code + ").");
        }

        Object rawRoutes = body.get("routes");
        if (!(rawRoutes instanceof List<?> routeList) || routeList.isEmpty()) {
            throw new BadRequestException("No road route was found between the selected start point and destination.");
        }

        List<RouteOptionDTO> options = new ArrayList<>();
        for (int i = 0; i < routeList.size(); i++) {
            if (!(routeList.get(i) instanceof Map<?, ?> routeMap)) continue;
            double distanceKm = roundOneDecimal(toDouble(routeMap.get("distance")) / 1000.0);
            int durationMin = Math.max(1, (int) Math.round(toDouble(routeMap.get("duration")) / 60.0));
            List<double[]> geometry = extractGeoJsonLineCoordinates(routeMap.get("geometry"));
            List<RouteStepDTO> steps = extractOsrmSteps(routeMap.get("legs"));
            String summary = extractRouteSummary(routeMap.get("legs"), steps, i);
            options.add(new RouteOptionDTO(i, summary, distanceKm, durationMin, geometry, steps));
        }

        if (options.isEmpty()) {
            throw new BadRequestException("No road route was found between the selected start point and destination.");
        }

        RouteOptionDTO primary = options.get(0);
        return new RouteResponseDTO(
                mode,
                "osrm",
                primary.distanceKm(),
                primary.durationMinutes(),
                options,
                null
        );
    }

    private RouteResponseDTO fetchFromOpenRouteService(
            double originLat,
            double originLng,
            double destLat,
            double destLng,
            String mode,
            boolean alternatives) {
        String profile = switch (mode) {
            case "walking" -> "foot-walking";
            case "cycling" -> "cycling-regular";
            default -> "driving-car";
        };
        String url = String.format(Locale.ROOT, "%s/v2/directions/%s/geojson", baseUrl, profile);
        Map<String, Object> payload = Map.of(
                "coordinates", List.of(List.of(originLng, originLat), List.of(destLng, destLat)),
                "instructions", true
        );

        Map<String, Object> body;
        try {
            body = restClient.post()
                    .uri(url)
                    .header("Authorization", apiKey)
                    .header("User-Agent", userAgent)
                    .header("Accept", "application/geo+json, application/json")
                    .body(payload)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 400 || ex.getStatusCode().value() == 404) {
                throw new BadRequestException("No road route could be found between the selected points.");
            }
            throw new UpstreamServiceException("Routing service is temporarily unavailable. Please try again.");
        } catch (Exception ex) {
            throw new UpstreamServiceException("Unable to reach the road routing service right now. Please try again.");
        }

        return parseOpenRouteServiceGeoJson(body, mode);
    }

    private RouteResponseDTO parseOpenRouteServiceGeoJson(Map<String, Object> body, String mode) {
        if (body == null || !(body.get("features") instanceof List<?> features) || features.isEmpty()) {
            throw new BadRequestException("No road route was found between the selected points.");
        }
        List<RouteOptionDTO> options = new ArrayList<>();
        for (int i = 0; i < features.size(); i++) {
            if (!(features.get(i) instanceof Map<?, ?> feature)) continue;
            List<double[]> geometry = extractGeoJsonLineCoordinates(feature.get("geometry"));
            double distanceKm = 0.0;
            int durationMin = 1;
            List<RouteStepDTO> steps = new ArrayList<>();
            if (feature.get("properties") instanceof Map<?, ?> props) {
                if (props.get("summary") instanceof Map<?, ?> summary) {
                    distanceKm = roundOneDecimal(toDouble(summary.get("distance")) / 1000.0);
                    durationMin = Math.max(1, (int) Math.round(toDouble(summary.get("duration")) / 60.0));
                }
                if (props.get("segments") instanceof List<?> segs) {
                    for (Object segObj : segs) {
                        if (!(segObj instanceof Map<?, ?> seg)) continue;
                        if (seg.get("steps") instanceof List<?> stepList) {
                            for (Object stObj : stepList) {
                                if (!(stObj instanceof Map<?, ?> st)) continue;
                                steps.add(new RouteStepDTO(
                                        str(st.get("instruction")),
                                        str(st.get("name")),
                                        roundOneDecimal(toDouble(st.get("distance")) / 1000.0),
                                        Math.max(0, (int) Math.round(toDouble(st.get("duration")) / 60.0)),
                                        "turn",
                                        ""
                                ));
                            }
                        }
                    }
                }
            }
            options.add(new RouteOptionDTO(i, "Route " + (i + 1), distanceKm, durationMin, geometry, steps));
        }

        if (options.isEmpty()) {
            throw new BadRequestException("No road route was found between the selected points.");
        }
        RouteOptionDTO primary = options.get(0);
        return new RouteResponseDTO(mode, "ors", primary.distanceKm(), primary.durationMinutes(), options, null);
    }

    private List<double[]> extractGeoJsonLineCoordinates(Object geometryObj) {
        List<double[]> coords = new ArrayList<>();
        if (!(geometryObj instanceof Map<?, ?> geom)) return coords;
        if (!(geom.get("coordinates") instanceof List<?> rawCoords)) return coords;

        for (Object ptObj : rawCoords) {
            if (ptObj instanceof List<?> pt && pt.size() >= 2) {
                double lng = toDouble(pt.get(0));
                double lat = toDouble(pt.get(1));
                if (!Double.isNaN(lat) && !Double.isNaN(lng)) {
                    coords.add(new double[]{GeoProxySupport.roundCoord(lat), GeoProxySupport.roundCoord(lng)});
                }
            }
        }
        return coords;
    }

    private List<RouteStepDTO> extractOsrmSteps(Object legsObj) {
        List<RouteStepDTO> steps = new ArrayList<>();
        if (!(legsObj instanceof List<?> legs)) return steps;

        for (Object legObj : legs) {
            if (!(legObj instanceof Map<?, ?> leg)) continue;
            if (!(leg.get("steps") instanceof List<?> rawSteps)) continue;
            for (Object stepObj : rawSteps) {
                if (!(stepObj instanceof Map<?, ?> step)) continue;
                String roadName = str(step.get("name"));
                String ref = str(step.get("ref"));
                String roadLabel = !roadName.isBlank() ? roadName : ref;
                double distKm = roundTwoDecimals(toDouble(step.get("distance")) / 1000.0);
                int durMin = Math.max(0, (int) Math.round(toDouble(step.get("duration")) / 60.0));

                String mType = "";
                String mMod = "";
                if (step.get("maneuver") instanceof Map<?, ?> maneuver) {
                    mType = str(maneuver.get("type"));
                    mMod = str(maneuver.get("modifier"));
                }

                String instruction = buildStepInstruction(mType, mMod, roadLabel);
                steps.add(new RouteStepDTO(instruction, roadLabel, distKm, durMin, mType, mMod));
            }
        }
        return steps;
    }

    private String extractRouteSummary(Object legsObj, List<RouteStepDTO> steps, int idx) {
        if (legsObj instanceof List<?> legs && !legs.isEmpty() && legs.get(0) instanceof Map<?, ?> leg) {
            String legSummary = str(leg.get("summary"));
            if (!legSummary.isBlank()) {
                return legSummary;
            }
        }
        for (RouteStepDTO step : steps) {
            if (step.roadName() != null && !step.roadName().isBlank()) {
                return "Via " + step.roadName();
            }
        }
        return "Route " + (idx + 1);
    }

    private String buildStepInstruction(String type, String modifier, String roadName) {
        String modText = modifier.isBlank() ? "" : modifier.replace('_', ' ');
        String onto = roadName.isBlank() ? "" : " onto " + roadName;
        return switch (type) {
            case "depart" -> roadName.isBlank() ? "Start your journey" : "Head " + (modText.isBlank() ? "out" : modText) + " on " + roadName;
            case "arrive" -> "Arrive at destination";
            case "roundabout", "rotary" -> "Enter roundabout" + onto;
            case "merge" -> "Merge " + modText + onto;
            case "fork" -> "Keep " + (modText.isBlank() ? "straight" : modText) + " at the fork" + onto;
            case "end of road" -> "At the end of the road, turn " + (modText.isBlank() ? "ahead" : modText) + onto;
            case "continue", "new name" -> "Continue " + modText + onto;
            default -> {
                String action = modText.isBlank() ? "Proceed" : "Turn " + modText;
                yield (action + onto).replaceAll("\\s+", " ").trim();
            }
        };
    }

    private String normalizeMode(String rawMode) {
        if (rawMode == null || rawMode.isBlank()) {
            return "driving";
        }
        String normalized = rawMode.trim().toLowerCase(Locale.ROOT);
        if (!SUPPORTED_MODES.contains(normalized)) {
            throw new BadRequestException("Unsupported travel mode. Allowed modes: driving, walking, cycling.");
        }
        return normalized;
    }

    private String mapOsrmProfile(String mode) {
        return switch (mode) {
            case "walking" -> "foot";
            case "cycling" -> "bike";
            default -> "driving";
        };
    }

    private String str(Object o) {
        return o != null ? String.valueOf(o).trim() : "";
    }

    private double toDouble(Object o) {
        if (o instanceof Number n) {
            return n.doubleValue();
        }
        if (o == null) return 0.0;
        try {
            return Double.parseDouble(String.valueOf(o));
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }

    private double roundOneDecimal(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private double roundTwoDecimals(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
