package com.example.service;

import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.example.util.GeoProxySupport;

@Service
public class WeatherService {

    private final boolean enabled;
    private final String baseUrl;
    private final long cacheTtlSeconds;
    private final int rateLimitPerMinute;
    private final RestClient restClient;

    private final ConcurrentHashMap<String, GeoProxySupport.CacheEntry<Map<String, Object>>> cache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, GeoProxySupport.RateWindow> rateWindows = new ConcurrentHashMap<>();

    public WeatherService(
            @Value("${app.weather.enabled:true}") boolean enabled,
            @Value("${app.weather.base-url:https://api.open-meteo.com}") String baseUrl,
            @Value("${app.weather.cache-ttl-seconds:1800}") long cacheTtlSeconds,
            @Value("${app.weather.rate-limit-per-minute:30}") int rateLimitPerMinute) {
        this.enabled = enabled;
        this.baseUrl = (baseUrl != null ? baseUrl.trim() : "https://api.open-meteo.com").replaceAll("/+$", "");
        this.cacheTtlSeconds = Math.max(300L, cacheTtlSeconds);
        this.rateLimitPerMinute = Math.max(5, rateLimitPerMinute);
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(6000);
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public Map<String, Object> getCurrentWeather(double lat, double lng, String clientKey) {
        GeoProxySupport.validateCoordinates(lat, lng, "Weather");
        if (!enabled) {
            return Map.of("available", false, "message", "Weather service is not enabled.");
        }

        String cacheKey = String.format(Locale.ROOT, "%.3f,%.3f", lat, lng);
        GeoProxySupport.CacheEntry<Map<String, Object>> cached = cache.get(cacheKey);
        if (cached != null && !cached.isExpired()) {
            return cached.value();
        }

        GeoProxySupport.enforceClientRateLimit(
                rateWindows,
                clientKey,
                rateLimitPerMinute,
                "Too many weather requests. Please wait a moment."
        );

        try {
            String url = String.format(
                    Locale.ROOT,
                    "%s/v1/forecast?latitude=%.5f&longitude=%.5f&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto",
                    baseUrl, lat, lng
            );
            Map<String, Object> body = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (body == null || !(body.get("current") instanceof Map<?, ?> current)) {
                return Map.of("available", false, "message", "Weather data unavailable.");
            }

            Double tempC = toDouble(current.get("temperature_2m"));
            Integer humidity = toInt(current.get("relative_humidity_2m"));
            Integer code = toInt(current.get("weather_code"));
            Double windKmh = toDouble(current.get("wind_speed_10m"));

            Map<String, Object> result = Map.of(
                    "available", true,
                    "temperatureC", tempC != null ? tempC : 0.0,
                    "humidityPercent", humidity != null ? humidity : 0,
                    "windSpeedKmh", windKmh != null ? windKmh : 0.0,
                    "weatherCode", code != null ? code : 0,
                    "condition", describeWeatherCode(code)
            );
            GeoProxySupport.putBounded(cache, cacheKey, result, cacheTtlSeconds, 500);
            return result;
        } catch (Exception e) {
            return Map.of("available", false, "message", "Weather data temporarily unavailable.");
        }
    }

    private String describeWeatherCode(Integer code) {
        if (code == null) return "Unknown";
        return switch (code) {
            case 0 -> "Clear sky";
            case 1, 2 -> "Partly cloudy";
            case 3 -> "Overcast";
            case 45, 48 -> "Foggy";
            case 51, 53, 55, 56, 57 -> "Drizzle";
            case 61, 63, 65, 66, 67, 80, 81, 82 -> "Rain";
            case 71, 73, 75, 77, 85, 86 -> "Snow";
            case 95, 96, 99 -> "Thunderstorm";
            default -> "Variable weather";
        };
    }

    private Double toDouble(Object o) {
        return o instanceof Number n ? n.doubleValue() : null;
    }

    private Integer toInt(Object o) {
        return o instanceof Number n ? n.intValue() : null;
    }
}
