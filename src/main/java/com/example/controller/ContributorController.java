package com.example.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.ContributorDashboardResponse;
import com.example.dto.DestinationDTO;
import com.example.dto.DestinationVideoDTO;
import com.example.dto.TravelPackageDTO;
import com.example.service.DestinationService;
import com.example.service.ReviewService;
import com.example.service.TravelPackageService;
import com.example.service.VideoService;

@RestController
@RequestMapping("/contributor")
public class ContributorController {

    private final DestinationService destinationService;
    private final TravelPackageService packageService;
    private final VideoService videoService;
    private final ReviewService reviewService;

    public ContributorController(
            DestinationService destinationService,
            TravelPackageService packageService,
            VideoService videoService,
            ReviewService reviewService) {
        this.destinationService = destinationService;
        this.packageService = packageService;
        this.videoService = videoService;
        this.reviewService = reviewService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ContributorDashboardResponse> getDashboard(Authentication auth) {
        Integer userId = Integer.valueOf(auth.getName());
        ContributorDashboardResponse resp = packageService.getContributorDashboard(userId);
        List<DestinationVideoDTO> videos = videoService.getContributorVideos(userId);
        resp.setVideos(videos);
        resp.setTotalVideos(videos.size());
        resp.setApprovedVideos(videos.stream().filter(v -> "APPROVED".equals(v.approvalStatus())).count());
        resp.setPendingVideos(videos.stream().filter(v -> "PENDING".equals(v.approvalStatus())).count());
        resp.setRejectedVideos(videos.stream().filter(v -> "REJECTED".equals(v.approvalStatus())).count());
        resp.setRecentReviews(reviewService.getRecentReviewsForContributor(userId));
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/destinations")
    public ResponseEntity<List<DestinationDTO>> getMyDestinations(Authentication auth) {
        return ResponseEntity.ok(destinationService.getContributorDestinations(Integer.valueOf(auth.getName())));
    }

    @GetMapping("/packages")
    public ResponseEntity<List<TravelPackageDTO>> getMyPackages(Authentication auth) {
        return ResponseEntity.ok(packageService.getContributorPackages(Integer.valueOf(auth.getName())));
    }
}
