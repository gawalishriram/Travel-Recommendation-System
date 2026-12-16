package com.example.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.dto.ApiResponse;
import com.example.dto.NotificationDTO;
import com.example.service.NotificationService;

@RestController
@RequestMapping("/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<List<NotificationDTO>> getNotifications(Authentication auth) {
        return ResponseEntity.ok(
                notificationService.getMyNotifications(extractUserId(auth), isAdmin(auth))
        );
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(Authentication auth) {
        long count = notificationService.getUnreadCount(extractUserId(auth), isAdmin(auth));
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<ApiResponse> markRead(@PathVariable Integer id, Authentication auth) {
        notificationService.markAsRead(id, extractUserId(auth), isAdmin(auth));
        return ResponseEntity.ok(new ApiResponse(true, "Notification marked as read."));
    }

    @PutMapping("/read-all")
    public ResponseEntity<ApiResponse> markAllRead(Authentication auth) {
        notificationService.markAllAsRead(extractUserId(auth), isAdmin(auth));
        return ResponseEntity.ok(new ApiResponse(true, "All notifications marked as read."));
    }

    private Integer extractUserId(Authentication auth) {
        return Integer.valueOf(auth.getName());
    }

    private boolean isAdmin(Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
