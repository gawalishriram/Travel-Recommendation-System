package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.DestinationDTO;
import com.example.dto.TravelPackageDTO;
import com.example.service.DestinationService;
import com.example.service.ModerationAuditService;
import com.example.service.TravelPackageService;

@RestController
@RequestMapping("/admin")
public class AdminApprovalController {

    private final DestinationService destinationService;
    private final TravelPackageService packageService;
    private final ModerationAuditService moderationAuditService;

    public AdminApprovalController(
            DestinationService destinationService,
            TravelPackageService packageService,
            ModerationAuditService moderationAuditService) {
        this.destinationService = destinationService;
        this.packageService = packageService;
        this.moderationAuditService = moderationAuditService;
    }

    @GetMapping("/destinations")
    public ResponseEntity<List<DestinationDTO>> getAllDestinationsAdmin() {
        return ResponseEntity.ok(destinationService.getAllDestinationsAdmin());
    }

    @GetMapping("/destinations/pending")
    public ResponseEntity<List<DestinationDTO>> getPendingDestinations() {
        List<DestinationDTO> pending = new java.util.ArrayList<>(destinationService.getDestinationsByStatusAdmin("PENDING"));
        List<DestinationDTO> updates = destinationService.getDestinationsByStatusAdmin("PENDING_UPDATES");
        for (DestinationDTO u : updates) {
            if (pending.stream().noneMatch(p -> p.getDestinationId().equals(u.getDestinationId()))) {
                pending.add(u);
            }
        }
        return ResponseEntity.ok(pending);
    }

    @PutMapping("/destinations/{id}/approve")
    public ResponseEntity<DestinationDTO> approveDestination(@PathVariable Integer id, Authentication auth) {
        Integer adminId = Integer.valueOf(auth.getName());
        DestinationDTO dto = destinationService.approveDestination(id, adminId);
        moderationAuditService.record(adminId, "DESTINATION", id, "APPROVED", null, "Approved destination '" + dto.getName() + "'");
        return ResponseEntity.ok(dto);
    }

    @PutMapping("/destinations/{id}/reject")
    public ResponseEntity<DestinationDTO> rejectDestination(
            @PathVariable Integer id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        Integer adminId = Integer.valueOf(auth.getName());
        String reason = body != null ? body.get("reason") : null;
        DestinationDTO dto = destinationService.rejectDestination(id, adminId, reason);
        moderationAuditService.record(adminId, "DESTINATION", id, "REJECTED", reason, "Rejected destination '" + dto.getName() + "'");
        return ResponseEntity.ok(dto);
    }

    @PatchMapping("/destinations/{id}/status")
    public ResponseEntity<DestinationDTO> toggleDestinationStatus(
            @PathVariable Integer id,
            @RequestBody Map<String, Boolean> body) {
        return ResponseEntity.ok(destinationService.toggleDestinationActive(id, Boolean.TRUE.equals(body.get("active"))));
    }

    @GetMapping("/packages")
    public ResponseEntity<List<TravelPackageDTO>> getAllPackagesAdmin() {
        return ResponseEntity.ok(packageService.getAllPackagesAdmin());
    }

    @GetMapping("/packages/pending")
    public ResponseEntity<List<TravelPackageDTO>> getPendingPackages() {
        List<TravelPackageDTO> pending = new java.util.ArrayList<>(packageService.getPackagesByStatusAdmin("PENDING"));
        List<TravelPackageDTO> updates = packageService.getPackagesByStatusAdmin("PENDING_UPDATES");
        for (TravelPackageDTO u : updates) {
            if (pending.stream().noneMatch(p -> p.getPackageId().equals(u.getPackageId()))) {
                pending.add(u);
            }
        }
        return ResponseEntity.ok(pending);
    }

    @PutMapping("/packages/{id}/approve")
    public ResponseEntity<TravelPackageDTO> approvePackage(@PathVariable Integer id, Authentication auth) {
        Integer adminId = Integer.valueOf(auth.getName());
        TravelPackageDTO dto = packageService.approvePackage(id, adminId);
        moderationAuditService.record(adminId, "PACKAGE", id, "APPROVED", null, "Approved package '" + dto.getName() + "'");
        return ResponseEntity.ok(dto);
    }

    @PutMapping("/packages/{id}/reject")
    public ResponseEntity<TravelPackageDTO> rejectPackage(
            @PathVariable Integer id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        Integer adminId = Integer.valueOf(auth.getName());
        String reason = body != null ? body.get("reason") : null;
        TravelPackageDTO dto = packageService.rejectPackage(id, adminId, reason);
        moderationAuditService.record(adminId, "PACKAGE", id, "REJECTED", reason, "Rejected package '" + dto.getName() + "'");
        return ResponseEntity.ok(dto);
    }

    @PatchMapping("/packages/{id}/status")
    public ResponseEntity<TravelPackageDTO> togglePackageStatus(
            @PathVariable Integer id,
            @RequestBody Map<String, Boolean> body) {
        return ResponseEntity.ok(packageService.togglePackageActive(id, Boolean.TRUE.equals(body.get("active"))));
    }
}
