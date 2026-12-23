package com.example.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.enums.Role;
import com.example.model.User;

@Repository
public interface UserRepository extends JpaRepository<User, Integer> {

    boolean existsByEmail(String email);

    boolean existsByMobile(String mobile);

    Optional<User> findByEmail(String email);

    Optional<User> findByGoogleId(String googleId);

    boolean existsByEmailAndUserIdNot(String email, Integer userId);

    boolean existsByMobileAndUserIdNot(String mobile, Integer userId);

    long countByGenderIgnoreCase(String gender);

    long countByRole(Role role);

    Page<User> findByRole(Role role, Pageable pageable);

    List<User> findByRoleOrderByCreatedAtDesc(Role role);

    List<User> findByLastLoginAtIsNotNullOrderByLastLoginAtDesc();

    List<User> findTop10ByLastLoginAtIsNotNullOrderByLastLoginAtDesc();

    Optional<User> findByResetToken(String resetToken);
}
