package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.enums.Role;
import com.example.model.Notification;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Integer> {

    List<Notification> findByUser_UserIdOrderByCreatedAtDesc(Integer userId);

    long countByUser_UserIdAndIsReadFalse(Integer userId);

    List<Notification> findByRecipientRoleOrderByCreatedAtDesc(Role role);

    long countByRecipientRoleAndIsReadFalse(Role role);
}
