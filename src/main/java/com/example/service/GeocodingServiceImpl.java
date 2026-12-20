package com.example.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.example.dto.LocationSuggestionDTO;
import com.example.exception.BadRequestException;
import com.example.exception.TooManyRequestsException;

@Service
public class GeocodingServiceImpl implements GeocodingService {

    private static final Logger log = LoggerFactory.getLogger(GeocodingServiceImpl.class);
    private static final int MAX_CACHE_ENTRIES = 500;
    private static final List<LocationSuggestionDTO> FALLBACK_PLACES = List.of(
            new LocationSuggestionDTO("Mahabaleshwar, Satara, Maharashtra, India", "Mahabaleshwar, Maharashtra", "Mahabaleshwar, Satara, Maharashtra 412806, India", "Mahabaleshwar", "Maharashtra", "India", 17.9307, 73.6477, "town"),
            new LocationSuggestionDTO("Manali, Kullu, Himachal Pradesh, India", "Manali, Himachal Pradesh", "Manali, Kullu, Himachal Pradesh 175131, India", "Manali", "Himachal Pradesh", "India", 32.2432, 77.1892, "town"),
            new LocationSuggestionDTO("Munnar, Idukki, Kerala, India", "Munnar, Kerala", "Munnar, Idukki, Kerala 685612, India", "Munnar", "Kerala", "India", 10.0889, 77.0595, "town"),
            new LocationSuggestionDTO("Jaipur, Rajasthan, India", "Jaipur, Rajasthan", "Jaipur, Rajasthan, India", "Jaipur", "Rajasthan", "India", 26.9124, 75.7873, "city"),
            new LocationSuggestionDTO("Panaji, North Goa, Goa, India", "Panaji, Goa", "Panaji, North Goa, Goa, India", "Panaji", "Goa", "India", 15.4909, 73.8278, "city"),
            new LocationSuggestionDTO("Pune, Maharashtra, India", "Pune, Maharashtra", "Pune, Maharashtra, India", "Pune", "Maharashtra", "India", 18.5204, 73.8567, "city"),
            new LocationSuggestionDTO("Mumbai, Maharashtra, India", "Mumbai, Maharashtra", "Mumbai, Maharashtra, India", "Mumbai", "Maharashtra", "India", 19.0760, 72.8777, "city"),
            new LocationSuggestionDTO("Leh, Ladakh, India", "Leh, Ladakh", "Leh, Ladakh 194101, India", "Leh", "Ladakh", "India", 34.1526, 77.5771, "town"),
            new LocationSuggestionDTO("Rishikesh, Dehradun, Uttarakhand, India", "Rishikesh, Uttarakhand", "Rishikesh, Dehradun, Uttarakhand, India", "Rishikesh", "Uttarakhand", "India", 30.0869, 78.2676, "town"),
            new LocationSuggestionDTO("Darjeeling, West Bengal, India", "Darjeeling, West Bengal", "Darjeeling, West Bengal 734101, India", "Darjeeling", "West Bengal", "India", 27.0410, 88.2663, "town"),
            new LocationSuggestionDTO("Ooty, Nilgiris, Tamil Nadu, India", "Ooty, Tamil Nadu", "Udhagamandalam (Ooty), Nilgiris, Tamil Nadu, India", "Ooty", "Tamil Nadu", "India", 11.4102, 76.6950, "town"),
            new LocationSuggestionDTO("Madikeri, Kodagu, Karnataka, India", "Madikeri, Karnataka", "Madikeri, Coorg, Kodagu, Karnataka, India", "Madikeri", "Karnataka", "India", 12.4244, 75.7382, "town")
    );

    private record CacheEntry<T>(T value, long expiresAtEpochSec) {
        boolean isExpired() {
            return Instant.now().getEpochSecond() > expiresAtEpochSec;
        }
    }

    private static final class RateWindow {
        long windowStartSec;
        int count;
    }

    private final String provider;
    private final String baseUrl;
    private final String userAgent;
    private final String apiKey;
    private final long cacheTtlSeconds;
    private final int rateLimitPerMinute;
    private final RestClient restClient;

    private final ConcurrentHashMap<String, CacheEntry<List<LocationSuggestionDTO>>> searchCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CacheEntry<LocationSuggestionDTO>> reverseCache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, RateWindow> rateWindows = new ConcurrentHashMap<>();
    private long lastUpstreamCallMs = 0L;

    public GeocodingServiceImpl(
            @Value("${app.geocoding.provider:nominatim}") String provider,
            @Value("${app.geocoding.base-url:https://nominatim.openstreetmap.org}") String baseUrl,
            @Value("${app.geocoding.user-agent:TravelAI-Platform/1.0}") String userAgent,
            @Value("${app.geocoding.api-key:}") String apiKey,
            @Value("${app.geocoding.cache-ttl-seconds:1800}") long cacheTtlSeconds,
            @Value("${app.geocoding.rate-limit-per-minute:30}") int rateLimitPerMinute) {
        this.provider = provider != null ? provider.trim().toLowerCase(Locale.ROOT) : "nominatim";
        this.baseUrl = (baseUrl != null ? baseUrl.trim() : "https://nominatim.openstreetmap.org").replaceAll("/+$", "");
        this.userAgent = (userAgent != null && !userAgent.isBlank()) ? userAgent.trim() : "TravelAI-Platform/1.0";
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.cacheTtlSeconds = Math.max(60L, cacheTtlSeconds);
        this.rateLimitPerMinute = Math.max(5, rateLimitPerMinute);

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(8000);
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public List<LocationSuggestionDTO> searchPlaces(String query, String clientKey) {
        if (query == null || query.trim().length() < 2) {
            throw new BadRequestException("Search query must contain at least 2 characters.");
        }
        String normalized = query.trim();
        if (normalized.length() > 150) {
            throw new BadRequestException("Search query is too long.");
        }

        String cacheKey = normalized.toLowerCase(Locale.ROOT);
        CacheEntry<List<LocationSuggestionDTO>> cached = searchCache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.value();
        }

        enforceClientRateLimit(clientKey);

        List<LocationSuggestionDTO> results;
        try {
            if ("geoapify".equals(provider) && !apiKey.isBlank()) {
                results = searchGeoapify(normalized);
            } else {
                results = searchNominatim(normalized);
            }
        } catch (Exception ex) {
            log.warn("Geocoding search fallback triggered for query='{}': {}", normalized, ex.getMessage());
            results = filterFallbackPlaces(normalized);
        }

        if (results.isEmpty()) {
            results = filterFallbackPlaces(normalized);
        }

        putBounded(searchCache, cacheKey, new CacheEntry<>(results, Instant.now().getEpochSecond() + cacheTtlSeconds));
        return results;
    }

    @Override
    public LocationSuggestionDTO reverseGeocode(double latitude, double longitude, String clientKey) {
        validateCoordinates(latitude, longitude);

        String cacheKey = String.format(Locale.ROOT, "%.5f,%.5f", latitude, longitude);
        CacheEntry<LocationSuggestionDTO> cached = reverseCache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.value();
        }

        enforceClientRateLimit(clientKey);

        LocationSuggestionDTO resolved = null;
        try {
            if ("geoapify".equals(provider) && !apiKey.isBlank()) {
                resolved = reverseGeoapify(latitude, longitude);
            } else {
                resolved = reverseNominatim(latitude, longitude);
            }
        } catch (Exception ex) {
            log.warn("Reverse geocoding fallback triggered for ({}, {}): {}", latitude, longitude, ex.getMessage());
        }

        if (resolved == null) {
            resolved = new LocationSuggestionDTO(
                    String.format(Locale.ROOT, "%.5f, %.5f", latitude, longitude),
                    String.format(Locale.ROOT, "%.4f, %.4f", latitude, longitude),
                    null,
                    "",
                    "",
                    "",
                    roundCoord(latitude),
                    roundCoord(longitude),
                    "coordinates"
            );
        } else {
            resolved = new LocationSuggestionDTO(
                    resolved.displayName(),
                    resolved.shortLabel(),
                    resolved.fullAddress(),
                    resolved.city(),
                    resolved.state(),
                    resolved.country(),
                    roundCoord(latitude),
                    roundCoord(longitude),
                    resolved.placeType()
            );
        }

        putBounded(reverseCache, cacheKey, new CacheEntry<>(resolved, Instant.now().getEpochSecond() + cacheTtlSeconds));
        return resolved;
    }

    private List<LocationSuggestionDTO> searchNominatim(String query) {
        respectUpstreamPacing();
        String url = baseUrl + "/search?format=jsonv2&limit=6&addressdetails=1&q="
                + URLEncoder.encode(query, StandardCharsets.UTF_8);

        List<Map<String, Object>> list = restClient.get()
                .uri(url)
                .header("User-Agent", userAgent)
                .header("Accept", "application/json")
                .retrieve()
                .body(new ParameterizedTypeReference<List<Map<String, Object>>>() {});

        if (list == null || list.isEmpty()) {
            return List.of();
        }
        List<LocationSuggestionDTO> out = new ArrayList<>();
        for (Map<String, Object> item : list) {
            LocationSuggestionDTO mapped = mapNominatimItem(item);
            if (mapped != null) {
                out.add(mapped);
            }
        }
        return out;
    }

    private LocationSuggestionDTO reverseNominatim(double lat, double lng) {
        respectUpstreamPacing();
        String url = String.format(
                Locale.ROOT,
                "%s/reverse?format=jsonv2&lat=%.6f&lon=%.6f&addressdetails=1",
                baseUrl, lat, lng
        );
        Map<String, Object> item = restClient.get()
                .uri(url)
                .header("User-Agent", userAgent)
                .header("Accept", "application/json")
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        return mapNominatimItem(item);
    }

    @SuppressWarnings("unchecked")
    private List<LocationSuggestionDTO> searchGeoapify(String query) {
        String url = "https://api.geoapify.com/v1/geocode/autocomplete?limit=6&text="
                + URLEncoder.encode(query, StandardCharsets.UTF_8)
                + "&apiKey=" + URLEncoder.encode(apiKey, StandardCharsets.UTF_8);
        Map<String, Object> root = restClient.get()
                .uri(url)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        return mapGeoapifyFeatures(root);
    }

    private LocationSuggestionDTO reverseGeoapify(double lat, double lng) {
        String url = String.format(
                Locale.ROOT,
                "https://api.geoapify.com/v1/geocode/reverse?lat=%.6f&lon=%.6f&apiKey=%s",
                lat, lng, URLEncoder.encode(apiKey, StandardCharsets.UTF_8)
        );
        Map<String, Object> root = restClient.get()
                .uri(url)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        List<LocationSuggestionDTO> list = mapGeoapifyFeatures(root);
        return list.isEmpty() ? null : list.get(0);
    }

    @SuppressWarnings("unchecked")
    private List<LocationSuggestionDTO> mapGeoapifyFeatures(Map<String, Object> root) {
        if (root == null || !(root.get("features") instanceof List<?> features)) {
            return List.of();
        }
        List<LocationSuggestionDTO> out = new ArrayList<>();
        for (Object fObj : features) {
            if (!(fObj instanceof Map<?, ?> fMap)) continue;
            Object propsObj = fMap.get("properties");
            if (!(propsObj instanceof Map<?, ?> props)) continue;
            Double lat = parseDouble(props.get("lat"));
            Double lng = parseDouble(props.get("lon"));
            if (lat == null || lng == null) continue;
            String city = firstNonBlank(str(props.get("city")), str(props.get("town")), str(props.get("village")), str(props.get("county")));
            String state = str(props.get("state"));
            String country = str(props.get("country"));
            String formatted = str(props.get("formatted"));
            String shortLabel = buildShortLabel(city, state, country, formatted);
            out.add(new LocationSuggestionDTO(
                    formatted != null && !formatted.isBlank() ? formatted : shortLabel,
                    shortLabel,
                    formatted,
                    city,
                    state,
                    country,
                    roundCoord(lat),
                    roundCoord(lng),
                    str(props.get("result_type"))
            ));
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    private LocationSuggestionDTO mapNominatimItem(Map<String, Object> item) {
        if (item == null || item.isEmpty()) {
            return null;
        }
        Double lat = parseDouble(item.get("lat"));
        Double lng = parseDouble(item.get("lon"));
        if (lat == null || lng == null) {
            return null;
        }
        Map<String, Object> addr = item.get("address") instanceof Map<?, ?> m
                ? (Map<String, Object>) m
                : Map.of();

        String city = firstNonBlank(
                str(addr.get("city")),
                str(addr.get("town")),
                str(addr.get("village")),
                str(addr.get("suburb")),
                str(addr.get("state_district")),
                str(addr.get("county"))
        );
        String state = str(addr.get("state"));
        String country = str(addr.get("country"));
        String fullAddress = str(item.get("display_name"));
        String shortLabel = buildShortLabel(city, state, country, firstNonBlank(str(item.get("name")), fullAddress));

        return new LocationSuggestionDTO(
                fullAddress != null && !fullAddress.isBlank() ? fullAddress : shortLabel,
                shortLabel,
                fullAddress,
                city,
                state,
                country,
                roundCoord(lat),
                roundCoord(lng),
                firstNonBlank(str(item.get("type")), str(item.get("category")))
        );
    }

    private List<LocationSuggestionDTO> filterFallbackPlaces(String query) {
        String lower = query.toLowerCase(Locale.ROOT);
        return FALLBACK_PLACES.stream()
                .filter(p -> p.displayName().toLowerCase(Locale.ROOT).contains(lower)
                        || p.shortLabel().toLowerCase(Locale.ROOT).contains(lower))
                .toList();
    }

    private synchronized void respectUpstreamPacing() {
        if (!"nominatim".equals(provider)) {
            return;
        }
        long now = System.currentTimeMillis();
        long waitMs = (lastUpstreamCallMs + 1000L) - now;
        if (waitMs > 0) {
            try {
                Thread.sleep(Math.min(waitMs, 1000L));
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        lastUpstreamCallMs = System.currentTimeMillis();
    }

    private void enforceClientRateLimit(String rawKey) {
        String key = (rawKey != null && !rawKey.isBlank()) ? rawKey : "global";
        long nowSec = Instant.now().getEpochSecond();
        RateWindow window = rateWindows.compute(key, (k, existing) -> {
            if (existing == null || nowSec - existing.windowStartSec >= 60) {
                RateWindow next = new RateWindow();
                next.windowStartSec = nowSec;
                next.count = 1;
                return next;
            }
            existing.count += 1;
            return existing;
        });
        if (window.count > rateLimitPerMinute) {
            throw new TooManyRequestsException("Too many location lookups. Please wait a moment before searching again.");
        }
    }

    private void validateCoordinates(double lat, double lng) {
        if (Double.isNaN(lat) || Double.isInfinite(lat) || lat < -90.0 || lat > 90.0) {
            throw new BadRequestException("Latitude must be between -90 and 90.");
        }
        if (Double.isNaN(lng) || Double.isInfinite(lng) || lng < -180.0 || lng > 180.0) {
            throw new BadRequestException("Longitude must be between -180 and 180.");
        }
    }

    private <V> void putBounded(ConcurrentHashMap<String, CacheEntry<V>> map, String key, CacheEntry<V> entry) {
        if (map.size() >= MAX_CACHE_ENTRIES) {
            Iterator<Map.Entry<String, CacheEntry<V>>> it = map.entrySet().iterator();
            int removed = 0;
            while (it.hasNext() && removed < 50) {
                it.next();
                it.remove();
                removed++;
            }
        }
        map.put(key, entry);
    }

    private String buildShortLabel(String city, String state, String country, String fallback) {
        List<String> parts = new ArrayList<>();
        if (city != null && !city.isBlank()) parts.add(city.trim());
        if (state != null && !state.isBlank()) parts.add(state.trim());
        if (country != null && !country.isBlank()) parts.add(country.trim());
        if (!parts.isEmpty()) {
            return String.join(", ", parts);
        }
        return fallback != null ? fallback : "";
    }

    private String str(Object o) {
        return o != null ? String.valueOf(o).trim() : "";
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    private Double parseDouble(Object o) {
        if (o == null) return null;
        try {
            return Double.valueOf(String.valueOf(o));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Double roundCoord(double val) {
        return Math.round(val * 1_000_000.0) / 1_000_000.0;
    }
}
