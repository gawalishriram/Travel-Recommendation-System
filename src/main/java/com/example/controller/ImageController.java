package com.example.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.service.FileStorageService;

@RestController
@RequestMapping("/uploads")
public class ImageController {

    private final FileStorageService fileStorageService;

    public ImageController(FileStorageService fileStorageService) {
        this.fileStorageService = fileStorageService;
    }

    @GetMapping("/destinations/{fileName:.+}")
    public ResponseEntity<Resource> getDestinationImage(@PathVariable String fileName) {
        return serveImage(fileStorageService.getUploadDirectory(), fileName);
    }

    @GetMapping("/packages/{fileName:.+}")
    public ResponseEntity<Resource> getPackageImage(@PathVariable String fileName) {
        return serveImage(fileStorageService.getPackageUploadDirectory(), fileName);
    }

    @GetMapping("/profiles/{fileName:.+}")
    public ResponseEntity<Resource> getProfileImage(@PathVariable String fileName) {
        return serveImage(fileStorageService.getProfileUploadDirectory(), fileName);
    }

    private ResponseEntity<Resource> serveImage(Path baseDir, String fileName) {
        try {
            if (fileName == null || fileName.contains("..") || fileName.contains("/") || fileName.contains("\\")) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
            Path filePath = baseDir.resolve(fileName).normalize();
            if (!filePath.startsWith(baseDir)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }

            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                return ResponseEntity.notFound().build();
            }

            String contentType = Files.probeContentType(filePath);
            if (contentType == null) {
                String lower = fileName.toLowerCase();
                if (lower.endsWith(".png")) {
                    contentType = "image/png";
                } else if (lower.endsWith(".webp")) {
                    contentType = "image/webp";
                } else {
                    contentType = "image/jpeg";
                }
            }

            return ResponseEntity.ok()
                    .cacheControl(CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic())
                    .contentType(MediaType.parseMediaType(contentType))
                    .body(resource);
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
}
