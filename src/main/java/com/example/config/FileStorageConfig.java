package com.example.config;

import java.nio.file.Path;
import java.nio.file.Paths;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

@Configuration
public class FileStorageConfig {

    private final Path uploadDirectory;
    private final Path rootUploadDirectory;

    public FileStorageConfig(@Value("${app.upload.dir:uploads/destinations}") String uploadDir) {
        this.uploadDirectory = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path parent = this.uploadDirectory.getParent();
        this.rootUploadDirectory = parent != null ? parent : this.uploadDirectory;
    }

    public Path getUploadDirectory() {
        return uploadDirectory;
    }

    public Path getPackageUploadDirectory() {
        return rootUploadDirectory.resolve("packages").toAbsolutePath().normalize();
    }

    public Path getProfileUploadDirectory() {
        return rootUploadDirectory.resolve("profiles").toAbsolutePath().normalize();
    }

    public Path getReviewUploadDirectory() {
        return rootUploadDirectory.resolve("reviews").toAbsolutePath().normalize();
    }

    public Path getVideoUploadDirectory() {
        return rootUploadDirectory.resolve("videos").toAbsolutePath().normalize();
    }

    public Path getVideoThumbnailUploadDirectory() {
        return rootUploadDirectory.resolve("video-thumbnails").toAbsolutePath().normalize();
    }

    public Path getRootUploadDirectory() {
        return rootUploadDirectory;
    }
}
