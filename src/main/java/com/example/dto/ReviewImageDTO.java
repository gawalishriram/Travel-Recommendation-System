package com.example.dto;

public record ReviewImageDTO(
        Integer imageId,
        String imageUrl,
        String storageProvider,
        String fileName,
        String contentType,
        Long fileSize,
        Integer displayOrder
) {
}
