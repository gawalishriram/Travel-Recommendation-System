package com.example.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.ContributorDashboardResponse;
import com.example.dto.DestinationDTO;
import com.example.dto.TravelPackageDTO;
import com.example.service.DestinationService;
import com.example.service.TravelPackageService;

@RestController
@RequestMapping("/contributor")
public class ContributorController {

    private final DestinationService destinationService;
    private final TravelPackageService packageService;

    public ContributorController(
            DestinationService destinationService,
            TravelPackageService packageService) {
        this.destinationService = destinationService;
        this.packageService = packageService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ContributorDashboardResponse> getDashboard(Authentication auth) {
        return ResponseEntity.ok(packageService.getContributorDashboard(Integer.valueOf(auth.getName())));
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
