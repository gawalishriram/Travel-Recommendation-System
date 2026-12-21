package com.example.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReviewImageRequest(
        @NotBlank(message = "Image URL is required")
        @Size(max = 500, message = "Image URL must not exceed 500 characters")
        String imageUrl,
        @Size(max = 300) String storageKey,
        @Size(max = 30) String storageProvider,
        @Size(max = 255) String fileName,
        @Size(max = 100) String contentType,
        Long fileSize,
        Integer displayOrder
) {
}
