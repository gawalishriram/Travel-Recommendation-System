package com.example.config;

import java.util.List;
import java.util.concurrent.TimeUnit;

import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.github.benmanes.caffeine.cache.Caffeine;

/**
 * In-memory Caffeine caching for public read-heavy catalog data and short-lived aggregates.
 * User-specific or sensitive data is intentionally NOT stored in shared public caches.
 */
@Configuration
@EnableCaching
public class CacheConfig {

    public static final String PUBLIC_DESTINATIONS = "publicDestinations";
    public static final String DESTINATION_FILTERS = "destinationFilters";
    public static final String PUBLIC_DISCOVERY_SECTIONS = "publicDiscoverySections";
    public static final String ADMIN_DASHBOARD = "adminDashboard";
    public static final String RECENT_REVIEWS = "recentReviews";

    @Bean
    public CacheManager cacheManager() {
        SimpleCacheManager manager = new SimpleCacheManager();
        manager.setCaches(List.of(
                buildCache(PUBLIC_DESTINATIONS, 5, TimeUnit.MINUTES, 10),
                buildCache(DESTINATION_FILTERS, 10, TimeUnit.MINUTES, 5),
                buildCache(PUBLIC_DISCOVERY_SECTIONS, 5, TimeUnit.MINUTES, 10),
                buildCache(ADMIN_DASHBOARD, 20, TimeUnit.SECONDS, 5),
                buildCache(RECENT_REVIEWS, 3, TimeUnit.MINUTES, 10)
        ));
        return manager;
    }

    private CaffeineCache buildCache(String name, long duration, TimeUnit unit, long maxSize) {
        return new CaffeineCache(
                name,
                Caffeine.newBuilder()
                        .expireAfterWrite(duration, unit)
                        .maximumSize(maxSize)
                        .recordStats()
                        .build()
        );
    }
}
