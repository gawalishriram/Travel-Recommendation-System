package com.example.util;

import java.time.Instant;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import com.example.exception.BadRequestException;
import com.example.exception.TooManyRequestsException;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Shared validation, caching, IP extraction, and rate-limiting helpers
 * for external geocoding, routing, and weather proxy services.
 */
public final class GeoProxySupport {

    private GeoProxySupport() {
    }

    public record CacheEntry<T>(T value, long expiresAtEpochSec) {
        public boolean isExpired() {
            return Instant.now().getEpochSecond() > expiresAtEpochSec;
        }
    }

    public static final class RateWindow {
        long windowStartSec;
        int count;
    }

    public static void validateCoordinates(double lat, double lng, String label) {
        String prefix = (label != null && !label.isBlank()) ? label + " " : "";
        if (Double.isNaN(lat) || Double.isInfinite(lat) || lat < -90.0 || lat > 90.0) {
            throw new BadRequestException(prefix + "Latitude must be between -90 and 90.");
        }
        if (Double.isNaN(lng) || Double.isInfinite(lng) || lng < -180.0 || lng > 180.0) {
            throw new BadRequestException(prefix + "Longitude must be between -180 and 180.");
        }
    }

    public static void enforceClientRateLimit(
            ConcurrentHashMap<String, RateWindow> rateWindows,
            String rawKey,
            int maxPerMinute,
            String message) {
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
        if (window.count > maxPerMinute) {
            throw new TooManyRequestsException(message);
        }
    }

    public static <V> void putBounded(
            ConcurrentHashMap<String, CacheEntry<V>> map,
            String key,
            V value,
            long ttlSeconds,
            int maxEntries) {
        if (map.size() >= maxEntries) {
            Iterator<Map.Entry<String, CacheEntry<V>>> it = map.entrySet().iterator();
            int removed = 0;
            while (it.hasNext() && removed < 50) {
                it.next();
                it.remove();
                removed++;
            }
        }
        map.put(key, new CacheEntry<>(value, Instant.now().getEpochSecond() + ttlSeconds));
    }

    public static String resolveClientIp(HttpServletRequest request) {
        if (request == null) return "unknown";
        String fwd = request.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    public static double roundCoord(double val) {
        return Math.round(val * 1_000_000.0) / 1_000_000.0;
    }
}
