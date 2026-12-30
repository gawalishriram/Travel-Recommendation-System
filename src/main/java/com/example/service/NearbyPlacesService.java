package com.example.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.example.exception.BadRequestException;
import com.example.util.GeoProxySupport;

@Service
public class NearbyPlacesService {

    private static final Logger log = LoggerFactory.getLogger(NearbyPlacesService.class);

    public static final Map<String, String> CATEGORY_FILTERS = Map.ofEntries(
            Map.entry("restaurants", "nwr[\"amenity\"~\"^(restaurant|cafe|fast_food)$\"]"),
            Map.entry("hotels", "nwr[\"tourism\"~\"^(hotel|resort|guest_house)$\"]"),
            Map.entry("hostels", "nwr[\"tourism\"=\"hostel\"]"),
            Map.entry("attractions", "nwr[\"tourism\"~\"^(attraction|museum|viewpoint|monument|theme_park|zoo)$\"]"),
            Map.entry("hospitals", "nwr[\"amenity\"~\"^(hospital|clinic)$\"]"),
            Map.entry("pharmacies", "nwr[\"amenity\"=\"pharmacy\"]"),
            Map.entry("bus_stops", "nwr[\"highway\"=\"bus_stop\"];nwr[\"amenity\"=\"bus_station\"]"),
            Map.entry("railway_stations", "nwr[\"railway\"~\"^(station|halt)$\"]"),
            Map.entry("airports", "nwr[\"aeroway\"=\"aerodrome\"]"),
            Map.entry("parking", "nwr[\"amenity\"=\"parking\"]"),
            Map.entry("shopping", "nwr[\"shop\"~\"^(mall|supermarket|department_store|marketplace)$\"]")
    );

    private final boolean enabled;
    private final String baseUrl;
    private final String userAgent;
    private final long cacheTtlSeconds;
    private final int rateLimitPerMinute;
    private final RestClient restClient;

    private final ConcurrentHashMap<String, GeoProxySupport.CacheEntry<Map<String, Object>>> cache =
            new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, GeoProxySupport.RateWindow> rateWindows =
            new ConcurrentHashMap<>();

    public NearbyPlacesService(
            @Value("${app.nearby.enabled:true}") boolean enabled,
            @Value("${app.nearby.base-url:https://overpass-api.de/api/interpreter}") String baseUrl,
            @Value("${app.nearby.user-agent:TravelAI-Platform/1.0}") String userAgent,
            @Value("${app.nearby.cache-ttl-seconds:1800}") long cacheTtlSeconds,
            @Value("${app.nearby.rate-limit-per-minute:30}") int rateLimitPerMinute) {
        this.enabled = enabled;
        this.baseUrl = (baseUrl != null ? baseUrl.trim() : "https://overpass-api.de/api/interpreter")
                .replaceAll("/+$", "");
        this.userAgent = userAgent != null && !userAgent.isBlank() ? userAgent.trim() : "TravelAI-Platform/1.0";
        this.cacheTtlSeconds = Math.max(300L, cacheTtlSeconds);
        this.rateLimitPerMinute = Math.max(5, rateLimitPerMinute);

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(9000);
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public Map<String, Object> findNearbyPlaces(
            double lat,
            double lng,
            String category,
            Integer radiusMeters,
            String clientKey) {
        GeoProxySupport.validateCoordinates(lat, lng, "NearbyPlaces");

        String normCat = category != null ? category.trim().toLowerCase(Locale.ROOT) : "restaurants";
        if (!CATEGORY_FILTERS.containsKey(normCat)) {
            throw new BadRequestException("Unsupported nearby category: " + normCat);
        }

        int defaultRadius = ("airports".equals(normCat) || "railway_stations".equals(normCat)) ? 25000 : 5000;
        int safeRadius = radiusMeters != null
                ? Math.min(Math.max(500, radiusMeters), 50000)
                : defaultRadius;

        if (!enabled) {
            return unavailableResponse(normCat, "Nearby places service is disabled.");
        }

        String cacheKey = String.format(Locale.ROOT, "%s:%.3f,%.3f:%d", normCat, lat, lng, safeRadius);
        GeoProxySupport.CacheEntry<Map<String, Object>> cached = cache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.value();
        }

        GeoProxySupport.enforceClientRateLimit(
                rateWindows,
                clientKey,
                rateLimitPerMinute,
                "Too many nearby places requests. Please wait a moment."
        );

        try {
            String query = buildOverpassQuery(lat, lng, normCat, safeRadius);
            String formBody = "data=" + URLEncoder.encode(query, StandardCharsets.UTF_8);

            Map<String, Object> body = restClient.post()
                    .uri(baseUrl)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .header("User-Agent", userAgent)
                    .body(formBody)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            List<Map<String, Object>> places = parseElements(body, lat, lng, normCat);

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("available", true);
            result.put("provider", "OpenStreetMap Overpass");
            result.put("category", normCat);
            result.put("radiusMeters", safeRadius);
            result.put("places", places);

            GeoProxySupport.putBounded(cache, cacheKey, result, cacheTtlSeconds, 500);
            return result;
        } catch (Exception ex) {
            log.warn("Nearby places upstream error for category={}: {}", normCat, ex.getMessage());
            return unavailableResponse(
                    normCat,
                    "Live nearby places service is temporarily unavailable. Please try again shortly."
            );
        }
    }

    private String buildOverpassQuery(double lat, double lng, String category, int radiusMeters) {
        String filter = CATEGORY_FILTERS.get(category);
        String[] clauses = filter.split(";");
        StringBuilder sb = new StringBuilder("[out:json][timeout:8];(");
        for (String clause : clauses) {
            sb.append(String.format(Locale.ROOT, "%s(around:%d,%.5f,%.5f);", clause.trim(), radiusMeters, lat, lng));
        }
        sb.append(");out center 25;");
        return sb.toString();
    }

    private List<Map<String, Object>> parseElements(
            Map<String, Object> body,
            double originLat,
            double originLng,
            String category) {
        if (body == null || !(body.get("elements") instanceof List<?> elements)) {
            return List.of();
        }

        List<Map<String, Object>> places = new ArrayList<>();
        for (Object item : elements) {
            if (!(item instanceof Map<?, ?> el)) {
                continue;
            }
            Double pLat = toDouble(el.get("lat"));
            Double pLng = toDouble(el.get("lon"));
            if ((pLat == null || pLng == null) && el.get("center") instanceof Map<?, ?> center) {
                pLat = toDouble(center.get("lat"));
                pLng = toDouble(center.get("lon"));
            }
            if (pLat == null || pLng == null) {
                continue;
            }

            Map<?, ?> tags = el.get("tags") instanceof Map<?, ?> t ? t : Map.of();
            String name = strTag(tags, "name");
            if (name == null) {
                name = strTag(tags, "brand");
            }
            if (name == null) {
                continue;
            }

            double distKm = Math.round(CityCoordinatesLookup.haversineKm(originLat, originLng, pLat, pLng) * 100.0) / 100.0;

            Map<String, Object> place = new LinkedHashMap<>();
            place.put("id", String.valueOf(el.get("type")) + "-" + String.valueOf(el.get("id")));
            place.put("name", name);
            place.put("category", category);
            place.put("latitude", GeoProxySupport.roundCoord(pLat));
            place.put("longitude", GeoProxySupport.roundCoord(pLng));
            place.put("distanceKm", distKm);
            place.put("address", buildAddress(tags));
            place.put("openingHours", strTag(tags, "opening_hours"));
            place.put("phone", strTag(tags, "phone"));
            place.put("website", strTag(tags, "website"));
            place.put("cuisine", strTag(tags, "cuisine"));
            place.put("stars", strTag(tags, "stars"));
            places.add(place);
        }

        places.sort(Comparator.comparingDouble(p -> ((Number) p.get("distanceKm")).doubleValue()));
        return places.size() > 20 ? places.subList(0, 20) : places;
    }

    private Map<String, Object> unavailableResponse(String category, String message) {
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("available", false);
        resp.put("provider", "OpenStreetMap Overpass");
        resp.put("category", category);
        resp.put("places", List.of());
        resp.put("message", message);
        return resp;
    }

    private String buildAddress(Map<?, ?> tags) {
        List<String> parts = new ArrayList<>();
        for (String key : List.of("addr:housenumber", "addr:street", "addr:suburb", "addr:city")) {
            String val = strTag(tags, key);
            if (val != null) {
                parts.add(val);
            }
        }
        if (parts.isEmpty()) {
            return strTag(tags, "addr:full");
        }
        return String.join(", ", parts);
    }

    private String strTag(Map<?, ?> tags, String key) {
        Object val = tags.get(key);
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private Double toDouble(Object v) {
        if (v instanceof Number n) return n.doubleValue();
        if (v == null) return null;
        try {
            return Double.parseDouble(v.toString());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
