package com.example.service;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.example.config.FileStorageConfig;
import com.example.exception.BadRequestException;
import com.example.exception.ForbiddenException;

@Service
public class MediaStorageService {

    public static final long MAX_IMAGE_SIZE_BYTES = 5L * 1024 * 1024;
    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/jpg", "image/png", "image/webp");
    private static final Set<String> IMAGE_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png", ".webp");
    private static final Set<String> VIDEO_TYPES = Set.of("video/mp4", "video/webm");
    private static final Set<String> VIDEO_EXTENSIONS = Set.of(".mp4", ".webm");

    private final FileStorageConfig fileStorageConfig;
    private final String configuredProvider;
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final String baseFolder;
    private final long maxVideoSizeBytes;

    public MediaStorageService(
            FileStorageConfig fileStorageConfig,
            @Value("${app.media.storage-provider:local}") String configuredProvider,
            @Value("${app.media.cloudinary.cloud-name:}") String cloudName,
            @Value("${app.media.cloudinary.api-key:}") String apiKey,
            @Value("${app.media.cloudinary.api-secret:}") String apiSecret,
            @Value("${app.media.cloudinary.folder:travelai}") String baseFolder,
            @Value("${app.media.max-video-size-mb:50}") long maxVideoSizeMb) {
        this.fileStorageConfig = fileStorageConfig;
        this.configuredProvider = configuredProvider != null ? configuredProvider.trim().toLowerCase(Locale.ROOT) : "local";
        this.cloudName = cloudName != null ? cloudName.trim() : "";
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.apiSecret = apiSecret != null ? apiSecret.trim() : "";
        this.baseFolder = (baseFolder != null && !baseFolder.isBlank()) ? baseFolder.trim().replaceAll("^/+|/+$", "") : "travelai";
        this.maxVideoSizeBytes = Math.max(5L, maxVideoSizeMb) * 1024L * 1024L;
    }

    public boolean isCloudinaryActive() {
        return "cloudinary".equals(configuredProvider)
                && !cloudName.isBlank()
                && !apiKey.isBlank()
                && !apiSecret.isBlank();
    }

    public String getActiveProviderName() {
        return isCloudinaryActive() ? "CLOUDINARY" : "LOCAL";
    }

    public Map<String, Object> getPublicMediaConfig() {
        return Map.of(
                "provider", getActiveProviderName().toLowerCase(Locale.ROOT),
                "maxImageSizeBytes", MAX_IMAGE_SIZE_BYTES,
                "maxVideoSizeBytes", maxVideoSizeBytes
        );
    }

    public Map<String, Object> createUploadSignature(
            String rawPurpose,
            String contentType,
            Long fileSize,
            boolean isUser,
            boolean isContributor,
            boolean isAdmin) {
        PurposeSpec spec = resolvePurpose(rawPurpose, isUser, isContributor, isAdmin);
        validateMetadata(spec, contentType, fileSize);

        if (!isCloudinaryActive()) {
            Map<String, Object> localResp = new LinkedHashMap<>();
            localResp.put("provider", "local");
            localResp.put("uploadUrl", "/media/upload-local?purpose=" + spec.key());
            localResp.put("resourceType", spec.resourceType());
            localResp.put("maxSizeBytes", spec.maxBytes());
            return localResp;
        }

        long timestamp = Instant.now().getEpochSecond();
        String folder = baseFolder + "/" + spec.folderSuffix();

        TreeMap<String, String> paramsToSign = new TreeMap<>();
        paramsToSign.put("folder", folder);
        paramsToSign.put("timestamp", String.valueOf(timestamp));

        StringBuilder toSign = new StringBuilder();
        paramsToSign.forEach((k, v) -> {
            if (!toSign.isEmpty()) toSign.append('&');
            toSign.append(k).append('=').append(v);
        });
        toSign.append(apiSecret);

        String signature = sha1Hex(toSign.toString());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("provider", "cloudinary");
        resp.put("uploadUrl", "https://api.cloudinary.com/v1_1/" + cloudName + "/" + spec.resourceType() + "/upload");
        resp.put("apiKey", apiKey);
        resp.put("timestamp", timestamp);
        resp.put("signature", signature);
        resp.put("folder", folder);
        resp.put("resourceType", spec.resourceType());
        resp.put("maxSizeBytes", spec.maxBytes());
        return resp;
    }

    public StoredMedia storeLocalMedia(
            String rawPurpose,
            MultipartFile file,
            boolean isUser,
            boolean isContributor,
            boolean isAdmin) throws IOException {
        PurposeSpec spec = resolvePurpose(rawPurpose, isUser, isContributor, isAdmin);
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Media file is required.");
        }
        String contentType = file.getContentType() != null ? file.getContentType().trim().toLowerCase(Locale.ROOT) : "";
        validateMetadata(spec, contentType, file.getSize());

        String ext = extractExtension(file.getOriginalFilename(), contentType, spec);
        if (!spec.allowedExtensions().contains(ext)) {
            throw new BadRequestException("Unsupported file extension: " + ext);
        }

        Files.createDirectories(spec.localDirectory());
        String safeFileName = UUID.randomUUID() + ext;
        Path targetPath = spec.localDirectory().resolve(safeFileName).normalize();
        if (!targetPath.startsWith(spec.localDirectory())) {
            throw new BadRequestException("Invalid target upload path.");
        }

        Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

        return new StoredMedia(
                spec.localUrlPrefix() + safeFileName,
                safeFileName,
                "LOCAL",
                file.getOriginalFilename() != null ? file.getOriginalFilename() : safeFileName,
                contentType,
                file.getSize()
        );
    }

    public void deleteLocalMediaIfManaged(String url) {
        if (url == null || !url.startsWith("/uploads/")) return;
        try {
            Path root = fileStorageConfig.getRootUploadDirectory();
            String relative = url.substring("/uploads/".length()).replace("/", java.io.File.separator);
            Path candidate = root.resolve(relative).normalize();
            if (candidate.startsWith(root)) {
                Files.deleteIfExists(candidate);
            }
        } catch (Exception ignored) {
        }
    }

    public String validateSafeMediaUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new BadRequestException("Media URL is required.");
        }
        String trimmed = rawUrl.trim();
        if (trimmed.length() > 500) {
            throw new BadRequestException("Media URL exceeds maximum length.");
        }
        if (trimmed.startsWith("/uploads/")) {
            if (trimmed.contains("..") || trimmed.contains("\\")) {
                throw new BadRequestException("Invalid relative media URL.");
            }
            return trimmed;
        }
        try {
            URI uri = URI.create(trimmed);
            String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
            if (!"https".equals(scheme) && !"http".equals(scheme)) {
                throw new BadRequestException("Media URL must use https:// or /uploads/ path.");
            }
            if (uri.getHost() == null || uri.getHost().isBlank()) {
                throw new BadRequestException("Media URL must include a valid host.");
            }
            return trimmed;
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid media URL format.");
        }
    }

    private PurposeSpec resolvePurpose(String rawPurpose, boolean isUser, boolean isContributor, boolean isAdmin) {
        String purpose = rawPurpose != null ? rawPurpose.trim().toLowerCase(Locale.ROOT) : "";
        return switch (purpose) {
            case "review_image" -> {
                if (!isUser && !isAdmin) {
                    throw new ForbiddenException("Only travelers can upload review photographs.");
                }
                yield new PurposeSpec(
                        "review_image",
                        "image",
                        "reviews",
                        fileStorageConfig.getReviewUploadDirectory(),
                        "/uploads/reviews/",
                        MAX_IMAGE_SIZE_BYTES,
                        IMAGE_TYPES,
                        IMAGE_EXTENSIONS
                );
            }
            case "destination_video" -> {
                if (!isContributor && !isAdmin) {
                    throw new ForbiddenException("Only contributors or administrators can upload destination videos.");
                }
                yield new PurposeSpec(
                        "destination_video",
                        "video",
                        "videos",
                        fileStorageConfig.getVideoUploadDirectory(),
                        "/uploads/videos/",
                        maxVideoSizeBytes,
                        VIDEO_TYPES,
                        VIDEO_EXTENSIONS
                );
            }
            case "video_thumbnail" -> {
                if (!isContributor && !isAdmin) {
                    throw new ForbiddenException("Only contributors or administrators can upload video thumbnails.");
                }
                yield new PurposeSpec(
                        "video_thumbnail",
                        "image",
                        "video-thumbnails",
                        fileStorageConfig.getVideoThumbnailUploadDirectory(),
                        "/uploads/video-thumbnails/",
                        MAX_IMAGE_SIZE_BYTES,
                        IMAGE_TYPES,
                        IMAGE_EXTENSIONS
                );
            }
            default -> throw new BadRequestException("Invalid media upload purpose.");
        };
    }

    private void validateMetadata(PurposeSpec spec, String rawContentType, Long fileSize) {
        String contentType = rawContentType != null ? rawContentType.trim().toLowerCase(Locale.ROOT) : "";
        if (!spec.allowedMimeTypes().contains(contentType)) {
            throw new BadRequestException("Unsupported file type '" + contentType + "'. Allowed: " + spec.allowedMimeTypes());
        }
        if (fileSize != null && (fileSize <= 0 || fileSize > spec.maxBytes())) {
            long maxMb = Math.max(1L, spec.maxBytes() / (1024L * 1024L));
            throw new BadRequestException("File size must be between 1 byte and " + maxMb + " MB.");
        }
    }

    private String extractExtension(String originalFilename, String contentType, PurposeSpec spec) {
        if (originalFilename != null && originalFilename.contains(".")) {
            return originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase(Locale.ROOT);
        }
        if ("video".equals(spec.resourceType())) {
            return "video/webm".equals(contentType) ? ".webm" : ".mp4";
        }
        return switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
    }

    private String sha1Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Unable to compute upload signature", e);
        }
    }

    private record PurposeSpec(
            String key,
            String resourceType,
            String folderSuffix,
            Path localDirectory,
            String localUrlPrefix,
            long maxBytes,
            Set<String> allowedMimeTypes,
            Set<String> allowedExtensions
    ) {
    }

    public record StoredMedia(
            String url,
            String storageKey,
            String storageProvider,
            String fileName,
            String contentType,
            long fileSize
    ) {
    }
}
