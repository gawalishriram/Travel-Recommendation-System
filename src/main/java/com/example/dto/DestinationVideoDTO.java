package com.example.dto;

import java.sql.Timestamp;

public record DestinationVideoDTO(
        Integer videoId,
        Integer destinationId,
        String destinationName,
        Integer contributorUserId,
        String contributorName,
        String title,
        String description,
        String videoUrl,
        String storageProvider,
        String thumbnailUrl,
        String contentType,
        Long fileSize,
        Integer durationSeconds,
        String approvalStatus,
        String rejectionReason,
        Timestamp approvedAt,
        Timestamp createdAt,
        Timestamp updatedAt
) {
}
