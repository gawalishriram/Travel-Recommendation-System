package com.example.controller;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.dto.ApiResponse;
import com.example.dto.TravelPackageDTO;
import com.example.dto.TravelPackageRequest;
import com.example.service.FileStorageService;
import com.example.service.TravelPackageService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/packages")
public class PackageController {

    private final TravelPackageService packageService;
    private final FileStorageService fileStorageService;

    public PackageController(
            TravelPackageService packageService,
            FileStorageService fileStorageService) {
        this.packageService = packageService;
        this.fileStorageService = fileStorageService;
    }

    @GetMapping
    public ResponseEntity<List<TravelPackageDTO>> getPublicPackages(
            @RequestParam(required = false) Integer destinationId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Integer minDays,
            @RequestParam(required = false) Integer maxDays,
            @RequestParam(defaultValue = "false") boolean availableOnly,
            @RequestParam(defaultValue = "price_asc") String sortBy) {
        return ResponseEntity.ok(packageService.getPublicPackages(
                destinationId, q, category, minPrice, maxPrice, minDays, maxDays, availableOnly, sortBy));
    }

    @GetMapping("/page")
    public ResponseEntity<Page<TravelPackageDTO>> getPublicPackagesPaginated(
            @RequestParam(required = false) Integer destinationId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Integer minDays,
            @RequestParam(required = false) Integer maxDays,
            @RequestParam(defaultValue = "false") boolean availableOnly,
            @RequestParam(defaultValue = "price_asc") String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "9") int size) {
        return ResponseEntity.ok(packageService.getPublicPackagesPaginated(
                destinationId, q, category, minPrice, maxPrice, minDays, maxDays, availableOnly, sortBy, page, size));
    }

    @GetMapping("/destination/{destinationId}")
    public ResponseEntity<List<TravelPackageDTO>> getPackagesByDestination(@PathVariable Integer destinationId) {
        return ResponseEntity.ok(packageService.getPublicPackages(destinationId, null, null, null));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TravelPackageDTO> getPackageById(
            @PathVariable Integer id,
            Authentication auth) {
        return ResponseEntity.ok(
                packageService.getPackageByIdForViewer(id, extractUserId(auth), isAdmin(auth))
        );
    }

    @PostMapping
    public ResponseEntity<TravelPackageDTO> createPackage(
            @Valid @RequestBody TravelPackageRequest request,
            Authentication auth) {
        TravelPackageDTO created = packageService.createPackage(request, extractUserId(auth), isAdmin(auth));
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TravelPackageDTO> updatePackage(
            @PathVariable Integer id,
            @Valid @RequestBody TravelPackageRequest request,
            Authentication auth) {
        return ResponseEntity.ok(packageService.updatePackage(id, request, extractUserId(auth), isAdmin(auth)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deletePackage(@PathVariable Integer id, Authentication auth) {
        packageService.deletePackage(id, extractUserId(auth), isAdmin(auth));
        return ResponseEntity.ok(new ApiResponse(true, "Travel package deleted successfully."));
    }

    @PostMapping("/upload-image")
    public ResponseEntity<?> uploadPackageImage(@RequestParam("file") MultipartFile file) {
        try {
            String url = fileStorageService.storePackageImage(file);
            return ResponseEntity.ok(Map.of("success", true, "imageUrl", url));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "message", "Failed to upload package image."));
        }
    }

    @PostMapping("/upload-images")
    public ResponseEntity<?> uploadPackageImages(@RequestParam("files") MultipartFile[] files) {
        try {
            List<String> urls = new ArrayList<>();
            for (MultipartFile file : files) {
                if (file != null && !file.isEmpty()) {
                    urls.add(fileStorageService.storePackageImage(file));
                }
            }
            return ResponseEntity.ok(Map.of("success", true, "imageUrls", urls));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "message", "Failed to upload package images."));
        }
    }

    private Integer extractUserId(Authentication auth) {
        if (auth == null || auth.getName() == null) return null;
        try {
            return Integer.valueOf(auth.getName());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private boolean isAdmin(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
