package com.example.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.model.ReviewReport;

@Repository
public interface ReviewReportRepository extends JpaRepository<ReviewReport, Integer> {

    boolean existsByReview_ReviewIdAndUser_UserId(Integer reviewId, Integer userId);

    void deleteByReview_ReviewId(Integer reviewId);
}
