package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.DestinationVideoDTO;
import com.example.dto.DestinationVideoRequest;
import com.example.service.VideoService;

import jakarta.validation.Valid;

@RestController
public class VideoController {

    private final VideoService videoService;

    public VideoController(VideoService videoService) {
        this.videoService = videoService;
    }

    @GetMapping("/destinations/{destinationId}/videos")
    public ResponseEntity<List<DestinationVideoDTO>> getPublicDestinationVideos(@PathVariable Integer destinationId) {
        return ResponseEntity.ok(videoService.getApprovedVideosForDestination(destinationId));
    }

    @GetMapping("/contributor/videos")
    public ResponseEntity<List<DestinationVideoDTO>> getMyVideos(Authentication auth) {
        return ResponseEntity.ok(videoService.getContributorVideos(Integer.valueOf(auth.getName())));
    }

    @PostMapping("/contributor/videos")
    public ResponseEntity<DestinationVideoDTO> submitVideo(
            @Valid @RequestBody DestinationVideoRequest request,
            Authentication auth) {
        boolean isAdmin = isAdmin(auth);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(videoService.createVideo(Integer.valueOf(auth.getName()), isAdmin, request));
    }

    @PutMapping("/contributor/videos/{videoId}")
    public ResponseEntity<DestinationVideoDTO> updateVideo(
            @PathVariable Integer videoId,
            @Valid @RequestBody DestinationVideoRequest request,
            Authentication auth) {
        return ResponseEntity.ok(
                videoService.updateVideo(videoId, Integer.valueOf(auth.getName()), isAdmin(auth), request)
        );
    }

    @DeleteMapping("/contributor/videos/{videoId}")
    public ResponseEntity<?> deleteContributorVideo(
            @PathVariable Integer videoId,
            Authentication auth) {
        videoService.deleteVideo(videoId, Integer.valueOf(auth.getName()), isAdmin(auth), null);
        return ResponseEntity.ok(Map.of("success", true, "message", "Video deleted."));
    }

    @GetMapping("/admin/videos")
    public ResponseEntity<List<DestinationVideoDTO>> getAllVideosAdmin(
            @RequestParam(required = false, defaultValue = "ALL") String status) {
        return ResponseEntity.ok(videoService.getAllVideosAdmin(status));
    }

    @PutMapping("/admin/videos/{videoId}/approve")
    public ResponseEntity<DestinationVideoDTO> approveVideo(@PathVariable Integer videoId, Authentication auth) {
        return ResponseEntity.ok(videoService.approveVideo(videoId, Integer.valueOf(auth.getName())));
    }

    @PutMapping("/admin/videos/{videoId}/reject")
    public ResponseEntity<DestinationVideoDTO> rejectVideo(
            @PathVariable Integer videoId,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        return ResponseEntity.ok(
                videoService.rejectVideo(videoId, Integer.valueOf(auth.getName()), body != null ? body.get("reason") : null)
        );
    }

    @DeleteMapping("/admin/videos/{videoId}")
    public ResponseEntity<?> deleteVideoAdmin(
            @PathVariable Integer videoId,
            @RequestParam(required = false) String reason,
            Authentication auth) {
        videoService.deleteVideo(videoId, Integer.valueOf(auth.getName()), true, reason);
        return ResponseEntity.ok(Map.of("success", true, "message", "Video removed by administrator."));
    }

    private boolean isAdmin(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
