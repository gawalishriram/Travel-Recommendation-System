package com.example.config;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final FileStorageConfig fileStorageConfig;

    public WebConfig(FileStorageConfig fileStorageConfig) {
        this.fileStorageConfig = fileStorageConfig;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registerDirectory(registry, "/uploads/destinations/**", fileStorageConfig.getUploadDirectory());
        registerDirectory(registry, "/uploads/packages/**", fileStorageConfig.getPackageUploadDirectory());
        registerDirectory(registry, "/uploads/profiles/**", fileStorageConfig.getProfileUploadDirectory());
        registerDirectory(registry, "/uploads/reviews/**", fileStorageConfig.getReviewUploadDirectory());
        registerDirectory(registry, "/uploads/videos/**", fileStorageConfig.getVideoUploadDirectory());
        registerDirectory(registry, "/uploads/video-thumbnails/**", fileStorageConfig.getVideoThumbnailUploadDirectory());
    }

    private void registerDirectory(ResourceHandlerRegistry registry, String pattern, Path dir) {
        try {
            Files.createDirectories(dir);
        } catch (Exception ignored) {
        }
        String location = dir.toUri().toString();
        if (!location.endsWith("/")) {
            location += "/";
        }
        registry.addResourceHandler(pattern)
                .addResourceLocations(location)
                .setCacheControl(CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic());
    }
}
