package com.example.controller;

import java.io.IOException;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.service.MediaStorageService;

@RestController
@RequestMapping({"/media", "/api/media"})
public class MediaController {

    private final MediaStorageService mediaStorageService;

    public MediaController(MediaStorageService mediaStorageService) {
        this.mediaStorageService = mediaStorageService;
    }

    @GetMapping("/config")
    public ResponseEntity<Map<String, Object>> getMediaConfig() {
        return ResponseEntity.ok(mediaStorageService.getPublicMediaConfig());
    }

    @PostMapping("/upload-signature")
    public ResponseEntity<Map<String, Object>> createUploadSignature(
            @RequestBody Map<String, Object> body,
            Authentication authentication) {
        String purpose = body != null && body.get("purpose") != null ? String.valueOf(body.get("purpose")) : "";
        String contentType = body != null && body.get("contentType") != null ? String.valueOf(body.get("contentType")) : "";
        Long fileSize = null;
        if (body != null && body.get("fileSize") instanceof Number n) {
            fileSize = n.longValue();
        }
        return ResponseEntity.ok(
                mediaStorageService.createUploadSignature(
                        purpose,
                        contentType,
                        fileSize,
                        hasRole(authentication, "ROLE_USER"),
                        hasRole(authentication, "ROLE_CONTRIBUTOR"),
                        hasRole(authentication, "ROLE_ADMIN")
                )
        );
    }

    @PostMapping("/upload-local")
    public ResponseEntity<?> uploadLocal(
            @RequestParam String purpose,
            @RequestParam("file") MultipartFile file,
            Authentication authentication) throws IOException {
        MediaStorageService.StoredMedia stored = mediaStorageService.storeLocalMedia(
                purpose,
                file,
                hasRole(authentication, "ROLE_USER"),
                hasRole(authentication, "ROLE_CONTRIBUTOR"),
                hasRole(authentication, "ROLE_ADMIN")
        );
        return ResponseEntity.ok(Map.of(
                "success", true,
                "url", stored.url(),
                "storageKey", stored.storageKey(),
                "storageProvider", stored.storageProvider(),
                "fileName", stored.fileName(),
                "contentType", stored.contentType(),
                "fileSize", stored.fileSize()
        ));
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> role.equals(a.getAuthority()));
    }
}
