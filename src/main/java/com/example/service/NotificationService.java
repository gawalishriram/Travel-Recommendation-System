package com.example.service;

import java.util.List;

import com.example.dto.NotificationDTO;
import com.example.enums.NotificationType;
import com.example.enums.Role;
import com.example.model.User;

public interface NotificationService {

    void notifyUser(User user, NotificationType type, String title, String message,
                    Integer referenceId, String referenceType, boolean sendEmail);

    void notifyAdmins(NotificationType type, String title, String message,
                      Integer referenceId, String referenceType);

    List<NotificationDTO> getMyNotifications(Integer userId, boolean isAdmin);

    long getUnreadCount(Integer userId, boolean isAdmin);

    void markAsRead(Integer notificationId, Integer userId, boolean isAdmin);

    void markAllAsRead(Integer userId, boolean isAdmin);
}
