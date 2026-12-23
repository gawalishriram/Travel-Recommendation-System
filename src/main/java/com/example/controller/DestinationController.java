package com.example.controller;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.dto.DestinationDTO;
import com.example.dto.DestinationPageResponse;
import com.example.service.DestinationService;
import com.example.service.FileStorageService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/destinations")
public class DestinationController {

    private final DestinationService destinationService;
    private final FileStorageService fileStorageService;

    public DestinationController(
            DestinationService destinationService,
            FileStorageService fileStorageService) {
        this.destinationService = destinationService;
        this.fileStorageService = fileStorageService;
    }

    @GetMapping
    public ResponseEntity<List<DestinationDTO>> getAllDestinations() {
        return ResponseEntity.ok(destinationService.getAllDestinations());
    }

    @GetMapping("/filters")
    public ResponseEntity<Map<String, List<String>>> getFilterOptions() {
        return ResponseEntity.ok(destinationService.getAvailableFilterOptions());
    }

    @GetMapping("/suggestions")
    public ResponseEntity<List<Map<String, String>>> getSearchSuggestions(@RequestParam(required = false) String q) {
        return ResponseEntity.ok(destinationService.getSearchSuggestions(q));
    }

    @GetMapping("/nearby")
    public ResponseEntity<List<DestinationDTO>> getNearbyDestinations(
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) Double radiusKm) {
        return ResponseEntity.ok(destinationService.getNearbyDestinations(lat, lng, city, radiusKm));
    }

    @GetMapping("/recently-viewed")
    public ResponseEntity<List<DestinationDTO>> getRecentlyViewed(Authentication auth) {
        Integer userId = extractUserId(auth);
        if (userId == null) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(destinationService.getRecentlyViewedDestinations(userId));
    }

    @GetMapping("/search")
    public ResponseEntity<List<DestinationDTO>> searchDestinations(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String season,
            @RequestParam(required = false) Double minBudget,
            @RequestParam(required = false) Double maxBudget) {
        return ResponseEntity.ok(
                destinationService.searchDestinations(q, category, season, minBudget, maxBudget)
        );
    }

    @GetMapping("/page")
    public ResponseEntity<DestinationPageResponse> getDestinationsPaginated(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String country,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String season,
            @RequestParam(required = false) BigDecimal minBudget,
            @RequestParam(required = false) BigDecimal maxBudget,
            @RequestParam(required = false) Integer maxDuration,
            @RequestParam(required = false) Double minRating,
            @RequestParam(defaultValue = "popularity") String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "9") int size) {
        return ResponseEntity.ok(
                destinationService.searchPublicDestinationsPaginated(
                        q, country, state, category, season, minBudget, maxBudget, maxDuration, minRating, sortBy, page, size
                )
        );
    }

    @GetMapping("/{id}/similar")
    public ResponseEntity<List<DestinationDTO>> getSimilarDestinations(@PathVariable Integer id) {
        return ResponseEntity.ok(destinationService.getSimilarDestinations(id));
    }

    @PostMapping("/{id}/view")
    public ResponseEntity<Map<String, Object>> recordDestinationView(
            @PathVariable Integer id,
            Authentication auth) {
        Integer userId = extractUserId(auth);
        if (userId != null) {
            destinationService.recordDestinationView(id, userId);
        }
        return ResponseEntity.ok(Map.of("success", true, "recorded", userId != null));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DestinationDTO> getDestinationById(
            @PathVariable Integer id,
            Authentication auth) {
        Integer viewerId = extractUserId(auth);
        boolean isAdmin = isAdmin(auth);
        DestinationDTO destination = destinationService.getDestinationByIdForViewer(id, viewerId, isAdmin);
        if (destination == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(destination);
    }

    @PostMapping
    public ResponseEntity<DestinationDTO> addDestination(
            @Valid @RequestBody DestinationDTO destinationDTO,
            Authentication auth) {
        sanitizeImageUrl(destinationDTO);
        DestinationDTO saved = destinationService.createDestination(
                destinationDTO,
                extractUserId(auth),
                isAdmin(auth)
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<DestinationDTO> updateDestination(
            @PathVariable Integer id,
            @Valid @RequestBody DestinationDTO destinationDTO,
            Authentication auth) {
        sanitizeImageUrl(destinationDTO);
        DestinationDTO updated = destinationService.updateDestinationWithActor(
                id,
                destinationDTO,
                extractUserId(auth),
                isAdmin(auth)
        );
        if (updated == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteDestination(
            @PathVariable Integer id,
            Authentication auth) {
        destinationService.deleteDestinationWithActor(id, extractUserId(auth), isAdmin(auth));
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Destination deleted successfully."
        ));
    }

    @PostMapping("/upload-image")
    public ResponseEntity<?> uploadImage(@RequestParam("file") MultipartFile file) {
        try {
            String imageUrl = fileStorageService.storeDestinationImage(file);
            return ResponseEntity.ok(Map.of("success", true, "imageUrl", imageUrl));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "message", "Failed to upload image."));
        }
    }

    @PostMapping("/upload-images")
    public ResponseEntity<?> uploadMultipleImages(@RequestParam("files") MultipartFile[] files) {
        try {
            List<String> urls = new ArrayList<>();
            for (MultipartFile file : files) {
                if (file != null && !file.isEmpty()) {
                    urls.add(fileStorageService.storeDestinationImage(file));
                }
            }
            return ResponseEntity.ok(Map.of("success", true, "imageUrls", urls));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "message", "Failed to upload images."));
        }
    }

    @PostMapping("/{id}/rate")
    public ResponseEntity<?> rateDestination(
            @PathVariable Integer id,
            @RequestBody Map<String, Object> body) {
        Object ratingObj = body != null ? body.get("rating") : null;
        if (ratingObj == null) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Rating value is required."));
        }
        double rating;
        try {
            rating = Double.parseDouble(ratingObj.toString().trim());
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Rating must be a valid number between 1 and 5."));
        }
        if (Double.isNaN(rating) || Double.isInfinite(rating) || rating < 1.0 || rating > 5.0) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Rating must be between 1 and 5."));
        }
        DestinationDTO updated = destinationService.rateDestination(id, rating);
        if (updated == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Rating updated.",
                "rating", updated.getRating(),
                "destination", updated
        ));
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

    private void sanitizeImageUrl(DestinationDTO dto) {
        if (dto != null && dto.getImageUrl() != null) {
            String url = dto.getImageUrl().trim();
            if (url.startsWith("{") && url.contains("imageUrl")) {
                java.util.regex.Matcher matcher =
                        java.util.regex.Pattern.compile("\"imageUrl\"\\s*:\\s*\"([^\"]+)\"").matcher(url);
                if (matcher.find()) {
                    dto.setImageUrl(matcher.group(1));
                }
            }
        }
    }
}
