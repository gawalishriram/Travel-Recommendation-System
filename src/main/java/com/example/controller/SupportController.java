package com.example.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.SupportInquiryRequest;
import com.example.enums.NotificationType;
import com.example.exception.BadRequestException;
import com.example.exception.ResourceNotFoundException;
import com.example.model.SupportInquiry;
import com.example.repository.SupportInquiryRepository;
import com.example.repository.UserRepository;
import com.example.service.NotificationService;

import jakarta.validation.Valid;

@RestController
public class SupportController {

    private final SupportInquiryRepository inquiryRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public SupportController(
            SupportInquiryRepository inquiryRepository,
            UserRepository userRepository,
            NotificationService notificationService) {
        this.inquiryRepository = inquiryRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    @PostMapping({"/contact", "/api/contact"})
    public ResponseEntity<Map<String, Object>> submitInquiry(
            @Valid @RequestBody SupportInquiryRequest request,
            Authentication auth) {
        SupportInquiry inquiry = new SupportInquiry();
        inquiry.setReferenceNumber("INQ-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        inquiry.setName(request.getName().trim());
        inquiry.setEmail(request.getEmail().trim().toLowerCase());
        inquiry.setTopic(request.getTopic().trim());
        inquiry.setMessage(request.getMessage().trim());
        inquiry.setStatus("OPEN");
        if (auth != null && auth.getName() != null) {
            boolean isAdmin = auth.getAuthorities().stream()
                    .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
            if (!isAdmin) {
                try {
                    Integer parsedUserId = Integer.valueOf(auth.getName());
                    if (userRepository.existsById(parsedUserId)) {
                        inquiry.setUserId(parsedUserId);
                    }
                } catch (NumberFormatException ignored) {
                    // anonymous or non-numeric principal
                }
            }
        }

        SupportInquiry saved = inquiryRepository.save(inquiry);

        notificationService.notifyAdmins(
                NotificationType.SYSTEM,
                "New Support Inquiry: " + saved.getTopic(),
                saved.getName() + " (" + saved.getEmail() + ") submitted inquiry " + saved.getReferenceNumber(),
                saved.getInquiryId(),
                "SUPPORT_INQUIRY"
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "inquiryId", saved.getInquiryId(),
                "referenceNumber", saved.getReferenceNumber(),
                "message", "Your inquiry has been submitted successfully."
        ));
    }

    @GetMapping("/admin/inquiries")
    public ResponseEntity<List<SupportInquiry>> listInquiriesAdmin() {
        return ResponseEntity.ok(inquiryRepository.findAllByOrderByCreatedAtDesc());
    }

    @PatchMapping("/admin/inquiries/{id}/status")
    public ResponseEntity<SupportInquiry> updateInquiryStatus(
            @PathVariable Integer id,
            @RequestBody Map<String, String> body) {
        String nextStatus = body != null && body.get("status") != null
                ? body.get("status").trim().toUpperCase()
                : "";
        if (!List.of("OPEN", "IN_PROGRESS", "RESOLVED").contains(nextStatus)) {
            throw new BadRequestException("Invalid status. Use OPEN, IN_PROGRESS, or RESOLVED.");
        }
        SupportInquiry inquiry = inquiryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Support inquiry not found."));
        inquiry.setStatus(nextStatus);
        return ResponseEntity.ok(inquiryRepository.save(inquiry));
    }
}
