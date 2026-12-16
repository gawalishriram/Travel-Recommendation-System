package com.example.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.example.config.FileStorageConfig;

@Service
public class FileStorageService {

    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024 * 1024; // 5MB
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp"
    );
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".jpg", ".jpeg", ".png", ".webp"
    );

    private final FileStorageConfig fileStorageConfig;

    public FileStorageService(FileStorageConfig fileStorageConfig) {
        this.fileStorageConfig = fileStorageConfig;
    }

    public StoredImage storeDestinationImageMetadata(MultipartFile file) throws IOException {
        return storeImage(file, fileStorageConfig.getUploadDirectory(), "/uploads/destinations/");
    }

    public String storeDestinationImage(MultipartFile file) throws IOException {
        return storeDestinationImageMetadata(file).url();
    }

    public StoredImage storePackageImageMetadata(MultipartFile file) throws IOException {
        return storeImage(file, fileStorageConfig.getPackageUploadDirectory(), "/uploads/packages/");
    }

    public String storePackageImage(MultipartFile file) throws IOException {
        return storePackageImageMetadata(file).url();
    }

    public StoredImage storeProfileImageMetadata(MultipartFile file) throws IOException {
        return storeImage(file, fileStorageConfig.getProfileUploadDirectory(), "/uploads/profiles/");
    }

    public String storeProfileImage(MultipartFile file) throws IOException {
        return storeProfileImageMetadata(file).url();
    }

    public Path getUploadDirectory() {
        return fileStorageConfig.getUploadDirectory();
    }

    public Path getPackageUploadDirectory() {
        return fileStorageConfig.getPackageUploadDirectory();
    }

    public Path getProfileUploadDirectory() {
        return fileStorageConfig.getProfileUploadDirectory();
    }

    private StoredImage storeImage(MultipartFile file, Path targetDir, String urlPrefix) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Image file is required.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new IllegalArgumentException("Image file size must not exceed 5MB.");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Only JPEG, PNG, and WEBP image files are allowed.");
        }

        String originalFilename = file.getOriginalFilename();
        String extension = extractExtension(originalFilename, contentType);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException("Unsupported image extension. Allowed: .jpg, .jpeg, .png, .webp");
        }

        Files.createDirectories(targetDir);

        String safeFilename = UUID.randomUUID() + extension;
        Path targetPath = targetDir.resolve(safeFilename).normalize();
        if (!targetPath.startsWith(targetDir)) {
            throw new IOException("Invalid file path.");
        }

        Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

        return new StoredImage(urlPrefix + safeFilename, safeFilename, contentType, file.getSize());
    }

    private String extractExtension(String originalFilename, String contentType) {
        if (originalFilename != null && originalFilename.contains(".")) {
            return originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase();
        }
        return switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
    }

    public record StoredImage(String url, String fileName, String contentType, long fileSize) {
    }
}
