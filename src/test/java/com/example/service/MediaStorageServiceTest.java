package com.example.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.example.config.FileStorageConfig;
import com.example.exception.BadRequestException;
import com.example.exception.ForbiddenException;

class MediaStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void cloudinarySignatureGeneratesValidSha1AndEnforcesRoles() {
        FileStorageConfig cfg = new FileStorageConfig(tempDir.resolve("destinations").toString());
        MediaStorageService service = new MediaStorageService(
                cfg,
                "cloudinary",
                "demo-cloud",
                "123456",
                "super-secret",
                "travelai",
                50
        );

        assertTrue(service.isCloudinaryActive());
        Map<String, Object> sig = service.createUploadSignature(
                "destination_video",
                "video/mp4",
                10_000_000L,
                false,
                true,
                false
        );
        assertEquals("cloudinary", sig.get("provider"));
        assertEquals("https://api.cloudinary.com/v1_1/demo-cloud/video/upload", sig.get("uploadUrl"));
        assertEquals("travelai/videos", sig.get("folder"));
        assertNotNull(sig.get("signature"));
        assertEquals(40, String.valueOf(sig.get("signature")).length());

        // Traveler cannot request video upload signature
        assertThrows(ForbiddenException.class, () ->
                service.createUploadSignature("destination_video", "video/mp4", 1_000_000L, true, false, false));

        // Contributor cannot request review photo signature
        assertThrows(ForbiddenException.class, () ->
                service.createUploadSignature("review_image", "image/webp", 500_000L, false, true, false));
    }

    @Test
    void localFallbackAndSafeMediaUrlValidationWork() {
        FileStorageConfig cfg = new FileStorageConfig(tempDir.resolve("destinations").toString());
        MediaStorageService service = new MediaStorageService(cfg, "local", "", "", "", "travelai", 50);

        Map<String, Object> sig = service.createUploadSignature("review_image", "image/webp", 500_000L, true, false, false);
        assertEquals("local", sig.get("provider"));
        assertEquals("/media/upload-local?purpose=review_image", sig.get("uploadUrl"));

        assertEquals("/uploads/reviews/pic.webp", service.validateSafeMediaUrl("/uploads/reviews/pic.webp"));
        assertEquals("https://res.cloudinary.com/demo/video/upload/v1/test.mp4",
                service.validateSafeMediaUrl("https://res.cloudinary.com/demo/video/upload/v1/test.mp4"));

        assertThrows(BadRequestException.class, () -> service.validateSafeMediaUrl("javascript:alert(1)"));
        assertThrows(BadRequestException.class, () -> service.validateSafeMediaUrl("/uploads/../etc/passwd"));
        assertThrows(BadRequestException.class, () ->
                service.createUploadSignature("destination_video", "video/mp4", 60L * 1024 * 1024, false, true, false));
    }
}
