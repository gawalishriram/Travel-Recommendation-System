package com.example.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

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

    @Test
    void localImageUploadValidatesActualBinaryContentAndAuthorizedReviewUrls() throws IOException {
        FileStorageConfig cfg = new FileStorageConfig(tempDir.resolve("destinations").toString());
        MediaStorageService localService = new MediaStorageService(cfg, "local", "", "", "", "travelai", 50);

        ByteArrayOutputStream pngOut = new ByteArrayOutputStream();
        BufferedImage tiny = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
        assertTrue(ImageIO.write(tiny, "png", pngOut));
        MockMultipartFile validPng = new MockMultipartFile(
                "file", "beach.png", "image/png", pngOut.toByteArray()
        );
        MediaStorageService.StoredMedia stored = localService.storeLocalMedia("review_image", validPng, true, false, false);
        assertTrue(stored.url().startsWith("/uploads/reviews/"));
        assertTrue(Files.exists(cfg.getReviewUploadDirectory().resolve(stored.storageKey())));

        // Reject HTML/script spoofed as JPEG
        MockMultipartFile spoofedHtml = new MockMultipartFile(
                "file", "evil.jpg", "image/jpeg", "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8)
        );
        assertThrows(BadRequestException.class, () ->
                localService.storeLocalMedia("review_image", spoofedHtml, true, false, false));

        // Reject PNG bytes masquerading with image/jpeg Content-Type
        MockMultipartFile mismatchedMime = new MockMultipartFile(
                "file", "fake.jpg", "image/jpeg", pngOut.toByteArray()
        );
        assertThrows(BadRequestException.class, () ->
                localService.storeLocalMedia("review_image", mismatchedMime, true, false, false));

        // Authorized review URL checks
        assertEquals("/uploads/reviews/sample.webp", localService.validateAuthorizedReviewImageUrl("/uploads/reviews/sample.webp"));
        assertThrows(BadRequestException.class, () ->
                localService.validateAuthorizedReviewImageUrl("/uploads/destinations/dest.jpg"));
        assertThrows(BadRequestException.class, () ->
                localService.validateAuthorizedReviewImageUrl("http://evil.example/pixel.png"));
        assertThrows(BadRequestException.class, () ->
                localService.validateAuthorizedReviewImageUrl("https://evil.example/pixel.png"));

        MediaStorageService cloudService = new MediaStorageService(
                cfg, "cloudinary", "demo-cloud", "key", "secret", "travelai", 50
        );
        assertEquals(
                "https://res.cloudinary.com/demo-cloud/image/upload/v1/review.webp",
                cloudService.validateAuthorizedReviewImageUrl("https://res.cloudinary.com/demo-cloud/image/upload/v1/review.webp")
        );
        assertThrows(BadRequestException.class, () ->
                cloudService.validateAuthorizedReviewImageUrl("https://res.cloudinary.com/other-cloud/image/upload/v1/review.webp"));
    }
}
