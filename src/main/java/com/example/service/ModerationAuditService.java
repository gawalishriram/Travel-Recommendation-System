package com.example.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.model.ModerationAuditLog;
import com.example.repository.ModerationAuditLogRepository;

@Service
public class ModerationAuditService {

    private final ModerationAuditLogRepository auditLogRepository;

    public ModerationAuditLogRepository getAuditLogRepository() {
        return auditLogRepository;
    }

    public ModerationAuditService(ModerationAuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(Integer adminId, String entityType, Integer entityId, String action, String reason, String details) {
        ModerationAuditLog entry = new ModerationAuditLog();
        entry.setAdminId(adminId);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setAction(action);
        entry.setReason(reason != null && !reason.isBlank() ? reason.trim() : null);
        entry.setDetails(details != null && !details.isBlank() ? details.trim() : null);
        auditLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public Page<ModerationAuditLog> getLogs(String entityType, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));
        PageRequest pageable = PageRequest.of(safePage, safeSize);
        if (entityType != null && !entityType.isBlank() && !"ALL".equalsIgnoreCase(entityType.trim())) {
            return auditLogRepository.findByEntityTypeOrderByCreatedAtDesc(entityType.trim().toUpperCase(), pageable);
        }
        return auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);
    }
}
