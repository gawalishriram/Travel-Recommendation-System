package com.example.service;

import java.util.List;

import com.example.dto.DestinationVideoDTO;
import com.example.dto.DestinationVideoRequest;

public interface VideoService {

    DestinationVideoDTO createVideo(Integer actorId, boolean isAdmin, DestinationVideoRequest request);

    DestinationVideoDTO updateVideo(Integer videoId, Integer actorId, boolean isAdmin, DestinationVideoRequest request);

    void deleteVideo(Integer videoId, Integer actorId, boolean isAdmin, String adminReason);

    List<DestinationVideoDTO> getContributorVideos(Integer contributorUserId);

    List<DestinationVideoDTO> getApprovedVideosForDestination(Integer destinationId);

    List<DestinationVideoDTO> getAllVideosAdmin(String statusFilter);

    DestinationVideoDTO approveVideo(Integer videoId, Integer adminId);

    DestinationVideoDTO rejectVideo(Integer videoId, Integer adminId, String reason);
}
