package com.example.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.UserSearchHistory;

@Repository
public interface UserSearchHistoryRepository extends JpaRepository<UserSearchHistory, Integer> {

    List<UserSearchHistory> findTop10ByUser_UserIdOrderByCreatedAtDesc(Integer userId);
}
