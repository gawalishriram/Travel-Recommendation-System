package com.example.controller;

import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.model.ModerationAuditLog;
import com.example.service.ModerationAuditService;

@RestController
@RequestMapping("/admin/moderation-logs")
public class ModerationAuditController {

    private final ModerationAuditService moderationAuditService;

    public ModerationAuditController(ModerationAuditService moderationAuditService) {
        this.moderationAuditService = moderationAuditService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getModerationLogs(
            @RequestParam(required = false, defaultValue = "ALL") String entityType,
            @RequestParam(required = false, defaultValue = "0") int page,
            @RequestParam(required = false, defaultValue = "20") int size) {
        Page<ModerationAuditLog> result = moderationAuditService.getLogs(entityType, page, size);
        return ResponseEntity.ok(Map.of(
                "content", result.getContent(),
                "page", result.getNumber(),
                "size", result.getSize(),
                "totalElements", result.getTotalElements(),
                "totalPages", result.getTotalPages(),
                "last", result.isLast()
        ));
    }
}
