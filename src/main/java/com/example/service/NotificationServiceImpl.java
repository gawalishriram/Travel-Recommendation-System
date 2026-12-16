package com.example.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.dto.NotificationDTO;
import com.example.enums.NotificationType;
import com.example.enums.Role;
import com.example.exception.ForbiddenException;
import com.example.exception.ResourceNotFoundException;
import com.example.model.Notification;
import com.example.model.User;
import com.example.repository.NotificationRepository;

@Service
public class NotificationServiceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;
    private final EmailService emailService;

    public NotificationServiceImpl(
            NotificationRepository notificationRepository,
            EmailService emailService) {
        this.notificationRepository = notificationRepository;
        this.emailService = emailService;
    }

    @Override
    @Transactional
    public void notifyUser(
            User user,
            NotificationType type,
            String title,
            String message,
            Integer referenceId,
            String referenceType,
            boolean sendEmail) {
        if (user == null) {
            return;
        }
        Notification n = new Notification();
        n.setUser(user);
        n.setRecipientRole(user.getRole());
        n.setType(type != null ? type : NotificationType.SYSTEM);
        n.setTitle(title);
        n.setMessage(message);
        n.setReferenceId(referenceId);
        n.setReferenceType(referenceType);
        n.setIsRead(Boolean.FALSE);
        notificationRepository.save(n);

        if (sendEmail && user.getEmail() != null) {
            emailService.sendNotificationEmail(user.getEmail(), user.getName(), title, title, message);
        }
    }

    @Override
    @Transactional
    public void notifyAdmins(
            NotificationType type,
            String title,
            String message,
            Integer referenceId,
            String referenceType) {
        Notification n = new Notification();
        n.setRecipientRole(Role.ROLE_ADMIN);
        n.setType(type != null ? type : NotificationType.SYSTEM);
        n.setTitle(title);
        n.setMessage(message);
        n.setReferenceId(referenceId);
        n.setReferenceType(referenceType);
        n.setIsRead(Boolean.FALSE);
        notificationRepository.save(n);
    }

    @Override
    public List<NotificationDTO> getMyNotifications(Integer userId, boolean isAdmin) {
        List<Notification> list = isAdmin
                ? notificationRepository.findByRecipientRoleOrderByCreatedAtDesc(Role.ROLE_ADMIN)
                : notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(userId);
        return list.stream().map(this::toDTO).toList();
    }

    @Override
    public long getUnreadCount(Integer userId, boolean isAdmin) {
        return isAdmin
                ? notificationRepository.countByRecipientRoleAndIsReadFalse(Role.ROLE_ADMIN)
                : notificationRepository.countByUser_UserIdAndIsReadFalse(userId);
    }

    @Override
    @Transactional
    public void markAsRead(Integer notificationId, Integer userId, boolean isAdmin) {
        Notification n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (isAdmin) {
            if (n.getRecipientRole() != Role.ROLE_ADMIN) {
                throw new ForbiddenException("Cannot access this notification");
            }
        } else if (n.getUser() == null || !n.getUser().getUserId().equals(userId)) {
            throw new ForbiddenException("Cannot access this notification");
        }
        n.setIsRead(Boolean.TRUE);
        notificationRepository.save(n);
    }

    @Override
    @Transactional
    public void markAllAsRead(Integer userId, boolean isAdmin) {
        List<Notification> list = isAdmin
                ? notificationRepository.findByRecipientRoleOrderByCreatedAtDesc(Role.ROLE_ADMIN)
                : notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(userId);
        for (Notification n : list) {
            if (!n.getIsRead()) {
                n.setIsRead(Boolean.TRUE);
                notificationRepository.save(n);
            }
        }
    }

    private NotificationDTO toDTO(Notification n) {
        NotificationDTO dto = new NotificationDTO();
        dto.setNotificationId(n.getNotificationId());
        dto.setType(n.getType().name());
        dto.setTitle(n.getTitle());
        dto.setMessage(n.getMessage());
        dto.setReferenceId(n.getReferenceId());
        dto.setReferenceType(n.getReferenceType());
        dto.setIsRead(n.getIsRead());
        dto.setCreatedAt(n.getCreatedAt());
        return dto;
    }
}
